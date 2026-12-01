import { api } from "@/services/api";
import type { Resource } from "@/hooks/resources.hook";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type ClassroomKind = "Laboratório" | "Sala de aula";

export interface ClassroomCourse {
    id: number;
    nome: string;
    sigla: string | null;
    area: string;
}

export interface ClassroomType {
    id: number;
    nome: string;
    tipo: ClassroomKind;
    bloco?: string | null;
    andar: string;
    capacidade: number;
    ativa: boolean;
    cursos: ClassroomCourse[];
    recursos: Resource[];
}

export type CreateClassroomPayload = Omit<ClassroomType, "id" | "cursos" | "recursos"> & {
    recursos: number[];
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
