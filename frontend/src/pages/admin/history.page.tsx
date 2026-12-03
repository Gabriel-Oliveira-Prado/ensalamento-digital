import { InputSelect } from "@/components/input.select";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { useRoomHistory, type HistorySnapshotData, type RoomHistoryEntry } from "@/hooks/history.hook";
import { formatApiError } from "@/services/allocations";
import { usePageHeaderStore } from "@/stores/header.store";
import { formatDateTimeBR } from "@/utils/date";
import { formatHistoryDateTime, formatTurmaShort, toLocalDateKey } from "@/utils/swap.formatters";
import { AlertCircle, ArrowRight, Clock, Download, RefreshCw, Search, SearchX, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const PAGE_SIZE = 8;
const ALL = "all";

type PeriodFilter = "7" | "30" | "90" | "all";

const PERIOD_OPTIONS: { label: string; value: PeriodFilter }[] = [
    { label: "7 dias", value: "7" },
    { label: "30 dias", value: "30" },
    { label: "90 dias", value: "90" },
    { label: "Todo o período", value: "all" },
];

function extractSnapshotRoom(snapshot: HistorySnapshotData): string | null {
    if (!snapshot) return null;
    if (typeof snapshot === "string") {
        const trimmed = snapshot.trim();
        if (!trimmed.startsWith("{")) return null;
        try {
            const parsed = JSON.parse(trimmed) as { sala?: unknown };
            return typeof parsed.sala === "string" && parsed.sala.trim() ? parsed.sala.trim() : null;
        } catch {
            return null;
        }
    }
    const raw = (snapshot as { sala?: unknown }).sala;
    return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function getPreviousRoomName(entry: RoomHistoryEntry): string {
    return entry.sala_anterior?.nome ?? extractSnapshotRoom(entry.dados_anteriores) ?? "Sem sala";
}

function getNewRoomName(entry: RoomHistoryEntry): string {
    return (
        entry.sala_nova?.nome ??
        extractSnapshotRoom(entry.dados_novos) ??
        entry.alocacao.sala?.nome ??
        entry.sala ??
        "Sem sala"
    );
}

function getChangedByName(entry: RoomHistoryEntry): string {
    return entry.realizado_por?.nome ?? entry.usuario?.nome ?? "—";
}

function getTurmaDisplay(entry: RoomHistoryEntry): string {
    const subject = entry.alocacao.disciplina.nome || entry.disciplina;
    const turmaShort = formatTurmaShort(entry.alocacao.turma);
    return turmaShort ? `${subject} · ${turmaShort}` : subject;
}

function escapeCsvCell(value: string): string {
    const normalized = value.replace(/\r?\n/g, " ");
    if (/[",;\n]/.test(normalized)) {
        return `"${normalized.replace(/"/g, '""')}"`;
    }
    return normalized;
}

function downloadHistoryCsv(entries: RoomHistoryEntry[]) {
    const headers = [
        "Data e hora",
        "Turma",
        "Sala anterior",
        "Sala nova",
        "Professor afetado",
        "Alterado por",
        "Motivo",
        "Aviso",
    ];

    const rows = entries.map((entry) => [
        formatDateTimeBR(entry.data_alteracao) || entry.data_alteracao,
        getTurmaDisplay(entry),
        getPreviousRoomName(entry),
        getNewRoomName(entry),
        entry.alocacao.professor.nome,
        getChangedByName(entry),
        entry.motivo?.trim() || "—",
        "Enviado",
    ]);

    const csvContent =
        "\uFEFF" + [headers, ...rows].map((row) => row.map((cell) => escapeCsvCell(cell)).join(",")).join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `historico-trocas-${toLocalDateKey(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export function HistoryPage() {
    const setPageHeader = usePageHeaderStore((s) => s.setPageHeader);
    const resetPageHeader = usePageHeaderStore((s) => s.resetPageHeader);

    const [search, setSearch] = useState("");
    const [period, setPeriod] = useState<PeriodFilter>("30");
    const [changedBy, setChangedBy] = useState<string>(ALL);
    const [page, setPage] = useState(1);
    const [referenceTime] = useState(() => Date.now());

    const historyQuery = useRoomHistory();

    useEffect(() => {
        setPageHeader({
            shortTitle: "Histórico",
            spanTitle: " de trocas",
            shortDescription: "Quem trocou, quando e por quê.",
            spanDescription: " Cada troca avisa os professores afetados.",
        });
        return () => resetPageHeader();
    }, [setPageHeader, resetPageHeader]);

    const allEntries = useMemo(() => historyQuery.data ?? [], [historyQuery.data]);

    const changedByOptions = useMemo(() => {
        const names = Array.from(
            new Set(
                allEntries
                    .map((entry) => entry.realizado_por?.nome ?? entry.usuario?.nome)
                    .filter((name): name is string => Boolean(name && name.trim()))
            )
        ).sort((a, b) => a.localeCompare(b, "pt-BR"));

        return [{ label: "Todos", value: ALL }, ...names.map((name) => ({ label: name, value: name }))];
    }, [allEntries]);

    const filteredEntries = useMemo(() => {
        const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
        const cutoffTime = period === "all" ? null : referenceTime - Number(period) * 86400000;

        return allEntries.filter((entry) => {
            if (cutoffTime !== null) {
                const entryTime = new Date(entry.data_alteracao).getTime();
                if (!Number.isNaN(entryTime) && entryTime < cutoffTime) {
                    return false;
                }
            }

            if (changedBy !== ALL) {
                const author = entry.realizado_por?.nome ?? entry.usuario?.nome ?? "";
                if (author !== changedBy) {
                    return false;
                }
            }

            if (normalizedSearch) {
                const haystack = [
                    entry.alocacao.disciplina.nome,
                    entry.disciplina,
                    entry.alocacao.professor.nome,
                    formatTurmaShort(entry.alocacao.turma),
                    entry.alocacao.turma?.curso.nome,
                    getPreviousRoomName(entry),
                    getNewRoomName(entry),
                    getChangedByName(entry),
                    entry.motivo,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLocaleLowerCase("pt-BR");

                if (!haystack.includes(normalizedSearch)) {
                    return false;
                }
            }

            return true;
        });
    }, [allEntries, search, period, changedBy, referenceTime]);

    const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const startIndex = (safePage - 1) * PAGE_SIZE;
    const endIndex = Math.min(startIndex + PAGE_SIZE, filteredEntries.length);
    const pageEntries = filteredEntries.slice(startIndex, endIndex);

    const hasActiveFilters = search.trim() !== "" || period !== ALL || changedBy !== ALL;

    function handleSearchChange(value: string) {
        setSearch(value);
        setPage(1);
    }

    function handlePeriodChange(value: string) {
        setPeriod(value as PeriodFilter);
        setPage(1);
    }

    function handleChangedByChange(value: string) {
        setChangedBy(value);
        setPage(1);
    }

    function handleClearFilters() {
        setSearch("");
        setPeriod(ALL);
        setChangedBy(ALL);
        setPage(1);
    }

    function handleExportCsv() {
        if (filteredEntries.length === 0) return;
        downloadHistoryCsv(filteredEntries);
        toast.add({
            title: "CSV exportado",
            description: `${filteredEntries.length} ${filteredEntries.length === 1 ? "registro exportado" : "registros exportados"}.`,
            type: "success",
        });
    }

    const isLoading = historyQuery.isPending;

    return (
        <div className="flex min-w-0 flex-1 flex-col gap-5">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="relative w-full sm:w-72">
                    <Search className="text-apoio pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
                    <Input
                        id="busca-historico"
                        value={search}
                        onChange={(event) => handleSearchChange(event.target.value)}
                        placeholder="Buscar professor, turma ou sala"
                        aria-label="Buscar professor, turma ou sala"
                        className="border-paragrafo/50 text-black-nassau placeholder:text-apoio/80 h-11 rounded-xl bg-white pr-9 pl-9 text-sm"
                    />
                    {search && (
                        <button
                            type="button"
                            aria-label="Limpar busca"
                            onClick={() => handleSearchChange("")}
                            className="text-apoio hover:text-black-nassau absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md p-1"
                        >
                            <X className="size-3.5" />
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:contents">
                    <InputSelect
                        label="Período:"
                        items={PERIOD_OPTIONS}
                        value={period}
                        onValueChange={handlePeriodChange}
                        className="rounded-xl px-3.5 sm:w-auto sm:max-w-none"
                    />
                    <InputSelect
                        label="Alterado por:"
                        items={changedByOptions}
                        value={changedBy}
                        disabled={isLoading}
                        onValueChange={handleChangedByChange}
                        className="rounded-xl px-3.5 sm:w-auto sm:max-w-none"
                    />
                </div>

                <Button
                    type="button"
                    variant="outline"
                    disabled={isLoading || filteredEntries.length === 0}
                    onClick={handleExportCsv}
                    className="border-paragrafo/50 text-black-nassau h-11 cursor-pointer rounded-xl bg-white px-5 font-bold hover:bg-white/80 sm:ml-auto"
                >
                    <Download className="size-4" />
                    Exportar CSV
                </Button>
            </div>

            {/* Table / States Container */}
            <div className="border-paragrafo/40 overflow-hidden rounded-2xl border bg-white">
                {isLoading ? (
                    <HistoryTableSkeleton />
                ) : historyQuery.isError ? (
                    <div className="py-12">
                        <Empty>
                            <EmptyHeader>
                                <EmptyMedia
                                    variant="icon"
                                    className="bg-destructive/10 text-destructive size-11 rounded-xl"
                                >
                                    <AlertCircle className="size-5" />
                                </EmptyMedia>
                                <EmptyTitle className="text-black-nassau text-base font-bold">
                                    Falha ao carregar o histórico
                                </EmptyTitle>
                                <EmptyDescription className="text-apoio">
                                    {formatApiError(historyQuery.error)}
                                </EmptyDescription>
                            </EmptyHeader>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void historyQuery.refetch()}
                                className="border-paragrafo/60 text-black-nassau cursor-pointer bg-white font-semibold"
                            >
                                <RefreshCw className="size-4" />
                                Tentar novamente
                            </Button>
                        </Empty>
                    </div>
                ) : allEntries.length === 0 ? (
                    <div className="py-14">
                        <Empty>
                            <EmptyHeader>
                                <EmptyMedia
                                    variant="icon"
                                    className="bg-foreground-nassau text-apoio size-11 rounded-xl"
                                >
                                    <Clock className="size-5" />
                                </EmptyMedia>
                                <EmptyTitle className="text-black-nassau text-base font-bold">
                                    Nenhuma troca registrada
                                </EmptyTitle>
                                <EmptyDescription className="text-apoio">
                                    Quando alterações de sala ou horário forem realizadas pela coordenação, o histórico
                                    completo aparecerá aqui.
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    </div>
                ) : filteredEntries.length === 0 ? (
                    <div className="py-14">
                        <Empty>
                            <EmptyHeader>
                                <EmptyMedia
                                    variant="icon"
                                    className="bg-foreground-nassau text-apoio size-11 rounded-xl"
                                >
                                    <SearchX className="size-5" />
                                </EmptyMedia>
                                <EmptyTitle className="text-black-nassau text-base font-bold">
                                    Nenhuma troca encontrada
                                </EmptyTitle>
                                <EmptyDescription className="text-apoio">
                                    Nenhum registro corresponde aos filtros aplicados. Tente ajustar o termo de busca, o
                                    período ou o responsável pela alteração.
                                </EmptyDescription>
                            </EmptyHeader>
                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleClearFilters}
                                    className="border-paragrafo/60 text-black-nassau cursor-pointer bg-white font-semibold"
                                >
                                    Limpar filtros
                                </Button>
                            )}
                        </Empty>
                    </div>
                ) : (
                    <Table>
                        <TableHeader className="bg-[#f8fafc]">
                            <TableRow className="border-paragrafo/40 hover:bg-transparent">
                                <TableHead className="text-apoio h-12 px-5 text-xs font-semibold">
                                    Data e hora
                                </TableHead>
                                <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">Turma</TableHead>
                                <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">Troca</TableHead>
                                <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">
                                    Professor afetado
                                </TableHead>
                                <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">
                                    Alterado por
                                </TableHead>
                                <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">Motivo</TableHead>
                                <TableHead className="text-apoio h-12 px-5 text-right text-xs font-semibold">
                                    Aviso
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {pageEntries.map((entry) => {
                                const previousRoom = getPreviousRoomName(entry);
                                const newRoom = getNewRoomName(entry);
                                const reason = entry.motivo?.trim() || "—";

                                return (
                                    <TableRow
                                        key={entry.id}
                                        className="border-paragrafo/35 hover:bg-foreground-nassau/30"
                                    >
                                        <TableCell className="text-black-nassau px-5 py-4 text-xs font-bold tabular-nums">
                                            {formatHistoryDateTime(entry.data_alteracao)}
                                        </TableCell>
                                        <TableCell className="text-black-nassau max-w-56 truncate px-4 py-4 text-xs font-medium">
                                            <span title={getTurmaDisplay(entry)}>{getTurmaDisplay(entry)}</span>
                                        </TableCell>
                                        <TableCell className="px-4 py-4">
                                            <div className="inline-flex items-center gap-2">
                                                <span className="bg-black-nassau inline-flex min-w-14 items-center justify-center rounded-md px-2.5 py-1 text-xs font-bold text-white">
                                                    {previousRoom}
                                                </span>
                                                <ArrowRight
                                                    className="text-apoio size-3.5 shrink-0"
                                                    aria-hidden="true"
                                                />
                                                <span className="bg-green-nassau inline-flex min-w-14 items-center justify-center rounded-md px-2.5 py-1 text-xs font-bold text-white">
                                                    {newRoom}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-black-nassau px-4 py-4 text-xs font-medium">
                                            {entry.alocacao.professor.nome}
                                        </TableCell>
                                        <TableCell className="text-apoio px-4 py-4 text-xs">
                                            {getChangedByName(entry)}
                                        </TableCell>
                                        <TableCell className="text-apoio max-w-52 truncate px-4 py-4 text-xs">
                                            <span title={reason}>{reason}</span>
                                        </TableCell>
                                        <TableCell className="px-5 py-4 text-right">
                                            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                                Enviado
                                            </span>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                )}
            </div>

            {/* Footer Pagination */}
            {isLoading ? (
                <div className="flex items-center justify-between gap-4">
                    <Skeleton className="bg-paragrafo/40 h-4 w-36" />
                    <div className="flex items-center gap-2">
                        <Skeleton className="bg-paragrafo/40 h-9 w-22 rounded-xl" />
                        <Skeleton className="bg-paragrafo/40 h-9 w-22 rounded-xl" />
                    </div>
                </div>
            ) : (
                !historyQuery.isError &&
                filteredEntries.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-apoio text-xs font-medium">
                            {safePage === 1
                                ? `Mostrando ${pageEntries.length} de ${filteredEntries.length} ${filteredEntries.length === 1 ? "troca" : "trocas"}`
                                : `Mostrando ${startIndex + 1}–${endIndex} de ${filteredEntries.length} trocas`}
                        </p>

                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={safePage <= 1}
                                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                                className="border-paragrafo/50 text-black-nassau h-9 cursor-pointer rounded-xl bg-white px-4 text-xs font-bold hover:bg-white/80"
                            >
                                Anterior
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={safePage >= totalPages}
                                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                                className="border-paragrafo/50 text-black-nassau h-9 cursor-pointer rounded-xl bg-white px-4 text-xs font-bold hover:bg-white/80"
                            >
                                Próxima
                            </Button>
                        </div>
                    </div>
                )
            )}
        </div>
    );
}

function HistoryTableSkeleton() {
    return (
        <div role="status" aria-label="Carregando histórico de trocas">
            <Table>
                <TableHeader className="bg-[#f8fafc]">
                    <TableRow className="border-paragrafo/40 hover:bg-transparent">
                        <TableHead className="text-apoio h-12 px-5 text-xs font-semibold">Data e hora</TableHead>
                        <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">Turma</TableHead>
                        <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">Troca</TableHead>
                        <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">Professor afetado</TableHead>
                        <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">Alterado por</TableHead>
                        <TableHead className="text-apoio h-12 px-4 text-xs font-semibold">Motivo</TableHead>
                        <TableHead className="text-apoio h-12 px-5 text-right text-xs font-semibold">Aviso</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {Array.from({ length: PAGE_SIZE }).map((_, index) => (
                        <TableRow key={index} className="border-paragrafo/35 hover:bg-transparent">
                            <TableCell className="px-5 py-4">
                                <Skeleton className="bg-foreground-nassau h-4 w-24" />
                            </TableCell>
                            <TableCell className="px-4 py-4">
                                <Skeleton className="bg-foreground-nassau h-4 w-36" />
                            </TableCell>
                            <TableCell className="px-4 py-4">
                                <div className="inline-flex items-center gap-2">
                                    <Skeleton className="bg-foreground-nassau h-6 w-14 rounded-md" />
                                    <Skeleton className="bg-foreground-nassau size-3.5 rounded-full" />
                                    <Skeleton className="bg-foreground-nassau h-6 w-14 rounded-md" />
                                </div>
                            </TableCell>
                            <TableCell className="px-4 py-4">
                                <Skeleton className="bg-foreground-nassau h-4 w-24" />
                            </TableCell>
                            <TableCell className="px-4 py-4">
                                <Skeleton className="bg-foreground-nassau h-4 w-20" />
                            </TableCell>
                            <TableCell className="px-4 py-4">
                                <Skeleton className="bg-foreground-nassau h-4 w-32" />
                            </TableCell>
                            <TableCell className="px-5 py-4 text-right">
                                <Skeleton className="bg-foreground-nassau ml-auto h-5 w-16 rounded-full" />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}
