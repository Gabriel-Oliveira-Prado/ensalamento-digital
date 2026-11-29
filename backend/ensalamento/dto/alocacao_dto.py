from dataclasses import dataclass


@dataclass
class AlocacaoDTO:
    id: int
    horario_id: int
    professor_id: int
    sala_id: int | None
    turma_id: int | None
    disciplina_id: int
    coordenador_id: int | None
    semestre_id: int
