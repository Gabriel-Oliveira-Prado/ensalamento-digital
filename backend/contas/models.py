from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models


class UsuarioManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("O usuário precisa de um e-mail.")

        nome = extra_fields.pop("nome", extra_fields.pop("first_name", ""))
        tipo = extra_fields.pop(
            "tipo",
            extra_fields.pop("tipo_conta", None),
        )
        matricula = extra_fields.pop("matricula", None)
        extra_fields.pop("last_name", None)
        if extra_fields:
            raise TypeError(
                f"Campos de usuário não suportados: {', '.join(extra_fields)}"
            )

        usuario = self.model(
            email=self.normalize_email(email),
            nome=nome,
            tipo=tipo,
            matricula=matricula,
        )
        usuario.set_password(password)
        usuario.save(using=self._db)
        return usuario

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("tipo", Usuario.TipoUsuario.ADMINISTRADOR)
        if extra_fields.get("tipo") != Usuario.TipoUsuario.ADMINISTRADOR:
            raise ValueError("Superusuário precisa ter o tipo ADMINISTRADOR.")
        return self.create_user(email, password, **extra_fields)


class Usuario(AbstractBaseUser):
    class TipoUsuario(models.TextChoices):
        PROFESSOR = "PROFESSOR", "Professor"
        COORDENADOR = "COORDENADOR", "Coordenador"
        ADMINISTRADOR = "ADMINISTRADOR", "Administrador"

    nome = models.CharField(max_length=150, blank=True, default="")
    email = models.EmailField(max_length=254, unique=True)
    matricula = models.CharField(max_length=20, unique=True, null=True, blank=True)
    password = models.CharField(max_length=255, db_column="senha")
    tipo = models.CharField(
        max_length=20,
        choices=TipoUsuario.choices,
        db_column="tipo_conta",
    )
    last_login = None

    objects = UsuarioManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    class Meta:
        db_table = "usuario"

    @property
    def first_name(self):
        return self.nome

    @first_name.setter
    def first_name(self, value):
        self.nome = value

    @property
    def last_name(self):
        return ""

    @last_name.setter
    def last_name(self, value):
        if value and not self.nome:
            self.nome = value

    @property
    def is_active(self):
        return True

    @property
    def is_staff(self):
        return self.tipo == self.TipoUsuario.ADMINISTRADOR

    @property
    def is_superuser(self):
        return self.tipo == self.TipoUsuario.ADMINISTRADOR

    def has_perm(self, perm, obj=None):
        return self.is_staff

    def has_module_perms(self, app_label):
        return self.is_staff

    def __str__(self):
        return self.email
