import os

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from contas.models import Usuario
from ensalamento.models import Coordenador, Professor


class Command(BaseCommand):
    help = "Cria contas de professor e coordenação para desenvolvimento/homologação."

    def add_arguments(self, parser):
        parser.add_argument(
            "--professor-id",
            type=int,
            help="Vincula a conta a um professor existente, sem trocar seu nome.",
        )
        parser.add_argument(
            "--redefinir-senhas",
            action="store_true",
            help="Redefine explicitamente as senhas das contas de teste existentes.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        contas = [
            (
                "PROFESSOR",
                "professor.demo@example.test",
                "IntegracaoProf@2026!",
                "Professor de Teste",
            ),
            (
                "COORDENADOR",
                "coordenacao.demo@example.test",
                "IntegracaoCoord@2026!",
                "Coordenação de Teste",
            ),
        ]
        criados = []
        for tipo, email_padrao, senha_padrao, nome in contas:
            email = os.environ.get(f"TEST_{tipo}_EMAIL", email_padrao)
            senha = os.environ.get(f"TEST_{tipo}_PASSWORD", senha_padrao)
            usuario = (
                Usuario.objects.select_for_update().filter(email__iexact=email).first()
            )
            novo = usuario is None
            if novo:
                usuario = Usuario(email=email, tipo=tipo, nome=nome)
            elif (
                usuario.tipo != tipo
                or not usuario.is_active
                or usuario.is_staff
                or usuario.is_superuser
            ):
                raise CommandError(
                    f"O e-mail {email} pertence a uma conta incompatível. Nenhuma conta foi alterada."
                )
            if novo or options["redefinir_senhas"]:
                try:
                    validate_password(senha, user=usuario)
                    usuario.full_clean(exclude=["password"])
                except ValidationError as exc:
                    raise CommandError(
                        "Dados inválidos da conta de teste: " + "; ".join(exc.messages)
                    ) from exc
                usuario.set_password(senha)
                usuario.save()
            if tipo == "PROFESSOR":
                perfil = (
                    Professor.objects.select_for_update()
                    .filter(usuario=usuario)
                    .first()
                )
                if options["professor_id"] is not None:
                    alvo = (
                        Professor.objects.select_for_update()
                        .filter(pk=options["professor_id"])
                        .first()
                    )
                    if (
                        alvo is None
                        or alvo.usuario_id not in (None, usuario.pk)
                        or (perfil and perfil.pk != alvo.pk)
                    ):
                        raise CommandError(
                            "O professor indicado não existe ou já tem outro vínculo. Nenhuma conta foi alterada."
                        )
                    alvo.usuario = usuario
                    alvo.save(update_fields=["usuario"])
                    perfil = alvo
                if perfil is None:
                    perfil = Professor.objects.create(nome=nome, usuario=usuario)
            else:
                perfil, _ = Coordenador.objects.get_or_create(
                    usuario=usuario, defaults={"nome": nome}
                )
            criados.append(
                f"{tipo}: {usuario.email} | usuario_id={usuario.pk} | perfil_id={perfil.pk} | "
                + ("criado" if novo else "existente")
            )
        for linha in criados:
            self.stdout.write(linha)
        self.stdout.write(
            self.style.SUCCESS(
                "Contas disponíveis. Consulte as credenciais de desenvolvimento no README; senhas existentes são mantidas sem --redefinir-senhas."
            )
        )
