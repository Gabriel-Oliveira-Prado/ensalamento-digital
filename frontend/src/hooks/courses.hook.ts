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
