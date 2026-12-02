from django.contrib import admin
from django.urls import path, include
from contas.auth_jwt_views import (
    LoginGestaoTokenObtainPairView,
    LoginTokenObtainPairView,
    RenovarTokenView,
)

from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

urlpatterns = [
    path("admin/", admin.site.urls),
    path( "api/auth/token/", LoginTokenObtainPairView.as_view(), name="token_obtain_pair",),
    path(
        "api/auth/gestao/token/",
        LoginGestaoTokenObtainPairView.as_view(),
        name="token_obtain_pair_gestao",
    ),
    path("api/auth/token/refresh/", RenovarTokenView.as_view(), name="token_refresh",),
    path("api/usuarios/", include("contas.urls")),
    path("api/ensalamento/", include("ensalamento.urls")),
    path("api/schema/", SpectacularAPIView.as_view(),name="schema",),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui",),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc",),
]
