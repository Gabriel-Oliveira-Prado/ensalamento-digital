from dataclasses import dataclass
from datetime import time


@dataclass
class HorarioDTO:
    id: int
    dia_semana: int
    hora_inicio: time
    hora_fim: time
    turno: str
