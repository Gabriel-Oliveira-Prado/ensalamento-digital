from rest_framework.permissions import BasePermission

from .models import Usuario


class PodeCadastrarUsuario(BasePermission):
    message = "Você não tem permissão para cadastrar usuários."

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated
            and request.user.tipo in [
                Usuario.TipoUsuario.ADMINISTRADOR,
                Usuario.TipoUsuario.COORDENADOR,
            ]
        )

class PodeVisualizarUsuario(BasePermission):
    message = "Você não tem permissão para visualizar usuários."

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated
            and request.user.tipo in [
                Usuario.TipoUsuario.ADMINISTRADOR,
                Usuario.TipoUsuario.COORDENADOR,
            ]
        )

    def has_object_permission(self, request, view, obj):
        return (
            request.user.tipo == Usuario.TipoUsuario.ADMINISTRADOR
            or obj.tipo != Usuario.TipoUsuario.ADMINISTRADOR
        )
