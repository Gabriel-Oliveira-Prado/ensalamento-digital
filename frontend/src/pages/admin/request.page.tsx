import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAllocations } from "@/hooks/allocations.hook";
import { useClassrooms } from "@/hooks/classroom.hook";
import { useRoomHistory } from "@/hooks/history.hook";
import { useDecideSwapRequest, useSwapRequests, type SwapRequest, type SwapRequestStatus } from "@/hooks/requests.hook";
import { formatApiError } from "@/services/allocations";
import { useAuthStore } from "@/stores/auth.store";
import { usePageHeaderStore } from "@/stores/header.store";
import { isSameDay, normalizeTime } from "@/utils/date";
import {
    evaluateSwapRequest,
    formatBlockLabel,
    formatProfessorTitle,
    formatRelativeRequestDate,
    formatTurmaShort,
    formatWeekdayShort,
    getNameInitials,
    toLocalDateKey,
    type SwapValidationResult,
} from "@/utils/swap.formatters";
import { cn } from "cn";
import { AlertCircle, ArrowRight, CheckCircle2, Inbox, RefreshCw, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const STATUS_TABS: { value: SwapRequestStatus; label: string }[] = [
    { value: "Pendente", label: "Pendentes" },
    { value: "Aprovada", label: "Aprovadas" },
    { value: "Recusada", label: "Recusadas" },
];

const AVATAR_TONES = [
    "bg-[#e6f4f4] text-green-nassau",
    "bg-[#e8f1fb] text-sky-nassau",
    "bg-[#eef2f7] text-blue-nassau",
];

function getAvatarTone(id: number): string {
    return AVATAR_TONES[Math.abs(id) % AVATAR_TONES.length];
}

export function RequestPage() {
    const setPageHeader = usePageHeaderStore((s) => s.setPageHeader);
    const resetPageHeader = usePageHeaderStore((s) => s.resetPageHeader);
    const user = useAuthStore((s) => s.user);

    const [activeTab, setActiveTab] = useState<SwapRequestStatus>("Pendente");
    const [pendingAction, setPendingAction] = useState<{ id: number; decisao: "Aprovada" | "Recusada" } | null>(null);
    const [sessionDecidedToday, setSessionDecidedToday] = useState<Record<number, "Aprovada" | "Recusada">>({});

    const requestsQuery = useSwapRequests();
    const allocationsQuery = useAllocations();
    const classroomsQuery = useClassrooms();
    const historyQuery = useRoomHistory();
    const decisionMutation = useDecideSwapRequest();

    const canDecide = !user || user.tipo === "COORDENADOR" || user.tipo === "ADMINISTRADOR";

    useEffect(() => {
        setPageHeader({
            shortTitle: "Solicitações",
            spanTitle: " de troca de sala",
            shortDescription: "Só a coordenação altera o ensalamento.",
            spanDescription: " Professores solicitam, você decide.",
        });
        return () => resetPageHeader();
    }, [setPageHeader, resetPageHeader]);

    const approvedTodayIdsFromHistory = useMemo(() => {
        const ids = new Set<number>();
        const today = new Date();
        for (const entry of historyQuery.data ?? []) {
            if (entry.solicitacao_troca !== null && isSameDay(new Date(entry.data_alteracao), today)) {
                ids.add(entry.solicitacao_troca);
            }
        }
        return ids;
    }, [historyQuery.data]);

    const counts = useMemo(() => {
        const requests = requestsQuery.data ?? [];
        const todayKey = toLocalDateKey(new Date());

        let pending = 0;
        let approvedToday = 0;
        let refusedToday = 0;

        for (const req of requests) {
            if (req.status === "Pendente") {
                pending += 1;
            } else if (req.status === "Aprovada") {
                const isToday =
                    approvedTodayIdsFromHistory.has(req.id) ||
                    sessionDecidedToday[req.id] === "Aprovada" ||
                    req.data_solicitacao === todayKey;
                if (isToday) approvedToday += 1;
            } else if (req.status === "Recusada") {
                const isToday = sessionDecidedToday[req.id] === "Recusada" || req.data_solicitacao === todayKey;
                if (isToday) refusedToday += 1;
            }
        }

        return { pending, approvedToday, refusedToday };
    }, [requestsQuery.data, approvedTodayIdsFromHistory, sessionDecidedToday]);

    const filteredRequests = useMemo(
        () => (requestsQuery.data ?? []).filter((item) => item.status === activeTab),
        [requestsQuery.data, activeTab]
    );

    const validationsById = useMemo(() => {
        const map = new Map<number, SwapValidationResult>();
        for (const item of filteredRequests) {
            if (item.status === "Pendente") {
                map.set(item.id, evaluateSwapRequest(item, allocationsQuery.data, classroomsQuery.data));
            }
        }
        return map;
    }, [filteredRequests, allocationsQuery.data, classroomsQuery.data]);

    function handleDecision(id: number, decisao: "Aprovada" | "Recusada") {
        setPendingAction({ id, decisao });
        decisionMutation.mutate(
            { id, decisao },
            {
                onSuccess: () => {
                    setSessionDecidedToday((prev) => ({ ...prev, [id]: decisao }));
                    toast.add({
                        title: decisao === "Aprovada" ? "Solicitação aprovada" : "Solicitação recusada",
                        description:
                            decisao === "Aprovada"
                                ? "O ensalamento foi atualizado e o professor foi notificado."
                                : "A solicitação foi recusada e o professor foi notificado.",
                        type: "success",
                    });
                },
                onError: (error) => {
                    toast.add({
                        title: "Não foi possível registrar a decisão",
                        description: formatApiError(error),
                        type: "error",
                    });
                },
                onSettled: () => {
                    setPendingAction(null);
                },
            }
        );
    }

    const isLoading = requestsQuery.isPending;

    return (
        <TooltipProvider>
            <div className="flex min-w-0 flex-1 flex-col gap-5">
                {/* KPI Cards */}
                <section aria-label="Resumo de solicitações" className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                    <KpiCard
                        accentClassName="bg-gold-nassau"
                        value={counts.pending}
                        label="Pendentes"
                        isLoading={isLoading}
                        isActive={activeTab === "Pendente"}
                        onClick={() => setActiveTab("Pendente")}
                    />
                    <KpiCard
                        accentClassName="bg-green-nassau"
                        value={counts.approvedToday}
                        label="Aprovadas hoje"
                        isLoading={isLoading}
                        isActive={activeTab === "Aprovada"}
                        onClick={() => setActiveTab("Aprovada")}
                    />
                    <KpiCard
                        accentClassName="bg-red-nassau"
                        value={counts.refusedToday}
                        label="Recusadas hoje"
                        isLoading={isLoading}
                        isActive={activeTab === "Recusada"}
                        onClick={() => setActiveTab("Recusada")}
                    />
                </section>

                {/* Status Tabs */}
                <div
                    role="tablist"
                    aria-label="Filtrar solicitações por situação"
                    className="border-paragrafo/60 flex items-center gap-6 border-b"
                >
                    {STATUS_TABS.map((tab) => {
                        const selected = activeTab === tab.value;
                        return (
                            <button
                                key={tab.value}
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                onClick={() => setActiveTab(tab.value)}
                                className={cn(
                                    "-mb-px cursor-pointer border-b-2 pb-2.5 text-sm transition-colors",
                                    selected
                                        ? "border-black-nassau text-black-nassau font-bold"
                                        : "text-apoio hover:text-black-nassau border-transparent font-medium"
                                )}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* Content */}
                {isLoading ? (
                    <RequestsSkeleton />
                ) : requestsQuery.isError ? (
                    <div className="border-paragrafo/40 rounded-2xl border bg-white py-10">
                        <Empty>
                            <EmptyHeader>
                                <EmptyMedia
                                    variant="icon"
                                    className="bg-destructive/10 text-destructive size-11 rounded-xl"
                                >
                                    <AlertCircle className="size-5" />
                                </EmptyMedia>
                                <EmptyTitle className="text-black-nassau text-base font-bold">
                                    Falha ao carregar solicitações
                                </EmptyTitle>
                                <EmptyDescription className="text-apoio">
                                    {formatApiError(requestsQuery.error)}
                                </EmptyDescription>
                            </EmptyHeader>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void requestsQuery.refetch()}
                                className="border-paragrafo/60 text-black-nassau cursor-pointer bg-white font-semibold"
                            >
                                <RefreshCw className="size-4" />
                                Tentar novamente
                            </Button>
                        </Empty>
                    </div>
                ) : filteredRequests.length === 0 ? (
                    <RequestsEmptyState tab={activeTab} />
                ) : (
                    <div className="space-y-3" role="tabpanel">
                        {filteredRequests.map((item) => {
                            const validation = validationsById.get(item.id);
                            const isRowBusy = pendingAction?.id === item.id;
                            const busyDecision = isRowBusy ? pendingAction.decisao : null;

                            return (
                                <RequestCard
                                    key={item.id}
                                    request={item}
                                    validation={validation}
                                    canDecide={canDecide}
                                    isBusy={isRowBusy}
                                    busyDecision={busyDecision}
                                    disabled={decisionMutation.isPending}
                                    onDecide={(decisao) => handleDecision(item.id, decisao)}
                                />
                            );
                        })}
                    </div>
                )}
            </div>
        </TooltipProvider>
    );
}

interface KpiCardProps {
    accentClassName: string;
    value: number;
    label: string;
    isLoading: boolean;
    isActive: boolean;
    onClick: () => void;
}

function KpiCard({ accentClassName, value, label, isLoading, isActive, onClick }: KpiCardProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                "border-paragrafo/40 flex w-full cursor-pointer items-center gap-4 rounded-2xl border bg-white px-5 py-4 text-left transition-all hover:shadow-xs",
                isActive && "ring-blue-nassau/15 ring-2"
            )}
        >
            <span className={cn("h-9 w-1 shrink-0 rounded-full", accentClassName)} aria-hidden="true" />
            {isLoading ? (
                <div className="flex items-center gap-3">
                    <Skeleton className="bg-foreground-nassau h-8 w-10 rounded-md" />
                    <Skeleton className="bg-foreground-nassau h-4 w-24 rounded-md" />
                </div>
            ) : (
                <div className="flex items-baseline gap-3">
                    <span className="text-black-nassau text-3xl leading-none font-bold tabular-nums">{value}</span>
                    <span className="text-apoio text-sm font-medium">{label}</span>
                </div>
            )}
        </button>
    );
}

interface RequestCardProps {
    request: SwapRequest;
    validation?: SwapValidationResult;
    canDecide: boolean;
    isBusy: boolean;
    busyDecision: "Aprovada" | "Recusada" | null;
    disabled: boolean;
    onDecide: (decisao: "Aprovada" | "Recusada") => void;
}

function RequestCard({ request, validation, canDecide, isBusy, busyDecision, disabled, onDecide }: RequestCardProps) {
    const origem = request.alocacao_origem;
    const destino = request.alocacao_destino;

    const originRoomName = origem.sala?.nome ?? "Sem sala";
    const originRoomBlock = formatBlockLabel(origem.sala?.bloco);

    const targetRoom =
        request.tipo_troca === "HORARIO"
            ? origem.sala
            : request.tipo_troca === "SALA" && destino
              ? destino.sala
              : request.sala_desejada;
    const targetRoomName = targetRoom?.nome ?? "Sem sala";
    const targetRoomBlock = formatBlockLabel(targetRoom?.bloco);

    const turmaShort = formatTurmaShort(origem.turma);
    const scheduleShort = `${formatWeekdayShort(origem.horario.dia_semana)} ${normalizeTime(origem.horario.hora_inicio)}`;
    const subtitleParts = [origem.disciplina.nome, turmaShort, scheduleShort].filter(Boolean);

    const isPending = request.status === "Pendente";
    const hasHardConflict = isPending && validation?.kind === "conflict";

    const accentBarClass = isPending
        ? validation?.kind === "conflict"
            ? "bg-red-nassau"
            : validation?.kind === "warning"
              ? "bg-gold-nassau"
              : "bg-green-nassau"
        : request.status === "Aprovada"
          ? "bg-green-nassau"
          : "bg-red-nassau";

    const badgeClass = isPending
        ? validation?.kind === "conflict"
            ? "bg-red-50 text-red-700"
            : validation?.kind === "warning"
              ? "bg-amber-50 text-amber-800"
              : "bg-emerald-50 text-emerald-700"
        : request.status === "Aprovada"
          ? "bg-emerald-50 text-emerald-700"
          : "bg-red-50 text-red-700";

    const badgeLabel = isPending ? (validation?.label ?? "Sem conflito") : request.status;
    const relativeDate = formatRelativeRequestDate(request.data_solicitacao);

    return (
        <article className="border-paragrafo/40 relative overflow-hidden rounded-2xl border bg-white px-5 py-4 transition-shadow hover:shadow-xs">
            <span className={cn("absolute inset-y-3 left-0 w-1 rounded-r-full", accentBarClass)} aria-hidden="true" />

            <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1.25fr)_auto_auto] lg:gap-6">
                {/* Professor & details */}
                <div className="flex min-w-0 items-start gap-3.5 pl-1">
                    <div
                        className={cn(
                            "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                            getAvatarTone(request.professor.id)
                        )}
                        aria-hidden="true"
                    >
                        {getNameInitials(request.professor.nome)}
                    </div>

                    <div className="min-w-0 flex-1">
                        <h2 className="text-black-nassau truncate text-sm font-bold">
                            {formatProfessorTitle(request.professor.nome)}
                        </h2>
                        <p className="text-apoio mt-0.5 truncate text-xs">{subtitleParts.join(" · ")}</p>
                        <p className="text-black-nassau/85 mt-2 text-xs leading-relaxed">
                            <span className="text-apoio font-medium">Motivo: </span>
                            {request.motivo}
                        </p>
                    </div>
                </div>

                {/* Room swap pills + conflict badge */}
                <div className="flex flex-col items-start lg:items-start">
                    <div className="flex items-center gap-2.5">
                        <div className="bg-black-nassau flex min-w-20 flex-col items-center justify-center rounded-lg px-3.5 py-1.5 text-white">
                            <span className="text-sm leading-tight font-bold whitespace-nowrap">{originRoomName}</span>
                            {originRoomBlock && (
                                <span className="text-[10px] leading-tight whitespace-nowrap text-white/75">
                                    {originRoomBlock}
                                </span>
                            )}
                        </div>

                        <ArrowRight className="text-apoio size-4 shrink-0" aria-hidden="true" />

                        <div className="bg-green-nassau flex min-w-20 flex-col items-center justify-center rounded-lg px-3.5 py-1.5 text-white">
                            <span className="text-sm leading-tight font-bold whitespace-nowrap">{targetRoomName}</span>
                            {targetRoomBlock && (
                                <span className="text-[10px] leading-tight whitespace-nowrap text-white/80">
                                    {targetRoomBlock}
                                </span>
                            )}
                        </div>
                    </div>

                    <span
                        className={cn(
                            "mt-2 inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            badgeClass
                        )}
                    >
                        <span className="truncate">{badgeLabel}</span>
                    </span>
                </div>

                {/* Timestamp + action buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 lg:flex-col lg:items-end lg:justify-center">
                    {relativeDate && <time className="text-apoio text-xs">{relativeDate}</time>}

                    {isPending && canDecide && (
                        <div className="flex items-center gap-2">
                            {hasHardConflict ? (
                                <Tooltip>
                                    <TooltipTrigger
                                        render={
                                            <span className="inline-flex">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled
                                                    className="border-paragrafo/60 text-apoio/80 h-9 min-w-24 rounded-lg bg-white text-xs font-semibold"
                                                >
                                                    Aprovar
                                                </Button>
                                            </span>
                                        }
                                    />
                                    <TooltipContent side="top">
                                        {validation?.label ?? "Conflito detectado para esta troca."}
                                    </TooltipContent>
                                </Tooltip>
                            ) : (
                                <Button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => onDecide("Aprovada")}
                                    className="bg-green-nassau hover:bg-green-nassau/90 h-9 min-w-24 cursor-pointer rounded-lg text-xs font-semibold text-white"
                                >
                                    {isBusy && busyDecision === "Aprovada" ? <Spinner className="size-3.5" /> : null}
                                    Aprovar
                                </Button>
                            )}

                            <Button
                                type="button"
                                variant="outline"
                                disabled={disabled}
                                onClick={() => onDecide("Recusada")}
                                className="border-paragrafo/70 text-black-nassau hover:bg-foreground-nassau h-9 min-w-24 cursor-pointer rounded-lg bg-white text-xs font-semibold"
                            >
                                {isBusy && busyDecision === "Recusada" ? <Spinner className="size-3.5" /> : null}
                                Recusar
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </article>
    );
}

function RequestsEmptyState({ tab }: { tab: SwapRequestStatus }) {
    const config: Record<SwapRequestStatus, { icon: typeof Inbox; title: string; description: string }> = {
        Pendente: {
            icon: CheckCircle2,
            title: "Nenhuma solicitação pendente",
            description:
                "Tudo em dia por aqui. Quando professores solicitarem troca de sala, os pedidos aparecerão nesta fila para aprovação.",
        },
        Aprovada: {
            icon: Inbox,
            title: "Nenhuma solicitação aprovada",
            description: "As solicitações de troca aprovadas pela coordenação aparecerão listadas nesta aba.",
        },
        Recusada: {
            icon: XCircle,
            title: "Nenhuma solicitação recusada",
            description: "As solicitações de troca recusadas pela coordenação aparecerão listadas nesta aba.",
        },
    };

    const { icon: Icon, title, description } = config[tab];

    return (
        <div className="border-paragrafo/40 rounded-2xl border bg-white py-12" role="tabpanel">
            <Empty>
                <EmptyHeader>
                    <EmptyMedia variant="icon" className="bg-foreground-nassau text-apoio size-11 rounded-xl">
                        <Icon className="size-5" />
                    </EmptyMedia>
                    <EmptyTitle className="text-black-nassau text-base font-bold">{title}</EmptyTitle>
                    <EmptyDescription className="text-apoio">{description}</EmptyDescription>
                </EmptyHeader>
            </Empty>
        </div>
    );
}

function RequestsSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Carregando solicitações">
            {Array.from({ length: 4 }).map((_, index) => (
                <div
                    key={index}
                    className="border-paragrafo/40 relative overflow-hidden rounded-2xl border bg-white px-5 py-4"
                >
                    <span className="bg-foreground-nassau absolute inset-y-3 left-0 w-1 rounded-r-full" />
                    <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1.25fr)_auto_auto] lg:gap-6">
                        <div className="flex items-start gap-3.5 pl-1">
                            <Skeleton className="bg-foreground-nassau mt-0.5 size-10 shrink-0 rounded-full" />
                            <div className="flex-1 space-y-2">
                                <Skeleton className="bg-foreground-nassau h-4 w-36" />
                                <Skeleton className="bg-foreground-nassau h-3 w-48" />
                                <Skeleton className="bg-foreground-nassau h-3.5 w-64 max-w-full" />
                            </div>
                        </div>

                        <div className="flex flex-col items-start gap-2">
                            <div className="flex items-center gap-2.5">
                                <Skeleton className="bg-foreground-nassau h-11 w-20 rounded-lg" />
                                <Skeleton className="bg-foreground-nassau size-4 rounded-full" />
                                <Skeleton className="bg-foreground-nassau h-11 w-20 rounded-lg" />
                            </div>
                            <Skeleton className="bg-foreground-nassau h-5 w-28 rounded-full" />
                        </div>

                        <div className="flex flex-col items-start gap-2.5 lg:items-end">
                            <Skeleton className="bg-foreground-nassau h-3 w-14" />
                            <div className="flex items-center gap-2">
                                <Skeleton className="bg-foreground-nassau h-9 w-24 rounded-lg" />
                                <Skeleton className="bg-foreground-nassau h-9 w-24 rounded-lg" />
                            </div>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
