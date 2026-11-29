from dataclasses import dataclass


@dataclass
class CursoDTO:
    id: int
    nome: str
    area: str
    sigla: str | None = None
