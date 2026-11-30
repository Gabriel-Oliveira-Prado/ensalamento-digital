
from datetime import date, timedelta

from contas.models import Usuario
from contas.schema import ErroApiSerializer
from config.exceptions import map_allocation_integrity_errors

from django.db import transaction
from django.db.models import Q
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
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Alocacao,
    Coordenador,
    Curso,
    Disciplina,
    Dispositivo,
    Historico,
    Horario,
    NecessitaDe,
    Notificacao,
    Possui,
    Professor,
    Recurso,
    Sala,
    SalaCurso,
    Semestre,
    Turma,
)

from .permissions import (
    PodeConsultarGerenciarRecursos,
    PodeConsultarGerenciarSalas,
    PodeConsultarGerenciarCadastros,
    PodeConsultarPropriasAulas,
)

from .serializers import (
    CursoSerializer,
    DisciplinaSerializer,
    HorarioSerializer,
    NecessitaDeSerializer,
    PossuiSerializer,
    ProfessorSerializer,
    CoordenadorSerializer,
    RecursoSerializer,
    SalaSerializer,
    SalaCadastroRespostaSerializer,
    SemestreSerializer,
    TurmaSerializer,
    AlocacaoSerializer,
    HistoricoSerializer,
    TrocaAlocacaoSerializer,
    PainelSerializer,
    MinhasAulasSerializer,
    ErroConflitoSerializer,
    DispositivoSerializer,
    NotificacaoSerializer,
    SalaCursoSerializer,
    TrocaRespostaSerializer,
    ErroDataPainelSerializer,
    DispositivoRegistroSerializer,
    SalasLivresResponseSerializer,
    NotificacaoLidaResponseSerializer,
)

from .services.firebase import enviar_notificacao_push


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

    def get_object(self):
        return get_object_or_404(
            self.filter_queryset(self.get_queryset()),
            sala_id=self.kwargs["sala_id"],
            curso_id=self.kwargs["curso_id"],
        )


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
@extend_schema_view(
    post=extend_schema(
        request=SalaSerializer,
        responses={201: SalaCadastroRespostaSerializer},
    ),
)
class SalaListCreateView(generics.ListCreateAPIView):
    queryset = Sala.objects.prefetch_related("cursos", "recursos").order_by("nome")
    serializer_class = SalaCadastroRespostaSerializer
    permission_classes = [PodeConsultarGerenciarSalas]

    def create(self, request, *args, **kwargs):
        entrada = SalaSerializer(data=request.data, context=self.get_serializer_context())
        entrada.is_valid(raise_exception=True)
        self.perform_create(entrada)
        resposta = self.get_serializer(entrada.instance)
        return Response(
            resposta.data,
            status=status.HTTP_201_CREATED,
            headers=self.get_success_headers(resposta.data),
        )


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
        "curso__nome",
        "periodo",
        "turno",
        "grupo",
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

    def get_object(self):
        return get_object_or_404(
            self.filter_queryset(self.get_queryset()),
            sala_id=self.kwargs["sala_id"],
            recurso_id=self.kwargs["recurso_id"],
        )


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

    def get_object(self):
        return get_object_or_404(
            self.filter_queryset(self.get_queryset()),
            disciplina_id=self.kwargs["disciplina_id"],
            recurso_id=self.kwargs["recurso_id"],
        )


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
    serializer_class = AlocacaoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]

    def get_queryset(self):
        queryset = Alocacao.objects.select_related(
            "horario",
            "professor",
            "sala",
            "turma",
            "disciplina",
            "semestre",
            "coordenador",
        )
        if self.request.user.tipo == Usuario.TipoUsuario.PROFESSOR:
            queryset = queryset.filter(professor__usuario=self.request.user)
        return queryset

    def perform_create(self, serializer):
        with map_allocation_integrity_errors(), transaction.atomic():
            serializer.save()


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
    serializer_class = AlocacaoSerializer
    permission_classes = [PodeConsultarGerenciarCadastros]

    def get_queryset(self):
        queryset = Alocacao.objects.select_related(
            "horario",
            "professor",
            "sala",
            "turma",
            "disciplina",
            "semestre",
            "coordenador",
        )
        if self.request.user.tipo == Usuario.TipoUsuario.PROFESSOR:
            queryset = queryset.filter(professor__usuario=self.request.user)
        return queryset

    def perform_update(self, serializer):
        with map_allocation_integrity_errors(), transaction.atomic():
            serializer.save()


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
            response=ErroApiSerializer,
            description="Alocação não encontrada.",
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
        with map_allocation_integrity_errors(), transaction.atomic():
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
            antes = {
                "alocacao_id": alocacao.pk,
                "sala_id": alocacao.sala_id,
                "sala": alocacao.sala.nome if alocacao.sala_id else None,
                "horario_id": alocacao.horario_id,
                "dia_semana": alocacao.horario.dia_semana,
                "hora_inicio": alocacao.horario.hora_inicio.isoformat(),
                "hora_fim": alocacao.horario.hora_fim.isoformat(),
            }

            alocacao.sala = dados.get("sala", alocacao.sala)
            alocacao.horario = dados.get("horario", alocacao.horario)
            alocacao.save(update_fields=["sala", "horario"])

            depois = {
                "alocacao_id": alocacao.pk,
                "sala_id": alocacao.sala_id,
                "sala": alocacao.sala.nome if alocacao.sala_id else None,
                "horario_id": alocacao.horario_id,
                "dia_semana": alocacao.horario.dia_semana,
                "hora_inicio": alocacao.horario.hora_inicio.isoformat(),
                "hora_fim": alocacao.horario.hora_fim.isoformat(),
            }
            historico = Historico.objects.create(
                alocacao=alocacao,
                motivo=dados["motivo"],
                sala_anterior=sala_anterior,
                sala_nova=alocacao.sala,
                dados_anteriores=antes,
                dados_novos=depois,
                realizado_por=request.user,
            )

            notificacao = Notificacao.objects.create(
                destinatario=alocacao.professor.usuario,
                titulo="Alteração no ensalamento",
                mensagem=(
                    "Sua aula teve alteração de sala ou horário. "
                    "Consulte o painel para verificar os dados atualizados."
                ),
            )

        for dispositivo in alocacao.professor.usuario.dispositivos.filter(ativo=True):
            try:
                enviar_notificacao_push(
                    dispositivo.token,
                    notificacao.titulo,
                    notificacao.mensagem,
                    dados={"alocacao_id": str(alocacao.pk)},
                )
            except Exception:
                import logging

                logging.exception("Falha ao enviar notificação push.")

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
# CONSULTA DE SALAS LIVRES
# ============================================================


@extend_schema(
    tags=["Salas"],
    summary="Consulta salas disponíveis em determinado horário",
    parameters=[
        OpenApiParameter(
            name="data",
            type=OpenApiTypes.DATE,
            location=OpenApiParameter.QUERY,
            required=True,
            description="Data da consulta no formato AAAA-MM-DD.",
        ),
        OpenApiParameter(
            name="hora_inicio",
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
            required=True,
            description="Horário inicial no formato HH:MM.",
        ),
        OpenApiParameter(
            name="hora_fim",
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
            required=True,
            description="Horário final no formato HH:MM.",
        ),
        OpenApiParameter(
            name="capacidade_minima",
            type=OpenApiTypes.INT,
            location=OpenApiParameter.QUERY,
            required=False,
            description="Capacidade mínima da sala.",
        ),
        OpenApiParameter(
            name="tipo",
            type=OpenApiTypes.STR,
            location=OpenApiParameter.QUERY,
            required=False,
            description="Tipo da sala.",
        ),
    ],
    responses={
        200: SalasLivresResponseSerializer,
        400: OpenApiResponse(
            description="Parâmetros inválidos ou ausentes.",
        ),
    },
)
class SalasLivresView(APIView):
    permission_classes = [PodeConsultarGerenciarSalas]

    def get(self, request):
        data_param = request.query_params.get("data")
        hora_inicio = request.query_params.get("hora_inicio")
        hora_fim = request.query_params.get("hora_fim")

        if not data_param or not hora_inicio or not hora_fim:
            return Response(
                {"detail": "Informe data, hora_inicio e hora_fim."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            dia = date.fromisoformat(data_param)
            inicio = timezone.datetime.strptime(
                hora_inicio, "%H:%M"
            ).time()
            fim = timezone.datetime.strptime(
                hora_fim, "%H:%M"
            ).time()
        except ValueError:
            return Response(
                {
                    "detail": (
                        "Formato inválido. Use data AAAA-MM-DD "
                        "e horários HH:MM."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if inicio >= fim:
            return Response(
                {
                    "detail": (
                        "O horário final deve ser posterior ao inicial."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        salas_ocupadas = (
            Alocacao.objects.filter(
                horario__dia_semana=dia.isoweekday(),
                horario__hora_inicio__lt=fim,
                horario__hora_fim__gt=inicio,
                sala__isnull=False,
            )
            .filter(semestre_na_data(dia))
            .values_list("sala_id", flat=True)
        )

        salas_livres = Sala.objects.exclude(
            id__in=salas_ocupadas
        ).order_by("nome")

        capacidade_minima = request.query_params.get(
            "capacidade_minima"
        )
        tipo = request.query_params.get("tipo")

        if capacidade_minima is not None:
            try:
                capacidade_minima = int(capacidade_minima)

                if capacidade_minima <= 0:
                    raise ValueError

            except ValueError:
                return Response(
                    {
                        "detail": (
                            "A capacidade mínima deve ser "
                            "um número inteiro maior que zero."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            salas_livres = salas_livres.filter(
                capacidade__gte=capacidade_minima
            )

        if tipo is not None:
            tipo = tipo.strip()

            if not tipo:
                return Response(
                    {"detail": "O tipo da sala não pode ficar vazio."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            salas_livres = salas_livres.filter(
                tipo__iexact=tipo
            )

        return Response({
            "data": dia.isoformat(),
            "hora_inicio": inicio.strftime("%H:%M"),
            "hora_fim": fim.strftime("%H:%M"),
            "total_salas_livres": salas_livres.count(),
            "salas": SalaSerializer(salas_livres, many=True).data,
        })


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
# NOTIFICAÇÕES E DISPOSITIVOS
# ============================================================


@extend_schema(
    tags=["Notificações"],
    summary="Registra um dispositivo para receber notificações",
    request=DispositivoRegistroSerializer,
    responses={
        200: DispositivoSerializer,
        201: DispositivoSerializer,
        400: OpenApiResponse(
            description="Token do dispositivo obrigatório.",
        ),
    },
)
class DispositivoView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        token = request.data.get("token")

        if not token:
            return Response(
                {"erro": "Token do dispositivo é obrigatório."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        dispositivo, criado = Dispositivo.objects.update_or_create(
            token=token,
            defaults={
                "usuario": request.user,
                "ativo": True,
            },
        )

        return Response(
            DispositivoSerializer(dispositivo).data,
            status=status.HTTP_201_CREATED if criado else status.HTTP_200_OK,
        )


class NotificacaoListView(generics.ListAPIView):
    serializer_class = NotificacaoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Notificacao.objects.filter(
            destinatario=self.request.user
        )


@extend_schema(
    tags=["Notificações"],
    summary="Marca uma notificação como lida",
    responses={
        200: NotificacaoLidaResponseSerializer,
        404: OpenApiResponse(
            description="Notificação não encontrada.",
        ),
    },
)

class NotificacaoLidaView(generics.GenericAPIView):
    serializer_class = NotificacaoLidaResponseSerializer
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Notificações"],
        summary="Marca uma notificação como lida",
        request=None,
        responses={
            200: NotificacaoLidaResponseSerializer,
            404: OpenApiResponse(
                description="Notificação não encontrada.",
            ),
        },
    )
    def patch(self, request, pk):
        notificacao = get_object_or_404(
            Notificacao,
            pk=pk,
            destinatario=request.user,
        )

        notificacao.lida = True
        notificacao.save(update_fields=["lida"])

        return Response(
            {"mensagem": "Notificação marcada como lida."},
            status=status.HTTP_200_OK,
        )
