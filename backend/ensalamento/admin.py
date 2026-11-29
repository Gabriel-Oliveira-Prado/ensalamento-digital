from django.contrib import admin

from .models import (
    Recurso,
    Curso,
    Sala,
    Disciplina,
    Semestre,
    Turma,
    Horario,
    Professor,
    Coordenador,
    Alocacao,
    SolicitacaoTroca,
    Historico,
)


@admin.register(Curso)
class CursoAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "sigla", "area")
    search_fields = ("nome", "sigla")


@admin.register(Recurso)
class RecursoAdmin(admin.ModelAdmin):
    list_display = ("id", "nome")
    search_fields = ("nome",)


@admin.register(Sala)
class SalaAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "tipo", "bloco", "andar", "capacidade", "ativa")
    search_fields = ("nome", "tipo", "bloco", "andar")
    list_filter = ("tipo", "ativa", "bloco")


@admin.register(Disciplina)
class DisciplinaAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "curso", "codigo", "carga_horaria")
    search_fields = ("nome", "curso__nome", "codigo")
    list_filter = ("curso",)


@admin.register(Semestre)
class SemestreAdmin(admin.ModelAdmin):
    list_display = ("id", "ano", "periodo", "data_inicio", "data_fim")
    list_filter = ("ano", "periodo")
    ordering = ("-ano", "-periodo")


@admin.register(Turma)
class TurmaAdmin(admin.ModelAdmin):
    list_display = ("id", "curso", "periodo", "turno", "grupo", "qtd_aluno")
    list_filter = ("curso", "periodo", "turno")


@admin.register(Horario)
class HorarioAdmin(admin.ModelAdmin):
    list_display = ("id", "dia_semana", "hora_inicio", "hora_fim", "turno")
    list_filter = ("dia_semana", "turno")
    ordering = ("dia_semana", "hora_inicio")


@admin.register(Professor)
class ProfessorAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "email", "usuario")
    search_fields = ("nome", "email", "usuario__email")


@admin.register(Coordenador)
class CoordenadorAdmin(admin.ModelAdmin):
    list_display = ("id", "nome", "email")
    search_fields = ("nome", "email")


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
        "data_solicitacao",
        "professor",
        "tipo_troca",
        "status",
        "motivo",
    )
    list_filter = ("status", "tipo_troca")
    search_fields = ("motivo", "professor__nome")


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
