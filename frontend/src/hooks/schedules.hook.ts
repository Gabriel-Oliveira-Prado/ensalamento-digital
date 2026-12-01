import type { Turno } from "@/hooks/turmas.hook";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface Schedule {
    id: number;
    dia_semana: number;
    hora_inicio: string;
    hora_fim: string;
    turno: Turno;
}

export type CreateSchedulePayload = Omit<Schedule, "id">;

export function useSchedules() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["schedules", access],
        queryFn: async () => {
            const res = await api.get<Schedule[]>("/ensalamento/horarios/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useCreateSchedule() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateSchedulePayload) => {
            const res = await api.post<Schedule>("/ensalamento/horarios/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["schedules"] });
        },
    });
}
