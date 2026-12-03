import { useAllocations } from "@/hooks/allocations.hook";
import {
    useRoomHistory,
    type HistorySnapshot,
    type HistorySnapshotData,
    type RoomHistoryEntry,
} from "@/hooks/history.hook";
import { useSchedules } from "@/hooks/schedules.hook";
import type { Allocation } from "@/services/allocations";
import { matchesFilters, type CalendarFilters } from "@/utils/calendar.filters";
import { Calendar, formatDateTimeBR, normalizeTime } from "@/utils/date";
import { cn } from "cn";
import { ArrowLeftRight, ArrowRight, Ghost, Plus } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyMedia, EmptyTitle } from "./ui/empty";
import { Item, ItemActions, ItemContent, ItemTitle } from "./ui/item";
import { Skeleton } from "./ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";

const WEEKDAY_SHORT: Record<number, string> = {
    1: "Seg",
    2: "Ter",
    3: "Qua",
    4: "Qui",
    5: "Sex",
    6: "Sáb",
};

export interface PunctualSwapInfo {
    entry: RoomHistoryEntry;
    previousRoomName: string | null;
    previousRoomBlock: string | null;
    newRoomName: string | null;
    newRoomBlock: string | null;
    roomChanged: boolean;
    scheduleChanged: boolean;
    previousScheduleLabel: string | null;
    reason: string | null;
    changedBy: string | null;
    changedAt: string;
    fromRequestId: number | null;
    totalSwapsInWeek: number;
}

export interface HomeCalendarProps {
    currentDate: Date;
    history?: RoomHistoryEntry[];
    filters?: CalendarFilters;
    onCreate?: () => void;
    onSwap?: (allocation: Allocation) => void;
}

function formatRoomLabel(name: string | null | undefined, block?: string | null): string {
    if (!name) return "Sem sala";
    const trimmedBlock = block?.trim();
    return trimmedBlock ? `${name} · Bloco ${trimmedBlock}` : name;
}

function parseHistorySnapshot(data: HistorySnapshotData): HistorySnapshot | null {
    if (!data) return null;
    if (typeof data === "string") {
        const trimmed = data.trim();
        if (!trimmed.startsWith("{")) return null;
        try {
            const parsed: unknown = JSON.parse(trimmed);
            return parsed && typeof parsed === "object" ? (parsed as HistorySnapshot) : null;
        } catch {
            return null;
        }
    }
    return typeof data === "object" ? (data as HistorySnapshot) : null;
}

function formatSnapshotSchedule(snapshot: HistorySnapshot | null): string | null {
    if (!snapshot) return null;
    const day = snapshot.dia_semana ? WEEKDAY_SHORT[snapshot.dia_semana] : undefined;
    const start = normalizeTime(snapshot.hora_inicio);
    const end = normalizeTime(snapshot.hora_fim);
    const timeRange = start && end ? `${start}–${end}` : start;
    if (day && timeRange) return `${day} · ${timeRange}`;
    return day ?? (timeRange || null);
}

function buildPunctualSwapInfo(swaps: RoomHistoryEntry[]): PunctualSwapInfo {
    const latest = swaps[0];
    const prevSnap = parseHistorySnapshot(latest.dados_anteriores);
    const nextSnap = parseHistorySnapshot(latest.dados_novos);

    const previousRoomName = latest.sala_anterior?.nome ?? (typeof prevSnap?.sala === "string" ? prevSnap.sala : null);
    const previousRoomBlock = latest.sala_anterior?.bloco ?? null;
    const newRoomName =
        latest.sala_nova?.nome ??
        latest.alocacao.sala?.nome ??
        latest.sala ??
        (typeof nextSnap?.sala === "string" ? nextSnap.sala : null);
    const newRoomBlock = latest.sala_nova?.bloco ?? latest.alocacao.sala?.bloco ?? null;

    const roomChanged =
        latest.sala_anterior || latest.sala_nova
            ? latest.sala_anterior?.id !== latest.sala_nova?.id
            : prevSnap && nextSnap && ("sala_id" in prevSnap || "sala" in prevSnap)
              ? prevSnap.sala_id !== nextSnap.sala_id || prevSnap.sala !== nextSnap.sala
              : Boolean(previousRoomName && newRoomName && previousRoomName !== newRoomName);

    const scheduleChanged = Boolean(
        prevSnap &&
        nextSnap &&
        ((prevSnap.horario_id !== undefined &&
            nextSnap.horario_id !== undefined &&
            prevSnap.horario_id !== nextSnap.horario_id) ||
            (prevSnap.dia_semana !== undefined &&
                nextSnap.dia_semana !== undefined &&
                prevSnap.dia_semana !== nextSnap.dia_semana) ||
            (prevSnap.hora_inicio &&
                nextSnap.hora_inicio &&
                normalizeTime(prevSnap.hora_inicio) !== normalizeTime(nextSnap.hora_inicio)))
    );

    return {
        entry: latest,
        previousRoomName,
        previousRoomBlock,
        newRoomName,
        newRoomBlock,
        roomChanged,
        scheduleChanged,
        previousScheduleLabel: scheduleChanged ? formatSnapshotSchedule(prevSnap) : null,
        reason: latest.motivo?.trim() || null,
        changedBy: latest.realizado_por?.nome ?? latest.usuario?.nome ?? null,
        changedAt: formatDateTimeBR(latest.data_alteracao),
        fromRequestId: latest.solicitacao_troca,
        totalSwapsInWeek: swaps.length,
    };
}

export function HomeCalendar({ currentDate, history: historyProp, filters, onCreate, onSwap }: HomeCalendarProps) {
    const { data: allocations } = useAllocations();
    const { data: schedules, isPending } = useSchedules();
    const { data: fetchedHistory } = useRoomHistory({ enabled: historyProp === undefined });
    const history = historyProp ?? fetchedHistory;

    const c = useMemo(() => new Calendar(currentDate), [currentDate]);

    // Celular: um dia por vez. Começa no dia de hoje (domingo cai na segunda).
    const [selectedDay, setSelectedDay] = useState(() => Math.min(Math.max(new Date().getDay() - 1, 0), 5));

    const timeSlots = useMemo(() => {
        if (!schedules || schedules.length === 0) return [];
        const unique = new Map<string, { hora_inicio: string; hora_fim: string }>();

        for (const schedule of schedules) {
            const start = normalizeTime(schedule.hora_inicio);
            const end = normalizeTime(schedule.hora_fim);
            const key = `${start}-${end}`;
            if (!unique.has(key)) {
                unique.set(key, { hora_inicio: start, hora_fim: end });
            }
        }

        return Array.from(unique.values()).sort(
            (a, b) => a.hora_inicio.localeCompare(b.hora_inicio) || a.hora_fim.localeCompare(b.hora_fim)
        );
    }, [schedules]);

    const { swapsByAllocationId, swapsBySlot } = useMemo(() => {
        const byAllocationId = new Map<number, RoomHistoryEntry[]>();
        const bySlot = new Map<string, RoomHistoryEntry[]>();

        if (!history || history.length === 0) {
            return { swapsByAllocationId: byAllocationId, swapsBySlot: bySlot };
        }

        const weekEntries = history
            .filter((entry) => c.isSameWeek(new Date(entry.data_alteracao)))
            .sort((a, b) => {
                const diff = new Date(b.data_alteracao).getTime() - new Date(a.data_alteracao).getTime();
                return diff !== 0 ? diff : b.id - a.id;
            });

        for (const entry of weekEntries) {
            const allocationId = entry.alocacao.id;
            const allocationList = byAllocationId.get(allocationId);
            if (allocationList) {
                allocationList.push(entry);
            } else {
                byAllocationId.set(allocationId, [entry]);
            }

            const slotKey = `${entry.alocacao.horario.dia_semana}-${normalizeTime(entry.alocacao.horario.hora_inicio)}`;
            const slotList = bySlot.get(slotKey);
            if (slotList) {
                slotList.push(entry);
            } else {
                bySlot.set(slotKey, [entry]);
            }
        }

        return { swapsByAllocationId: byAllocationId, swapsBySlot: bySlot };
    }, [history, c]);

    if (isPending) return <CalendarSkeleton />;
    if (timeSlots.length === 0) return <EmptySchedule />;

    const dayLabel = (date: Date) => {
        const name = date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
        return name.charAt(0).toUpperCase() + name.slice(1);
    };

    // Conteúdo de um horário num dia: todas as alocações que passam nos filtros
    // (várias turmas podem ocupar o mesmo horário) ou o botão de nova alocação.
    const renderSlot = (dayOfWeek: number, time: { hora_inicio: string }, compact: boolean) => {
        const slotKey = `${dayOfWeek}-${time.hora_inicio}`;

        const slotAllocations = (allocations ?? []).filter(
            (allocation) =>
                allocation.horario.dia_semana === dayOfWeek &&
                normalizeTime(allocation.horario.hora_inicio) === time.hora_inicio &&
                (!filters || matchesFilters(allocation, filters))
        );

        if (slotAllocations.length === 0) {
            // Troca pontual sem alocação visível (ex.: alocação movida para este horário).
            const orphanSwaps = filters ? undefined : swapsBySlot.get(slotKey);
            const orphan = orphanSwaps && orphanSwaps.length > 0 ? buildPunctualSwapInfo(orphanSwaps) : undefined;

            if (!orphan) {
                return <EmptyCard onCreate={onCreate} compact={compact} />;
            }

            return (
                <div className="flex flex-col gap-2">
                    <AllocationCard
                        name={orphan.entry.alocacao.disciplina.nome || orphan.entry.disciplina}
                        teacher={orphan.entry.alocacao.professor.nome}
                        room={orphan.newRoomName ?? orphan.entry.sala ?? null}
                        block={orphan.newRoomBlock ?? null}
                        punctualSwap={orphan}
                    />
                </div>
            );
        }

        return (
            <div className="flex flex-col gap-2">
                {slotAllocations.map((allocation) => {
                    const matchingSwaps = swapsByAllocationId.get(allocation.id);
                    const punctualSwap =
                        matchingSwaps && matchingSwaps.length > 0 ? buildPunctualSwapInfo(matchingSwaps) : undefined;

                    return (
                        <AllocationCard
                            key={allocation.id}
                            name={allocation.disciplina.nome || punctualSwap?.entry.disciplina}
                            teacher={allocation.professor.nome}
                            room={
                                punctualSwap?.newRoomName ?? allocation.sala?.nome ?? punctualSwap?.entry.sala ?? null
                            }
                            block={punctualSwap?.newRoomBlock ?? allocation.sala?.bloco ?? null}
                            punctualSwap={punctualSwap}
                            onSwap={onSwap ? () => onSwap(allocation as Allocation) : undefined}
                        />
                    );
                })}
            </div>
        );
    };

    return (
        <TooltipProvider>
            {/* Celular: seletor de dia + agenda vertical */}
            <div className="mt-4 md:hidden">
                <div role="tablist" aria-label="Dia da semana" className="grid grid-cols-6 gap-1.5">
                    {c.daysOfWeek.map((date, index) => {
                        const selected = index === selectedDay;
                        const isToday = c.isToday(date);

                        return (
                            <button
                                key={date.getTime()}
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                onClick={() => setSelectedDay(index)}
                                className={cn(
                                    "flex flex-col items-center rounded-xl border py-2 text-xs font-bold transition-colors",
                                    selected
                                        ? "bg-green-nassau border-green-nassau text-white"
                                        : "border-paragrafo/50 text-apoio bg-white",
                                    isToday && !selected && "ring-green-nassau/50 ring-2"
                                )}
                            >
                                <span>{dayLabel(date)}</span>
                                <span className="text-lg leading-tight">{date.getDate()}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="mt-4 space-y-3">
                    {timeSlots.map((time) => (
                        <div key={`${time.hora_inicio}-${time.hora_fim}`} className="flex gap-3">
                            <div className="text-apoio w-12 shrink-0 pt-2 text-center text-xs font-bold">
                                <span className="block">{time.hora_inicio}</span>
                                <span className="block font-normal opacity-60">{time.hora_fim}</span>
                            </div>
                            <div className="min-w-0 flex-1">{renderSlot(selectedDay + 1, time, true)}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Tablet e desktop: grade semanal */}
            <div className="mt-4.5 hidden overflow-x-auto pb-2 md:block">
                <div className="grid h-full min-w-215 auto-rows-fr grid-cols-[80px_repeat(6,1fr)] grid-rows-[56px] gap-2">
                    <div />
                    {c.daysOfWeek.map((date, index) => {
                        const isToday = c.isToday(date);

                        return (
                            <Item
                                key={index}
                                variant="outline"
                                className="border-paragrafo/50 group data-[today=true]:bg-green-nassau items-center bg-white"
                                data-today={isToday}
                            >
                                <ItemContent>
                                    <ItemTitle className="text-apoio font-bold group-data-[today=true]:text-white">
                                        {dayLabel(date)}
                                    </ItemTitle>
                                </ItemContent>
                                <ItemActions>
                                    <span className="text-apoio text-lg font-bold group-data-[today=true]:text-white">
                                        {date.getDate()}
                                    </span>
                                </ItemActions>
                            </Item>
                        );
                    })}
                    {timeSlots.map((time) => (
                        <Fragment key={`${time.hora_inicio}-${time.hora_fim}`}>
                            <div className="text-apoio flex flex-col pt-2 text-center text-sm font-bold">
                                <span>{time.hora_inicio}</span>
                                <span className="text-apoio/60 font-normal">{time.hora_fim}</span>
                            </div>
                            {c.daysOfWeek.map((date, index) => (
                                <Fragment key={date.getTime()}>{renderSlot(index + 1, time, false)}</Fragment>
                            ))}
                        </Fragment>
                    ))}
                </div>
            </div>
        </TooltipProvider>
    );
}

function EmptyCard({ onCreate, compact = false }: { onCreate?: () => void; compact?: boolean }) {
    return (
        <Button
            variant="outline"
            aria-label="Nova alocação neste horário"
            onClick={onCreate}
            size="lg"
            className={cn(
                "border-paragrafo outline-apoio flex cursor-pointer items-center justify-center border-2 border-dashed bg-transparent hover:bg-white active:bg-white",
                compact ? "h-11 w-full gap-2" : "h-full flex-1"
            )}
        >
            <Plus size={14} className="text-apoio" />
            {compact && <span className="text-apoio text-xs font-semibold">Livre · adicionar aula</span>}
        </Button>
    );
}

interface AllocationCardProps {
    name: string | undefined;
    teacher: string | undefined;
    room: string | null;
    block: string | undefined | null;
    punctualSwap?: PunctualSwapInfo;
    onSwap?: () => void;
}

function AllocationCard({ name, teacher, room, block, punctualSwap, onSwap }: AllocationCardProps) {
    const isSwapped = Boolean(punctualSwap);
    const currentRoomLabel = formatRoomLabel(room, block);
    const previousRoomLabel = punctualSwap
        ? formatRoomLabel(punctualSwap.previousRoomName, punctualSwap.previousRoomBlock)
        : null;

    return (
        <Card
            data-swapped={isSwapped || undefined}
            className={cn(
                "relative md:min-h-44",
                isSwapped ? "border-gold-nassau/80 bg-gold-nassau/5" : "border-paragrafo bg-white"
            )}
        >
            <CardHeader>
                {punctualSwap && (
                    <Tooltip>
                        <TooltipTrigger className="mb-1 w-fit cursor-help">
                            <Badge className="bg-gold-nassau/20 text-black-nassau border-gold-nassau/60 gap-1 border font-semibold">
                                <ArrowLeftRight className="size-3" />
                                {punctualSwap.totalSwapsInWeek > 1
                                    ? `Troca pontual (${punctualSwap.totalSwapsInWeek}x)`
                                    : "Troca pontual"}
                            </Badge>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-xs flex-col items-start gap-1 py-2 text-left">
                            <p className="font-bold">Troca pontual registrada</p>
                            {punctualSwap.roomChanged && (
                                <p>
                                    Sala: {previousRoomLabel} → {currentRoomLabel}
                                </p>
                            )}
                            {punctualSwap.scheduleChanged && punctualSwap.previousScheduleLabel && (
                                <p>Horário anterior: {punctualSwap.previousScheduleLabel}</p>
                            )}
                            {punctualSwap.reason && <p>Motivo: {punctualSwap.reason}</p>}
                            {punctualSwap.changedBy && <p>Por: {punctualSwap.changedBy}</p>}
                            {punctualSwap.changedAt && <p>Em: {punctualSwap.changedAt}</p>}
                            {punctualSwap.fromRequestId !== null && <p>Solicitação #{punctualSwap.fromRequestId}</p>}
                        </TooltipContent>
                    </Tooltip>
                )}
                <CardTitle className="text-lg font-bold">{name}</CardTitle>
                <CardDescription>{teacher}</CardDescription>
            </CardHeader>
            <CardContent className="mt-auto">
                {punctualSwap?.roomChanged && previousRoomLabel && (
                    <div className="text-apoio mb-1.5 flex items-center gap-1 text-xs">
                        <span className="truncate line-through">{previousRoomLabel}</span>
                        <ArrowRight className="size-3 shrink-0" />
                    </div>
                )}
                {punctualSwap && !punctualSwap.roomChanged && punctualSwap.previousScheduleLabel && (
                    <div className="text-apoio mb-1.5 truncate text-xs">
                        Antes: {punctualSwap.previousScheduleLabel}
                    </div>
                )}
                <Badge className="bg-black-nassau w-full py-4">{currentRoomLabel}</Badge>
                {onSwap && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-2 w-full"
                        aria-label={`Trocar sala ou horário de ${name ?? "aula"}`}
                        onClick={onSwap}
                    >
                        <ArrowLeftRight className="size-3" />
                        Trocar
                    </Button>
                )}
            </CardContent>
            <div
                className={cn(
                    "absolute top-1/2 left-0 h-2/3 w-1.5 -translate-y-1/2 rounded-full",
                    isSwapped ? "bg-gold-nassau" : "bg-green-nassau"
                )}
            />
        </Card>
    );
}

function EmptySchedule() {
    return (
        <Empty>
            <EmptyMedia>
                <Ghost className="text-apoio h-8 w-8" />
            </EmptyMedia>
            <EmptyTitle className="text-apoio">Nenhum horário disponível</EmptyTitle>
            <EmptyDescription className="text-apoio">
                Não há horários disponíveis para o período selecionado. Tente selecionar outro período ou registre um
                novo.
            </EmptyDescription>
            <EmptyContent>
                <Link to="/admin/cadastros/horarios">
                    <Button className="bg-green-nassau hover:bg-green-nassau">Cadastrar horário</Button>
                </Link>
            </EmptyContent>
        </Empty>
    );
}

function CalendarSkeleton() {
    const days = Array.from({ length: 6 });
    const rows = Array.from({ length: 4 });

    return (
        <div className="mt-4.5 overflow-x-auto pb-2">
            <div className="grid h-full min-w-215 grid-cols-[80px_repeat(6,1fr)] grid-rows-[56px_repeat(4,1fr)] gap-2">
                <div />
                {days.map((_, index) => (
                    <Skeleton key={index} className="h-full w-full rounded-md" />
                ))}
                {rows.map((_, rowIndex) => (
                    <Fragment key={rowIndex}>
                        <div className="flex flex-col items-center gap-1.5 pt-2">
                            <Skeleton className="h-4 w-12" />
                            <Skeleton className="h-3.5 w-10" />
                        </div>
                        {days.map((_, colIndex) => (
                            <Skeleton key={colIndex} className="min-h-44 w-full rounded-xl" />
                        ))}
                    </Fragment>
                ))}
            </div>
        </div>
    );
}
