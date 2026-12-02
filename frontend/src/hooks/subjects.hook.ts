import type { Resource } from "@/hooks/resources.hook";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Course } from "./courses.hook";

export interface Subject {
    id: number;
    curso: Course;
    nome: string;
    codigo: string | null;
    carga_horaria: number | null;
    recursos: Resource[];
}

export type CreateSubjectPayload = Omit<Subject, "id" | "curso" | "recursos"> & {
    curso: number;
    recursos: number[];
};

export function useSubjects() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["subjects", access],
        queryFn: async () => {
            const res = await api.get<Subject[]>("/ensalamento/disciplinas/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useCreateSubject() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateSubjectPayload) => {
            const res = await api.post<Subject>("/ensalamento/disciplinas/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["subjects"] });
        },
    });
}
