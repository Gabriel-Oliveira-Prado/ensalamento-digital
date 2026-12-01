from django.test import TestCase
from drf_spectacular.generators import SchemaGenerator
from rest_framework.test import APIClient

from contas.models import Usuario
from .models import Curso, Possui, Recurso, Sala, SalaCurso


class SalaCadastroRespostaTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.usuario = Usuario.objects.create_user(
            email="coordenacao-salas@example.test",
            nome="Coordenação de teste",
            password="TesteSalas@2026!",
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )
        cls.curso = Curso.objects.create(
            nome="Sistemas de Informação", sigla="SI", area="Tecnologia"
        )
        cls.recurso = Recurso.objects.create(nome="Projetor")
        cls.sala = Sala.objects.create(
            nome="Sala 20", tipo="Sala de aula", andar="Térreo", capacidade=40, bloco="A"
        )
        SalaCurso.objects.create(sala=cls.sala, curso=cls.curso)
        Possui.objects.create(sala=cls.sala, recurso=cls.recurso)

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(self.usuario)

    def assert_relacoes_expandidas(self, sala):
        self.assertEqual(
            sala["recursos"], [{"id": self.recurso.pk, "nome": "Projetor"}]
        )
        self.assertEqual(sala["cursos"], [{
            "id": self.curso.pk,
            "nome": "Sistemas de Informação",
            "sigla": "SI",
            "area": "Tecnologia",
        }])

    def test_listagem_retorna_objetos_sem_consultas_por_sala(self):
        outra_sala = Sala.objects.create(
            nome="Sala 21", tipo="Sala de aula", andar="Térreo", capacidade=40
        )
        Possui.objects.create(sala=outra_sala, recurso=self.recurso)
        SalaCurso.objects.create(sala=outra_sala, curso=self.curso)
        with self.assertNumQueries(3):
            response = self.client.get("/api/ensalamento/salas/")
        self.assertEqual(response.status_code, 200)
        for sala in response.data:
            self.assert_relacoes_expandidas(sala)

    def test_criacao_recebe_ids_e_retorna_objetos(self):
        response = self.client.post("/api/ensalamento/salas/", {
            "nome": "Sala 22",
            "tipo": "Sala de aula",
            "andar": "Térreo",
            "capacidade": 35,
            "cursos": [self.curso.pk],
            "recursos": [self.recurso.pk],
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assert_relacoes_expandidas(response.data)
        self.assertTrue(
            Possui.objects.filter(sala_id=response.data["id"], recurso=self.recurso).exists()
        )
        self.assertTrue(
            SalaCurso.objects.filter(sala_id=response.data["id"], curso=self.curso).exists()
        )

    def test_sala_sem_relacoes_retorna_listas_vazias(self):
        response = self.client.post("/api/ensalamento/salas/", {
            "nome": "Sala vazia",
            "tipo": "Sala de aula",
            "andar": "Térreo",
            "capacidade": 30,
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["cursos"], [])
        self.assertEqual(response.data["recursos"], [])

    def test_endpoint_de_detalhe_retorna_o_mesmo_contrato_da_listagem(self):
        response = self.client.get(f"/api/ensalamento/salas/{self.sala.pk}/")
        self.assertEqual(response.status_code, 200)
        self.assert_relacoes_expandidas(response.data)

    def test_salas_livres_exclui_salas_inativas(self):
        sala_inativa = Sala.objects.create(
            nome="Sala inativa",
            tipo="Sala de aula",
            andar="Térreo",
            capacidade=30,
            ativa=False,
        )

        response = self.client.get(
            "/api/ensalamento/salas-livres/",
            {
                "data": "2026-09-07",
                "hora_inicio": "08:00",
                "hora_fim": "09:00",
            },
        )

        self.assertEqual(response.status_code, 200, response.data)
        sala_ids = [sala["id"] for sala in response.data["salas"]]
        self.assertIn(self.sala.pk, sala_ids)
        self.assertNotIn(sala_inativa.pk, sala_ids)

    def test_swagger_diferencia_entrada_por_ids_e_resposta_por_objetos(self):
        schema = SchemaGenerator().get_schema(request=None, public=True)
        post = schema["paths"]["/api/ensalamento/salas/"]["post"]

        def component(reference):
            return schema["components"]["schemas"][reference["$ref"].rsplit("/", 1)[-1]]

        entrada = component(post["requestBody"]["content"]["application/json"]["schema"])
        resposta = component(post["responses"]["201"]["content"]["application/json"]["schema"])
        self.assertEqual(entrada["properties"]["recursos"]["items"]["type"], "integer")
        recurso = component(resposta["properties"]["recursos"]["items"])
        self.assertEqual(set(recurso["properties"]), {"id", "nome"})
