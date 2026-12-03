import type { HistoryAllocation, HistoryRoomSummary, HistoryUser } from "@/hooks/history.hook";
import { allocationsKey, domain, historyKey, requestsKey } from "@/services/allocations";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

export type SwapRequestStatus = "Pendente" | "Aprovada" | "Recusada";
export type SwapRequestType = "SALA" | "HORARIO" | "AMBOS";

export interface SwapRequest {
    id: number;
    data_solicitacao: string;
    alocacao_origem: HistoryAllocation;
    alocacao_destino: HistoryAllocation | null;
    professor: HistoryUser;
    sala_desejada: HistoryRoomSummary | null;
    tipo_troca: SwapRequestType;
    motivo: string;
    status: SwapRequestStatus;
}

export interface SwapDecisionPayload {
    id: number;
    decisao: "Aprovada" | "Recusada";
}

export interface SwapDecisionResponse {
    mensagem: string;
    solicitacao: SwapRequest;
}

export function useSwapRequests() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: [...requestsKey, access],
        queryFn: async ({ signal }) => {
            const res = await api.get<SwapRequest[]>(`${domain}solicitacoes-troca/`, { signal });
            return res.data;
        },
        staleTime: 1000 * 30,
        refetchOnWindowFocus: true,
        enabled: !!access,
        retry: (failureCount, error) => {
            if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                return false;
            }
            return failureCount < 1;
        },
    });
}

export function useDecideSwapRequest() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, decisao }: SwapDecisionPayload) => {
            const res = await api.post<SwapDecisionResponse>(`${domain}solicitacoes-troca/${id}/decisao/`, {
                decisao,
            });
            return res.data;
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: requestsKey }),
                queryClient.invalidateQueries({ queryKey: allocationsKey }),
                queryClient.invalidateQueries({ queryKey: ["allocations"] }),
                queryClient.invalidateQueries({ queryKey: historyKey }),
            ]);
        },
    });
}
