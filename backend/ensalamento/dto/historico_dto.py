from dataclasses import dataclass
from datetime import datetime


@dataclass
class HistoricoDTO:
    id: int
    data_alteracao: datetime
    motivo: str | None
    alocacao_id: int
    usuario_id: int
    sala_anterior_id: int | None = None
    sala_nova_id: int | None = None
    solicitacao_troca_id: int | None = None
