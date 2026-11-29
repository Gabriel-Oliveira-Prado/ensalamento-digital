from dataclasses import dataclass
from datetime import date


@dataclass
class SolicitacaoTrocaDTO:
    id: int
    motivo: str
    status: str
    tipo_troca: str
    alocacao_origem_id: int
    alocacao_destino_id: int | None
    professor_solicitante_id: int
    sala_desejada_id: int
    data_solicitacao: date
