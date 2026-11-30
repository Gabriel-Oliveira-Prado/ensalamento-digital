import base64
import json
import os
from unittest.mock import patch

from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, NoEncryption, PrivateFormat, PublicFormat
from django.core.exceptions import ValidationError
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from unittest import skip

from contas.models import Usuario
from .models import (
    Alocacao,
    Coordenador,
    Curso,
    Disciplina,
    Historico,
    Horario,
    NecessitaDe,
    Possui,
    Professor,
    Recurso,
    Sala,
    Semestre,
    Turma,
)


class CursoCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = Usuario.objects.create_user(
            email="admin-curso@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )
        self.professor = Usuario.objects.create_user(
            email="professor-curso@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )
        self.curso = Curso.objects.create(
            nome="Computação",
            sigla="COMP",
            area="Tecnologia",
        )

    def test_administrador_pode_criar_ler_atualizar_e_excluir_curso(self):
        self.client.force_authenticate(user=self.admin)
        criado = self.client.post(
            "/api/ensalamento/cursos/",
            {
                "nome": "Engenharia",
                "sigla": "ENG",
                "area": "Tecnologia",
            },
            format="json",
        )
        self.assertEqual(criado.status_code, status.HTTP_201_CREATED)
        curso_id = criado.data["id"]

        lido = self.client.get(f"/api/ensalamento/cursos/{curso_id}/")
        self.assertEqual(lido.status_code, status.HTTP_200_OK)

        atualizado = self.client.patch(
            f"/api/ensalamento/cursos/{curso_id}/",
            {"area": "Engenharias"},
            format="json",
        )
        self.assertEqual(atualizado.status_code, status.HTTP_200_OK)
        self.assertEqual(atualizado.data["area"], "Engenharias")

        excluido = self.client.delete(
            f"/api/ensalamento/cursos/{curso_id}/",
        )
        self.assertEqual(excluido.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Curso.objects.filter(pk=curso_id).exists())

    def test_professor_pode_consultar_mas_nao_gerenciar_cursos(self):
        self.client.force_authenticate(user=self.professor)
        self.assertEqual(
            self.client.get("/api/ensalamento/cursos/").status_code,
            status.HTTP_200_OK,
        )
        resposta = self.client.post(
            "/api/ensalamento/cursos/",
            {"nome": "Novo", "area": "Tecnologia"},
            format="json",
        )
        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )


class RecursoCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.professor = Usuario.objects.create_user(
            email="professor@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.recurso = Recurso.objects.create(nome="Projetor")

    def test_professor_pode_listar_recursos(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.get("/api/ensalamento/recursos/")

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_criar_recurso(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/recursos/",
            {"nome": "Laboratório"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Recurso.objects.filter(nome="Laboratório").exists()
        )

    def test_professor_nao_pode_criar_recurso(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.post(
            "/api/ensalamento/recursos/",
            {"nome": "Quadro digital"},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_nao_pode_criar_recurso_duplicado(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/recursos/",
            {"nome": "Projetor"},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_administrador_pode_atualizar_recurso(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"/api/ensalamento/recursos/{self.recurso.id}/",
            {"nome": "Projetor multimídia"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)

    def test_administrador_pode_excluir_recurso(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(
            f"/api/ensalamento/recursos/{self.recurso.id}/",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )


class SalaCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-sala@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.professor = Usuario.objects.create_user(
            email="professor-sala@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.sala = Sala.objects.create(
            nome="B204",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
        )

    def test_professor_pode_listar_salas(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.get(
            "/api/ensalamento/salas/"
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resposta.data), 1)

    def test_salas_livres_usa_dia_da_semana_e_semestre_da_data(self):
        self.client.force_authenticate(user=self.admin)
        curso = Curso.objects.create(nome="Computação", area="Tecnologia")
        disciplina = Disciplina.objects.create(
            curso=curso,
            nome="Banco de Dados",
        )
        professor = Professor.objects.create(
            nome="Professor",
            usuario=self.professor,
        )
        horario = Horario.objects.create(
            dia_semana=1,
            hora_inicio="09:00",
            hora_fim="10:00",
            turno="Manhã",
        )
        semestre = Semestre.objects.create(ano=2026, periodo=2)
        Alocacao.objects.create(
            horario=horario,
            professor=professor,
            sala=self.sala,
            disciplina=disciplina,
            semestre=semestre,
        )

        resposta = self.client.get(
            "/api/ensalamento/salas-livres/",
            {
                "data": "2026-11-30",
                "hora_inicio": "09:15",
                "hora_fim": "09:45",
            },
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(resposta.data["total_salas_livres"], 0)

        resposta_dia_diferente = self.client.get(
            "/api/ensalamento/salas-livres/",
            {
                "data": "2026-12-01",
                "hora_inicio": "09:15",
                "hora_fim": "09:45",
            },
        )

        self.assertEqual(resposta_dia_diferente.status_code, status.HTTP_200_OK)
        self.assertEqual(resposta_dia_diferente.data["total_salas_livres"], 1)

    def test_administrador_pode_criar_sala(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/salas/",
            {
                "nome": "Laboratório 1",
                "capacidade": 30,
                "tipo": "Laboratório",
                "andar": "1",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertTrue(
            Sala.objects.filter(nome="Laboratório 1").exists()
        )

    def test_professor_nao_pode_criar_sala(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.post(
            "/api/ensalamento/salas/",
            {
                "nome": "Sala proibida",
                "capacidade": 20,
                "tipo": "Sala de aula",
                "andar": "1",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_administrador_pode_atualizar_sala(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"/api/ensalamento/salas/{self.sala.id}/",
            {"capacidade": 50},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)

        self.sala.refresh_from_db()
        self.assertEqual(self.sala.capacidade, 50)

    def test_administrador_pode_excluir_sala(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(
            f"/api/ensalamento/salas/{self.sala.id}/",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            Sala.objects.filter(id=self.sala.id).exists()
        )

    def test_nao_pode_criar_sala_com_capacidade_negativa(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/salas/",
            {
                "nome": "Sala inválida",
                "capacidade": -1,
                "tipo": "Sala de aula",
                "andar": "1",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
class DisciplinaCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-disciplina@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.professor = Usuario.objects.create_user(
            email="professor-disciplina@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.curso = Curso.objects.create(
            nome="Computação",
            area="Tecnologia",
        )
        self.disciplina = Disciplina.objects.create(
            curso=self.curso,
            nome="Banco de Dados"
        )

    def test_professor_pode_listar_disciplinas(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.get(
            "/api/ensalamento/disciplinas/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_criar_disciplina(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/disciplinas/",
            {"curso": self.curso.id, "nome": "Engenharia de Software"},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
        )
        self.assertTrue(
            Disciplina.objects.filter(
                nome="Engenharia de Software"
            ).exists()
        )

    def test_professor_nao_pode_criar_disciplina(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.post(
            "/api/ensalamento/disciplinas/",
            {"curso": self.curso.id, "nome": "Nova Disciplina"},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_administrador_pode_atualizar_disciplina(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"/api/ensalamento/disciplinas/{self.disciplina.id}/",
            {"nome": "Banco de Dados Avancado"},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )

        self.disciplina.refresh_from_db()
        self.assertEqual(
            self.disciplina.nome,
            "Banco de Dados Avancado",
        )

    def test_administrador_pode_excluir_disciplina(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(
            f"/api/ensalamento/disciplinas/{self.disciplina.id}/",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(
            Disciplina.objects.filter(
                id=self.disciplina.id
            ).exists()
        )

    def test_nao_pode_criar_disciplina_sem_nome(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/disciplinas/",
            {"curso": self.curso.id, "nome": "   "},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )


class SemestreCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-semestre@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.professor = Usuario.objects.create_user(
            email="professor-semestre@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.semestre = Semestre.objects.create(
            ano=2026,
            periodo=2,
            data_inicio="2026-08-01",
            data_fim="2026-12-15",
        )

    def test_professor_pode_listar_semestres(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.get("/api/ensalamento/semestres/")

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_criar_semestre(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/semestres/",
            {
                "ano": 2027,
                "periodo": 1,
                "data_inicio": "2027-02-01",
                "data_fim": "2027-06-30",
            },
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Semestre.objects.filter(ano=2027, periodo=1).exists())

    def test_nao_pode_criar_semestre_com_data_fim_invalida(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/semestres/",
            {
                "ano": 2027,
                "periodo": 2,
                "data_inicio": "2027-12-01",
                "data_fim": "2027-08-01",
            },
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)


class TurmaCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-turma@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.professor = Usuario.objects.create_user(
            email="professor-turma@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.curso = Curso.objects.create(nome="Computação", area="Tecnologia")
        self.turma = Turma.objects.create(
            curso=self.curso,
            periodo=2,
            turno="Manhã",
            qtd_aluno=35,
        )

    def test_professor_pode_listar_turmas(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.get(
            "/api/ensalamento/turmas/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_criar_turma(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/turmas/",
            {
                "qtd_aluno": 40,
                "curso": self.curso.id,
                "periodo": 4,
                "turno": "Tarde",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
        )
        self.assertTrue(
            Turma.objects.filter(
                qtd_aluno=40,
                curso=self.curso,
                periodo=4,
                turno="Tarde",
            ).exists()
        )

    def test_professor_nao_pode_criar_turma(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.post(
            "/api/ensalamento/turmas/",
            {
                "qtd_aluno": 30,
                "curso": self.curso.id,
                "periodo": 5,
                "turno": "Tarde",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_administrador_pode_atualizar_turma(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"/api/ensalamento/turmas/{self.turma.id}/",
            {"qtd_aluno": 45},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )

        self.turma.refresh_from_db()
        self.assertEqual(
            self.turma.qtd_aluno,
            45,
        )

    def test_administrador_pode_excluir_turma(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(
            f"/api/ensalamento/turmas/{self.turma.id}/",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(
            Turma.objects.filter(
                id=self.turma.id
            ).exists()
        )

    def test_nao_pode_criar_turma_com_quantidade_negativa(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/turmas/",
            {
                "qtd_aluno": -1,
                "curso": self.curso.id,
                "periodo": 6,
                "turno": "Tarde",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )


class HorarioCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-horario@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.professor = Usuario.objects.create_user(
            email="professor-horario@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.horario = Horario.objects.create(
            dia_semana=1,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

    def test_professor_pode_listar_horarios(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.get(
            "/api/ensalamento/horarios/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_criar_horario(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/horarios/",
            {
                "dia_semana": 2,
                "hora_inicio": "10:00:00",
                "hora_fim": "12:00:00",
                "turno": "Tarde",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
        )
        self.assertTrue(
            Horario.objects.filter(
                dia_semana=2,
                hora_inicio="10:00:00",
                hora_fim="12:00:00",
                turno="Tarde",
            ).exists()
        )

    def test_professor_nao_pode_criar_horario(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.post(
            "/api/ensalamento/horarios/",
            {
                "dia_semana": 3,
                "hora_inicio": "14:00:00",
                "hora_fim": "16:00:00",
                "turno": "Tarde",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_administrador_pode_atualizar_horario(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"/api/ensalamento/horarios/{self.horario.id}/",
            {"hora_fim": "11:00:00"},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )

        self.horario.refresh_from_db()
        self.assertEqual(
            str(self.horario.hora_fim),
            "11:00:00",
        )

    def test_administrador_pode_excluir_horario(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(
            f"/api/ensalamento/horarios/{self.horario.id}/",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(
            Horario.objects.filter(
                id=self.horario.id
            ).exists()
        )

    def test_nao_pode_criar_horario_invalido(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/horarios/",
            {
                "dia_semana": 4,
                "hora_inicio": "14:00:00",
                "hora_fim": "12:00:00",
                "turno": "Tarde",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
class RelacionamentoRecursosTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-relacionamentos@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.professor = Usuario.objects.create_user(
            email="professor-relacionamentos@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.sala = Sala.objects.create(
            nome="B204",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
        )

        self.recurso = Recurso.objects.create(
            nome="Projetor"
        )

        self.curso = Curso.objects.create(
            nome="Computação",
            area="Tecnologia",
        )
        self.disciplina = Disciplina.objects.create(
            curso=self.curso,
            nome="Banco de Dados"
        )

    def test_administrador_pode_associar_recurso_a_sala(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/possui/",
            {
                "sala": self.sala.id,
                "recurso": self.recurso.id,
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertTrue(
            Possui.objects.filter(
                sala=self.sala,
                recurso=self.recurso,
            ).exists()
        )

    def test_professor_nao_pode_associar_recurso_a_sala(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.post(
            "/api/ensalamento/possui/",
            {
                "sala": self.sala.id,
                "recurso": self.recurso.id,
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_nao_pode_duplicar_recurso_na_mesma_sala(self):
        self.client.force_authenticate(user=self.admin)

        Possui.objects.create(
            sala=self.sala,
            recurso=self.recurso,
        )

        resposta = self.client.post(
            "/api/ensalamento/possui/",
            {
                "sala": self.sala.id,
                "recurso": self.recurso.id,
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_administrador_pode_listar_recursos_da_sala(self):
        self.client.force_authenticate(user=self.admin)

        Possui.objects.create(
            sala=self.sala,
            recurso=self.recurso,
        )

        resposta = self.client.get(
            "/api/ensalamento/possui/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_remover_recurso_da_sala(self):
        self.client.force_authenticate(user=self.admin)

        relacionamento = Possui.objects.create(
            sala=self.sala,
            recurso=self.recurso,
        )

        resposta = self.client.delete(
            f"/api/ensalamento/possui/{self.sala.id}/{self.recurso.id}/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            Possui.objects.filter(
                sala=self.sala,
                recurso=self.recurso,
            ).exists()
        )

    def test_administrador_pode_associar_recurso_a_disciplina(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/necessita-de/",
            {
                "disciplina": self.disciplina.id,
                "recurso": self.recurso.id,
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertTrue(
            NecessitaDe.objects.filter(
                disciplina=self.disciplina,
                recurso=self.recurso,
            ).exists()
        )

    def test_professor_nao_pode_associar_recurso_a_disciplina(self):
        self.client.force_authenticate(user=self.professor)

        resposta = self.client.post(
            "/api/ensalamento/necessita-de/",
            {
                "disciplina": self.disciplina.id,
                "recurso": self.recurso.id,
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_nao_pode_duplicar_recurso_exigido_por_disciplina(self):
        self.client.force_authenticate(user=self.admin)

        NecessitaDe.objects.create(
            disciplina=self.disciplina,
            recurso=self.recurso,
        )

        resposta = self.client.post(
            "/api/ensalamento/necessita-de/",
            {
                "disciplina": self.disciplina.id,
                "recurso": self.recurso.id,
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_administrador_pode_remover_recurso_da_disciplina(self):
        self.client.force_authenticate(user=self.admin)

        relacionamento = NecessitaDe.objects.create(
            disciplina=self.disciplina,
            recurso=self.recurso,
        )

        resposta = self.client.delete(
            f"/api/ensalamento/necessita-de/{self.disciplina.id}/{self.recurso.id}/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            NecessitaDe.objects.filter(
                disciplina=self.disciplina,
                recurso=self.recurso,
            ).exists()
        )
class AlocacaoCrudTests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-alocacao@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.coordenador_usuario = Usuario.objects.create_user(
            email="coordenador-alocacao@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )

        self.professor_usuario = Usuario.objects.create_user(
            email="professor-alocacao@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.professor = Professor.objects.create(
            nome="Professor Teste",
            email=self.professor_usuario.email,
            usuario=self.professor_usuario,
        )

        self.coordenador = self.coordenador_usuario

        self.sala = Sala.objects.create(
            nome="B204",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
        )

        self.semestre = Semestre.objects.create(
            ano=2026,
            periodo=2,
            data_inicio="2026-08-01",
            data_fim="2026-12-15",
        )

        self.curso = Curso.objects.create(
            nome="Computação",
            area="Tecnologia",
        )
        self.turma = Turma.objects.create(
            curso=self.curso,
            periodo=1,
            turno="Manhã",
            qtd_aluno=30,
        )

        self.disciplina = Disciplina.objects.create(
            curso=self.curso,
            nome="Banco de Dados",
        )

        self.horario = Horario.objects.create(
            dia_semana=5,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

        self.alocacao = Alocacao.objects.create(
            horario=self.horario,
            professor=self.professor,
            sala=self.sala,
            turma=self.turma,
            disciplina=self.disciplina,
            semestre=self.semestre,
            coordenador=self.coordenador,
        )

    def dados_alocacao(self):
        return {
            "horario": self.horario.id,
            "professor": self.professor.id,
            "sala": self.sala.id,
            "turma": self.turma.id,
            "disciplina": self.disciplina.id,
            "semestre": self.semestre.id,
            "coordenador": self.coordenador.id,
        }

    def test_coordenador_pode_listar_alocacoes(self):
        self.client.force_authenticate(
            user=self.coordenador_usuario
        )

        resposta = self.client.get(
            "/api/ensalamento/alocacoes/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_criar_alocacao(self):
        novo_horario = Horario.objects.create(
            dia_semana=6,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

        nova_turma = Turma.objects.create(
            curso=self.curso,
            periodo=2,
            turno="Manhã",
            qtd_aluno=25,
        )

        self.client.force_authenticate(user=self.admin)

        dados = {
            "horario": novo_horario.id,
            "professor": self.professor.id,
            "sala": self.sala.id,
            "turma": nova_turma.id,
            "disciplina": self.disciplina.id,
            "semestre": self.semestre.id,
            "coordenador": self.coordenador.id,
        }

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
        )

    def test_professor_nao_pode_criar_alocacao(self):
        self.client.force_authenticate(
            user=self.professor_usuario
        )

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            self.dados_alocacao(),
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_nao_pode_alocar_sala_em_horario_conflitante(self):
        nova_turma = Turma.objects.create(
            curso=self.curso,
            periodo=3,
            turno="Manhã",
            qtd_aluno=20,
        )

        self.client.force_authenticate(user=self.admin)

        dados = self.dados_alocacao()
        dados["turma"] = nova_turma.id

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_409_CONFLICT,
        )
        self.assertEqual(
            resposta.data["erro"],
            "conflito_sala",
        )

    def test_sobreposicao_parcial_de_intervalo_e_conflito(self):
        horario_sobreposto = Horario.objects.create(
            dia_semana=5,
            hora_inicio="09:00:00",
            hora_fim="11:00:00",
            turno="Manhã",
        )
        outra_turma = Turma.objects.create(
            curso=self.curso,
            periodo=5,
            turno="Manhã",
            qtd_aluno=20,
        )
        outro_usuario = Usuario.objects.create_user(
            email="sobreposicao@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )
        outro_professor = Professor.objects.create(
            nome="Professor Sobreposição",
            email=outro_usuario.email,
            usuario=outro_usuario,
        )

        self.client.force_authenticate(user=self.admin)
        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            {
                "horario": horario_sobreposto.id,
                "professor": outro_professor.id,
                "sala": self.sala.id,
                "turma": outra_turma.id,
                "disciplina": self.disciplina.id,
                "semestre": self.semestre.id,
            },
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(resposta.data["erro"], "conflito_sala")

    def test_mesma_hora_em_semestres_diferentes_e_permitida(self):
        outro_semestre = Semestre.objects.create(
            ano=2027,
            periodo=1,
        )

        self.client.force_authenticate(user=self.admin)
        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            {
                "horario": self.horario.id,
                "professor": self.professor.id,
                "sala": self.sala.id,
                "turma": self.turma.id,
                "disciplina": self.disciplina.id,
                "semestre": outro_semestre.id,
            },
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED, resposta.data)

    def test_alocacao_sem_sala_ou_turma_e_permitida(self):
        user = Usuario.objects.create_user(
            email="sem-recursos@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )
        professor = Professor.objects.create(
            nome="Professor sem sala",
            email=user.email,
            usuario=user,
        )

        self.client.force_authenticate(user=self.admin)
        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            {
                "horario": self.horario.id,
                "professor": professor.id,
                "sala": None,
                "turma": None,
                "disciplina": self.disciplina.id,
                "semestre": self.semestre.id,
            },
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED, resposta.data)
        self.assertIsNone(resposta.data["sala"])
        self.assertIsNone(resposta.data["turma"])

    def test_professor_consulta_apenas_suas_alocacoes(self):
        outro_usuario = Usuario.objects.create_user(
            email="outro-lista@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )
        outro_professor = Professor.objects.create(
            nome="Outro professor",
            email=outro_usuario.email,
            usuario=outro_usuario,
        )
        outro_horario = Horario.objects.create(
            dia_semana=6,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )
        outra_alocacao = Alocacao.objects.create(
            horario=outro_horario,
            professor=outro_professor,
            disciplina=self.disciplina,
            semestre=self.semestre,
        )

        self.client.force_authenticate(user=self.professor_usuario)
        lista = self.client.get("/api/ensalamento/alocacoes/")
        detalhe = self.client.get(
            f"/api/ensalamento/alocacoes/{outra_alocacao.id}/"
        )

        self.assertEqual(lista.status_code, status.HTTP_200_OK)
        self.assertEqual(len(lista.data), 1)
        self.assertEqual(lista.data[0]["id"], self.alocacao.id)
        self.assertEqual(detalhe.status_code, status.HTTP_404_NOT_FOUND)

    def test_nao_pode_alocar_professor_em_horario_conflitante(self):
        nova_sala = Sala.objects.create(
            nome="B205",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
        )

        nova_turma = Turma.objects.create(
            curso=self.curso,
            periodo=4,
            turno="Manhã",
            qtd_aluno=20,
        )

        self.client.force_authenticate(user=self.admin)

        dados = self.dados_alocacao()
        dados["sala"] = nova_sala.id
        dados["turma"] = nova_turma.id

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
        resposta.status_code,
        status.HTTP_409_CONFLICT,
    )
        self.assertEqual(
            resposta.data["erro"],
            "conflito_professor",
        )

    def test_nao_pode_alocar_turma_em_horario_conflitante(self):
        nova_sala = Sala.objects.create(
            nome="B206",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
        )

        outro_professor_usuario = Usuario.objects.create_user(
            email="outro-professor@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        novo_professor = Professor.objects.create(
            nome="Outro Professor",
            email=outro_professor_usuario.email,
            usuario=outro_professor_usuario,
        )

        self.client.force_authenticate(user=self.admin)

        dados = self.dados_alocacao()
        dados["sala"] = nova_sala.id
        dados["professor"] = novo_professor.id

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_409_CONFLICT,
        )
        self.assertEqual(
            resposta.data["erro"],
            "conflito_turma",
        )

   
    def test_alteracao_de_sala_deve_usar_rota_de_troca(self):
        nova_sala = Sala.objects.create(
            nome="B207",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
        )

        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/",
            {"sala": nova_sala.id},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.alocacao.refresh_from_db()

        self.assertEqual(self.alocacao.sala, self.sala)
        self.assertEqual(Historico.objects.count(), 0)

        resposta_troca = self.client.post(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/trocar/",
            {
                "sala": nova_sala.id,
                "motivo": "Alteração administrativa de sala",
            },
            format="json",
        )

        self.assertEqual(
            resposta_troca.status_code,
            status.HTTP_200_OK,
        )

        self.alocacao.refresh_from_db()

        self.assertEqual(self.alocacao.sala, nova_sala)
        self.assertEqual(Historico.objects.count(), 1)
        self.assertEqual(
            self.alocacao.historico.first().motivo,
            "Alteração administrativa de sala",
        )

    def test_administrador_pode_excluir_alocacao(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            Alocacao.objects.filter(
                id=self.alocacao.id
            ).exists()
        )

    def test_alocacao_com_capacidade_insuficiente_gera_aviso(self):
        self.client.force_authenticate(user=self.admin)

        self.turma.qtd_aluno = 50
        self.turma.save(update_fields=["qtd_aluno"])

        resposta = self.client.get(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            resposta.data["aviso_capacidade"],
            "A quantidade de alunos da turma é maior "
            "que a capacidade da sala.",
        )

    def test_alocacao_com_capacidade_suficiente_nao_gera_aviso(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.get(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )

        self.assertIsNone(
            resposta.data["aviso_capacidade"]
        ) 

    def test_alocacao_com_capacidade_no_limite_nao_gera_aviso(self):
        self.client.force_authenticate(user=self.admin)

        self.turma.qtd_aluno = 40
        self.turma.save(update_fields=["qtd_aluno"])

        resposta = self.client.get(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/"
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
        )

        self.assertIsNone(
            resposta.data["aviso_capacidade"]
        )

    def test_criar_alocacao_acima_da_capacidade_com_aviso(self):
        self.client.force_authenticate(user=self.admin)

        self.turma.qtd_aluno = 50
        self.turma.save(update_fields=["qtd_aluno"])

        novo_horario = Horario.objects.create(
            dia_semana=6,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

        dados = self.dados_alocacao()
        dados["horario"] = novo_horario.id

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            resposta.data["aviso_capacidade"],
            "A quantidade de alunos da turma é maior "
            "que a capacidade da sala.",
        )

        self.assertTrue(
            Alocacao.objects.filter(
                pk=resposta.data["id"]
            ).exists()
        )

    def test_alocacao_com_recursos_insuficientes_e_rejeitada(self):
        self.client.force_authenticate(user=self.admin)

        recurso = Recurso.objects.create(
            nome="Projetor"
        )

        NecessitaDe.objects.create(
            disciplina=self.disciplina,
            recurso=recurso,
        )

        novo_horario = Horario.objects.create(
            dia_semana=6,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

        dados = self.dados_alocacao()
        dados["horario"] = novo_horario.id

        quantidade_anterior = Alocacao.objects.count()

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertIn("Projetor", str(resposta.data))

        self.assertEqual(
            Alocacao.objects.count(),
            quantidade_anterior,
        )

    def test_alocacao_com_recursos_suficientes_e_permitida(self):
        self.client.force_authenticate(user=self.admin)

        recurso = Recurso.objects.create(
            nome="Projetor"
        )

        NecessitaDe.objects.create(
            disciplina=self.disciplina,
            recurso=recurso,
        )

        Possui.objects.create(
            sala=self.sala,
            recurso=recurso,
        )

        novo_horario = Horario.objects.create(
            dia_semana=6,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

        dados = self.dados_alocacao()
        dados["horario"] = novo_horario.id

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_201_CREATED,
            resposta.data,
        )

        self.assertTrue(
            Alocacao.objects.filter(
                pk=resposta.data["id"]
            ).exists()
        )

    def test_alocacao_com_recursos_parciais_e_rejeitada(self):
        self.client.force_authenticate(user=self.admin)

        projetor = Recurso.objects.create(nome="Projetor")
        computador = Recurso.objects.create(nome="Computador")

        NecessitaDe.objects.create(
            disciplina=self.disciplina,
            recurso=projetor,
        )

        NecessitaDe.objects.create(
            disciplina=self.disciplina,
            recurso=computador,
        )

        Possui.objects.create(
            sala=self.sala,
            recurso=projetor,
        )

        novo_horario = Horario.objects.create(
            dia_semana=6,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

        dados = self.dados_alocacao()
        dados["horario"] = novo_horario.id

        quantidade_anterior = Alocacao.objects.count()

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
            resposta.data,
        )

        self.assertIn("Computador", str(resposta.data))
        self.assertNotIn("Projetor", str(resposta.data))

        self.assertEqual(
            Alocacao.objects.count(),
            quantidade_anterior,
        )
        
    def test_nao_pode_criar_alocacao_em_sala_inativa(self):
        self.client.force_authenticate(user=self.admin)

        self.sala.ativa = False
        self.sala.save(update_fields=["ativa"])

        novo_horario = Horario.objects.create(
            dia_semana=6,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

        dados = self.dados_alocacao()
        dados["horario"] = novo_horario.id

        quantidade_anterior = Alocacao.objects.count()

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/",
            dados,
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
            resposta.data,
        )

        self.assertEqual(
            Alocacao.objects.count(),
            quantidade_anterior,
        )

    def test_alteracao_de_horario_deve_usar_rota_de_troca(self):
        self.client.force_authenticate(user=self.admin)

        novo_horario = Horario.objects.create(
            dia_semana=6,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )

        horario_original = self.alocacao.horario_id

        resposta = self.client.patch(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/",
            {"horario": novo_horario.id},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
            resposta.data,
        )

        self.alocacao.refresh_from_db()

        self.assertEqual(
            self.alocacao.horario_id,
            horario_original,
        )

    def test_atualizacao_com_conflito_de_professor_e_rejeitada(self):
        self.client.force_authenticate(user=self.admin)

        outro_professor = Professor.objects.create(
            nome="Outro Professor",
            email="outro-professor@teste.com",
        )

        outra_sala = Sala.objects.create(
            nome="B205",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
        )

        outra_turma = Turma.objects.create(
            curso=self.curso,
            periodo=2,
            turno="Manhã",
            qtd_aluno=25,
        )

        outra_alocacao = Alocacao.objects.create(
            horario=self.horario,
            professor=outro_professor,
            sala=outra_sala,
            turma=outra_turma,
            disciplina=self.disciplina,
            semestre=self.semestre,
            coordenador=self.coordenador,
        )

        resposta = self.client.patch(
            f"/api/ensalamento/alocacoes/{outra_alocacao.id}/",
            {"professor": self.professor.id},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_409_CONFLICT,
            resposta.data,
        )

        outra_alocacao.refresh_from_db()

        self.assertEqual(
            outra_alocacao.professor_id,
            outro_professor.id,
        )

    def test_atualizacao_com_conflito_de_turma_e_rejeitada(self):
        self.client.force_authenticate(user=self.admin)

        outro_professor = Professor.objects.create(
            nome="Outro Professor",
            email="outro-professor@teste.com",
        )

        outra_sala = Sala.objects.create(
            nome="B205",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
        )

        outra_turma = Turma.objects.create(
            curso=self.curso,
            periodo=2,
            turno="Manhã",
            qtd_aluno=25,
        )

        outra_alocacao = Alocacao.objects.create(
            horario=self.horario,
            professor=outro_professor,
            sala=outra_sala,
            turma=outra_turma,
            disciplina=self.disciplina,
            semestre=self.semestre,
            coordenador=self.coordenador,
        )

        resposta = self.client.patch(
            f"/api/ensalamento/alocacoes/{outra_alocacao.id}/",
            {"turma": self.turma.id},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_409_CONFLICT,
            resposta.data,
        )

        outra_alocacao.refresh_from_db()

        self.assertEqual(
            outra_alocacao.turma_id,
            outra_turma.id,
        )

    def test_nao_pode_trocar_alocacao_para_sala_inativa(self):
        self.client.force_authenticate(user=self.admin)

        sala_inativa = Sala.objects.create(
            nome="B206",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
            ativa=False,
        )

        sala_original = self.alocacao.sala_id

        resposta = self.client.post(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/trocar/",
            {
                "sala": sala_inativa.id,
                "motivo": "Troca de sala para teste",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_400_BAD_REQUEST,
            resposta.data,
        )

        self.alocacao.refresh_from_db()

        self.assertEqual(
            self.alocacao.sala_id,
            sala_original,
        )

    def test_pode_trocar_alocacao_de_sala_inativa_para_ativa(self):
        self.client.force_authenticate(user=self.admin)

        self.sala.ativa = False
        self.sala.save(update_fields=["ativa"])

        sala_ativa = Sala.objects.create(
            nome="B207",
            capacidade=40,
            tipo="Sala de aula",
            andar="1",
            ativa=True,
        )

        resposta = self.client.post(
            f"/api/ensalamento/alocacoes/{self.alocacao.id}/trocar/",
            {
                "sala": sala_ativa.id,
                "motivo": "Sala original desativada",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_200_OK,
            resposta.data,
        )

        self.alocacao.refresh_from_db()

        self.assertEqual(
            self.alocacao.sala_id,
            sala_ativa.id,
        )

# FIM
class TrocaHistoricoPainelTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-troca@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )
        self.coordenador_usuario = Usuario.objects.create_user(
            email="coord-troca@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )
        self.professor_usuario = Usuario.objects.create_user(
            email="prof-troca@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.professor = Professor.objects.create(
            nome="Professor Troca",
            email=self.professor_usuario.email,
            usuario=self.professor_usuario,
        )
        self.coordenador = self.coordenador_usuario
        self.sala_a = Sala.objects.create(
            nome="A101", capacidade=40, tipo="Sala de aula", andar="1"
        )
        self.sala_b = Sala.objects.create(
            nome="A102", capacidade=40, tipo="Sala de aula", andar="1"
        )
        self.semestre = Semestre.objects.create(
            ano=2026,
            periodo=2,
            data_inicio="2026-08-01",
            data_fim="2026-12-15",
        )
        self.curso = Curso.objects.create(
            nome="Redes",
            area="Tecnologia",
        )
        self.turma = Turma.objects.create(
            curso=self.curso,
            periodo=1,
            turno="Manhã",
            qtd_aluno=30,
        )
        self.turma_2 = Turma.objects.create(
            curso=self.curso,
            periodo=2,
            turno="Manhã",
            qtd_aluno=30,
        )
        self.disciplina = Disciplina.objects.create(
            curso=self.curso,
            nome="Redes",
        )
        self.horario = Horario.objects.create(
            dia_semana=5,
            hora_inicio="08:00:00",
            hora_fim="10:00:00",
            turno="Manhã",
        )
        self.horario_livre = Horario.objects.create(
            dia_semana=5,
            hora_inicio="10:00:00",
            hora_fim="12:00:00",
            turno="Manhã",
        )

        self.alocacao = Alocacao.objects.create(
            horario=self.horario,
            professor=self.professor,
            sala=self.sala_a,
            turma=self.turma,
            disciplina=self.disciplina,
            semestre=self.semestre,
            coordenador=self.coordenador,
        )
        self.url = f"/api/ensalamento/alocacoes/{self.alocacao.id}/trocar/"

    def test_troca_de_sala_atualiza_alocacao_e_gera_historico(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            self.url,
            {"sala": self.sala_b.id, "motivo": "Ar-condicionado quebrado"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.alocacao.refresh_from_db()
        self.assertEqual(self.alocacao.sala, self.sala_b)
        self.assertEqual(self.alocacao.horario, self.horario)
        self.assertEqual(self.alocacao.historico.count(), 1)
        self.assertEqual(
            self.alocacao.historico.first().motivo,
            "Ar-condicionado quebrado",
        )

    def test_aviso_da_troca_e_privado_e_pode_ser_marcado_como_lido(self):
        endpoint = "https://fcm.googleapis.com/fcm/send/inscricao-teste"
        chave = ec.generate_private_key(ec.SECP256R1()).public_key().public_bytes(
            Encoding.X962, PublicFormat.UncompressedPoint
        )
        inscricao = {
            "endpoint": endpoint,
            "keys": {
                "p256dh": base64.urlsafe_b64encode(chave).decode().rstrip("="),
                "auth": base64.urlsafe_b64encode(b"0" * 16).decode().rstrip("="),
            },
        }
        url = "/api/ensalamento/web-push/inscricoes/"
        self.client.force_authenticate(user=self.professor_usuario)
        self.assertEqual(self.client.post(url, inscricao, format="json").status_code, 204)
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.post(url, inscricao, format="json").status_code, 409)

        chave_vapid = ec.generate_private_key(ec.SECP256R1()).private_bytes(
            Encoding.PEM, PrivateFormat.PKCS8, NoEncryption()
        )
        with (
            patch.dict(os.environ, {
                "WEB_PUSH_VAPID_PRIVATE_KEY": chave_vapid.decode(),
                "WEB_PUSH_VAPID_SUBJECT": "mailto:infra@example.com",
            }),
            patch("ensalamento.services.web_push.webpush") as webpush,
            self.captureOnCommitCallbacks(execute=True),
        ):
            resposta = self.client.post(
                self.url,
                {"sala": self.sala_b.id, "motivo": "Manutencao na sala"},
                format="json",
            )
            webpush.assert_not_called()

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        aviso = self.professor_usuario.notificacoes.get()
        webpush.assert_called_once()
        self.assertEqual(webpush.call_args.kwargs["subscription_info"], inscricao)
        self.assertEqual(json.loads(webpush.call_args.kwargs["data"]), {
            "titulo": aviso.titulo,
            "mensagem": aviso.mensagem,
        })
        lista_url = "/api/ensalamento/notificacoes/"
        leitura_url = f"{lista_url}{aviso.pk}/lida/"
        self.assertEqual(self.client.get(lista_url).json(), [])
        self.assertEqual(
            self.client.patch(leitura_url).status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.client.force_authenticate(user=self.professor_usuario)
        avisos = self.client.get(lista_url).json()
        self.assertEqual([item["id"] for item in avisos], [aviso.pk])
        self.assertFalse(avisos[0]["lida"])
        self.assertEqual(
            self.client.patch(leitura_url).status_code,
            status.HTTP_200_OK,
        )
        aviso.refresh_from_db()
        self.assertTrue(aviso.lida)

    def test_troca_de_horario(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            self.url,
            {"horario": self.horario_livre.id, "motivo": "Reposição"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.alocacao.refresh_from_db()
        self.assertEqual(self.alocacao.horario, self.horario_livre)

    def test_troca_exige_motivo(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            self.url,
            {"sala": self.sala_b.id, "motivo": "   "},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Historico.objects.count(), 0)

    def test_troca_exige_sala_ou_horario(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            self.url, {"motivo": "Sem alteração"}, format="json"
        )

        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_troca_sem_mudanca_real_e_rejeitada(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            self.url,
            {"sala": self.sala_a.id, "motivo": "Igual"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Historico.objects.count(), 0)

    def test_troca_com_conflito_de_sala_nao_altera_nem_gera_historico(self):
        outro_prof_user = Usuario.objects.create_user(
            email="outro@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )
        Alocacao.objects.create(
            horario=self.horario_livre,
            professor=Professor.objects.create(
                nome="Outro",
                email=outro_prof_user.email,
                usuario=outro_prof_user,
            ),
            sala=self.sala_b,
            turma=self.turma_2,
            disciplina=self.disciplina,
            semestre=self.semestre,
            coordenador=self.coordenador,
        )
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            self.url,
            {
                "sala": self.sala_b.id,
                "horario": self.horario_livre.id,
                "motivo": "Teste conflito",
            },
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_409_CONFLICT,
        )
        self.alocacao.refresh_from_db()
        self.assertEqual(self.alocacao.sala, self.sala_a)
        self.assertEqual(Historico.objects.count(), 0)

    def test_professor_nao_pode_trocar(self):
        self.client.force_authenticate(user=self.professor_usuario)

        resposta = self.client.post(
            self.url,
            {"sala": self.sala_b.id, "motivo": "Tentativa"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_403_FORBIDDEN)

    def test_troca_de_alocacao_inexistente_retorna_404(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            "/api/ensalamento/alocacoes/99999/trocar/",
            {"sala": self.sala_b.id, "motivo": "x"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_404_NOT_FOUND)

    def test_historico_lista_e_filtra_por_alocacao(self):
        self.client.force_authenticate(user=self.admin)
        self.client.post(
            self.url,
            {"sala": self.sala_b.id, "motivo": "Primeira"},
            format="json",
        )

        resposta = self.client.get(
            f"/api/ensalamento/historico/?alocacao={self.alocacao.id}"
        )
        vazia = self.client.get("/api/ensalamento/historico/?alocacao=999")

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resposta.data), 1)
        self.assertEqual(resposta.data[0]["motivo"], "Primeira")
        self.assertEqual(resposta.data[0]["sala"], "A102")
        self.assertEqual(len(vazia.data), 0)

    def test_historico_exige_autenticacao(self):
        resposta = self.client.get("/api/ensalamento/historico/")

        self.assertEqual(resposta.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_painel_e_publico_e_lista_aulas_do_dia(self):
        resposta = self.client.get("/api/ensalamento/painel/?data=2026-11-20")

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(resposta.data["data"], "2026-11-20")
        self.assertEqual(len(resposta.data["aulas"]), 1)
        aula = resposta.data["aulas"][0]
        self.assertEqual(aula["sala"], "A101")
        self.assertEqual(aula["hora_inicio"], "08:00")
        self.assertEqual(aula["professor"], "Professor Troca")
        self.assertNotIn("email", aula)

    def test_painel_dia_sem_aulas(self):
        resposta = self.client.get("/api/ensalamento/painel/?data=2030-01-01")

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(resposta.data["aulas"], [])

    def test_painel_data_invalida(self):
        resposta = self.client.get("/api/ensalamento/painel/?data=abc")

        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_painel_reflete_troca_de_sala(self):
        self.client.force_authenticate(user=self.admin)
        self.client.post(
            self.url,
            {"sala": self.sala_b.id, "motivo": "Troca"},
            format="json",
        )
        self.client.force_authenticate(user=None)

        resposta = self.client.get("/api/ensalamento/painel/?data=2026-11-20")

        self.assertEqual(resposta.data["aulas"][0]["sala"], "A102")


class PerfilUsuarioValidacaoTests(TestCase):
    def setUp(self):
        self.user_prof = Usuario.objects.create_user(
            email="prof-val@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )
        self.user_coord = Usuario.objects.create_user(
            email="coord-val@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )

    def test_professor_rejeita_usuario_nao_professor(self):
        with self.assertRaises(ValidationError):
            Professor.objects.create(
                nome="Coord Como Prof",
                usuario=self.user_coord,
            )

    def test_coordenador_proxy_nao_expoe_usuario_de_outro_tipo(self):
        self.assertFalse(
            Coordenador.objects.filter(pk=self.user_prof.pk).exists()
        )

class ProfessorCoordenadorCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-cadastros@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )

        self.professor_usuario = Usuario.objects.create_user(
            email="professor-cadastro@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.coordenador_usuario = Usuario.objects.create_user(
            email="coordenador-cadastro@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )

        self.professor = Professor.objects.create(
            nome="Professor Original",
            email=self.professor_usuario.email,
            usuario=self.professor_usuario,
        )

        self.coordenador = Coordenador.objects.get(
            pk=self.coordenador_usuario.pk,
        )

    def test_professor_pode_listar_professores(self):
        self.client.force_authenticate(user=self.professor_usuario)

        resposta = self.client.get("/api/ensalamento/professores/")

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_criar_professor(self):
        self.client.force_authenticate(user=self.admin)

        novo_usuario = Usuario.objects.create_user(
            email="novo-professor@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        resposta = self.client.post(
            "/api/ensalamento/professores/",
            {
                "nome": "Novo Professor",
                "email": novo_usuario.email,
                "usuario": novo_usuario.id,
            },
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Professor.objects.filter(email=novo_usuario.email).exists()
        )

    def test_professor_nao_pode_criar_professor(self):
        self.client.force_authenticate(user=self.professor_usuario)

        resposta = self.client.post(
            "/api/ensalamento/professores/",
            {},
            format="json",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_administrador_pode_atualizar_professor(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"/api/ensalamento/professores/{self.professor.id}/",
            {"nome": "Professor Atualizado"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)

        self.professor.refresh_from_db()
        self.assertEqual(self.professor.nome, "Professor Atualizado")

    def test_administrador_pode_excluir_professor(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(
            f"/api/ensalamento/professores/{self.professor.id}/",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            Professor.objects.filter(id=self.professor.id).exists()
        )

    def test_coordenador_pode_listar_coordenadores(self):
        self.client.force_authenticate(user=self.coordenador_usuario)

        resposta = self.client.get("/api/ensalamento/coordenadores/")

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resposta.data), 1)

    def test_administrador_pode_criar_coordenador(self):
        self.client.force_authenticate(user=self.admin)

        novo_usuario = Usuario.objects.create_user(
            email="novo-coordenador@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )

        resposta = self.client.post(
            "/api/ensalamento/coordenadores/",
            {
                "nome": "Novo Coordenador",
                "usuario": novo_usuario.id,
            },
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Coordenador.objects.filter(nome="Novo Coordenador").exists()
        )

    def test_administrador_pode_atualizar_coordenador(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"/api/ensalamento/coordenadores/{self.coordenador.id}/",
            {"nome": "Coordenador Atualizado"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)

        self.coordenador.refresh_from_db()
        self.assertEqual(self.coordenador.nome, "Coordenador Atualizado")

    def test_administrador_pode_excluir_coordenador(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(
            f"/api/ensalamento/coordenadores/{self.coordenador.id}/",
        )

        self.assertEqual(
            resposta.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            Coordenador.objects.filter(id=self.coordenador.id).exists()
        )
