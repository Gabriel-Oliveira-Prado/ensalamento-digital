import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type Turno = "Manhã" | "Tarde" | "Noite";

export interface Turma {
    id: number;
    curso: number;
    periodo: number;
    turno: Turno;
    qtd_aluno: number | null;
    grupo: number;
}

export type CreateTurmaPayload = Omit<Turma, "id">;

export function useTurmas() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["turmas", access],
        queryFn: async () => {
            const res = await api.get<Turma[]>("/ensalamento/turmas/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useCreateTurma() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateTurmaPayload) => {
            const res = await api.post<Turma>("/ensalamento/turmas/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["turmas"] });
        },
    });
}
