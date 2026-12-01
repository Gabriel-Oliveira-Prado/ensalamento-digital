from contextlib import contextmanager

from django.db import IntegrityError, OperationalError
from django.db.models.deletion import ProtectedError
from rest_framework import status
from rest_framework.exceptions import (
    AuthenticationFailed,
    MethodNotAllowed,
    NotAuthenticated,
    NotFound,
    ParseError,
    PermissionDenied,
    Throttled,
    UnsupportedMediaType,
    ValidationError,
)
from rest_framework.views import exception_handler
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework.exceptions import APIException

# Mensagens padrão para cada tipo de erro.
MENSAGENS_ERRO = {
    status.HTTP_400_BAD_REQUEST: (
        "dados_invalidos",
        "Os dados enviados são inválidos. Verifique as informações e tente novamente.",
    ),
    status.HTTP_401_UNAUTHORIZED: (
        "autenticacao_falhou",
        "Não foi possível autenticar a solicitação. Verifique suas credenciais ou faça login novamente.",
    ),
    status.HTTP_403_FORBIDDEN: (
        "permissao_negada",
        "Você não tem permissão para realizar esta operação.",
    ),
    status.HTTP_404_NOT_FOUND: (
        "recurso_nao_encontrado",
        "O recurso solicitado não foi encontrado.",
    ),
    status.HTTP_405_METHOD_NOT_ALLOWED: (
        "metodo_nao_permitido",
        "Este método não é permitido para esta operação.",
    ),
    status.HTTP_406_NOT_ACCEPTABLE: (
        "formato_nao_aceito",
        "O formato de resposta solicitado não é aceito.",
    ),
    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE: (
        "formato_nao_suportado",
        "O formato dos dados enviados não é suportado.",
    ),
    status.HTTP_429_TOO_MANY_REQUESTS: (
        "muitas_requisicoes",
        "Muitas solicitações foram realizadas. Aguarde antes de tentar novamente.",
    ),
    status.HTTP_500_INTERNAL_SERVER_ERROR: (
        "erro_interno",
        "Ocorreu um erro interno no servidor. Tente novamente mais tarde.",
    ),
}


def custom_exception_handler(exc, context):
    """
    Centraliza e padroniza as respostas de exceções da API.

    Preserva erros específicos de negócio que já utilizam
    o formato { "erro": "...", "detalhe": "..." }.
    """

    if isinstance(exc, OperationalError) and getattr(
        exc.__cause__, "sqlstate", None
    ) in {"40P01", "40001"}:
        exc = ConflitoEnsalamento(
            "conflito_concorrencia",
            "Outra alteração ocorreu ao mesmo tempo. Atualize os dados e tente novamente.",
        )

    if isinstance(exc, ProtectedError):
        exc = ConflitoEnsalamento(
            "registro_em_uso",
            "Não é possível excluir o registro porque ele está vinculado a outros dados.",
        )

    if isinstance(exc, IntegrityError):
        nome = getattr(getattr(exc.__cause__, "diag", None), "constraint_name", None)
        conflitos = {
            "uq_sala_horario": "sala",
            "ex_sala_sobreposicao": "sala",
            "uq_prof_horario": "professor",
            "ex_professor_sobreposicao": "professor",
            "uq_turma_horario": "turma",
            "ex_turma_sobreposicao": "turma",
        }
        if nome in conflitos:
            recurso = conflitos[nome]
            exc = ConflitoEnsalamento(
                f"conflito_{recurso}",
                "A alocação conflita com outra aula no mesmo semestre.",
            )

    # Primeiro, utiliza o tratamento padrão do DRF.
    response = exception_handler(exc, context)

    # Se o DRF não reconhecer a exceção, não interfere nela.
    if response is None:
        return None

    codigo_http = response.status_code
    dados = response.data

    # Preserva respostas que já possuem o padrão do projeto.
    if isinstance(dados, dict) and {
        "erro",
        "detalhe",
    }.issubset(dados.keys()):

        def mensagem(valor):
            if isinstance(valor, list) and len(valor) == 1:
                valor = valor[0]
            return str(valor)

        resposta_padronizada = {
            "erro": mensagem(dados["erro"]),
            "detalhe": mensagem(dados["detalhe"]),
        }

        # Preserva informações adicionais, se existirem.
        for chave, valor in dados.items():
            if chave not in ("erro", "detalhe"):
                resposta_padronizada[chave] = valor

        response.data = resposta_padronizada
        return response

    # Identifica o código e a mensagem padrão.
    erro, mensagem = MENSAGENS_ERRO.get(
        codigo_http,
        (
            "erro_na_requisicao",
            "Não foi possível processar sua solicitação.",
        ),
    )

    # Mensagens específicas para exceções conhecidas.
    if isinstance(exc, NotAuthenticated):
        erro = "autenticacao_necessaria"
        mensagem = "Você precisa estar autenticado para realizar esta operação."

    elif isinstance(exc, InvalidToken):
        erro = "token_invalido"
        mensagem = "O token de renovação é inválido ou expirou. Faça login novamente."

    elif isinstance(exc, AuthenticationFailed):
        erro = "autenticacao_falhou"
        mensagem = (
            "Não foi possível autenticar. Verifique suas credenciais "
            "ou faça login novamente."
        )
    elif isinstance(exc, PermissionDenied):
        erro = "permissao_negada"
        mensagem = "Você não tem permissão para realizar esta operação."

    elif isinstance(exc, NotFound):
        erro = "recurso_nao_encontrado"
        mensagem = "O recurso solicitado não foi encontrado."

    elif isinstance(exc, MethodNotAllowed):
        erro = "metodo_nao_permitido"
        mensagem = "Este método não é permitido para esta operação."

    elif isinstance(exc, UnsupportedMediaType):
        erro = "formato_nao_suportado"
        mensagem = "O formato dos dados enviados não é suportado."

    elif isinstance(exc, Throttled):
        erro = "muitas_requisicoes"
        mensagem = (
            "Muitas solicitações foram realizadas. Aguarde antes de tentar novamente."
        )

    elif isinstance(exc, ParseError):
        erro = "dados_invalidos"
        mensagem = (
            "Não foi possível interpretar os dados enviados. "
            "Verifique o formato da requisição."
        )

    elif isinstance(exc, ValidationError):
        erro = "dados_invalidos"
        mensagem = "Um ou mais campos possuem informações inválidas."

    resposta_padronizada = {
        "erro": erro,
        "detalhe": mensagem,
    }

    # Preserva os erros individuais dos campos.
    if isinstance(dados, dict):
        campos = {chave: valor for chave, valor in dados.items() if chave != "detail"}

        if campos:
            resposta_padronizada["campos"] = campos

        # Mantém mensagens personalizadas enviadas por Views
        # que utilizam {"detail": "mensagem"}.
        elif "detail" in dados and isinstance(exc, ValidationError):
            resposta_padronizada["detalhe"] = str(dados["detail"])

    response.data = resposta_padronizada

    return response


class ConflitoEnsalamento(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "conflito_ensalamento"

    def __init__(self, erro, detalhe, **informacoes_adicionais):
        dados = {
            "erro": erro,
            "detalhe": detalhe,
            **informacoes_adicionais,
        }

        super().__init__(detail=dados, code=self.default_code)


_ALLOCATION_CONSTRAINTS = {
    "uq_sala_horario",
    "uq_turma_horario",
    "uq_prof_horario",
    "ex_alocacao_conflito_sobreposicao",
}


@contextmanager
def map_allocation_integrity_errors():
    try:
        yield
    except IntegrityError as exc:
        cause = exc.__cause__
        diagnostic = getattr(cause, "diag", None)
        constraint_name = getattr(diagnostic, "constraint_name", None)
        sqlite_conflict = (
            "UNIQUE constraint failed: alocacao." in str(exc)
        )
        if constraint_name in _ALLOCATION_CONSTRAINTS or sqlite_conflict:
            raise ConflitoEnsalamento(
                "conflito_ensalamento",
                "A alteração gera conflito com outra alocação.",
            ) from exc
        raise

