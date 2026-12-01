from datetime import date, time
from types import SimpleNamespace

from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from rest_framework.exceptions import ValidationError

from contas.models import Usuario
from .sprint4_views import (
    SolicitacaoTrocaListCreateView,
    SolicitacaoTrocaSerializer,
)
from .models import (
    Alocacao, Curso, Disciplina, Historico, Horario, Notificacao,
    Professor, Sala, Semestre, SolicitacaoTroca, Turma,
)


class FluxoSolicitacaoTrocaTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.prof_user = Usuario.objects.create_user(
            email='prof1@sprint4.test', password='SenhaForte@123',
            tipo=Usuario.TipoUsuario.PROFESSOR, nome='Professor 1',
        )
        self.prof2_user = Usuario.objects.create_user(
            email='prof2@sprint4.test', password='SenhaForte@123',
            tipo=Usuario.TipoUsuario.PROFESSOR, nome='Professor 2',
        )
        self.coord_user = Usuario.objects.create_user(
            email='coord@sprint4.test', password='SenhaForte@123',
            tipo=Usuario.TipoUsuario.COORDENADOR, nome='Coordenação',
        )
        self.prof = Professor.objects.create(
            nome='Professor 1',
            email=self.prof_user.email,
            usuario=self.prof_user,
        )
        self.prof2 = Professor.objects.create(
            nome='Professor 2',
            email=self.prof2_user.email,
            usuario=self.prof2_user,
        )
        self.sala1 = Sala.objects.create(
            nome='S101',
            capacidade=40,
            tipo=Sala.Tipo.SALA_AULA,
            andar='1',
        )
        self.sala2 = Sala.objects.create(
            nome='S102',
            capacidade=40,
            tipo=Sala.Tipo.SALA_AULA,
            andar='1',
        )
        self.horario1 = Horario.objects.create(
            dia_semana=1,
            hora_inicio=time(8),
            hora_fim=time(9),
            turno='Manhã',
        )
        self.horario2 = Horario.objects.create(
            dia_semana=1,
            hora_inicio=time(9),
            hora_fim=time(10),
            turno='Manhã',
        )
        self.semestre = Semestre.objects.create(ano=2026, periodo=2, data_inicio=date(2026, 8, 1), data_fim=date(2026, 12, 20))
        self.curso = Curso.objects.create(
            nome='Computação',
            sigla='COMP',
            area='Tecnologia',
        )
        self.turma1 = Turma.objects.create(
            curso=self.curso,
            periodo=1,
            turno='Manhã',
            qtd_aluno=30,
        )
        self.turma2 = Turma.objects.create(
            curso=self.curso,
            periodo=2,
            turno='Manhã',
            qtd_aluno=25,
        )
        self.disciplina = Disciplina.objects.create(
            curso=self.curso,
            nome='Programação',
        )
        self.aula1 = Alocacao.objects.create(
            horario=self.horario1,
            professor=self.prof,
            sala=self.sala1,
            turma=self.turma1,
            disciplina=self.disciplina,
            semestre=self.semestre,
            coordenador=self.coord_user,
        )
        self.aula2 = Alocacao.objects.create(
            horario=self.horario2,
            professor=self.prof2,
            sala=self.sala2,
            turma=self.turma2,
            disciplina=self.disciplina,
            semestre=self.semestre,
            coordenador=self.coord_user,
        )

    def test_professor_cria_solicitacao_da_propria_aula(self):
        self.client.force_authenticate(self.prof_user)
        response = self.client.post('/api/ensalamento/solicitacoes-troca/', {
            'alocacao_origem': self.aula1.pk,
            'alocacao_destino': self.aula2.pk,
            'tipo_troca': 'SALA',
            'motivo': 'Adequação de infraestrutura',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertNotIn("email", response.data["professor"])
        self.assertNotIn("email", response.data["alocacao_origem"]["professor"])
        self.assertEqual(SolicitacaoTroca.objects.count(), 1)
        self.assertEqual(SolicitacaoTroca.objects.get().status, SolicitacaoTroca.Status.PENDENTE)

    def test_revalida_solicitacao_pendente_antes_de_persistir(self):
        serializer = SolicitacaoTrocaSerializer(
            data={
                "alocacao_origem": self.aula1.pk,
                "alocacao_destino": self.aula2.pk,
                "tipo_troca": SolicitacaoTroca.TipoTroca.SALA,
                "motivo": "Adequação de infraestrutura",
            },
            context={"request": SimpleNamespace(user=self.prof_user)},
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)

        SolicitacaoTroca.objects.create(
            alocacao_origem=self.aula1,
            alocacao_destino=self.aula2,
            professor=self.prof,
            sala_desejada=self.sala2,
            tipo_troca=SolicitacaoTroca.TipoTroca.SALA,
            motivo="Solicitação concorrente",
        )

        with self.assertRaises(ValidationError):
            SolicitacaoTrocaListCreateView().perform_create(serializer)

        self.assertEqual(SolicitacaoTroca.objects.count(), 1)

    def test_professor_nao_solicita_troca_de_aula_alheia(self):
        self.client.force_authenticate(self.prof2_user)
        response = self.client.post('/api/ensalamento/solicitacoes-troca/', {
            'alocacao_origem': self.aula1.pk,
            'alocacao_destino': self.aula2.pk,
            'tipo_troca': 'SALA', 'motivo': 'Teste',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_coordenacao_aprova_e_registra_historico_comparativo(self):
        solicitacao = SolicitacaoTroca.objects.create(
            alocacao_origem=self.aula1, alocacao_destino=self.aula2,
            professor=self.prof, sala_desejada=self.sala2,
            tipo_troca='SALA', motivo='Adequação',
        )
        self.client.force_authenticate(self.coord_user)
        response = self.client.post(f'/api/ensalamento/solicitacoes-troca/{solicitacao.pk}/decisao/', {'decisao': SolicitacaoTroca.Status.APROVADA}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.aula1.refresh_from_db()
        self.aula2.refresh_from_db()
        self.assertEqual(self.aula1.sala_id, self.sala2.pk)
        self.assertEqual(self.aula2.sala_id, self.sala1.pk)
        self.assertEqual(Historico.objects.filter(solicitacao_troca=solicitacao).count(), 2)
        registro = Historico.objects.filter(solicitacao_troca=solicitacao).first()
        self.assertTrue(registro.dados_anteriores)
        self.assertTrue(registro.dados_novos)
        self.assertEqual(registro.realizado_por_id, self.coord_user.pk)
        aviso = Notificacao.objects.get(destinatario=self.prof_user)
        self.assertEqual(aviso.titulo, "Solicitação aprovada")
        self.assertFalse(aviso.lida)

    def test_coordenacao_nao_aprova_sala_inativa(self):
        sala_inativa = Sala.objects.create(
            nome="S103",
            capacidade=30,
            tipo=Sala.Tipo.SALA_AULA,
            andar="1",
            ativa=False,
        )
        solicitacao = SolicitacaoTroca.objects.create(
            alocacao_origem=self.aula1,
            professor=self.prof,
            sala_desejada=sala_inativa,
            tipo_troca=SolicitacaoTroca.TipoTroca.SALA,
            motivo="Sala indisponível",
        )
        self.client.force_authenticate(self.coord_user)

        response = self.client.post(
            f"/api/ensalamento/solicitacoes-troca/{solicitacao.pk}/decisao/",
            {"decisao": SolicitacaoTroca.Status.APROVADA},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.aula1.refresh_from_db()
        solicitacao.refresh_from_db()
        self.assertEqual(self.aula1.sala_id, self.sala1.pk)
        self.assertEqual(solicitacao.status, SolicitacaoTroca.Status.PENDENTE)

    def test_troca_de_sala_no_mesmo_horario_e_atomica(self):
        outra_aula = Alocacao.objects.create(
            horario=self.horario1,
            professor=self.prof2,
            sala=self.sala2,
            turma=self.turma2,
            disciplina=self.disciplina,
            semestre=self.semestre,
            coordenador=self.coord_user,
        )
        solicitacao = SolicitacaoTroca.objects.create(
            alocacao_origem=self.aula1,
            alocacao_destino=outra_aula,
            professor=self.prof,
            sala_desejada=self.sala2,
            tipo_troca=SolicitacaoTroca.TipoTroca.SALA,
            motivo="Ajuste de sala",
        )
        self.client.force_authenticate(self.coord_user)

        response = self.client.post(
            f"/api/ensalamento/solicitacoes-troca/{solicitacao.pk}/decisao/",
            {"decisao": SolicitacaoTroca.Status.APROVADA},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.aula1.refresh_from_db()
        outra_aula.refresh_from_db()
        self.assertEqual(self.aula1.sala_id, self.sala2.pk)
        self.assertEqual(outra_aula.sala_id, self.sala1.pk)
        self.assertEqual(
            Historico.objects.filter(solicitacao_troca=solicitacao).count(),
            2,
        )

    def test_coordenacao_recusa_sem_alterar_alocacoes(self):
        solicitacao = SolicitacaoTroca.objects.create(
            alocacao_origem=self.aula1, alocacao_destino=self.aula2,
            professor=self.prof, sala_desejada=self.sala2,
            tipo_troca='SALA', motivo='Motivo',
        )
        self.client.force_authenticate(self.coord_user)
        response = self.client.post(f'/api/ensalamento/solicitacoes-troca/{solicitacao.pk}/decisao/', {'decisao': SolicitacaoTroca.Status.RECUSADA}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        solicitacao.refresh_from_db()
        self.aula1.refresh_from_db()
        self.assertEqual(solicitacao.status, SolicitacaoTroca.Status.RECUSADA)
        self.assertEqual(self.aula1.sala_id, self.sala1.pk)
        self.assertEqual(Historico.objects.filter(solicitacao_troca=solicitacao).count(), 0)

    def test_professor_nao_pode_decidir_solicitacao(self):
        solicitacao = SolicitacaoTroca.objects.create(
            alocacao_origem=self.aula1, alocacao_destino=self.aula2,
            professor=self.prof, sala_desejada=self.sala2,
            tipo_troca='SALA', motivo='Motivo',
        )
        self.client.force_authenticate(self.prof_user)
        response = self.client.post(f'/api/ensalamento/solicitacoes-troca/{solicitacao.pk}/decisao/', {'decisao': SolicitacaoTroca.Status.APROVADA}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
