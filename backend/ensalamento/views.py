from datetime import date, timedelta

from contas.models import Usuario
from contas.schema import ErroApiSerializer

from django.db import transaction
from django.db.models import Q
from django.db.models import Max
from django.shortcuts import get_object_or_404
from django.utils import timezone

from drf_spectacular.utils import (
    OpenApiExample,
    OpenApiResponse,
    OpenApiParameter,
    OpenApiTypes,
    extend_schema,
    extend_schema_view,
)

from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Alocacao,
    Coordenador,
    Disciplina,
    Historico,
    Horario,
    NecessitaDe,
    Notificacao,
    Possui,
    Professor,
    Recurso,
    Sala,
    Semestre,
    Turma,
    Curso,
    SalaCurso,
)

from . import notificacoes
from .permissions import (
    PodeConsultarGerenciarRecursos,
    PodeConsultarGerenciarSalas,
    PodeConsultarGerenciarCadastros,
    PodeConsultarPropriasAulas,
)

from .serializers import (
    DisciplinaSerializer,
    HorarioSerializer,
    NecessitaDeSerializer,
    PossuiSerializer,
    ProfessorSerializer,
    CoordenadorSerializer,
    RecursoSerializer,
    SalaSerializer,
    SemestreSerializer,
    TurmaSerializer,
    AlocacaoSerializer,
    HistoricoSerializer,
    TrocaAlocacaoSerializer,
    PainelSerializer,
    MinhasAulasSerializer,
    ErroConflitoSerializer,
    CursoSerializer,
    SalaCursoSerializer,
    TrocaRespostaSerializer,
    ErroDataPainelSerializer,
    MarcarLidasSerializer,
    NotificacaoSerializer,
    NotificacoesRespostaSerializer,
)


def semestre_na_data(dia):
    """Datas explícitas prevalecem; sem datas, usa o semestre civil."""
    return (
        (Q(semestre__data_inicio__isnull=True) | Q(semestre__data_inicio__lte=dia))
        & (Q(semestre__data_fim__isnull=True) | Q(semestre__data_fim__gte=dia))
        & (
            Q(semestre__data_inicio__isnull=False)
            | Q(semestre__data_fim__isnull=False)
            | Q(semestre__ano=dia.year, semestre__periodo=1 if dia.month <= 6 else 2)
        )
    )


@extend_schema(tags=["Cursos"])
class CursoListCreateView(generics.ListCreateAPIView):
    queryset = Curso.objects.order_by("nome")
    serializer_class = CursoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Cursos"])
class CursoDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Curso.objects.all()
    serializer_class = CursoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Relacionamentos"])
class SalaCursoListCreateView(generics.ListCreateAPIView):
    queryset = SalaCurso.objects.select_related("sala", "curso")
    serializer_class = SalaCursoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Relacionamentos"])
class SalaCursoDetailView(generics.RetrieveDestroyAPIView):
    queryset = SalaCurso.objects.select_related("sala", "curso")
    serializer_class = SalaCursoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# RECURSOS
# ============================================================


@extend_schema(tags=["Recursos"])
class RecursoListCreateView(generics.ListCreateAPIView):
    queryset = Recurso.objects.all().order_by("nome")
    serializer_class = RecursoSerializer
    permission_classes = [PodeConsultarGerenciarRecursos]


@extend_schema(tags=["Recursos"])
class RecursoDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Recurso.objects.all()
    serializer_class = RecursoSerializer
    permission_classes = [PodeConsultarGerenciarRecursos]


# ============================================================
# SALAS
# ============================================================


@extend_schema(tags=["Salas"])
class SalaListCreateView(generics.ListCreateAPIView):
    queryset = Sala.objects.all().order_by("nome")
    serializer_class = SalaSerializer
    permission_classes = [PodeConsultarGerenciarSalas]


@extend_schema(tags=["Salas"])
class SalaDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Sala.objects.all()
    serializer_class = SalaSerializer
    permission_classes = [PodeConsultarGerenciarSalas]


# ============================================================
# DISCIPLINAS
# ============================================================


@extend_schema(tags=["Disciplinas"])
class DisciplinaListCreateView(generics.ListCreateAPIView):
    queryset = Disciplina.objects.all().order_by("nome")
    serializer_class = DisciplinaSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Disciplinas"])
class DisciplinaDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Disciplina.objects.all()
    serializer_class = DisciplinaSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# SEMESTRES
# ============================================================


@extend_schema(tags=["Semestres"])
class SemestreListCreateView(generics.ListCreateAPIView):
    queryset = Semestre.objects.all().order_by("ano", "periodo")
    serializer_class = SemestreSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Semestres"])
class SemestreDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Semestre.objects.all()
    serializer_class = SemestreSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# TURMAS
# ============================================================


@extend_schema(tags=["Turmas"])
class TurmaListCreateView(generics.ListCreateAPIView):
    queryset = Turma.objects.select_related("curso").order_by(
        "curso__nome", "periodo", "grupo"
    )
    serializer_class = TurmaSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Turmas"])
class TurmaDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Turma.objects.select_related("curso").all()
    serializer_class = TurmaSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# HORÁRIOS
# ============================================================


@extend_schema(tags=["Horários"])
class HorarioListCreateView(generics.ListCreateAPIView):
    queryset = Horario.objects.all().order_by(
        "dia_semana",
        "hora_inicio",
    )
    serializer_class = HorarioSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Horários"])
class HorarioDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Horario.objects.all()
    serializer_class = HorarioSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# RELACIONAMENTO: SALA POSSUI RECURSO
# ============================================================


@extend_schema(tags=["Relacionamentos"])
class PossuiListCreateView(generics.ListCreateAPIView):
    queryset = Possui.objects.select_related(
        "sala",
        "recurso",
    ).all()
    serializer_class = PossuiSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Relacionamentos"])
class PossuiDetailView(generics.RetrieveDestroyAPIView):
    queryset = Possui.objects.select_related(
        "sala",
        "recurso",
    ).all()
    serializer_class = PossuiSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# RELACIONAMENTO: DISCIPLINA NECESSITA DE RECURSO
# ============================================================


@extend_schema(tags=["Relacionamentos"])
class NecessitaDeListCreateView(generics.ListCreateAPIView):
    queryset = NecessitaDe.objects.select_related(
        "disciplina",
        "recurso",
    ).all()
    serializer_class = NecessitaDeSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Relacionamentos"])
class NecessitaDeDetailView(generics.RetrieveDestroyAPIView):
    queryset = NecessitaDe.objects.select_related(
        "disciplina",
        "recurso",
    ).all()
    serializer_class = NecessitaDeSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# ALOCAÇÕES
# ============================================================


@extend_schema_view(
    get=extend_schema(
        tags=["Alocações"],
        summary="Lista alocações",
        description="Coordenação e administração consultam as alocações. Professores consultam somente as próprias aulas.",
    ),
    post=extend_schema(
        tags=["Alocações"],
        summary="Cria uma alocação",
        description=(
            "Cria uma alocação validando conflitos de sala, professor, "
            "turma e recursos necessários no mesmo semestre. Horários são semanais; sala e turma podem ser nulas."
        ),
        responses={
            201: AlocacaoSerializer,
            400: OpenApiResponse(
                response=ErroApiSerializer,
                description="Dados inválidos ou recursos insuficientes.",
            ),
            409: OpenApiResponse(
                response=ErroConflitoSerializer,
                description="Conflito de sala, professor ou turma.",
            ),
        },
        examples=[
            OpenApiExample(
                "Conflito de sala",
                value={
                    "erro": "conflito_sala",
                    "detalhe": ("A sala já está ocupada nesse horário."),
                },
                response_only=True,
                status_codes=["409"],
            ),
            OpenApiExample(
                "Conflito de professor",
                value={
                    "erro": "conflito_professor",
                    "detalhe": ("O professor já possui uma aula nesse horário."),
                },
                response_only=True,
                status_codes=["409"],
            ),
            OpenApiExample(
                "Conflito de turma",
                value={
                    "erro": "conflito_turma",
                    "detalhe": ("A turma já possui uma aula nesse horário."),
                },
                response_only=True,
                status_codes=["409"],
            ),
        ],
    ),
)
class AlocacaoListCreateView(generics.ListCreateAPIView):
    queryset = Alocacao.objects.select_related(
        "horario",
        "professor",
        "sala",
        "turma",
        "disciplina",
        "coordenador",
    ).all()
    serializer_class = AlocacaoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.user.tipo == Usuario.TipoUsuario.PROFESSOR:
            queryset = queryset.filter(professor__usuario=self.request.user)
        return queryset
    def perform_create(self, serializer):
        with transaction.atomic():
            alocacao = serializer.save()
            notificacoes.notificar_alocacao_criada(
                alocacao,
                ator=self.request.user,
            )


@extend_schema(tags=["Alocações"])
@extend_schema_view(
    put=extend_schema(
        responses={
            200: AlocacaoSerializer,
            400: ErroApiSerializer,
            409: OpenApiResponse(
                response=ErroConflitoSerializer,
                description="A alteração gera conflito de alocação.",
            ),
        },
    ),
    patch=extend_schema(
        responses={
            200: AlocacaoSerializer,
            400: ErroApiSerializer,
            409: OpenApiResponse(
                response=ErroConflitoSerializer,
                description="A alteração gera conflito de alocação.",
            ),
        },
    ),
)
class AlocacaoDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Alocacao.objects.select_related(
        "horario",
        "professor",
        "sala",
        "turma",
        "disciplina",
        "coordenador",
    ).all()
    serializer_class = AlocacaoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.user.tipo == Usuario.TipoUsuario.PROFESSOR:
            queryset = queryset.filter(professor__usuario=self.request.user)
        return queryset
    def perform_update(self, serializer):
        with transaction.atomic():
            professor_anterior = serializer.instance.professor
            alocacao = serializer.save()
            notificacoes.notificar_alocacao_atualizada(
                alocacao,
                ator=self.request.user,
                professor_anterior=professor_anterior,
            )

    def perform_destroy(self, instance):
        with transaction.atomic():
            notificacoes.notificar_alocacao_removida(
                instance,
                ator=self.request.user,
            )
            instance.delete()


# ============================================================
# TROCA ADMINISTRATIVA DE SALA E/OU HORÁRIO
# ============================================================


@extend_schema(
    tags=["Alocações"],
    summary="Troca sala e/ou horário de uma alocação",
    description=(
        "Altera a sala e/ou o horário, valida conflitos e registra "
        "o motivo no histórico."
    ),
    request=TrocaAlocacaoSerializer,
    responses={
        200: OpenApiResponse(
            response=TrocaRespostaSerializer,
            description="Alocação atualizada e histórico registrado.",
        ),
        400: OpenApiResponse(
            response=ErroApiSerializer,
            description="Dados inválidos ou motivo da troca não informado.",
        ),
        404: OpenApiResponse(
            response=ErroApiSerializer, description="Alocação não encontrada."
        ),
        409: OpenApiResponse(
            response=ErroConflitoSerializer,
            description="A nova sala, horário, professor ou turma gera conflito.",
        ),
    },
)
class AlocacaoTrocaView(APIView):
    permission_classes = [PodeConsultarGerenciarCadastros]

    def post(self, request, pk):
        with transaction.atomic():
            alocacao = get_object_or_404(
                Alocacao.objects.select_for_update(of=("self",)).select_related(
                    "horario",
                    "professor",
                    "sala",
                    "turma",
                    "disciplina",
                    "coordenador",
                ),
                pk=pk,
            )

            serializer = TrocaAlocacaoSerializer(
                data=request.data,
                context={"alocacao": alocacao},
            )
            serializer.is_valid(raise_exception=True)

            dados = serializer.validated_data
            sala_anterior = alocacao.sala

            alocacao.sala = dados.get("sala", alocacao.sala)
            alocacao.horario = dados.get("horario", alocacao.horario)

            alocacao.save(update_fields=["sala", "horario"])

            historico = Historico.objects.create(
                alocacao=alocacao,
                motivo=dados["motivo"],
                data_alteracao=timezone.now(),
                usuario=request.user,
                sala_anterior=sala_anterior,
                sala_nova=alocacao.sala,
            )

            notificacoes.notificar_alocacao_trocada(
                alocacao,
                motivo=dados["motivo"],
                ator=request.user,
            )

            notificacoes.notificar_alocacao_trocada(
                alocacao,
                motivo=dados["motivo"],
                ator=request.user,
            )

        return Response(
            {
                "alocacao": AlocacaoSerializer(alocacao).data,
                "historico": HistoricoSerializer(historico).data,
            },
            status=status.HTTP_200_OK,
        )


# ============================================================
# HISTÓRICO
# ============================================================


@extend_schema(
    tags=["Histórico"],
    description="Lista o histórico. Aceita o filtro ?alocacao=<id>.",
    parameters=[
        OpenApiParameter(
            "alocacao",
            OpenApiTypes.INT,
            OpenApiParameter.QUERY,
            description="Filtra pelo ID da alocação.",
        )
    ],
)
class HistoricoListView(generics.ListAPIView):
    serializer_class = HistoricoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]

    def get_queryset(self):
        queryset = Historico.objects.select_related(
            "alocacao__sala",
            "alocacao__disciplina",
            "solicitacao_troca",
        ).order_by(
            "-data_alteracao",
            "-id",
        )

        alocacao_id = self.request.query_params.get("alocacao")

        if alocacao_id is not None:
            if not alocacao_id.isdigit():
                return queryset.none()

            queryset = queryset.filter(alocacao_id=int(alocacao_id))

        return queryset


# ============================================================
# PAINEL PÚBLICO
# ============================================================


@extend_schema(
    tags=["Painel"],
    description="Aulas do dia para o painel da TV. Público. Aceita ?data=AAAA-MM-DD.",
    parameters=[
        OpenApiParameter(
            "data",
            OpenApiTypes.DATE,
            OpenApiParameter.QUERY,
            description="Dia de consulta. Se omitido, usa a data atual.",
        )
    ],
    responses={
        200: PainelSerializer,
        400: OpenApiResponse(
            response=ErroDataPainelSerializer,
            description="Data inválida. Use o formato AAAA-MM-DD.",
        ),
    },
)
class PainelView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        agora = timezone.localtime()
        data_param = request.query_params.get("data")

        if data_param:
            try:
                dia = date.fromisoformat(data_param)
            except ValueError:
                return Response(
                    {"detail": ("Data inválida. Use o formato AAAA-MM-DD.")},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            dia = agora.date()

        alocacoes = (
            Alocacao.objects.filter(horario__dia_semana=dia.isoweekday())
            .filter(semestre_na_data(dia))
            .select_related(
                "horario",
                "sala",
                "professor",
                "semestre",
                "turma__curso",
                "disciplina",
            )
            .order_by(
                "horario__hora_inicio",
                "sala__nome",
            )
        )

        aulas = []

        for alocacao in alocacoes:
            if dia < agora.date():
                situacao = "encerrada"
            elif dia > agora.date():
                situacao = "agendada"
            elif alocacao.horario.hora_fim <= agora.time():
                situacao = "encerrada"
            elif alocacao.horario.hora_inicio <= agora.time():
                situacao = "em_andamento"
            else:
                situacao = "proxima"

            aulas.append(
                {
                    "id": alocacao.id,
                    "hora_inicio": alocacao.horario.hora_inicio.strftime("%H:%M"),
                    "hora_fim": alocacao.horario.hora_fim.strftime("%H:%M"),
                    "sala": alocacao.sala.nome if alocacao.sala else None,
                    "disciplina": alocacao.disciplina.nome,
                    "professor": alocacao.professor.nome,
                    "turma": (str(alocacao.turma) if alocacao.turma else None),
                    "situacao": situacao,
                }
            )

        return Response(
            {
                "data": dia.isoformat(),
                "atualizado_em": agora.isoformat(),
                "aulas": aulas,
            }
        )


# ============================================================
# PROFESSORES
# ============================================================
@extend_schema(tags=["Professores"])
class ProfessorListCreateView(generics.ListCreateAPIView):
    queryset = Professor.objects.all().order_by("nome")
    serializer_class = ProfessorSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Professores"])
class ProfessorDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Professor.objects.all()
    serializer_class = ProfessorSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# CONSULTAS DO PROFESSOR
# ============================================================


@extend_schema(
    tags=["Professores"],
    summary="Consulta as aulas do dia",
)
class MinhasAulasDiaView(generics.ListAPIView):
    serializer_class = MinhasAulasSerializer
    permission_classes = [PodeConsultarPropriasAulas]

    def get_queryset(self):
        hoje = timezone.localdate()
        usuario = self.request.user

        aulas = Alocacao.objects.filter(
            horario__dia_semana=hoje.isoweekday(),
        ).filter(semestre_na_data(hoje))

        if usuario.tipo == Usuario.TipoUsuario.PROFESSOR:
            aulas = aulas.filter(professor__usuario=usuario)

        return aulas.select_related(
            "professor",
            "disciplina",
            "sala",
            "turma",
            "horario",
        ).order_by("horario__hora_inicio")


@extend_schema(
    tags=["Professores"],
    summary="Consulta as aulas da semana",
)
class MinhasAulasSemanaView(generics.ListAPIView):
    serializer_class = MinhasAulasSerializer
    permission_classes = [PodeConsultarPropriasAulas]

    def get_queryset(self):
        hoje = timezone.localdate()
        usuario = self.request.user

        inicio_semana = hoje - timedelta(days=hoje.weekday())

        condicao = Q(pk__in=[])
        for deslocamento in range(7):
            dia = inicio_semana + timedelta(days=deslocamento)
            condicao |= Q(horario__dia_semana=dia.isoweekday()) & semestre_na_data(dia)
        aulas = Alocacao.objects.filter(condicao)

        if usuario.tipo == Usuario.TipoUsuario.PROFESSOR:
            aulas = aulas.filter(professor__usuario=usuario)

        return aulas.select_related(
            "professor",
            "disciplina",
            "sala",
            "turma",
            "horario",
        ).order_by(
            "horario__dia_semana",
            "horario__hora_inicio",
        )


# ============================================================
# COORDENADORES
# ============================================================


@extend_schema(tags=["Coordenadores"])
class CoordenadorListCreateView(generics.ListCreateAPIView):
    queryset = Coordenador.objects.all().order_by("nome")
    serializer_class = CoordenadorSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


@extend_schema(tags=["Coordenadores"])
class CoordenadorDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Coordenador.objects.all()
    serializer_class = CoordenadorSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]


# ============================================================
# NOTIFICAÇÕES (consumidas por polling)
# ============================================================

LIMITE_NOTIFICACOES = 50


@extend_schema(
    tags=["Notificações"],
    summary="Lista as notificações do usuário autenticado",
    description=(
        "Feito para polling. Use ?desde=<id> para receber apenas as "
        "notificações com id maior que o informado e ?nao_lidas=true para "
        "filtrar as não lidas. Retorna no máximo "
        f"{LIMITE_NOTIFICACOES} itens, das mais novas para as mais antigas."
    ),
    responses={200: NotificacoesRespostaSerializer},
)
class NotificacaoListView(APIView):
    def get(self, request):
        todas = Notificacao.objects.filter(destinatario=request.user)

        queryset = todas
        desde = request.query_params.get("desde")

        if desde is not None:
            if not desde.isdigit():
                return Response(
                    {"detail": "O parâmetro 'desde' deve ser um número inteiro."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = queryset.filter(id__gt=int(desde))

        if request.query_params.get("nao_lidas", "").lower() in {"1", "true"}:
            queryset = queryset.filter(lida=False)

        itens = queryset.order_by("-id")[:LIMITE_NOTIFICACOES]

        return Response({
            "nao_lidas": todas.filter(lida=False).count(),
            "ultimo_id": todas.aggregate(ultimo=Max("id"))["ultimo"] or 0,
            "notificacoes": NotificacaoSerializer(itens, many=True).data,
        })


@extend_schema(
    tags=["Notificações"],
    summary="Marca notificações como lidas",
    description=(
        "Sem corpo (ou sem 'ids'), marca todas as notificações do usuário "
        "como lidas. Com {\"ids\": [...]}, marca apenas as informadas."
    ),
    request=MarcarLidasSerializer,
    responses={200: OpenApiResponse(description="Quantidade marcada.")},
)
class NotificacaoMarcarLidasView(APIView):
    def post(self, request):
        serializer = MarcarLidasSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        queryset = Notificacao.objects.filter(
            destinatario=request.user,
            lida=False,
        )

        ids = serializer.validated_data.get("ids")
        if ids is not None:
            queryset = queryset.filter(id__in=ids)

        return Response({"marcadas": queryset.update(lida=True)})
