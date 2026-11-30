
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from .auth_jwt_serializers import (
    LoginTokenObtainPairSerializer,
    RenovarTokenSerializer,
)


class LoginTokenObtainPairView(TokenObtainPairView):
    serializer_class = LoginTokenObtainPairSerializer


class RenovarTokenView(TokenRefreshView):
    serializer_class = RenovarTokenSerializer
