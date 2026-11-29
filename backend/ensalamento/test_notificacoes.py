from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from contas.models import Usuario

from .models import (
    Alocacao,
    Coordenador,
    Disciplina,
    Horario,
    Notificacao,
    Professor,
    Sala,
    Semestre,
    Turma,
)

BASE = "/api/ensalamento"


class NotificacoesBase(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = Usuario.objects.create_user(
            email="admin-notif@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.ADMINISTRADOR,
        )
        self.coord_usuario = Usuario.objects.create_user(
            email="coord-notif@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )
        self.prof_usuario = Usuario.objects.create_user(
            email="prof-notif@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )
        self.prof2_usuario = Usuario.objects.create_user(
            email="prof2-notif@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.PROFESSOR,
        )

        self.professor = Professor.objects.create(
            nome="Prof Um", matricula=880001, usuario=self.prof_usuario
        )
        self.professor2 = Professor.objects.create(
            nome="Prof Dois", matricula=880002, usuario=self.prof2_usuario
        )
        self.coordenador = Coordenador.objects.create(
            nome="Coord", usuario=self.coord_usuario
        )

        self.sala_a = Sala.objects.create(nome="N101", capacidade=40, tipo="Sala")
        self.sala_b = Sala.objects.create(nome="N102", capacidade=40, tipo="Sala")
        self.semestre = Semestre.objects.create(
            ano=2026, periodo=2, data_inicio="2026-08-01", data_fim="2026-12-15"
        )
        self.turma = Turma.objects.create(qtd_aluno=30, semestre=self.semestre)
        self.disciplina = Disciplina.objects.create(nome="Redes")
        self.horario = Horario.objects.create(
            dia="2026-11-20", hora_inicio="08:00:00", hora_fim="10:00:00"
        )
        self.horario_livre = Horario.objects.create(
            dia="2026-11-20", hora_inicio="10:00:00", hora_fim="12:00:00"
        )

    def criar_alocacao(self, **extra):
        dados = dict(
            horario=self.horario,
            professor=self.professor,
            sala=self.sala_a,
            turma=self.turma,
            disciplina=self.disciplina,
            coordenador=self.coordenador,
        )
        dados.update(extra)
        return Alocacao.objects.create(**dados)

    def dados_post(self, **extra):
        dados = {
            "horario": self.horario.id,
            "professor": self.professor.id,
            "sala": self.sala_a.id,
            "turma": self.turma.id,
            "disciplina": self.disciplina.id,
            "coordenador": self.coordenador.id,
        }
        dados.update(extra)
        return dados


class EventosGeramNotificacaoTests(NotificacoesBase):
    def test_criar_alocacao_notifica_o_professor(self):
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            f"{BASE}/alocacoes/", self.dados_post(), format="json"
        )

        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED)
        notificacao = Notificacao.objects.get(destinatario=self.prof_usuario)
        self.assertEqual(notificacao.tipo, Notificacao.Tipo.ALOCACAO_CRIADA)
        self.assertEqual(notificacao.alocacao_id, resposta.data["id"])
        self.assertIn("Redes", notificacao.mensagem)
        self.assertIn("N101", notificacao.mensagem)
        self.assertFalse(notificacao.lida)

    def test_alocacao_invalida_nao_gera_notificacao(self):
        self.criar_alocacao()
        Notificacao.objects.all().delete()
        self.client.force_authenticate(user=self.admin)

        # Mesma sala e horário: conflito.
        resposta = self.client.post(
            f"{BASE}/alocacoes/", self.dados_post(), format="json"
        )

        self.assertEqual(resposta.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(Notificacao.objects.count(), 0)

    def test_atualizar_alocacao_notifica_o_professor(self):
        alocacao = self.criar_alocacao()
        self.client.force_authenticate(user=self.admin)

        # Sala/horário só mudam pela rota /trocar/; aqui alteramos a disciplina.
        outra = Disciplina.objects.create(nome="Sistemas Operacionais")

        resposta = self.client.patch(
            f"{BASE}/alocacoes/{alocacao.id}/",
            {"disciplina": outra.id},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        notificacao = Notificacao.objects.get(destinatario=self.prof_usuario)
        self.assertEqual(notificacao.tipo, Notificacao.Tipo.ALOCACAO_ATUALIZADA)
        self.assertIn("Sistemas Operacionais", notificacao.mensagem)

    def test_trocar_professor_avisa_o_antigo_e_o_novo(self):
        alocacao = self.criar_alocacao()
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.patch(
            f"{BASE}/alocacoes/{alocacao.id}/",
            {"professor": self.professor2.id},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        antigo = Notificacao.objects.get(destinatario=self.prof_usuario)
        novo = Notificacao.objects.get(destinatario=self.prof2_usuario)
        self.assertEqual(antigo.tipo, Notificacao.Tipo.ALOCACAO_REMOVIDA)
        self.assertEqual(novo.tipo, Notificacao.Tipo.ALOCACAO_CRIADA)

    def test_remover_alocacao_notifica_e_preserva_notificacao(self):
        alocacao = self.criar_alocacao()
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.delete(f"{BASE}/alocacoes/{alocacao.id}/")

        self.assertEqual(resposta.status_code, status.HTTP_204_NO_CONTENT)
        notificacao = Notificacao.objects.get(destinatario=self.prof_usuario)
        self.assertEqual(notificacao.tipo, Notificacao.Tipo.ALOCACAO_REMOVIDA)
        self.assertIsNone(notificacao.alocacao)
        self.assertIn("Redes", notificacao.mensagem)

    def test_troca_notifica_com_o_motivo(self):
        alocacao = self.criar_alocacao()
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            f"{BASE}/alocacoes/{alocacao.id}/trocar/",
            {"sala": self.sala_b.id, "motivo": "Ar-condicionado quebrado"},
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        notificacao = Notificacao.objects.get(destinatario=self.prof_usuario)
        self.assertEqual(notificacao.tipo, Notificacao.Tipo.ALOCACAO_TROCADA)
        self.assertIn("Ar-condicionado quebrado", notificacao.mensagem)

    def test_troca_invalida_nao_gera_notificacao(self):
        alocacao = self.criar_alocacao()
        self.client.force_authenticate(user=self.admin)

        resposta = self.client.post(
            f"{BASE}/alocacoes/{alocacao.id}/trocar/",
            {"sala": self.sala_b.id},  # sem motivo
            format="json",
        )

        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Notificacao.objects.count(), 0)

    def test_ator_nao_recebe_a_propria_notificacao(self):
        # O usuário que executa a ação é o próprio dono da aula.
        from . import notificacoes

        alocacao = self.criar_alocacao()

        resultado = notificacoes.notificar_alocacao_criada(
            alocacao, ator=self.prof_usuario
        )

        self.assertIsNone(resultado)
        self.assertEqual(Notificacao.objects.count(), 0)


class ListagemNotificacoesTests(NotificacoesBase):
    url = f"{BASE}/notificacoes/"

    def setUp(self):
        super().setUp()
        self.alocacao = self.criar_alocacao()
        self.n1 = self.nova(self.prof_usuario, "Primeira")
        self.n2 = self.nova(self.prof_usuario, "Segunda")
        self.n3 = self.nova(self.prof_usuario, "Terceira")
        self.de_outro = self.nova(self.prof2_usuario, "De outro usuário")

    def nova(self, usuario, titulo, lida=False):
        return Notificacao.objects.create(
            destinatario=usuario,
            tipo=Notificacao.Tipo.ALOCACAO_CRIADA,
            titulo=titulo,
            mensagem="msg",
            alocacao=self.alocacao,
            lida=lida,
        )

    def test_exige_autenticacao(self):
        resposta = self.client.get(self.url)
        self.assertEqual(resposta.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_retorna_apenas_as_do_usuario_da_mais_nova_para_a_mais_antiga(self):
        self.client.force_authenticate(user=self.prof_usuario)

        resposta = self.client.get(self.url)

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        ids = [n["id"] for n in resposta.data["notificacoes"]]
        self.assertEqual(ids, [self.n3.id, self.n2.id, self.n1.id])
        self.assertEqual(resposta.data["nao_lidas"], 3)
        self.assertEqual(resposta.data["ultimo_id"], self.n3.id)

    def test_qualquer_perfil_consulta_as_proprias(self):
        self.client.force_authenticate(user=self.prof2_usuario)

        resposta = self.client.get(self.url)

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resposta.data["notificacoes"]), 1)

    def test_filtro_desde_retorna_somente_as_novas(self):
        self.client.force_authenticate(user=self.prof_usuario)

        resposta = self.client.get(self.url, {"desde": self.n2.id})

        ids = [n["id"] for n in resposta.data["notificacoes"]]
        self.assertEqual(ids, [self.n3.id])
        self.assertEqual(resposta.data["ultimo_id"], self.n3.id)

    def test_desde_invalido_retorna_400(self):
        self.client.force_authenticate(user=self.prof_usuario)

        resposta = self.client.get(self.url, {"desde": "abc"})

        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_filtro_nao_lidas(self):
        Notificacao.objects.filter(pk=self.n1.pk).update(lida=True)
        self.client.force_authenticate(user=self.prof_usuario)

        resposta = self.client.get(self.url, {"nao_lidas": "true"})

        ids = {n["id"] for n in resposta.data["notificacoes"]}
        self.assertEqual(ids, {self.n2.id, self.n3.id})
        self.assertEqual(resposta.data["nao_lidas"], 2)

    def test_sem_notificacoes_retorna_vazio(self):
        sem_notif = Usuario.objects.create_user(
            email="vazio@teste.com",
            password="SenhaForte@123456",
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )
        self.client.force_authenticate(user=sem_notif)

        resposta = self.client.get(self.url)

        self.assertEqual(resposta.data["notificacoes"], [])
        self.assertEqual(resposta.data["ultimo_id"], 0)
        self.assertEqual(resposta.data["nao_lidas"], 0)

    def test_limita_a_50_itens(self):
        for i in range(60):
            self.nova(self.prof_usuario, f"Extra {i}")
        self.client.force_authenticate(user=self.prof_usuario)

        resposta = self.client.get(self.url)

        self.assertEqual(len(resposta.data["notificacoes"]), 50)
        self.assertEqual(resposta.data["nao_lidas"], 63)


class MarcarLidasTests(NotificacoesBase):
    url = f"{BASE}/notificacoes/marcar-lidas/"

    def setUp(self):
        super().setUp()
        alocacao = self.criar_alocacao()
        criar = lambda usuario: Notificacao.objects.create(  # noqa: E731
            destinatario=usuario,
            tipo=Notificacao.Tipo.ALOCACAO_CRIADA,
            titulo="t",
            mensagem="m",
            alocacao=alocacao,
        )
        self.n1 = criar(self.prof_usuario)
        self.n2 = criar(self.prof_usuario)
        self.de_outro = criar(self.prof2_usuario)

    def test_marca_todas_do_usuario_sem_tocar_nas_de_outros(self):
        self.client.force_authenticate(user=self.prof_usuario)

        resposta = self.client.post(self.url, {}, format="json")

        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(resposta.data["marcadas"], 2)
        self.assertEqual(
            Notificacao.objects.filter(
                destinatario=self.prof_usuario, lida=False
            ).count(),
            0,
        )
        self.de_outro.refresh_from_db()
        self.assertFalse(self.de_outro.lida)

    def test_marca_apenas_os_ids_informados(self):
        self.client.force_authenticate(user=self.prof_usuario)

        resposta = self.client.post(
            self.url, {"ids": [self.n1.id]}, format="json"
        )

        self.assertEqual(resposta.data["marcadas"], 1)
        self.n1.refresh_from_db()
        self.n2.refresh_from_db()
        self.assertTrue(self.n1.lida)
        self.assertFalse(self.n2.lida)

    def test_nao_marca_notificacao_de_outro_usuario(self):
        self.client.force_authenticate(user=self.prof_usuario)

        resposta = self.client.post(
            self.url, {"ids": [self.de_outro.id]}, format="json"
        )

        self.assertEqual(resposta.data["marcadas"], 0)
        self.de_outro.refresh_from_db()
        self.assertFalse(self.de_outro.lida)

    def test_exige_autenticacao(self):
        resposta = self.client.post(self.url, {}, format="json")
        self.assertEqual(resposta.status_code, status.HTTP_401_UNAUTHORIZED)
