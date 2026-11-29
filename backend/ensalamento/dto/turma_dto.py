from dataclasses import dataclass


@dataclass
class TurmaDTO:
    id: int
    qtd_aluno: int | None
    curso_id: int
    periodo: int
    turno: str
    grupo: int
