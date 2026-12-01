import { api } from "./api";
import { isAxiosError } from "axios";

export type Named = { id: number; nome: string };
export type Room = Named & { bloco: string | null; ativa: boolean };
export type Course = Named & { sigla: string | null };
export type Semester = {
    id: number;
    ano: number;
    periodo: number;
    data_inicio: string | null;
    data_fim: string | null;
};
export type Schedule = {
    id: number;
    dia_semana: number;
    hora_inicio: string;
    hora_fim: string;
};
export type Group = {
    id: number;
    periodo: number;
    grupo: number;
    turno: string;
    curso: Course;
};
export type Allocation = {
    id: number;
    horario: Schedule;
    professor: Named;
    sala: Room | null;
    turma: Group | null;
    disciplina: Named & { curso: Course };
    semestre: Semester;
    aviso_capacidade: string | null;
};

export const allocationsKey = ["alocacoes"] as const;
export const historyKey = ["historico"] as const;
export const requestsKey = ["solicitacoes-troca"] as const;
export const domain = "/ensalamento/";

export async function list<T>(route: string, signal?: AbortSignal): Promise<T[]> {
    return (await api.get<T[]>(domain + route + "/", { signal })).data;
}

export function formatApiError(error: unknown): string {
    if (isAxiosError(error)) {
        const data = error.response?.data;
        const message = data?.detalhe ?? data?.detail;
        if (typeof message === "string") {
            return error.response?.status === 409 ? `Conflito de alocação. ${message}` : message;
        }
    }
    return "Não foi possível concluir a operação.";
}

export const groupLabel = (group: Group) =>
    `${group.curso.sigla ?? group.curso.nome} · ${group.periodo}º período · Grupo ${group.grupo} · ${group.turno}`;
export const semesterLabel = ({ ano, periodo }: Semester) => `${ano}.${periodo}`;
