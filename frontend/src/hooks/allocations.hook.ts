import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ClassroomType } from "./classroom.hook";
import type { Schedule } from "./schedules.hook";
import type { Semester } from "./semesters.hook";
import type { Subject } from "./subjects.hook";
import type { Turma } from "./turmas.hook";

export interface Allocation {
    id: number;
    horario: Schedule;
    professor: {
        id: number;
        nome: string;
    };
    sala: ClassroomType | null;
    turma: Turma | null;
    disciplina: Subject;
    semestre: Semester;
    coordenador: {
        id: number;
        nome: string;
    } | null;
    aviso_capacidade: string | null;
}

export type CreateAllocationPayload = Omit<Allocation, "id">;

export function useAllocations() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["allocations", access],
        queryFn: async () => {
            const res = await api.get<Allocation[]>("/ensalamento/alocacoes/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useCreateAllocation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateAllocationPayload) => {
            const res = await api.post<Allocation>("/ensalamento/allocacoes/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["allocations"] });
        },
    });
}
