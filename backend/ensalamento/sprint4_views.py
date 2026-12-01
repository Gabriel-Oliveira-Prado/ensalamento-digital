from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from drf_spectacular.utils import extend_schema
from rest_framework import generics, serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from contas.models import Usuario
from config.exceptions import (
    ConflitoEnsalamento,
    map_allocation_integrity_errors,
)

from .models import (
    Alocacao,
    Historico,
    Horario,
    NecessitaDe,
    Notificacao,
    Professor,
    Possui,
    Sala,
    SolicitacaoTroca,
)
from .fields import RelacionamentoObjetoField
from .querysets import com_relacoes_alocacao
from .serializers import AlocacaoSerializer, ProfessorResumoSerializer, SalaResumoSerializer


def _validar_solicitacao_pendente(origem):
    if SolicitacaoTroca.objects.filter(
        alocacao_origem=origem,
        status=SolicitacaoTroca.Status.PENDENTE,
    ).exists():
        raise serializers.ValidationError({
            "alocacao_origem": (
                "Já existe uma solicitação pendente para esta aula."
            )
        })


class SolicitacaoTrocaSerializer(serializers.ModelSerializer):
    alocacao_origem = RelacionamentoObjetoField(
        AlocacaoSerializer, queryset=Alocacao.objects.all()
    )
    alocacao_destino = RelacionamentoObjetoField(
        AlocacaoSerializer, queryset=Alocacao.objects.all(), required=False, allow_null=True
    )
    professor = RelacionamentoObjetoField(ProfessorResumoSerializer, read_only=True)
    sala_desejada = RelacionamentoObjetoField(
        SalaResumoSerializer, queryset=Sala.objects.all(), required=False
    )

    class Meta:
        model = SolicitacaoTroca
        fields = [
            "id",
            "data_solicitacao",
            "alocacao_origem",
            "alocacao_destino",
            "professor",
            "sala_desejada",
            "tipo_troca",
            "motivo",
            "status",
        ]
        read_only_fields = ["id", "data_solicitacao", "professor", "status"]
        extra_kwargs = {
            "alocacao_destino": {"required": False, "allow_null": True},
            "sala_desejada": {"required": False},
        }

    def validate_motivo(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError(
                "O motivo da solicitação é obrigatório."
            )
        return value

    def validate(self, attrs):
        origem = attrs.get("alocacao_origem")
        destino = attrs.get("alocacao_destino")
        tipo = attrs.get("tipo_troca")
        usuario = self.context["request"].user

        if origem and (
            origem.professor.usuario_id != usuario.pk
        ):
            raise serializers.ValidationError({
                "alocacao_origem": "Você só pode solicitar troca de uma aula sua."
            })

        if destino and origem and destino.pk == origem.pk:
            raise serializers.ValidationError({
                "alocacao_destino": "A alocação de destino deve ser diferente da origem."
            })

        if tipo in (
            SolicitacaoTroca.TipoTroca.HORARIO,
            SolicitacaoTroca.TipoTroca.AMBOS,
        ) and destino is None:
            raise serializers.ValidationError({
                "alocacao_destino": (
                    "Informe uma alocação de destino para trocar horário."
                )
            })

        if origem:
            _validar_solicitacao_pendente(origem)

        if destino is not None and "sala_desejada" not in attrs:
            attrs["sala_desejada"] = destino.sala

        if attrs.get("sala_desejada") is None:
            raise serializers.ValidationError({
                "sala_desejada": "Informe a sala desejada."
            })

        return attrs

    def create(self, validated_data):
        validated_data["professor"] = Professor.objects.get(
            usuario=self.context["request"].user,
        )
        return super().create(validated_data)


class DecisaoTrocaSerializer(serializers.Serializer):
    decisao = serializers.ChoiceField(
        choices=[
            SolicitacaoTroca.Status.APROVADA,
            SolicitacaoTroca.Status.RECUSADA,
        ]
    )


class DecisaoTrocaResponseSerializer(serializers.Serializer):
    mensagem = serializers.CharField()
    solicitacao = SolicitacaoTrocaSerializer()


def _snapshot_alocacao(alocacao):
    return {
        "id": alocacao.pk,
        "professor_id": alocacao.professor_id,
        "disciplina_id": alocacao.disciplina_id,
        "turma_id": alocacao.turma_id,
        "sala_id": alocacao.sala_id,
        "horario_id": alocacao.horario_id,
        "semestre_id": alocacao.semestre_id,
        "coordenador_id": alocacao.coordenador_id,
        "dia_semana": alocacao.horario.dia_semana,
        "hora_inicio": alocacao.horario.hora_inicio.isoformat(),
        "hora_fim": alocacao.horario.hora_fim.isoformat(),
    }


def _validar_conflitos(alocacao, sala, horario, ignorar_ids):
    if sala is not None and not sala.ativa:
        raise ValidationError({
            "sala": "Não é possível alocar uma sala inativa."
        })

    conflitos = Alocacao.objects.filter(
        semestre_id=alocacao.semestre_id,
        horario__dia_semana=horario.dia_semana,
        horario__hora_inicio__lt=horario.hora_fim,
        horario__hora_fim__gt=horario.hora_inicio,
    ).exclude(pk__in=ignorar_ids)

    verificacoes = (
        (sala, "sala", "A sala escolhida já está ocupada nesse horário."),
        (
            alocacao.professor,
            "professor",
            "O professor já possui aula nesse horário.",
        ),
        (
            alocacao.turma,
            "turma",
            "A turma já possui aula nesse horário.",
        ),
    )
    for recurso, campo, mensagem in verificacoes:
        if recurso is not None and conflitos.filter(**{campo: recurso}).exists():
            erro = f"conflito_{campo}"
            raise ConflitoEnsalamento(erro, mensagem)

    if sala is not None:
        necessarios = set(
            NecessitaDe.objects.filter(
                disciplina=alocacao.disciplina,
            ).values_list("recurso_id", flat=True)
        )
        disponiveis = set(
            Possui.objects.filter(sala=sala).values_list(
                "recurso_id",
                flat=True,
            )
        )
        if necessarios - disponiveis:
            raise ValidationError(
                "A sala não possui todos os recursos necessários "
                "para a disciplina."
            )


def _validar_conflito_mutuo(primeira, segunda):
    sobrepoem = (
        primeira.semestre_id == segunda.semestre_id
        and primeira.horario.dia_semana == segunda.horario.dia_semana
        and primeira.horario.hora_inicio < segunda.horario.hora_fim
        and primeira.horario.hora_fim > segunda.horario.hora_inicio
    )
    if not sobrepoem:
        return

    recursos = (
        ("sala_id", "As alocações ocupariam a mesma sala."),
        ("professor_id", "A troca causaria conflito para um professor."),
        ("turma_id", "A troca causaria conflito para uma turma."),
    )
    for campo, mensagem in recursos:
        valor = getattr(primeira, campo)
        if valor is not None and valor == getattr(segunda, campo):
            raise ConflitoEnsalamento("conflito_troca", mensagem)


class SolicitacaoTrocaListCreateView(generics.ListCreateAPIView):
    serializer_class = SolicitacaoTrocaSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        usuario = self.request.user
        queryset = com_relacoes_alocacao(
            SolicitacaoTroca.objects.select_related(
                "professor", "professor__usuario", "sala_desejada",
                "alocacao_origem", "alocacao_destino",
            ),
            "alocacao_origem",
            "alocacao_destino",
        ).order_by("-id")

        if usuario.tipo == Usuario.TipoUsuario.PROFESSOR:
            return queryset.filter(professor__usuario=usuario)
        if usuario.tipo in (
            Usuario.TipoUsuario.COORDENADOR,
            Usuario.TipoUsuario.ADMINISTRADOR,
        ):
            return queryset
        raise PermissionDenied(
            "Você não tem permissão para consultar solicitações."
        )

    def create(self, request, *args, **kwargs):
        if request.user.tipo != Usuario.TipoUsuario.PROFESSOR:
            raise PermissionDenied(
                "Somente professores podem solicitar trocas."
            )
        if not Professor.objects.filter(usuario=request.user).exists():
            raise ValidationError(
                "O usuário não está associado a um cadastro de professor."
            )
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        origem = serializer.validated_data["alocacao_origem"]
        with transaction.atomic():
            origem = get_object_or_404(
                Alocacao.objects.select_for_update(),
                pk=origem.pk,
            )
            _validar_solicitacao_pendente(origem)
            serializer.save(alocacao_origem=origem)


@extend_schema(
    request=DecisaoTrocaSerializer,
    responses={200: DecisaoTrocaResponseSerializer},
)
class SolicitacaoTrocaDecisaoView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = DecisaoTrocaSerializer

    def post(self, request, pk):
        if request.user.tipo not in (
            Usuario.TipoUsuario.COORDENADOR,
            Usuario.TipoUsuario.ADMINISTRADOR,
        ):
            raise PermissionDenied(
                "Somente a coordenação pode decidir solicitações."
            )

        decisao = DecisaoTrocaSerializer(data=request.data)
        decisao.is_valid(raise_exception=True)

        with map_allocation_integrity_errors(), transaction.atomic():
            solicitacao = get_object_or_404(
                SolicitacaoTroca.objects.select_for_update(),
                pk=pk,
            )
            if solicitacao.status != SolicitacaoTroca.Status.PENDENTE:
                raise ValidationError("Esta solicitação já foi decidida.")

            if decisao.validated_data["decisao"] == SolicitacaoTroca.Status.APROVADA:
                ids = [solicitacao.alocacao_origem_id]
                if solicitacao.alocacao_destino_id:
                    ids.append(solicitacao.alocacao_destino_id)

                alocacoes = list(
                    Alocacao.objects.select_for_update(of=("self",))
                    .select_related("horario", "professor", "turma", "disciplina", "sala")
                    .filter(pk__in=ids)
                    .order_by("pk")
                )
                if len(alocacoes) != len(ids):
                    raise ValidationError(
                        "Não foi possível localizar as alocações da solicitação."
                    )

                origem = next(
                    item for item in alocacoes
                    if item.pk == solicitacao.alocacao_origem_id
                )
                destino = next(
                    (
                        item for item in alocacoes
                        if item.pk == solicitacao.alocacao_destino_id
                    ),
                    None,
                )
                originais = {item.pk: _snapshot_alocacao(item) for item in alocacoes}

                if solicitacao.tipo_troca == SolicitacaoTroca.TipoTroca.SALA:
                    if destino is None:
                        origem.sala = solicitacao.sala_desejada
                    else:
                        origem.sala, destino.sala = destino.sala, origem.sala
                elif solicitacao.tipo_troca == SolicitacaoTroca.TipoTroca.HORARIO:
                    origem.horario, destino.horario = (
                        destino.horario,
                        origem.horario,
                    )
                else:
                    origem.sala = solicitacao.sala_desejada
                    origem.horario, destino.horario = (
                        destino.horario,
                        origem.horario,
                    )

                for item in alocacoes:
                    _validar_conflitos(
                        item,
                        item.sala,
                        item.horario,
                        ids,
                    )
                if destino is not None:
                    _validar_conflito_mutuo(origem, destino)

                trocar_salas_no_mesmo_horario = (
                    solicitacao.tipo_troca == SolicitacaoTroca.TipoTroca.SALA
                    and destino is not None
                    and origem.horario_id == destino.horario_id
                )
                if trocar_salas_no_mesmo_horario:
                    salas_finais = {
                        item.pk: item.sala_id
                        for item in alocacoes
                    }
                    for item in alocacoes:
                        item.sala = None
                        item.save(update_fields=["sala"])
                    for item in alocacoes:
                        item.sala_id = salas_finais[item.pk]

                for item in alocacoes:
                    item.save(update_fields=["sala", "horario"])
                    Historico.objects.create(
                        alocacao=item,
                        solicitacao_troca=solicitacao,
                        motivo=solicitacao.motivo,
                        realizado_por=request.user,
                        dados_anteriores=originais[item.pk],
                        dados_novos=_snapshot_alocacao(item),
                        sala_anterior_id=originais[item.pk]["sala_id"],
                        sala_nova_id=item.sala_id,
                    )

            solicitacao.status = decisao.validated_data["decisao"]
            solicitacao.save(update_fields=["status"])
            destinatario_id = solicitacao.professor.usuario_id
            if destinatario_id is not None:
                Notificacao.objects.create(
                    destinatario_id=destinatario_id,
                    titulo=f"Solicitação {solicitacao.status.lower()}",
                    mensagem=f"A coordenação decidiu sua solicitação de troca nº {solicitacao.pk}.",
                )

        return Response(
            {
                "mensagem": "Solicitação decidida com sucesso.",
                "solicitacao": SolicitacaoTrocaSerializer(solicitacao).data,
            },
            status=status.HTTP_200_OK,
        )


class SalasLivresView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        horario_id = request.query_params.get("horario")
        if not horario_id or not horario_id.isdigit():
            raise ValidationError({
                "horario": "Informe o ID de um horário válido."
            })

        horario = get_object_or_404(Horario, pk=int(horario_id))
        ocupadas = Alocacao.objects.filter(
            horario__dia_semana=horario.dia_semana,
            horario__hora_inicio__lt=horario.hora_fim,
            horario__hora_fim__gt=horario.hora_inicio,
        ).values_list("sala_id", flat=True)
        salas = Sala.objects.exclude(pk__in=ocupadas).order_by("nome")
        return Response([
            {
                "id": sala.id,
                "nome": sala.nome,
                "capacidade": sala.capacidade,
                "tipo": sala.tipo,
            }
            for sala in salas
        ])
