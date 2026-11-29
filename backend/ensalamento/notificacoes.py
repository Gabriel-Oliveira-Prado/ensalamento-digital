"""Criação de notificações a partir dos eventos do ensalamento.

Não existe endpoint de criação: as views de alocação chamam estas funções
no mesmo momento em que executam a ação (criar, alterar, remover, trocar).
O frontend consome o resultado via polling em GET /notificacoes/.
"""

from .models import Notificacao


def _descrever(alocacao):
    horario = alocacao.horario
    return (
        f"{alocacao.disciplina.nome} — sala {alocacao.sala.nome}, "
        f"{horario.dia:%d/%m/%Y} das {horario.hora_inicio:%H:%M} "
        f"às {horario.hora_fim:%H:%M}"
    )


def _notificar(alocacao, professor, ator, tipo, titulo):
    """Notifica o professor, exceto se ele mesmo fez a ação."""
    destinatario = professor.usuario

    if ator is not None and destinatario.pk == ator.pk:
        return None

    return Notificacao.objects.create(
        destinatario=destinatario,
        tipo=tipo,
        titulo=titulo,
        mensagem=_descrever(alocacao),
        alocacao=alocacao,
    )


def notificar_alocacao_criada(alocacao, ator=None):
    return _notificar(
        alocacao,
        alocacao.professor,
        ator,
        Notificacao.Tipo.ALOCACAO_CRIADA,
        "Nova aula alocada",
    )


def notificar_alocacao_atualizada(alocacao, ator=None, professor_anterior=None):
    """Se o professor mudou, avisa o antigo (remoção) e o novo (criação)."""
    if professor_anterior is not None and professor_anterior.pk != alocacao.professor_id:
        _notificar(
            alocacao,
            professor_anterior,
            ator,
            Notificacao.Tipo.ALOCACAO_REMOVIDA,
            "Aula removida da sua agenda",
        )
        return notificar_alocacao_criada(alocacao, ator)

    return _notificar(
        alocacao,
        alocacao.professor,
        ator,
        Notificacao.Tipo.ALOCACAO_ATUALIZADA,
        "Aula atualizada",
    )


def notificar_alocacao_removida(alocacao, ator=None):
    # Chamar ANTES de excluir a alocação, para ainda ter os dados da aula.
    return _notificar(
        alocacao,
        alocacao.professor,
        ator,
        Notificacao.Tipo.ALOCACAO_REMOVIDA,
        "Aula removida da sua agenda",
    )


def notificar_alocacao_trocada(alocacao, motivo, ator=None):
    notificacao = _notificar(
        alocacao,
        alocacao.professor,
        ator,
        Notificacao.Tipo.ALOCACAO_TROCADA,
        "Sala ou horário alterado",
    )

    if notificacao is not None:
        notificacao.mensagem = f"{_descrever(alocacao)}. Motivo: {motivo}"[:255]
        notificacao.save(update_fields=["mensagem"])

    return notificacao
