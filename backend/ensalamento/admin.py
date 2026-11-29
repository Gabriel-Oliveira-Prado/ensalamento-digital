from django.contrib import admin

from .models import (
    Recurso,
    Sala,
    Possui,
    Disciplina,
    NecessitaDe,
    Semestre,
    Turma,
    Horario,
    Professor,
    Coordenador,
    Alocacao,
    SolicitacaoTroca,
    Historico,
    Notificacao,
    Curso,
    SalaCurso,
)


@admin.register(Curso)
class CursoAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "sigla", "area")
    search_fields = ("nome", "sigla")


@admin.register(SalaCurso)
class SalaCursoAdmin(admin.ModelAdmin):
    list_display = ("id", "sala", "curso")


@admin.register(Recurso)
class RecursoAdmin(admin.ModelAdmin):
    list_display = ("id", "nome")
    search_fields = ("nome",)


@admin.register(Sala)
class SalaAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "capacidade", "tipo", "bloco", "andar", "ativa")
    search_fields = ("nome", "tipo")
    list_filter = ("tipo",)


@admin.register(Possui)
class PossuiAdmin(admin.ModelAdmin):
    list_display = ("id", "sala", "recurso")
    search_fields = ("sala__nome", "recurso__nome")
    list_filter = ("recurso",)


@admin.register(Disciplina)
class DisciplinaAdmin(admin.ModelAdmin):
    list_display = ("id", "nome")
    search_fields = ("nome",)


@admin.register(NecessitaDe)
class NecessitaDeAdmin(admin.ModelAdmin):
    list_display = ("id", "disciplina", "recurso")
    search_fields = ("disciplina__nome", "recurso__nome")
    list_filter = ("recurso",)


@admin.register(Semestre)
class SemestreAdmin(admin.ModelAdmin):
    list_display = ("id", "ano", "periodo", "data_inicio", "data_fim")
    list_filter = ("ano", "periodo")
    ordering = ("-ano", "-periodo")


@admin.register(Turma)
class TurmaAdmin(admin.ModelAdmin):
    list_display = ("id", "curso", "periodo", "turno", "grupo", "qtd_aluno")
    list_filter = ("curso", "turno", "periodo")


@admin.register(Horario)
class HorarioAdmin(admin.ModelAdmin):
    list_display = ("id", "dia_semana", "hora_inicio", "hora_fim", "turno")
    list_filter = ("dia_semana", "turno")
    ordering = ("dia_semana", "hora_inicio")


@admin.register(Professor)
class ProfessorAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "email", "usuario")
    search_fields = ("nome", "usuario__matricula", "email")


@admin.register(Coordenador)
class CoordenadorAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "usuario")
    search_fields = ("nome", "usuario__email")


@admin.register(Alocacao)
class AlocacaoAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "horario",
        "professor",
        "sala",
        "turma",
        "disciplina",
        "coordenador",
    )
    list_filter = (
        "horario__dia_semana",
        "sala",
        "professor",
        "disciplina",
    )
    search_fields = (
        "professor__nome",
        "sala__nome",
        "disciplina__nome",
    )


@admin.register(SolicitacaoTroca)
class SolicitacaoTrocaAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "professor_solicitante",
        "tipo_troca",
        "status",
        "motivo",
    )
    list_filter = ("status", "tipo_troca")
    search_fields = ("motivo", "professor_solicitante__nome")


@admin.register(Historico)
class HistoricoAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "data_alteracao",
        "alocacao",
        "motivo",
        "solicitacao_troca",
    )
    list_filter = ("data_alteracao",)
    search_fields = ("motivo",)
    ordering = ("-data_alteracao",)


@admin.register(Notificacao)
class NotificacaoAdmin(admin.ModelAdmin):
    list_display = ("id", "destinatario", "tipo", "titulo", "lida", "criada_em")
    list_filter = ("tipo", "lida")
