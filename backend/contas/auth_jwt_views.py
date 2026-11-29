
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from rest_framework import serializers
from drf_spectacular.utils import (
    extend_schema,
    OpenApiResponse,
    inline_serializer,
)

from .auth_jwt_serializers import (
    LoginTokenObtainPairSerializer,
    RenovarTokenSerializer,
)


@extend_schema(
    tags=["Autenticação"],
    summary="Realiza o login do usuário",
    description="Autentica o usuário por e-mail e senha e retorna os tokens JWT.",
    request=LoginTokenObtainPairSerializer,
    responses={
        200: inline_serializer(
            name="LoginTokenResponse",
            fields={
                "access": serializers.CharField(),
                "refresh": serializers.CharField(),
            },
        ),
        400: OpenApiResponse(
            description="Dados inválidos ou campos obrigatórios ausentes."
        ),
        401: OpenApiResponse(
            description="Credenciais inválidas ou conta inativa."
        ),
    },
)
class LoginTokenObtainPairView(TokenObtainPairView):
    serializer_class = LoginTokenObtainPairSerializer


@extend_schema(
    tags=["Autenticação"],
    summary="Renova o token de acesso",
    description=(
        "Recebe um refresh token válido e retorna um novo "
        "access token com validade de 30 minutos."
    ),
    request=RenovarTokenSerializer,
    responses={
        200: inline_serializer(
            name="RenovarTokenResponse",
            fields={
                "access": serializers.CharField(),
            },
        ),
        400: OpenApiResponse(
            description="Token de renovação não informado."
        ),
        401: OpenApiResponse(
            description="Token inválido ou expirado."
        ),
    },
)
class RenovarTokenView(TokenRefreshView):
    serializer_class = RenovarTokenSerializer