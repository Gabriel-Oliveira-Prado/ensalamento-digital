import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useQuery } from "@tanstack/react-query";

export type Turno = "Manhã" | "Tarde" | "Noite";

export interface Turma {
    id: number;
    curso: number;
    periodo: number;
    turno: Turno;
    qtd_aluno: number | null;
    grupo: number;
}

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
