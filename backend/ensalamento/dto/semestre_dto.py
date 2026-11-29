from dataclasses import dataclass
from datetime import date


@dataclass
class SemestreDTO:
    id: int
    ano: int
    periodo: int
    data_inicio: date | None
    data_fim: date | None
