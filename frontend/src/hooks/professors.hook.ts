import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface Professor {
    id: number;
    nome: string;
    email: string | null;
    usuario: number | null;
}

export type CreateProfessorPayload = Omit<Professor, "id">;

export function useProfessors() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["professors", access],
        queryFn: async () => {
            const res = await api.get<Professor[]>("/ensalamento/professores/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useCreateProfessor() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateProfessorPayload) => {
            const res = await api.post<Professor>("/ensalamento/professores/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["professors"] });
        },
    });
}
