
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenRefreshSerializer,
)

from .models import Usuario


class LoginTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Personaliza as mensagens de erro do login JWT.
    """

    def validate(self, attrs):
        try:
            return super().validate(attrs)

        except AuthenticationFailed as exc:
            if isinstance(exc.detail, dict) and {"erro", "detalhe"} <= exc.detail.keys():
                raise
            raise AuthenticationFailed(
                {
                    "erro": "credenciais_invalidas",
                    "detalhe": "E-mail ou senha inválidos.",
                }
            )


class LoginGestaoTokenObtainPairSerializer(LoginTokenObtainPairSerializer):
    """Autentica a gestão e verifica o perfil antes de emitir tokens."""

    @classmethod
    def get_token(cls, user):
        if user.tipo not in {
            Usuario.TipoUsuario.ADMINISTRADOR,
            Usuario.TipoUsuario.COORDENADOR,
        }:
            raise AuthenticationFailed(
                {
                    "erro": "perfil_nao_autorizado",
                    "detalhe": "Este login é exclusivo para administradores e coordenadores.",
                }
            )
        return super().get_token(user)


class RenovarTokenSerializer(TokenRefreshSerializer):
    """
    Personaliza as mensagens de erro da renovação do token JWT.
    """

    def validate(self, attrs):
        try:
            return super().validate(attrs)

        except InvalidToken:
            raise InvalidToken(
                {
                    "erro": "token_invalido",
                    "detalhe": (
                        "O token de renovação é inválido ou expirou. "
                        "Faça login novamente."
                    ),
                }
            )
