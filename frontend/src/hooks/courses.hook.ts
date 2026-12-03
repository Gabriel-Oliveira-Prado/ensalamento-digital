import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface Course {
    id: number;
    nome: string;
    sigla: string | null;
    area: string;
}

export type CreateCoursePayload = Omit<Course, "id">;

export type UpdateCoursePayload = {
    id: number;
    data: Partial<CreateCoursePayload>;
};

export function useCourses() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["courses", access],
        queryFn: async () => {
            const res = await api.get<Course[]>("/ensalamento/cursos/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useCreateCourse() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateCoursePayload) => {
            const res = await api.post<Course>("/ensalamento/cursos/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["courses"] });
        },
    });
}

export function useUpdateCourse() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, data }: UpdateCoursePayload) => {
            const res = await api.patch<Course>(`/ensalamento/cursos/${id}/`, data);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["courses"] });
            queryClient.invalidateQueries({ queryKey: ["subjects"] });
            queryClient.invalidateQueries({ queryKey: ["turmas"] });
            queryClient.invalidateQueries({ queryKey: ["classrooms"] });
        },
    });
}

export function useDeleteCourse() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: number) => {
            await api.delete(`/ensalamento/cursos/${id}/`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["courses"] });
            queryClient.invalidateQueries({ queryKey: ["subjects"] });
            queryClient.invalidateQueries({ queryKey: ["turmas"] });
            queryClient.invalidateQueries({ queryKey: ["classrooms"] });
        },
    });
}
