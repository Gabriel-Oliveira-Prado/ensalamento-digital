from concurrent.futures import ThreadPoolExecutor
from datetime import date
from io import StringIO
from threading import Barrier
from unittest import skipUnless

from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import IntegrityError, connection, connections, transaction
from django.test import TestCase, TransactionTestCase, override_settings
from rest_framework.test import APIClient

from contas.models import Usuario
from .models import (
    Alocacao,
    Curso,
    Disciplina,
    Historico,
    Horario,
    Professor,
    Sala,
    Semestre,
    Turma,
)


class DadosSchema:
    def setUp(self):
        super().setUp()
        self.admin = Usuario.objects.create_user(
            email="admin@example.test", tipo="ADMINISTRADOR"
        )
        self.user = Usuario.objects.create_user(
            email="prof@example.test", tipo="PROFESSOR"
        )
        self.prof = Professor.objects.create(nome="Professor Um", usuario=self.user)
        self.outro = Professor.objects.create(nome="Professor Dois")
        self.curso = Curso.objects.create(
            nome="Curso Teste", sigla="CT", area="Tecnologia"
        )
        self.disciplina = Disciplina.objects.create(nome="Disciplina", curso=self.curso)
        self.semestre = Semestre.objects.create(ano=2026, periodo=2)
        self.semestre2 = Semestre.objects.create(ano=2027, periodo=1)
        self.turma = Turma.objects.create(curso=self.curso, periodo=2, turno="Manhã")
        self.turma2 = Turma.objects.create(
            curso=self.curso, periodo=2, turno="Manhã", grupo=2
        )
        self.sala = Sala.objects.create(
            nome="A101", tipo="Sala de aula", andar="Térreo", capacidade=30
        )
        self.sala2 = Sala.objects.create(
            nome="A102", tipo="Sala de aula", andar="Térreo", capacidade=30
        )
        self.horario = Horario.objects.create(
            dia_semana=1, hora_inicio="08:00", hora_fim="10:00", turno="Manhã"
        )
        self.parcial = Horario.objects.create(
            dia_semana=1, hora_inicio="09:00", hora_fim="11:00", turno="Manhã"
        )
        self.dados = dict(
            professor=self.prof,
            disciplina=self.disciplina,
            turma=self.turma,
            sala=self.sala,
            horario=self.horario,
            semestre=self.semestre,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.admin)

    def payload(self, **mudancas):
        return {
            key: value.pk if value is not None else None
            for key, value in {**self.dados, **mudancas}.items()
        }


class SchemaApiTests(DadosSchema, TestCase):
    def test_curso_crud_e_permissao(self):
        url = "/api/ensalamento/cursos/"
        response = self.client.post(
            url, {"nome": "Novo Curso", "sigla": "NC", "area": "Humanas"}, format="json"
        )
        self.assertEqual(response.status_code, 201, response.data)
        detail = f"{url}{response.data['id']}/"
        self.assertEqual(
            self.client.patch(detail, {"area": "Saúde"}, format="json").status_code, 200
        )
        self.assertEqual(self.client.delete(detail).status_code, 204)
        self.client.force_authenticate(self.user)
        self.assertEqual(
            self.client.post(
                url, {"nome": "Proibido", "area": "Teste"}, format="json"
            ).status_code,
            403,
        )

    def test_sala_expoe_bloco_andar_e_ativa(self):
        response = self.client.post(
            "/api/ensalamento/salas/",
            {
                "nome": "B201",
                "tipo": "Sala de aula",
                "andar": "2",
                "bloco": "B",
                "ativa": False,
                "capacidade": 40,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["bloco"], "B")
        self.assertFalse(response.data["ativa"])

    def test_sobreposicao_parcial_retorna_409(self):
        Alocacao.objects.create(**self.dados)
        response = self.client.post(
            "/api/ensalamento/alocacoes/",
            self.payload(horario=self.parcial),
            format="json",
        )
        self.assertEqual(response.status_code, 409, response.data)
        self.assertEqual(response.data["erro"], "conflito_sala")

    def test_mesma_aula_em_outro_semestre_e_permitida(self):
        Alocacao.objects.create(**self.dados)
        response = self.client.post(
            "/api/ensalamento/alocacoes/",
            self.payload(semestre=self.semestre2),
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)

    def test_horarios_consecutivos_sao_permitidos(self):
        Alocacao.objects.create(**self.dados)
        horario = Horario.objects.create(
            dia_semana=1, hora_inicio="10:00", hora_fim="12:00", turno="Manhã"
        )
        response = self.client.post(
            "/api/ensalamento/alocacoes/", self.payload(horario=horario), format="json"
        )
        self.assertEqual(response.status_code, 201, response.data)

    def test_alocacao_sem_sala_e_turma(self):
        response = self.client.post(
            "/api/ensalamento/alocacoes/",
            self.payload(sala=None, turma=None),
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertIsNone(response.data["aviso_capacidade"])
        painel = self.client.get("/api/ensalamento/painel/?data=2026-11-30")
        self.assertEqual(painel.status_code, 200, painel.data)
        self.assertIsNone(painel.data["aulas"][0]["sala"])

    def test_professor_so_consulta_proprias_alocacoes(self):
        propria = Alocacao.objects.create(**self.dados)
        outra = Alocacao.objects.create(
            **{
                **self.dados,
                "professor": self.outro,
                "turma": self.turma2,
                "sala": self.sala2,
            }
        )
        self.client.force_authenticate(self.user)
        response = self.client.get("/api/ensalamento/alocacoes/")
        self.assertEqual([a["id"] for a in response.data], [propria.pk])
        self.assertEqual(
            self.client.get(f"/api/ensalamento/alocacoes/{outra.pk}/").status_code, 404
        )

    def test_consultas_do_professor_usam_recorrencia_e_semestre(self):
        from unittest.mock import patch

        propria = Alocacao.objects.create(**self.dados)
        Alocacao.objects.create(**{**self.dados, "semestre": self.semestre2})
        self.client.force_authenticate(self.user)
        with patch(
            "ensalamento.views.timezone.localdate", return_value=date(2026, 11, 30)
        ):
            for periodo in ["dia", "semana"]:
                response = self.client.get(
                    f"/api/ensalamento/professores/minhas-aulas/{periodo}/"
                )
                self.assertEqual([a["id"] for a in response.data], [propria.pk])

    def test_troca_preserva_autor_e_salas(self):
        aula = Alocacao.objects.create(**self.dados)
        response = self.client.post(
            f"/api/ensalamento/alocacoes/{aula.pk}/trocar/",
            {"sala": self.sala2.pk, "motivo": "Manutenção"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        historico = Historico.objects.get()
        self.assertEqual(
            (historico.usuario_id, historico.sala_anterior_id, historico.sala_nova_id),
            (self.admin.pk, self.sala.pk, self.sala2.pk),
        )

    def test_horario_em_uso_nao_pode_ser_editado_pela_api(self):
        Alocacao.objects.create(**self.dados)
        response = self.client.patch(
            f"/api/ensalamento/horarios/{self.horario.pk}/",
            {"hora_inicio": "07:00"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_restricao_mesmo_horario_no_banco(self):
        Alocacao.objects.create(**self.dados)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Alocacao.objects.create(**self.dados)


@skipUnless(
    connection.vendor == "postgresql", "Exclusões e concorrência exigem PostgreSQL"
)
class PostgreSQLIntegrityTests(DadosSchema, TransactionTestCase):
    def _fixture_teardown(self):
        # Avoid flush: the retained coordenador table still has an FK to usuario.
        semestre_ids = [
            semestre.pk
            for semestre in (
                getattr(self, "semestre", None),
                getattr(self, "semestre2", None),
            )
            if semestre is not None
        ]
        if not semestre_ids:
            return

        Historico.objects.filter(alocacao__semestre_id__in=semestre_ids).delete()
        Alocacao.objects.filter(semestre_id__in=semestre_ids).delete()

        for model, objects in [
            (Professor, (getattr(self, "prof", None), getattr(self, "outro", None))),
            (Turma, (getattr(self, "turma", None), getattr(self, "turma2", None))),
            (Sala, (getattr(self, "sala", None), getattr(self, "sala2", None))),
            (
                Horario,
                (
                    getattr(self, "horario", None),
                    getattr(self, "parcial", None),
                    getattr(self, "livre", None),
                ),
            ),
            (Disciplina, (getattr(self, "disciplina", None),)),
            (
                Semestre,
                (getattr(self, "semestre", None), getattr(self, "semestre2", None)),
            ),
            (Curso, (getattr(self, "curso", None),)),
            (
                Usuario,
                (getattr(self, "admin", None), getattr(self, "user", None)),
            ),
        ]:
            for obj in objects:
                if obj is not None:
                    model.objects.filter(pk=obj.pk).delete()

    def test_banco_bloqueia_sobreposicao_de_sala_professor_e_turma(self):
        Alocacao.objects.create(**self.dados)
        for recurso, mudancas in [
            ("sala", {"professor": self.outro, "turma": self.turma2}),
            ("professor", {"sala": self.sala2, "turma": self.turma2}),
            ("turma", {"sala": self.sala2, "professor": self.outro}),
        ]:
            with self.subTest(recurso=recurso):
                with self.assertRaises(IntegrityError) as erro, transaction.atomic():
                    Alocacao.objects.create(
                        **{**self.dados, "horario": self.parcial, **mudancas}
                    )
                self.assertEqual(
                    erro.exception.__cause__.diag.constraint_name,
                    f"ex_{recurso}_sobreposicao",
                )

    def test_requisicoes_simultaneas_nao_gravam_sobreposicao(self):
        barreira = Barrier(2)

        def gravar(dados):
            try:
                with transaction.atomic():
                    with connections["default"].cursor() as cursor:
                        cursor.execute(f"SET TRANSACTION ISOLATION LEVEL {isolamento}")
                        cursor.execute("SET LOCAL statement_timeout = '10s'")
                    barreira.wait(timeout=10)
                    Alocacao.objects.create(**dados)
                return "criada"
            except IntegrityError as erro:
                return erro.__cause__.diag.constraint_name
            finally:
                connections["default"].close()

        dados = {f"{key}_id": value.pk for key, value in self.dados.items()}
        outra = {
            **dados,
            "horario_id": self.parcial.pk,
            "professor_id": self.outro.pk,
            "turma_id": self.turma2.pk,
        }
        for isolamento in ["READ COMMITTED", "REPEATABLE READ"]:
            for tentativa in range(3):
                with self.subTest(isolamento=isolamento, tentativa=tentativa):
                    with ThreadPoolExecutor(max_workers=2) as pool:
                        resultados = list(pool.map(gravar, [dados, outra]))
                    self.assertCountEqual(
                        resultados, ["criada", "ex_sala_sobreposicao"]
                    )
                    self.assertEqual(Alocacao.objects.count(), 1)
                    Alocacao.objects.all().delete()

    def test_edicao_direta_do_horario_nao_fura_protecao(self):
        Alocacao.objects.create(**self.dados)
        self.livre = Horario.objects.create(
            dia_semana=1, hora_inicio="10:00", hora_fim="12:00", turno="Manhã"
        )
        Alocacao.objects.create(**{**self.dados, "horario": self.livre})
        with self.assertRaises(IntegrityError), transaction.atomic():
            Horario.objects.filter(pk=self.livre.pk).update(hora_inicio="09:30")
        self.livre.refresh_from_db()
        self.assertEqual(str(self.livre.hora_inicio), "10:00:00")

    def test_nulos_nao_bloqueiam_outros_professores(self):
        Alocacao.objects.create(**{**self.dados, "sala": None, "turma": None})
        Alocacao.objects.create(
            **{**self.dados, "sala": None, "turma": None, "professor": self.outro}
        )
        self.assertEqual(Alocacao.objects.count(), 2)


class DemoTests(TestCase):
    @override_settings(DEBUG=True)
    def test_demo_reproduzivel_sem_apagar_dados(self):
        call_command("carregar_demo", stdout=StringIO())
        self.assertEqual(Alocacao.objects.count(), 18)
        self.assertEqual(Professor.objects.count(), 9)
        for alocacao in Alocacao.objects.select_related("disciplina", "sala", "turma"):
            recursos_necessarios = set(
                alocacao.disciplina.recursos_necessarios.values_list(
                    "recurso_id", flat=True
                )
            )
            recursos_disponiveis = set(
                alocacao.sala.recursos_possuidos.values_list(
                    "recurso_id", flat=True
                )
            )
            self.assertLessEqual(recursos_necessarios, recursos_disponiveis)
            self.assertLessEqual(
                alocacao.turma.qtd_aluno,
                alocacao.sala.capacidade,
            )
        with self.assertRaises(CommandError):
            call_command("carregar_demo", stdout=StringIO())
        self.assertEqual(Alocacao.objects.count(), 18)

    @override_settings(DEBUG=False, IS_RENDER_SETTINGS=False)
    def test_seed_e_bloqueado_com_configuracao_de_producao_render(self):
        with self.assertRaises(CommandError):
            call_command("carregar_demo", stdout=StringIO())
        self.assertFalse(Alocacao.objects.exists())
