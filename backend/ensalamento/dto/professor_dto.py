from dataclasses import dataclass


@dataclass
class ProfessorDTO:
    id: int
    nome: str
    email: str | None
    usuario_id: int | None
