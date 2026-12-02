import type { ClassroomKind, ClassroomType } from "@/hooks/classroom.hook";
import type { Course } from "@/hooks/courses.hook";
import type { Resource } from "@/hooks/resources.hook";
import type { Schedule } from "@/hooks/schedules.hook";
import type { Semester } from "@/hooks/semesters.hook";
import type { Turno } from "@/hooks/turmas.hook";
import { historyKey } from "@/services/allocations";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useQuery } from "@tanstack/react-query";

export interface HistoryUser {
    id: number;
    nome: string;
}

export interface HistoryRoomSummary {
    id: number;
    nome: string;
    tipo: ClassroomKind;
    bloco: string | null;
    andar: string | null;
    capacidade: number;
    ativa: boolean;
}

export interface HistoryTurma {
    id: number;
    curso: Course;
    periodo: number;
    turno: Turno;
    qtd_aluno: number | null;
    grupo: number;
}

export interface HistorySubject {
    id: number;
    curso: Course;
    nome: string;
    codigo: string | null;
    carga_horaria: number | null;
    recursos: Resource[];
}

export interface HistoryAllocation {
    id: number;
    horario: Schedule;
    professor: HistoryUser;
    sala: ClassroomType | null;
    turma: HistoryTurma | null;
    disciplina: HistorySubject;
    semestre: Semester;
    coordenador: HistoryUser | null;
    aviso_capacidade: string | null;
}

export interface HistorySnapshot {
    id?: number;
    alocacao_id?: number;
    sala_id?: number | null;
    sala?: string | null;
    horario_id?: number;
    dia_semana?: number;
    hora_inicio?: string;
    hora_fim?: string;
    professor_id?: number;
    disciplina_id?: number;
    turma_id?: number | null;
    semestre_id?: number;
    coordenador_id?: number | null;
}

export type HistorySnapshotData = HistorySnapshot | Record<string, unknown> | string | null;

export interface RoomHistoryEntry {
    id: number;
    data_alteracao: string;
    motivo: string | null;
    alocacao: HistoryAllocation;
    solicitacao_troca: number | null;
    usuario: HistoryUser | null;
    sala_anterior: HistoryRoomSummary | null;
    sala_nova: HistoryRoomSummary | null;
    sala: string | null;
    disciplina: string;
    dados_anteriores: HistorySnapshotData;
    dados_novos: HistorySnapshotData;
    realizado_por: HistoryUser | null;
}

interface UseRoomHistoryOptions {
    alocacaoId?: number;
    enabled?: boolean;
}

export function useRoomHistory(options: UseRoomHistoryOptions = {}) {
    const access = useAuthStore((s) => s.access);
    const { alocacaoId, enabled = true } = options;

    return useQuery({
        queryKey: [...historyKey, access, alocacaoId ?? "all"],
        queryFn: async ({ signal }) => {
            const res = await api.get<RoomHistoryEntry[]>("/ensalamento/historico/", {
                params: alocacaoId !== undefined ? { alocacao: alocacaoId } : undefined,
                signal,
            });
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access && enabled,
    });
}
