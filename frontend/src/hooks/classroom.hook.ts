import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useQuery } from "@tanstack/react-query";

export interface ClassroomType {
    id: number;
    nome: string;
    capacidade: number;
    tipo: string;
}

export function useClassrooms() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["classrooms", access],
        queryFn: async () => (await api.get<ClassroomType[]>("/ensalamento/salas/")).data,
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}
