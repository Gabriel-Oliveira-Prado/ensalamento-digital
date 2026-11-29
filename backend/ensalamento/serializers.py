from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field

from config.exceptions import ConflitoEnsalamento

from .models import (
    Alocacao,
    Coordenador,
    Disciplina,
    Dispositivo,
    Historico,
    Horario,
    NecessitaDe,
    Notificacao,
    Possui,
    Professor,
    Recurso,
    Sala,
    Semestre,
    Turma,
    Curso,
    SalaCurso,
)


class ErroConflitoSerializer(serializers.Serializer):
    erro = serializers.CharField()
    detalhe = serializers.CharField()


class CursoSerializer(serializers.ModelSerializer):
    def validate_sigla(self, value):
        return value or None

    class Meta:
        model = Curso
        fields = ["id", "nome", "sigla", "area"]


class SalaCursoSerializer(serializers.ModelSerializer):
    class Meta:
        model = SalaCurso
        fields = ["id", "sala", "curso"]


class RecursoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Recurso
        fields = ["id", "nome"]
        read_only_fields = ["id"]

    def validate_nome(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("O nome do recurso não pode ficar vazio.")
        return value


class SalaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Sala
        fields = ["id", "nome", "capacidade", "tipo", "bloco", "andar", "ativa"]
        read_only_fields = ["id"]

    def validate_nome(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("O nome da sala não pode ficar vazio.")
        return value

    def validate_tipo(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("O tipo da sala não pode ficar vazio.")
        return value

    def validate_capacidade(self, value):
        if value <= 0:
            raise serializers.ValidationError("A capacidade deve ser maior que zero.")
        return value


class DisciplinaSerializer(serializers.ModelSerializer):
    def validate_codigo(self, value):
        return value or None

    def validate_carga_horaria(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError(
                "A carga horária deve ser maior que zero."
            )
        return value

    class Meta:
        model = Disciplina
        fields = ["id", "nome", "curso", "codigo", "carga_horaria"]
        read_only_fields = ["id"]

    def validate_nome(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError(
                "O nome da disciplina não pode ficar vazio."
            )
        return value


class SemestreSerializer(serializers.ModelSerializer):
    class Meta:
        model = Semestre
        fields = [
            "id",
            "ano",
            "periodo",
            "data_inicio",
            "data_fim",
        ]
        read_only_fields = ["id"]

    def validate(self, attrs):
        data_inicio = attrs.get(
            "data_inicio",
            getattr(self.instance, "data_inicio", None),
        )
        data_fim = attrs.get(
            "data_fim",
            getattr(self.instance, "data_fim", None),
        )

        if data_inicio and data_fim and data_fim < data_inicio:
            raise serializers.ValidationError(
                {"data_fim": "A data final não pode ser anterior à inicial."}
            )

        return attrs


class TurmaSerializer(serializers.ModelSerializer):
    periodo = serializers.IntegerField(min_value=1, max_value=12)
    grupo = serializers.IntegerField(min_value=1, required=False)

    class Meta:
        model = Turma
        fields = ["id", "curso", "periodo", "turno", "qtd_aluno", "grupo"]
        read_only_fields = ["id"]

    def validate_qtd_aluno(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError(
                "A quantidade de alunos deve ser maior que zero."
            )
        return value


class HorarioSerializer(serializers.ModelSerializer):
    dia_semana = serializers.IntegerField(min_value=1, max_value=6)

    class Meta:
        model = Horario
        fields = ["id", "dia_semana", "hora_inicio", "hora_fim", "turno"]
        read_only_fields = ["id"]

    def validate(self, attrs):
        if self.instance and Alocacao.objects.filter(horario=self.instance).exists():
            if any(
                getattr(self.instance, key) != value for key, value in attrs.items()
            ):
                raise serializers.ValidationError(
                    "Horário utilizado por alocações: crie outro horário e use a rota de troca."
                )
        hora_inicio = attrs.get(
            "hora_inicio",
            getattr(self.instance, "hora_inicio", None),
        )
        hora_fim = attrs.get(
            "hora_fim",
            getattr(self.instance, "hora_fim", None),
        )

        if hora_inicio and hora_fim and hora_fim <= hora_inicio:
            raise serializers.ValidationError(
                {"hora_fim": "A hora final deve ser posterior à inicial."}
            )

        return attrs


class PossuiSerializer(serializers.ModelSerializer):
    class Meta:
        model = Possui
        fields = ["id", "sala", "recurso"]
        read_only_fields = ["id"]

    def validate(self, attrs):
        sala = attrs.get("sala", getattr(self.instance, "sala", None))
        recurso = attrs.get(
            "recurso",
            getattr(self.instance, "recurso", None),
        )

        if sala is None or recurso is None:
            return attrs

        consulta = Possui.objects.filter(sala=sala, recurso=recurso)

        if self.instance:
            consulta = consulta.exclude(pk=self.instance.pk)

        if consulta.exists():
            raise serializers.ValidationError(
                "Este recurso já está associado a esta sala."
            )

        return attrs


class NecessitaDeSerializer(serializers.ModelSerializer):
    class Meta:
        model = NecessitaDe
        fields = ["id", "disciplina", "recurso"]
        read_only_fields = ["id"]

    def validate(self, attrs):
        disciplina = attrs.get(
            "disciplina",
            getattr(self.instance, "disciplina", None),
        )
        recurso = attrs.get(
            "recurso",
            getattr(self.instance, "recurso", None),
        )

        if disciplina is None or recurso is None:
            return attrs

        consulta = NecessitaDe.objects.filter(
            disciplina=disciplina,
            recurso=recurso,
        )

        if self.instance:
            consulta = consulta.exclude(pk=self.instance.pk)

        if consulta.exists():
            raise serializers.ValidationError(
                "Este recurso já é exigido por esta disciplina."
            )

        return attrs


class ProfessorSerializer(serializers.ModelSerializer):
    def validate_email(self, value):
        return value or None

    class Meta:
        model = Professor
        fields = ["id", "nome", "email", "usuario"]
        read_only_fields = ["id"]

    def validate_nome(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError(
                "O nome do professor não pode ficar vazio."
            )
        return value

    def validate_usuario(self, usuario):
        from contas.models import Usuario

        if usuario is not None and usuario.tipo != Usuario.TipoUsuario.PROFESSOR:
            raise serializers.ValidationError(
                "O usuário vinculado deve ter o tipo PROFESSOR."
            )
        return usuario


class CoordenadorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coordenador
        fields = ["id", "nome", "usuario"]
        read_only_fields = ["id"]

    def validate_nome(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError(
                "O nome do coordenador não pode ficar vazio."
            )
        return value

    def validate_usuario(self, usuario):
        from contas.models import Usuario

        if usuario.tipo != Usuario.TipoUsuario.COORDENADOR:
            raise serializers.ValidationError(
                "O usuário vinculado deve ter o tipo COORDENADOR."
            )
        return usuario


class AlocacaoSerializer(serializers.ModelSerializer):
    aviso_capacidade = serializers.SerializerMethodField()

    class Meta:
        model = Alocacao
        fields = [
            "id",
            "horario",
            "professor",
            "sala",
            "turma",
            "disciplina",
            "coordenador",
            "semestre",
            "aviso_capacidade",
        ]
        read_only_fields = ["id", "aviso_capacidade"]
        # Conflitos são tratados abaixo com HTTP 409, incluindo sobreposições.
        validators = []

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_aviso_capacidade(self, obj):
        if (
            obj.turma
            and obj.sala
            and obj.turma.qtd_aluno is not None
            and obj.turma.qtd_aluno > obj.sala.capacidade
        ):
            return "A quantidade de alunos da turma é maior que a capacidade da sala."

        return None

    def validate(self, attrs):
        horario = attrs.get(
            "horario",
            getattr(self.instance, "horario", None),
        )
        professor = attrs.get(
            "professor",
            getattr(self.instance, "professor", None),
        )
        sala = attrs.get(
            "sala",
            getattr(self.instance, "sala", None),
        )
        turma = attrs.get(
            "turma",
            getattr(self.instance, "turma", None),
        )
        disciplina = attrs.get(
            "disciplina",
            getattr(self.instance, "disciplina", None),
        )

        # Alterações de sala/horário devem usar a rota específica,
        # que exige motivo e registra o histórico.
        if self.instance and not self.context.get("permitir_troca", False):
            sala_alterada = "sala" in attrs and sala != self.instance.sala
            horario_alterado = "horario" in attrs and horario != self.instance.horario

            if sala_alterada or horario_alterado:
                raise serializers.ValidationError(
                    {
                        "detail": (
                            "Alterações de sala ou horário devem ser feitas "
                            "pela rota /alocacoes/{id}/trocar/."
                        )
                    }
                )

        semestre = attrs.get("semestre", getattr(self.instance, "semestre", None))
        coordenador = attrs.get(
            "coordenador", getattr(self.instance, "coordenador", None)
        )
        if coordenador and coordenador.tipo != "COORDENADOR":
            raise serializers.ValidationError(
                {"coordenador": "Informe o usuário de um coordenador."}
            )
        conflitos = Alocacao.objects.filter(semestre=semestre)

        if self.instance:
            conflitos = conflitos.exclude(pk=self.instance.pk)

        if horario and sala:
            conflito = conflitos.filter(
                sala=sala,
                horario__dia_semana=horario.dia_semana,
                horario__hora_inicio__lt=horario.hora_fim,
                horario__hora_fim__gt=horario.hora_inicio,
            ).exists()

            if conflito:
                raise ConflitoEnsalamento(
                    "conflito_sala",
                    "A sala já está ocupada nesse horário.",
                )

        if horario and professor:
            conflito = conflitos.filter(
                professor=professor,
                horario__dia_semana=horario.dia_semana,
                horario__hora_inicio__lt=horario.hora_fim,
                horario__hora_fim__gt=horario.hora_inicio,
            ).exists()

            if conflito:
                raise ConflitoEnsalamento(
                    "conflito_professor",
                    "O professor já possui uma aula nesse horário.",
                )

        if horario and turma:
            conflito = conflitos.filter(
                turma=turma,
                horario__dia_semana=horario.dia_semana,
                horario__hora_inicio__lt=horario.hora_fim,
                horario__hora_fim__gt=horario.hora_inicio,
            ).exists()

            if conflito:
                raise ConflitoEnsalamento(
                    "conflito_turma",
                    "A turma já possui uma aula nesse horário.",
                )

        if sala and disciplina:
            recursos_necessarios = set(
                NecessitaDe.objects.filter(disciplina=disciplina).values_list(
                    "recurso_id", flat=True
                )
            )

            recursos_disponiveis = set(
                Possui.objects.filter(sala=sala).values_list("recurso_id", flat=True)
            )

            recursos_ausentes = recursos_necessarios - recursos_disponiveis

            if recursos_ausentes:
                nomes = list(
                    Recurso.objects.filter(id__in=recursos_ausentes).values_list(
                        "nome", flat=True
                    )
                )

                raise serializers.ValidationError(
                    {
                        "erro": "recursos_insuficientes",
                        "detalhe": (
                            "A sala não possui todos os recursos "
                            "necessários para esta disciplina."
                        ),
                        "recursos_ausentes": nomes,
                    }
                )

        return attrs


class TrocaAlocacaoSerializer(serializers.Serializer):
    sala = serializers.PrimaryKeyRelatedField(
        queryset=Sala.objects.all(),
        required=False,
        allow_null=True,
    )
    horario = serializers.PrimaryKeyRelatedField(
        queryset=Horario.objects.all(),
        required=False,
    )
    motivo = serializers.CharField(max_length=255)

    def validate_motivo(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("O motivo da troca é obrigatório.")
        return value

    def validate(self, attrs):
        alocacao = self.context.get("alocacao")

        if alocacao is None:
            raise serializers.ValidationError(
                "A alocação não foi informada para validação."
            )

        if "sala" not in attrs and "horario" not in attrs:
            raise serializers.ValidationError(
                "Informe a nova sala e/ou o novo horário."
            )

        nova_sala = attrs.get("sala", alocacao.sala)
        novo_horario = attrs.get("horario", alocacao.horario)

        if nova_sala == alocacao.sala and novo_horario == alocacao.horario:
            raise serializers.ValidationError(
                "A troca não altera a sala nem o horário."
            )

        validador = AlocacaoSerializer(
            instance=alocacao,
            data={
                "sala": nova_sala.pk if nova_sala else None,
                "horario": novo_horario.pk,
            },
            partial=True,
            context={"permitir_troca": True},
        )
        validador.is_valid(raise_exception=True)

        return attrs


class HistoricoSerializer(serializers.ModelSerializer):
    sala = serializers.CharField(
        source="alocacao.sala.nome",
        read_only=True,
        allow_null=True,
    )
    disciplina = serializers.CharField(
        source="alocacao.disciplina.nome",
        read_only=True,
    )

    class Meta:
        model = Historico
        fields = [
            "id",
            "data_alteracao",
            "motivo",
            "alocacao",
            "solicitacao_troca",
            "usuario",
            "sala_anterior",
            "sala_nova",
            "sala",
            "disciplina",
        ]
        read_only_fields = fields


class TrocaRespostaSerializer(serializers.Serializer):
    alocacao = AlocacaoSerializer(read_only=True)
    historico = HistoricoSerializer(read_only=True)


class ErroDataPainelSerializer(serializers.Serializer):
    detail = serializers.CharField()


class MinhasAulasSerializer(serializers.ModelSerializer):
    professor = serializers.CharField(
        source="professor.nome",
        read_only=True,
    )

    disciplina = serializers.CharField(
        source="disciplina.nome",
        read_only=True,
    )

    sala = serializers.CharField(
        source="sala.nome",
        read_only=True,
        allow_null=True,
    )

    dia_semana = serializers.IntegerField(
        source="horario.dia_semana",
        read_only=True,
    )

    hora_inicio = serializers.TimeField(
        source="horario.hora_inicio",
        read_only=True,
    )

    hora_fim = serializers.TimeField(
        source="horario.hora_fim",
        read_only=True,
    )

    class Meta:
        model = Alocacao
        fields = [
            "id",
            "professor",
            "disciplina",
            "sala",
            "turma",
            "dia_semana",
            "semestre",
            "hora_inicio",
            "hora_fim",
        ]
        read_only_fields = fields


# ============================================================
# PAINEL
# ============================================================


class PainelAulaSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    hora_inicio = serializers.CharField()
    hora_fim = serializers.CharField()
    sala = serializers.CharField(allow_null=True)
    disciplina = serializers.CharField()
    professor = serializers.CharField()
    turma = serializers.CharField(allow_null=True)
    situacao = serializers.ChoiceField(
        choices=[
            "agendada",
            "encerrada",
            "em_andamento",
            "proxima",
        ]
    )


class PainelSerializer(serializers.Serializer):
    data = serializers.DateField()
    atualizado_em = serializers.DateTimeField()
    aulas = PainelAulaSerializer(many=True)

    
# ============================================================
# NOTIFICACOES E DISPOSITIVOS
# ============================================================

class DispositivoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Dispositivo
        fields = [
            "id",
            "token",
            "criado_em",
            "ativo",
        ]
        read_only_fields = [
            "id",
            "criado_em",
        ]


class NotificacaoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notificacao
        fields = [
            "id",
            "titulo",
            "mensagem",
            "lida",
            "criada_em",
        ]
        read_only_fields = [
            "id",
            "lida",
            "criada_em",
        ]
class DispositivoRegistroSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=255)


class SalasLivresResponseSerializer(serializers.Serializer):
    data = serializers.DateField()
    hora_inicio = serializers.CharField()
    hora_fim = serializers.CharField()
    total_salas_livres = serializers.IntegerField()
    salas = SalaSerializer(many=True)


class NotificacaoLidaResponseSerializer(serializers.Serializer):
    mensagem = serializers.CharField()