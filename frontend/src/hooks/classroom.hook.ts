import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useResourcesStore } from "@/stores/resources.store";
import { useQuery } from "@tanstack/react-query";

export interface ClassroomType {
    id: number;
    nome: string;
    tipo: "Laboratório" | "Sala de aula";
    bloco: string;
    andar: string;
    capacidade: number;
    ativa: boolean;
    cursos: number[];
    recursos: number[];
}

export function useClassrooms() {
    const access = useAuthStore((s) => s.access);
    const setResources = useResourcesStore((s) => s.setResources);

    return useQuery({
        queryKey: ["classrooms", access],
        queryFn: async () => {
            const res = await api.get<ClassroomType[]>("/ensalamento/salas/");
            setResources(res.data);
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}
