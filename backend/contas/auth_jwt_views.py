from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from .auth_jwt_serializers import (
    LoginTokenObtainPairSerializer,
    RenovarTokenSerializer,
)
from drf_spectacular.utils import OpenApiExample, OpenApiResponse, extend_schema
from .schema import (
    ErroApiSerializer,
    LoginCredenciaisSerializer,
    RenovarCredenciaisSerializer,
    TokenAcessoSerializer,
    TokenParSerializer,
)


@extend_schema(
    tags=["Autenticação"],
    summary="Login por e-mail e senha",
    description="Retorna access e refresh. No botão Authorize do Swagger, cole somente o access. As contas de demonstração são criadas pelo comando criar_usuarios_teste; não são criadas automaticamente ao iniciar a API.",
    request=LoginCredenciaisSerializer,
    responses={
        200: TokenParSerializer,
        401: OpenApiResponse(
            response=ErroApiSerializer,
            description="Credenciais inválidas ou conta inativa.",
        ),
    },
    examples=[
        OpenApiExample(
            "Professor de demonstração",
            value={
                "email": "professor.demo@example.test",
                "password": "IntegracaoProf@2026!",
            },
            request_only=True,
        )
    ],
)
class LoginTokenObtainPairView(TokenObtainPairView):
    serializer_class = LoginTokenObtainPairSerializer


@extend_schema(
    tags=["Autenticação"],
    summary="Renova o access token",
    description="Envie o refresh recebido no login. A resposta contém um novo access; não envie e-mail ou senha nesta rota.",
    request=RenovarCredenciaisSerializer,
    responses={
        200: TokenAcessoSerializer,
        401: OpenApiResponse(
            response=ErroApiSerializer, description="Refresh inválido ou expirado."
        ),
    },
)
class RenovarTokenView(TokenRefreshView):
    serializer_class = RenovarTokenSerializer
