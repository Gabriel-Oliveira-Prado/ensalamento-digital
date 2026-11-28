
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenRefreshSerializer,
)


class LoginTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Personaliza as mensagens de erro do login JWT.
    """

    def validate(self, attrs):
        try:
            return super().validate(attrs)

        except AuthenticationFailed:
            raise AuthenticationFailed(
                {
                    "erro": "credenciais_invalidas",
                    "detalhe": "E-mail ou senha inválidos.",
                }
            )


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
