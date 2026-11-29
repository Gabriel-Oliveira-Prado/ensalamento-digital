from django.test import SimpleTestCase, TestCase
from drf_spectacular.generators import SchemaGenerator
from drf_spectacular.validation import validate_schema
from rest_framework.test import APIClient


class ContratoOpenApiTests(SimpleTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.schema = SchemaGenerator().get_schema(request=None, public=True)

    def componente(self, schema):
        return self.schema["components"]["schemas"][schema["$ref"].rsplit("/", 1)[1]]

    def resposta(self, rota, metodo="post", status="200"):
        return self.componente(
            self.schema["paths"][rota][metodo]["responses"][status]["content"][
                "application/json"
            ]["schema"]
        )

    def test_schema_e_valido_e_login_documenta_tokens(self):
        validate_schema(self.schema)
        login = self.schema["paths"]["/api/auth/token/"]["post"]
        pedido = self.componente(
            login["requestBody"]["content"]["application/json"]["schema"]
        )
        self.assertEqual(set(pedido["required"]), {"email", "password"})
        self.assertEqual(
            set(self.resposta("/api/auth/token/")["properties"]), {"access", "refresh"}
        )
        self.assertEqual(
            set(self.resposta("/api/auth/token/refresh/")["properties"]), {"access"}
        )

    def test_troca_e_atualizacao_documentam_resposta_real(self):
        troca = self.resposta("/api/ensalamento/alocacoes/{id}/trocar/")
        self.assertEqual(set(troca["properties"]), {"alocacao", "historico"})
        for metodo in ["put", "patch"]:
            respostas = self.schema["paths"]["/api/ensalamento/alocacoes/{id}/"][
                metodo
            ]["responses"]
            self.assertTrue({"200", "400", "409"}.issubset(respostas))
        alocacao = self.schema["components"]["schemas"]["Alocacao"]
        self.assertIn("semestre", alocacao["required"])
        self.assertTrue(alocacao["properties"]["sala"]["nullable"])
        self.assertTrue(alocacao["properties"]["turma"]["nullable"])

    def test_filtros_e_autorizacao_estao_documentados(self):
        painel = self.schema["paths"]["/api/ensalamento/painel/"]["get"]
        self.assertTrue(all(not requisito for requisito in painel.get("security", [])))
        self.assertTrue(
            any(
                p["name"] == "data" and p["schema"].get("format") == "date"
                for p in painel["parameters"]
            )
        )
        historico = self.schema["paths"]["/api/ensalamento/historico/"]["get"]
        self.assertTrue(any(p["name"] == "alocacao" for p in historico["parameters"]))
        self.assertIn({"jwtAuth": []}, historico["security"])


class DocumentacaoPublicaTests(TestCase):
    def test_schema_swagger_e_redoc_abrem_sem_login(self):
        client = APIClient()
        for rota in ["/api/schema/?format=json", "/api/docs/", "/api/redoc/"]:
            response = client.get(rota)
            self.assertEqual(response.status_code, 200, rota)
