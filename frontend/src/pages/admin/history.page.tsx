import { groupLabel, historyKey, list, type Allocation, type Named } from "@/services/allocations";
import { usePageHeaderStore } from "@/stores/header.store";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import "../../assets/styles/history.css";

type History = {
    id: number;
    data_alteracao: string;
    motivo: string;
    realizado_por: Named | null;
    sala_anterior: Named | null;
    sala_nova: Named | null;
    alocacao: Allocation;
};

export function HistoryPage() {
    const setPageHeader = usePageHeaderStore((s) => s.setPageHeader);
    const resetPageHeader = usePageHeaderStore((s) => s.resetPageHeader);
    const [search, setSearch] = useState("");
    const query = useQuery({
        queryKey: historyKey,
        queryFn: ({ signal }) => list<History>("historico", signal),
    });

    useEffect(() => {
        setPageHeader({
            shortTitle: "Histórico",
            shortDescription: "Consulte o histórico de alterações.",
        });
        return () => resetPageHeader();
    }, [setPageHeader, resetPageHeader]);

    const entries = (query.data ?? []).filter((item) => {
        const { disciplina, professor, turma } = item.alocacao;
        return [
            disciplina.nome,
            professor.nome,
            turma && groupLabel(turma),
            item.sala_anterior?.nome,
            item.sala_nova?.nome,
            item.realizado_por?.nome,
            item.motivo,
        ]
            .join(" ")
            .toLocaleLowerCase("pt-BR")
            .includes(search.trim().toLocaleLowerCase("pt-BR"));
    });
    return (
        <div className="historyMain overflow-x-auto">
            <div className="filtering">
                <input
                    id="busca"
                    aria-label="Buscar histórico"
                    placeholder="Busque por turma, professor ou sala"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
            </div>
            {query.isPending && <p role="status">Carregando histórico…</p>}
            {query.isError && (
                <button onClick={() => void query.refetch()}>Falha ao carregar histórico. Tentar novamente</button>
            )}
            {query.data && entries.length === 0 && <p>Nenhuma alteração encontrada.</p>}
            {entries.length > 0 && (
                <table className="historyTable">
                    <thead>
                        <tr>
                            <th>Data e hora</th>
                            <th>Disciplina</th>
                            <th>Professor</th>
                            <th>Sala anterior</th>
                            <th>Sala nova</th>
                            <th>Alterado por</th>
                            <th>Motivo</th>
                        </tr>
                    </thead>
                    <tbody>
                        {entries.map((item) => (
                            <tr key={item.id}>
                                <td>{new Date(item.data_alteracao).toLocaleString("pt-BR")}</td>
                                <td>{item.alocacao.disciplina.nome}</td>
                                <td>{item.alocacao.professor.nome}</td>
                                <td>{item.sala_anterior?.nome ?? "Sem sala"}</td>
                                <td>{item.sala_nova?.nome ?? "Sem sala"}</td>
                                <td>{item.realizado_por?.nome ?? "—"}</td>
                                <td>{item.motivo}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
