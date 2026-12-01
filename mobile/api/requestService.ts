import type { Aula } from "../data/entities/aula";
import type { Sala } from "../data/entities/sala";
import type { Solicitacao } from "../data/entities/solicitacao";
import { authenticated } from "./django";
import { buscarSalasNoIntervalo } from "./salasService";

const endpoint = "/ensalamento/solicitacoes-troca/";

type ApiSolicitacao = {
    id: number;
    status: string;
    motivo: string;
    alocacao_origem: { disciplina: { nome: string } };
    sala_desejada: { nome: string } | null;
};

const mapSolicitacao = (item: ApiSolicitacao): Solicitacao => ({
    id: item.id,
    turma: item.alocacao_origem.disciplina.nome,
    detalhe: [item.sala_desejada?.nome, item.motivo].filter(Boolean).join(" · "),
    status: item.status === "Pendente" ? "pendente" : item.status === "Aprovada" ? "aceito" : "cancelada",
});

export async function buscarSalasParaTroca(aula: Aula): Promise<Sala[]> {
    const salas = await buscarSalasNoIntervalo(aula.data, aula.horaInicio, aula.horaFim);
    return salas.filter((sala) => sala.id !== aula.sala?.id);
}

export async function buscarSolicitacoes(): Promise<Solicitacao[]> {
    return (await authenticated<ApiSolicitacao[]>(endpoint)).map(mapSolicitacao);
}

export async function criarSolicitacao(aula: Aula, sala: Sala, motivo: string): Promise<Solicitacao> {
    const criada = await authenticated<ApiSolicitacao>(endpoint, {
        alocacao_origem: Number(aula.id),
        sala_desejada: sala.id,
        tipo_troca: "SALA",
        motivo: motivo.trim(),
    });
    return mapSolicitacao(criada);
}
