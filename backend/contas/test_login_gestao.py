from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from drf_spectacular.generators import SchemaGenerator
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from .models import Usuario


class LoginGestaoTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.password = "SomenteTeste@2026!"
        cls.usuarios = {
            tipo: Usuario.objects.create_user(
                email=f"{tipo.lower()}@gestao.example.test",
                password=cls.password,
                nome=tipo,
                tipo=tipo,
            )
            for tipo in Usuario.TipoUsuario.values
        }

    def setUp(self):
        self.client = APIClient()
        self.url = reverse("token_obtain_pair_gestao")

    def login(self, perfil, **dados):
        payload = {"email": self.usuarios[perfil].email, "password": self.password}
        payload.update(dados)
        return self.client.post(self.url, payload, format="json")

    def test_gestores_recebem_tokens_validos_e_podem_renovar(self):
        for tipo in (Usuario.TipoUsuario.ADMINISTRADOR, Usuario.TipoUsuario.COORDENADOR):
            with self.subTest(tipo=tipo):
                response = self.login(tipo)
                self.assertEqual(response.status_code, 200, response.data)
                self.assertEqual(set(response.data), {"access", "refresh"})
                token = AccessToken(response.data["access"])
                self.assertEqual(int(token["user_id"]), self.usuarios[tipo].pk)
                perfil = self.client.get(
                    "/api/usuarios/me/",
                    HTTP_AUTHORIZATION=f"Bearer {response.data['access']}",
                )
                self.assertEqual(perfil.status_code, 200, perfil.data)
                self.assertEqual(perfil.data["tipo"], tipo)
                renovacao = self.client.post(
                    reverse("token_refresh"), {"refresh": response.data["refresh"]}, format="json"
                )
                self.assertEqual(renovacao.status_code, 200, renovacao.data)

    def test_professor_recebe_401_sem_gerar_tokens(self):
        with patch("rest_framework_simplejwt.tokens.RefreshToken.for_user") as emitir_token:
            response = self.login(Usuario.TipoUsuario.PROFESSOR)
        self.assertEqual(response.status_code, 401, response.data)
        self.assertEqual(response.data["erro"], "perfil_nao_autorizado")
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        self.assertIn("WWW-Authenticate", response)
        emitir_token.assert_not_called()

    def test_credenciais_invalidas_recebem_401_em_qualquer_perfil(self):
        for tipo in Usuario.TipoUsuario.values:
            with self.subTest(tipo=tipo):
                response = self.login(tipo, password="incorreta")
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.data["erro"], "credenciais_invalidas")
        response = self.login(
            Usuario.TipoUsuario.COORDENADOR, email="inexistente@gestao.example.test"
        )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.data["erro"], "credenciais_invalidas")

    def test_perfil_enviado_no_corpo_nao_libera_professor(self):
        response = self.login(
            Usuario.TipoUsuario.PROFESSOR, tipo=Usuario.TipoUsuario.ADMINISTRADOR,
            is_superuser=True,
        )
        self.assertEqual(response.status_code, 401)

    def test_campos_obrigatorios_recebem_400(self):
        response = self.client.post(self.url, {}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_login_geral_continua_aceitando_professor(self):
        response = self.client.post(
            reverse("token_obtain_pair"),
            {"email": self.usuarios[Usuario.TipoUsuario.PROFESSOR].email, "password": self.password},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn("access", response.data)

    def test_swagger_documenta_entrada_tokens_e_401(self):
        schema = SchemaGenerator().get_schema(request=None, public=True)
        operation = schema["paths"][self.url]["post"]
        self.assertTrue({"200", "401"} <= operation["responses"].keys())
        self.assertTrue(all(not requirement for requirement in operation.get("security", [])))
        ref = operation["requestBody"]["content"]["application/json"]["schema"]["$ref"]
        request = schema["components"]["schemas"][ref.rsplit("/", 1)[1]]
        self.assertEqual(set(request["required"]), {"email", "password"})
