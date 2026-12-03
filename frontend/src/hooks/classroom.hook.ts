import type { Resource } from "@/hooks/resources.hook";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Course } from "./courses.hook";

export type ClassroomKind = "Laboratório" | "Sala de aula";

export interface ClassroomType {
    id: number;
    nome: string;
    tipo: ClassroomKind;
    bloco?: string | null;
    andar: string;
    capacidade: number;
    ativa: boolean;
    cursos: Course[];
    recursos: Resource[];
}

export type CreateClassroomPayload = Omit<ClassroomType, "id" | "cursos" | "recursos"> & {
    recursos: number[];
};

export type UpdateClassroomPayload = {
    id: number;
    data: Partial<CreateClassroomPayload>;
};

export function useClassrooms() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["classrooms", access],
        queryFn: async () => {
            const res = await api.get<ClassroomType[]>("/ensalamento/salas/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useCreateClassroom() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateClassroomPayload) => {
            const res = await api.post<ClassroomType>("/ensalamento/salas/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classrooms"] });
        },
    });
}

export function useUpdateClassroom() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, data }: UpdateClassroomPayload) => {
            const res = await api.patch<ClassroomType>(`/ensalamento/salas/${id}/`, data);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classrooms"] });
            queryClient.invalidateQueries({ queryKey: ["allocations"] });
            queryClient.invalidateQueries({ queryKey: ["alocacoes"] });
        },
    });
}

export function useDeleteClassroom() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: number) => {
            await api.delete(`/ensalamento/salas/${id}/`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["classrooms"] });
            queryClient.invalidateQueries({ queryKey: ["allocations"] });
            queryClient.invalidateQueries({ queryKey: ["alocacoes"] });
        },
    });
}
