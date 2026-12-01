from io import StringIO

from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, override_settings
from drf_spectacular.generators import SchemaGenerator
from rest_framework.test import APIClient

from contas.models import Usuario
from .models import (
    Alocacao, Curso, Disciplina, Historico, Horario, Professor, Recurso,
)


@override_settings(DEBUG=True)
class RelacionamentosTelasTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("carregar_demo", stdout=StringIO())
        cls.coordenador = Usuario.objects.get(email="coordenacao.demo@example.test")
        cls.professor_user = Usuario.objects.get(email="professor.demo@example.test")
        cls.professor = Professor.objects.get(usuario=cls.professor_user)
        cls.outra_pessoa = Usuario.objects.create_user(
            email="outro-professor@example.test", nome="Outro professor", tipo="PROFESSOR"
        )
        cls.outro_professor = (
            Professor.objects.exclude(pk=cls.professor.pk).order_by("pk").first()
        )
        cls.outro_professor.usuario = cls.outra_pessoa
        cls.outro_professor.save(update_fields=["usuario"])
        cls.alocacao = Alocacao.objects.get(professor=cls.professor, horario__dia_semana=1)
        cls.outra_alocacao = Alocacao.objects.get(
            professor=cls.outro_professor, horario__dia_semana=1
        )
        cls.alocacao.coordenador = cls.coordenador
        cls.alocacao.save(update_fields=["coordenador"])
        cls.recurso = Recurso.objects.order_by("pk").first()

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(self.coordenador)

    def assert_sem_credenciais(self, value):
        if isinstance(value, dict):
            self.assertFalse({"password", "senha", "token", "access", "refresh"} & set(value))
            for item in value.values():
                self.assert_sem_credenciais(item)
        elif isinstance(value, list):
            for item in value:
                self.assert_sem_credenciais(item)

    def assert_alocacao_expandida(self, value):
        for field in ("horario", "professor", "sala", "turma", "disciplina", "semestre"):
            self.assertIsInstance(value[field], dict, field)
            self.assertIn("id", value[field])
        self.assertIn("nome", value["sala"])
        self.assertIn("nome", value["professor"])
        self.assertIsInstance(value["turma"]["curso"], dict)
        self.assertIsInstance(value["disciplina"]["curso"], dict)
        for recurso in value["disciplina"]["recursos"]:
            self.assertIsInstance(recurso, dict)
        self.assert_sem_credenciais(value)

    def test_alocacoes_lista_e_detalhe_sem_consulta_por_linha(self):
        with self.assertNumQueries(4):
            response = self.client.get("/api/ensalamento/alocacoes/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 18)
        for item in response.data:
            self.assert_alocacao_expandida(item)
        response = self.client.get(f"/api/ensalamento/alocacoes/{self.alocacao.pk}/")
        self.assert_alocacao_expandida(response.data)
        self.assertEqual(response.data["coordenador"]["id"], self.coordenador.pk)

    def test_criacao_por_ids_atualizacao_e_campos_nulos(self):
        horario = Horario.objects.create(
            dia_semana=6, hora_inicio="08:00", hora_fim="09:00", turno="Manhã"
        )
        payload = {
            "horario": horario.pk, "professor": self.professor.pk,
            "sala": self.alocacao.sala_id, "turma": self.alocacao.turma_id,
            "disciplina": self.alocacao.disciplina_id,
            "semestre": self.alocacao.semestre_id, "coordenador": self.coordenador.pk,
        }
        response = self.client.post("/api/ensalamento/alocacoes/", payload, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assert_alocacao_expandida(response.data)
        self.assertEqual(response.data["horario"]["id"], horario.pk)
        response = self.client.patch(
            f'/api/ensalamento/alocacoes/{response.data["id"]}/',
            {"turma": None, "coordenador": None}, format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIsNone(response.data["turma"])
        self.assertIsNone(response.data["coordenador"])
        # Remover sala ainda exige a rota auditada de troca; a regra anterior permanece.
        payload["sala"] = {"id": self.alocacao.sala_id}
        response = self.client.post("/api/ensalamento/alocacoes/", payload, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("sala", response.data["campos"])

    def test_disciplina_e_turma_recebem_curso_id_e_devolvem_objeto(self):
        curso = Curso.objects.create(nome="Outro curso", area="Tecnologia", sigla="OUT")
        disciplina = Disciplina.objects.get(pk=self.alocacao.disciplina_id)
        response = self.client.patch(
            f"/api/ensalamento/disciplinas/{disciplina.pk}/",
            {"curso": curso.pk, "recursos": [self.recurso.pk]}, format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["curso"]["id"], curso.pk)
        self.assertEqual(response.data["recursos"][0]["nome"], self.recurso.nome)
        response = self.client.patch(
            f"/api/ensalamento/turmas/{self.alocacao.turma_id}/",
            {"curso": curso.pk}, format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["curso"]["nome"], "Outro curso")

    def test_alocacao_sem_sala_turma_ou_coordenador_preserva_null(self):
        horario = Horario.objects.create(
            dia_semana=2, hora_inicio="08:00", hora_fim="09:00", turno="Manhã"
        )
        response = self.client.post("/api/ensalamento/alocacoes/", {
            "horario": horario.pk, "professor": self.professor.pk,
            "disciplina": self.alocacao.disciplina_id,
            "semestre": self.alocacao.semestre_id,
            "sala": None, "turma": None, "coordenador": None,
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        for campo in ("sala", "turma", "coordenador"):
            self.assertIsNone(response.data[campo])

    def test_sala_atualizada_nao_reutiliza_relacoes_em_cache(self):
        response = self.client.patch(
            f"/api/ensalamento/salas/{self.alocacao.sala_id}/",
            {"cursos": [], "recursos": []}, format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["cursos"], [])
        self.assertEqual(response.data["recursos"], [])

    def test_salas_livres_preserva_envelope_e_expande_recursos(self):
        with self.assertNumQueries(4):
            response = self.client.get(
                "/api/ensalamento/salas-livres/?data=2026-12-01&hora_inicio=08:00&hora_fim=09:00"
            )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["total_salas_livres"], 5)
        self.assertEqual(len(response.data["salas"]), 5)
        self.assertIsInstance(response.data["salas"][0]["recursos"][0], dict)

    def test_historico_com_autor_salas_e_alocacao_sem_vazar_outra_aula(self):
        for alocacao in (self.alocacao, self.outra_alocacao):
            Historico.objects.create(
                alocacao=alocacao, realizado_por=self.coordenador,
                sala_anterior=None, sala_nova=alocacao.sala,
                motivo="Revisão", dados_anteriores={"sala_id": None},
            )
        with self.assertNumQueries(4):
            response = self.client.get("/api/ensalamento/historico/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 2)
        for item in response.data:
            self.assert_alocacao_expandida(item["alocacao"])
            self.assertIsNone(item["sala_anterior"])
            self.assertIn("nome", item["sala_nova"])
            self.assertEqual(item["usuario"]["id"], self.coordenador.pk)
            self.assertEqual(item["realizado_por"]["id"], self.coordenador.pk)
            self.assertEqual(item["dados_anteriores"], {"sala_id": None})
            self.assert_sem_credenciais(item)
        self.client.force_authenticate(self.professor_user)
        response = self.client.get("/api/ensalamento/historico/")
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["alocacao"]["id"], self.alocacao.pk)
        response = self.client.get(
            f"/api/ensalamento/historico/?alocacao={self.outra_alocacao.pk}"
        )
        self.assertEqual(response.data, [])

    def test_professor_continua_restrito_as_proprias_alocacoes(self):
        self.client.force_authenticate(self.professor_user)
        response = self.client.get("/api/ensalamento/alocacoes/")
        self.assertEqual(len(response.data), 2)
        self.assertTrue(all(item["professor"]["id"] == self.professor.pk for item in response.data))
        response = self.client.get(f"/api/ensalamento/alocacoes/{self.outra_alocacao.pk}/")
        self.assertEqual(response.status_code, 404)

    def test_solicitacao_recebe_ids_e_retorna_aula_professor_e_sala(self):
        self.client.force_authenticate(self.professor_user)
        response = self.client.post("/api/ensalamento/solicitacoes-troca/", {
            "alocacao_origem": self.alocacao.pk,
            "sala_desejada": self.outra_alocacao.sala_id,
            "tipo_troca": "SALA", "motivo": "Exemplo de solicitação",
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assert_alocacao_expandida(response.data["alocacao_origem"])
        self.assertIsNone(response.data["alocacao_destino"])
        self.assertEqual(response.data["professor"]["id"], self.professor.pk)
        self.assertIn("nome", response.data["sala_desejada"])
        self.assert_sem_credenciais(response.data)
        response = self.client.get("/api/ensalamento/solicitacoes-troca/")
        self.assertEqual(len(response.data), 1)
        self.assertIsInstance(response.data[0]["alocacao_origem"], dict)

    def test_painel_publico_preserva_textos_consumidos_pela_tv(self):
        self.client.force_authenticate(None)
        response = self.client.get("/api/ensalamento/painel/?data=2026-11-30")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["aulas"])
        for item in response.data["aulas"]:
            for campo in ("professor", "disciplina", "sala", "turma"):
                self.assertIsInstance(item[campo], str)

    def test_lista_solicitacoes_com_destinos_nao_faz_consultas_por_linha(self):
        for usuario, origem, destino in (
            (self.professor_user, self.alocacao, self.outra_alocacao),
            (self.outra_pessoa, self.outra_alocacao, self.alocacao),
        ):
            self.client.force_authenticate(usuario)
            response = self.client.post("/api/ensalamento/solicitacoes-troca/", {
                "alocacao_origem": origem.pk, "alocacao_destino": destino.pk,
                "tipo_troca": "SALA", "motivo": "Revisão das salas",
            }, format="json")
            self.assertEqual(response.status_code, 201, response.data)
        self.client.force_authenticate(self.coordenador)
        with self.assertNumQueries(7):
            response = self.client.get("/api/ensalamento/solicitacoes-troca/")
        self.assertEqual(len(response.data), 2)
        for item in response.data:
            self.assert_alocacao_expandida(item["alocacao_destino"])


class RelacionamentosSwaggerTests(SimpleTestCase):
    def test_entradas_sao_ids_e_respostas_sao_objetos_nos_endpoints_prioritarios(self):
        schema = SchemaGenerator().get_schema(request=None, public=True)
        componentes = schema["components"]["schemas"]

        def componente(ref):
            return componentes[ref["$ref"].rsplit("/", 1)[1]]

        for rota, campos in {
            "salas": ["recursos", "cursos"],
            "disciplinas": ["curso", "recursos"],
            "turmas": ["curso"],
            "alocacoes": ["horario", "professor", "sala", "turma", "disciplina", "semestre", "coordenador"],
            "solicitacoes-troca": ["alocacao_origem", "alocacao_destino", "sala_desejada"],
        }.items():
            with self.subTest(rota=rota):
                post = schema["paths"][f"/api/ensalamento/{rota}/"]["post"]
                entrada = componente(post["requestBody"]["content"]["application/json"]["schema"])
                saida = componente(post["responses"]["201"]["content"]["application/json"]["schema"])
                for campo in campos:
                    escrita = entrada["properties"][campo]
                    leitura = saida["properties"][campo]
                    if escrita.get("type") == "array":
                        escrita, leitura = escrita["items"], leitura["items"]
                    self.assertEqual(escrita["type"], "integer", campo)
                    self.assertNotEqual(leitura.get("type"), "integer", campo)
