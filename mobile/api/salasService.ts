import type { Sala } from "../data/entities/sala";
import { authenticated } from "./django";

export type ApiSala = {
    id: number;
    nome: string;
    bloco: string | null;
    capacidade: number;
    ativa: boolean;
    recursos: { nome: string }[];
};

export const mapSala = (sala: ApiSala, ocupada = false): Sala => ({
    id: sala.id,
    nome: sala.nome,
    bloco: sala.bloco ?? "—",
    capacidade: sala.capacidade,
    ocupada,
    recursos: sala.recursos.map(({ nome }) => nome),
});

export async function buscarSalasNoIntervalo(data: string, inicio: string, fim: string): Promise<Sala[]> {
    const query = new URLSearchParams({ data, hora_inicio: inicio, hora_fim: fim });
    const [salas, livres] = await Promise.all([
        authenticated<ApiSala[]>("/ensalamento/salas/"),
        authenticated<{ salas: ApiSala[] }>(`/ensalamento/salas-livres/?${query}`),
    ]);
    const idsLivres = new Set(livres.salas.map(({ id }) => id));
    return salas.filter(({ ativa }) => ativa).map((sala) => mapSala(sala, !idsLivres.has(sala.id)));
}

export async function buscarSalasNoHorario(data: string, hora: string): Promise<Sala[]> {
    const [h, m] = hora.split(":").map(Number);
    const total = h * 60 + m + 1;
    const fim = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    return buscarSalasNoIntervalo(data, hora, fim);
}
