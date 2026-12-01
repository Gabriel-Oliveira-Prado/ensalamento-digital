from django.urls import path

from .web_push_views import InscricaoWebPushView

from .sprint4_views import (
    SolicitacaoTrocaListCreateView,
    SolicitacaoTrocaDecisaoView,
)

from .views import (
    CursoListCreateView,
    CursoDetailView,
    SalaCursoListCreateView,
    SalaCursoDetailView,
    AlocacaoDetailView,
    AlocacaoListCreateView,
    AlocacaoTrocaView,
    CoordenadorDetailView,
    CoordenadorListCreateView,
    DisciplinaDetailView,
    DisciplinaListCreateView,
    DispositivoView,
    HistoricoListView,
    HorarioDetailView,
    HorarioListCreateView,
    MinhasAulasDiaView,
    MinhasAulasSemanaView,
    NecessitaDeDetailView,
    NecessitaDeListCreateView,
    NotificacaoListView,
    NotificacaoLidaView,
    PainelView,
    PossuiDetailView,
    PossuiListCreateView,
    ProfessorDetailView,
    ProfessorListCreateView,
    RecursoDetailView,
    RecursoListCreateView,
    SalaDetailView,
    SalaListCreateView,
    SalasLivresView,
    SemestreDetailView,
    SemestreListCreateView,
    TurmaDetailView,
    TurmaListCreateView,
)


urlpatterns = [
    path("web-push/inscricoes/", InscricaoWebPushView.as_view(), name="web-push-inscricao"),
    path(
        "sala-cursos/", SalaCursoListCreateView.as_view(), name="sala-curso-list-create"
    ),
    path(
        "sala-cursos/<int:sala_id>/<int:curso_id>/",
        SalaCursoDetailView.as_view(),
        name="sala-curso-detail",
    ),
    path(
        "cursos/",
        CursoListCreateView.as_view(),
        name="curso-list-create",
    ),
    path(
        "cursos/<int:pk>/",
        CursoDetailView.as_view(),
        name="curso-detail",
    ),
    # Recursos
    path(
        "recursos/",
        RecursoListCreateView.as_view(),
        name="recurso-list-create",
    ),
    path(
        "recursos/<int:pk>/",
        RecursoDetailView.as_view(),
        name="recurso-detail",
    ),
    # Salas
    path(
        "salas/",
        SalaListCreateView.as_view(),
        name="sala-list-create",
    ),
    path(
        "salas/<int:pk>/",
        SalaDetailView.as_view(),
        name="sala-detail",
    ),

    path(
        "salas-livres/",
        SalasLivresView.as_view(),
        name="salas-livres",
    ),

    # Disciplinas
    path(
        "disciplinas/",
        DisciplinaListCreateView.as_view(),
        name="disciplina-list-create",
    ),
    path(
        "disciplinas/<int:pk>/",
        DisciplinaDetailView.as_view(),
        name="disciplina-detail",
    ),
    # Semestres
    path(
        "semestres/",
        SemestreListCreateView.as_view(),
        name="semestre-list-create",
    ),
    path(
        "semestres/<int:pk>/",
        SemestreDetailView.as_view(),
        name="semestre-detail",
    ),
    # Turmas
    path(
        "turmas/",
        TurmaListCreateView.as_view(),
        name="turma-list-create",
    ),
    path(
        "turmas/<int:pk>/",
        TurmaDetailView.as_view(),
        name="turma-detail",
    ),
    # Horários
    path(
        "horarios/",
        HorarioListCreateView.as_view(),
        name="horario-list-create",
    ),
    path(
        "horarios/<int:pk>/",
        HorarioDetailView.as_view(),
        name="horario-detail",
    ),
    # Relacionamento sala/recurso
    path(
        "possui/",
        PossuiListCreateView.as_view(),
        name="possui-list-create",
    ),
    path(
        "possui/<int:sala_id>/<int:recurso_id>/",
        PossuiDetailView.as_view(),
        name="possui-detail",
    ),
    # Relacionamento disciplina/recurso
    path(
        "necessita-de/",
        NecessitaDeListCreateView.as_view(),
        name="necessita-de-list-create",
    ),
    path(
        "necessita-de/<int:disciplina_id>/<int:recurso_id>/",
        NecessitaDeDetailView.as_view(),
        name="necessita-de-detail",
    ),
    # Alocações
    path(
        "alocacoes/",
        AlocacaoListCreateView.as_view(),
        name="alocacao-list-create",
    ),
    path(
        "alocacoes/<int:pk>/",
        AlocacaoDetailView.as_view(),
        name="alocacao-detail",
    ),
    path(
        "alocacoes/<int:pk>/trocar/",
        AlocacaoTrocaView.as_view(),
        name="alocacao-trocar",
    ),
    # Solicitações de troca (Sprint 4)
    path(
        "solicitacoes-troca/",
        SolicitacaoTrocaListCreateView.as_view(),
        name="solicitacao-troca-list-create",
    ),
    path(
        "solicitacoes-troca/<int:pk>/decisao/",
        SolicitacaoTrocaDecisaoView.as_view(),
        name="solicitacao-troca-decisao",
    ),
    # Histórico
    path(
        "historico/",
        HistoricoListView.as_view(),
        name="historico-list",
    ),
    # Professores
    path(
        "professores/",
        ProfessorListCreateView.as_view(),
        name="professor-list-create",
    ),
    path(
        "professores/<int:pk>/",
        ProfessorDetailView.as_view(),
        name="professor-detail",
    ),
    # Consultas do professor
    path(
        "professores/minhas-aulas/dia/",
        MinhasAulasDiaView.as_view(),
        name="professor-aulas-dia",
    ),
    path(
        "professores/minhas-aulas/semana/",
        MinhasAulasSemanaView.as_view(),
        name="professor-aulas-semana",
    ),
    # Coordenadores
    path(
        "coordenadores/",
        CoordenadorListCreateView.as_view(),
        name="coordenador-list-create",
    ),
    path(
        "coordenadores/<int:pk>/",
        CoordenadorDetailView.as_view(),
        name="coordenador-detail",
    ),
    # Painel público
    path(
        "painel/",
        PainelView.as_view(),
        name="painel",
    ),
        # Dispositivos e notificações
    path(
        "dispositivos/",
        DispositivoView.as_view(),
        name="dispositivo",
    ),
    path(
        "notificacoes/",
        NotificacaoListView.as_view(),
        name="notificacao-list",
    ),

    path(
        "notificacoes/<int:pk>/lida/",
        NotificacaoLidaView.as_view(),
        name="notificacao-lida",
    ),

]