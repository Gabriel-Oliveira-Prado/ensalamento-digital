import { Button } from "@/components/ui/button";
import {
    allocationsKey,
    domain,
    formatApiError,
    historyKey,
    list,
    requestsKey,
    type Allocation,
    type Named,
} from "@/services/allocations";
import { api } from "@/services/api";
import { usePageHeaderStore } from "@/stores/header.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

type ChangeRequest = {
    id: number;
    status: string;
    motivo: string;
    professor: Named;
    alocacao_origem: Allocation;
    sala_desejada: Named | null;
};

export function RequestPage() {
    const setPageHeader = usePageHeaderStore((s) => s.setPageHeader);
    const resetPageHeader = usePageHeaderStore((s) => s.resetPageHeader);
    const client = useQueryClient();
    const query = useQuery({
        queryKey: requestsKey,
        queryFn: ({ signal }) => list<ChangeRequest>("solicitacoes-troca", signal),
    });
    const decision = useMutation({
        mutationFn: ({ id, decisao }: { id: number; decisao: "Aprovada" | "Recusada" }) =>
            api.post(`${domain}solicitacoes-troca/${id}/decisao/`, { decisao }),
        onSuccess: async () => {
            await Promise.all(
                [requestsKey, allocationsKey, historyKey].map((queryKey) => client.invalidateQueries({ queryKey }))
            );
        },
    });

    useEffect(() => {
        setPageHeader({
            shortTitle: "Solicitações",
            shortDescription: "Analise as solicitações de troca.",
        });
        return () => resetPageHeader();
    }, [setPageHeader, resetPageHeader]);

    return (
        <div className="space-y-3">
            {query.isPending && <p role="status">Carregando solicitações…</p>}
            {query.isError && (
                <button onClick={() => void query.refetch()}>Falha ao carregar solicitações. Tentar novamente</button>
            )}
            {query.data?.length === 0 && <p>Nenhuma solicitação encontrada.</p>}
            {decision.isError && <p role="alert">{formatApiError(decision.error)}</p>}
            {query.data?.map((item) => (
                <article key={item.id} className="space-y-2 rounded border bg-white p-4">
                    <h2 className="font-bold">
                        {item.alocacao_origem.disciplina.nome} · {item.professor.nome}
                    </h2>
                    <p>
                        {item.alocacao_origem.sala?.nome ?? "Sem sala"} → {item.sala_desejada?.nome ?? "Sem sala"}
                    </p>
                    <p>{item.motivo}</p>
                    <p>{item.status}</p>
                    {item.status === "Pendente" && (
                        <div className="flex gap-2">
                            <Button
                                disabled={decision.isPending}
                                onClick={() => decision.mutate({ id: item.id, decisao: "Aprovada" })}
                            >
                                Aprovar
                            </Button>
                            <Button
                                disabled={decision.isPending}
                                variant="outline"
                                onClick={() => decision.mutate({ id: item.id, decisao: "Recusada" })}
                            >
                                Recusar
                            </Button>
                        </div>
                    )}
                </article>
            ))}
        </div>
    );
}
