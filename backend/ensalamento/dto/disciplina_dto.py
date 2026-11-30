from dataclasses import dataclass


@dataclass
class DisciplinaDTO:
    id: int
    nome: str
    curso_id: int
    codigo: str | None = None
    carga_horaria: int | None = None
