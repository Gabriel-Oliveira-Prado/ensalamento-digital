from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Usuario
from .forms import UsuarioCreationForm, UsuarioChangeForm


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    model = Usuario
    form = UsuarioChangeForm
    add_form = UsuarioCreationForm

    ordering = ("email",)
    list_display = ("email", "nome", "tipo", "is_staff", "is_active")
    search_fields = ("email", "nome", "matricula")
    list_filter = ("tipo",)
    filter_horizontal = ()

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Informações pessoais", {"fields": ("nome", "matricula", "tipo")}),
    )

    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": (
                    "email",
                    "nome",
                    "matricula",
                    "tipo",
                    "password1",
                    "password2",
                ),
            },
        ),
    )
