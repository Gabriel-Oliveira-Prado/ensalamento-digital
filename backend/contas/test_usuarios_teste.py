import os
from datetime import date
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from contas.models import Usuario
from ensalamento.models import Coordenador, Professor


class UsuariosTesteTests(TestCase):
    def setUp(self):
        environment = patch.dict(
            os.environ,
            {
                "TEST_PROFESSOR_EMAIL": "professor.demo@example.test",
                "TEST_PROFESSOR_PASSWORD": "IntegracaoProf@2026!",
                "TEST_COORDENADOR_EMAIL": "coordenacao.demo@example.test",
                "TEST_COORDENADOR_PASSWORD": "IntegracaoCoord@2026!",
            },
        )
        environment.start()
        self.addCleanup(environment.stop)

    def criar(self, **options):
        output = StringIO()
        call_command("criar_usuarios_teste", stdout=output, **options)
        self.assertNotIn("IntegracaoProf@2026!", output.getvalue())
        self.assertNotIn("IntegracaoCoord@2026!", output.getvalue())

    def login(self, email, password):
        client = APIClient()
        response = client.post(
            "/api/auth/token/", {"email": email, "password": password}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        refresh = client.post(
            "/api/auth/token/refresh/",
            {"refresh": response.data["refresh"]},
            format="json",
        )
        self.assertEqual(refresh.status_code, 200, refresh.data)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {refresh.data['access']}")
        return client

    def test_contas_tem_perfis_login_refresh_e_permissoes(self):
        self.criar()
        professor = Professor.objects.get()
        coordenador = Coordenador.objects.get()
        self.assertEqual(professor.usuario.tipo, "PROFESSOR")
        self.assertEqual(coordenador.usuario.tipo, "COORDENADOR")
        self.assertFalse(professor.usuario.is_staff)
        self.assertFalse(coordenador.usuario.is_superuser)
        prof = self.login("professor.demo@example.test", "IntegracaoProf@2026!")
        coord = self.login("coordenacao.demo@example.test", "IntegracaoCoord@2026!")
        payload = {"nome": "Curso da Integração", "area": "Tecnologia"}
        self.assertEqual(
            prof.post("/api/ensalamento/cursos/", payload, format="json").status_code,
            403,
        )
        self.assertEqual(
            coord.post("/api/ensalamento/cursos/", payload, format="json").status_code,
            201,
        )

    def test_reexecucao_nao_duplica_nem_redefine_senha(self):
        self.criar()
        professor = Usuario.objects.get(tipo="PROFESSOR")
        professor.set_password("SenhaAlterada@2026!")
        professor.save(update_fields=["password"])
        hash_anterior = professor.password
        self.criar()
        professor.refresh_from_db()
        self.assertEqual(Usuario.objects.count(), 2)
        self.assertEqual(Professor.objects.count(), 1)
        self.assertEqual(Coordenador.objects.count(), 1)
        self.assertEqual(professor.password, hash_anterior)

    def test_redefinicao_exige_opcao_explicita(self):
        self.criar()
        professor = Usuario.objects.get(tipo="PROFESSOR")
        professor.set_password("SenhaAlterada@2026!")
        professor.save(update_fields=["password"])
        self.criar(redefinir_senhas=True)
        professor.refresh_from_db()
        self.assertTrue(professor.check_password("IntegracaoProf@2026!"))

    def test_conta_incompativel_reverte_toda_operacao(self):
        existente = Usuario.objects.create_user(
            email="coordenacao.demo@example.test", tipo="PROFESSOR"
        )
        with self.assertRaises(CommandError):
            self.criar()
        self.assertEqual(
            list(Usuario.objects.values_list("pk", flat=True)), [existente.pk]
        )
        self.assertFalse(Professor.objects.exists())
        self.assertFalse(Coordenador.objects.exists())

    def test_nao_substitui_usuario_de_outro_professor(self):
        existente = Usuario.objects.create_user(
            email="outro@example.test", tipo="PROFESSOR"
        )
        professor = Professor.objects.create(nome="Outro Professor", usuario=existente)
        with self.assertRaises(CommandError):
            self.criar(professor_id=professor.pk)
        professor.refresh_from_db()
        self.assertEqual(professor.usuario_id, existente.pk)
        self.assertEqual(Usuario.objects.count(), 1)

    @override_settings(DEBUG=True)
    def test_demo_vincula_aulas_a_conta_de_teste(self):
        call_command("carregar_demo", stdout=StringIO())
        prof = self.login("professor.demo@example.test", "IntegracaoProf@2026!")
        coord = self.login("coordenacao.demo@example.test", "IntegracaoCoord@2026!")
        self.assertEqual(len(prof.get("/api/ensalamento/alocacoes/").data), 2)
        self.assertEqual(len(coord.get("/api/ensalamento/alocacoes/").data), 18)
        with patch(
            "ensalamento.views.timezone.localdate", return_value=date(2026, 11, 30)
        ):
            self.assertEqual(
                len(prof.get("/api/ensalamento/professores/minhas-aulas/semana/").data),
                2,
            )
