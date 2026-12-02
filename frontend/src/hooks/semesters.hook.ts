import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface Semester {
    id: number;
    ano: number;
    periodo: number;
    data_inicio: string;
    data_fim: string;
}

export type CreateSemesterPayload = Omit<Semester, "id">;

export function useSemesters() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["semesters", access],
        queryFn: async () => {
            const res = await api.get<Semester[]>("/ensalamento/semestres/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useCreateSemester() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateSemesterPayload) => {
            const res = await api.post<Semester>("/ensalamento/semestres/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["semesters"] });
        },
    });
}
