import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Popover, PopoverClose, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
    useMarkAllNotificationsRead,
    useMarkNotificationRead,
    useNotifications,
    type NotificationItem,
} from "@/hooks/notifications.hook";
import { formatApiError } from "@/services/allocations";
import { ativarPush, consultarPush, desativarPush, suportaPush, temChavePush } from "@/services/web.push";
import { formatDateTimeBR } from "@/utils/date";
import { formatRelativeRequestDate } from "@/utils/swap.formatters";
import { cn } from "cn";
import { AlertCircle, Bell, BellOff, BellRing, Check, CheckCheck, RefreshCw, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type FilterMode = "all" | "unread";

export function NotificationsPopover() {
    const [open, setOpen] = useState(false);
    const [filter, setFilter] = useState<FilterMode>("all");
    const [readingId, setReadingId] = useState<number | null>(null);
    const [referenceDate, setReferenceDate] = useState(() => new Date());

    const [pushActive, setPushActive] = useState(false);
    const [pushBusy, setPushBusy] = useState(false);
    const [pushChecked, setPushChecked] = useState(false);

    const notificationsQuery = useNotifications();
    const markReadMutation = useMarkNotificationRead();
    const markAllReadMutation = useMarkAllNotificationsRead();

    const notifications = useMemo(() => notificationsQuery.data ?? [], [notificationsQuery.data]);
    const unreadNotifications = useMemo(() => notifications.filter((item) => !item.lida), [notifications]);
    const unreadCount = unreadNotifications.length;

    const visibleNotifications = filter === "unread" ? unreadNotifications : notifications;

    useEffect(() => {
        if (!open || !suportaPush || !temChavePush || pushChecked) return;

        let cancelled = false;
        consultarPush()
            .then((subscription) => {
                if (!cancelled) {
                    setPushActive(Boolean(subscription));
                    setPushChecked(true);
                }
            })
            .catch(() => {
                if (!cancelled) setPushChecked(true);
            });

        return () => {
            cancelled = true;
        };
    }, [open, pushChecked]);

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen);
        if (nextOpen) {
            setReferenceDate(new Date());
            void notificationsQuery.refetch();
        }
    }

    function handleMarkRead(id: number) {
        setReadingId(id);
        markReadMutation.mutate(id, {
            onError: (error) => {
                toast.add({
                    title: "Erro ao atualizar notificação",
                    description: formatApiError(error),
                    type: "error",
                });
            },
            onSettled: () => {
                setReadingId(null);
            },
        });
    }

    function handleMarkAllRead() {
        const ids = unreadNotifications.map((item) => item.id);
        if (ids.length === 0) return;

        markAllReadMutation.mutate(ids, {
            onSuccess: () => {
                toast.add({
                    title: "Notificações lidas",
                    description: "Todos os avisos foram marcados como lidos.",
                    type: "success",
                });
            },
            onError: (error) => {
                toast.add({
                    title: "Não foi possível marcar todas",
                    description: formatApiError(error),
                    type: "error",
                });
            },
        });
    }

    async function handleTogglePush() {
        setPushBusy(true);
        try {
            if (pushActive) {
                await desativarPush();
                setPushActive(false);
                toast.add({ title: "Notificações push desativadas neste dispositivo", type: "info" });
            } else {
                await ativarPush();
                setPushActive(true);
                toast.add({ title: "Notificações push ativadas neste dispositivo", type: "success" });
            }
        } catch {
            toast.add({
                title: "Não foi possível alterar notificações push",
                description:
                    suportaPush && Notification.permission === "denied"
                        ? "Libere as notificações nas configurações do navegador."
                        : "Tente novamente em instantes.",
                type: "error",
            });
        } finally {
            setPushBusy(false);
        }
    }

    return (
        <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={unreadCount > 0 ? `Notificações (${unreadCount} não lidas)` : "Notificações"}
                        className="border-paragrafo/50 relative cursor-pointer rounded-full bg-white hover:bg-white/90"
                    />
                }
            >
                <Bell className="text-black-nassau size-4" />
                {unreadCount > 0 && (
                    <span
                        aria-hidden="true"
                        className="bg-red-nassau ring-foreground-nassau absolute top-1.5 right-1.5 size-2 rounded-full ring-2"
                    />
                )}
            </PopoverTrigger>

            <PopoverContent
                side="bottom"
                align="end"
                sideOffset={8}
                collisionPadding={12}
                className="w-[min(calc(100vw-1.5rem),24rem)] bg-white p-0"
            >
                {/* Header */}
                <div className="border-paragrafo/40 border-b px-4 pt-3.5 pb-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <PopoverTitle className="text-black-nassau text-sm font-bold">Notificações</PopoverTitle>
                            {unreadCount > 0 && (
                                <span className="bg-red-nassau/10 text-red-nassau inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums">
                                    {unreadCount} {unreadCount === 1 ? "nova" : "novas"}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-1">
                            {unreadCount > 0 && (
                                <button
                                    type="button"
                                    disabled={markAllReadMutation.isPending}
                                    onClick={handleMarkAllRead}
                                    className="text-green-nassau hover:bg-foreground-nassau inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors disabled:opacity-50"
                                >
                                    {markAllReadMutation.isPending ? (
                                        <Spinner className="size-3" />
                                    ) : (
                                        <CheckCheck className="size-3.5" />
                                    )}
                                    <span className="hidden sm:inline">Marcar todas</span>
                                </button>
                            )}
                            <PopoverClose
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        aria-label="Fechar notificações"
                                        className="text-apoio hover:text-black-nassau cursor-pointer rounded-md"
                                    />
                                }
                            >
                                <X className="size-3.5" />
                            </PopoverClose>
                        </div>
                    </div>

                    {/* Filter Tabs */}
                    <div className="mt-2.5 flex items-center gap-1" role="tablist" aria-label="Filtrar notificações">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={filter === "all"}
                            onClick={() => setFilter("all")}
                            className={cn(
                                "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                                filter === "all"
                                    ? "bg-foreground-nassau text-black-nassau"
                                    : "text-apoio hover:text-black-nassau"
                            )}
                        >
                            Todas
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={filter === "unread"}
                            onClick={() => setFilter("unread")}
                            className={cn(
                                "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                                filter === "unread"
                                    ? "bg-foreground-nassau text-black-nassau"
                                    : "text-apoio hover:text-black-nassau"
                            )}
                        >
                            Não lidas
                            {unreadCount > 0 && (
                                <span className="bg-black-nassau/10 text-black-nassau rounded-full px-1.5 text-[10px] font-bold tabular-nums">
                                    {unreadCount}
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="max-h-[min(60dvh,22rem)] overflow-y-auto">
                    {notificationsQuery.isPending ? (
                        <NotificationsSkeleton />
                    ) : notificationsQuery.isError ? (
                        <div className="px-4 py-8">
                            <Empty className="gap-3 p-0">
                                <EmptyHeader>
                                    <EmptyMedia
                                        variant="icon"
                                        className="bg-destructive/10 text-destructive size-9 rounded-xl"
                                    >
                                        <AlertCircle className="size-4" />
                                    </EmptyMedia>
                                    <EmptyTitle className="text-black-nassau text-sm font-bold">
                                        Erro ao carregar avisos
                                    </EmptyTitle>
                                    <EmptyDescription className="text-apoio text-xs">
                                        {formatApiError(notificationsQuery.error)}
                                    </EmptyDescription>
                                </EmptyHeader>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => void notificationsQuery.refetch()}
                                    className="border-paragrafo/60 text-black-nassau cursor-pointer bg-white text-xs font-semibold"
                                >
                                    <RefreshCw className="size-3.5" />
                                    Tentar novamente
                                </Button>
                            </Empty>
                        </div>
                    ) : visibleNotifications.length === 0 ? (
                        <div className="px-4 py-10">
                            <Empty className="gap-2 p-0">
                                <EmptyHeader>
                                    <EmptyMedia
                                        variant="icon"
                                        className="bg-foreground-nassau text-apoio size-9 rounded-xl"
                                    >
                                        {filter === "unread" ? (
                                            <CheckCheck className="size-4" />
                                        ) : (
                                            <BellOff className="size-4" />
                                        )}
                                    </EmptyMedia>
                                    <EmptyTitle className="text-black-nassau text-sm font-bold">
                                        {filter === "unread" ? "Tudo lido por aqui" : "Nenhuma notificação"}
                                    </EmptyTitle>
                                    <EmptyDescription className="text-apoio text-xs">
                                        {filter === "unread"
                                            ? "Você não tem avisos pendentes de leitura."
                                            : "Novas alterações de ensalamento e solicitações aparecerão aqui."}
                                    </EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        </div>
                    ) : (
                        <ul className="divide-paragrafo/35 divide-y">
                            {visibleNotifications.map((item) => (
                                <NotificationRow
                                    key={item.id}
                                    item={item}
                                    referenceDate={referenceDate}
                                    isMarking={readingId === item.id}
                                    disabled={markReadMutation.isPending || markAllReadMutation.isPending}
                                    onMarkRead={() => handleMarkRead(item.id)}
                                />
                            ))}
                        </ul>
                    )}
                </div>

                {/* Footer: Web Push toggle when available */}
                {suportaPush && temChavePush && (
                    <div className="border-paragrafo/40 bg-foreground-nassau/40 flex items-center justify-between gap-2 border-t px-4 py-2.5">
                        <span className="text-apoio flex items-center gap-1.5 text-xs">
                            <BellRing className="size-3.5 shrink-0" />
                            <span className="truncate">Alertas neste dispositivo</span>
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={pushBusy}
                            onClick={() => void handleTogglePush()}
                            className="border-paragrafo/60 text-black-nassau shrink-0 cursor-pointer bg-white text-xs font-semibold"
                        >
                            {pushBusy && <Spinner className="size-3" />}
                            {pushActive ? "Desativar" : "Ativar"}
                        </Button>
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}

interface NotificationRowProps {
    item: NotificationItem;
    referenceDate: Date;
    isMarking: boolean;
    disabled: boolean;
    onMarkRead: () => void;
}

function NotificationRow({ item, referenceDate, isMarking, disabled, onMarkRead }: NotificationRowProps) {
    const relative = formatRelativeRequestDate(item.criada_em, referenceDate);
    const fullDate = formatDateTimeBR(item.criada_em);

    return (
        <li
            className={cn(
                "px-4 py-3 transition-colors",
                !item.lida ? "bg-foreground-nassau/45 hover:bg-foreground-nassau/70" : "hover:bg-foreground-nassau/25"
            )}
        >
            <div className="flex items-start gap-2.5">
                <span
                    aria-hidden="true"
                    className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        !item.lida ? "bg-green-nassau" : "bg-transparent"
                    )}
                />

                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                        <p
                            className={cn(
                                "text-black-nassau text-xs leading-snug",
                                !item.lida ? "font-bold" : "font-semibold"
                            )}
                        >
                            {item.titulo}
                        </p>
                        <time
                            dateTime={item.criada_em}
                            title={fullDate}
                            className="text-apoio shrink-0 text-[11px] whitespace-nowrap"
                        >
                            {relative || fullDate}
                        </time>
                    </div>

                    <p className="text-apoio mt-1 text-xs leading-relaxed break-words">{item.mensagem}</p>

                    {!item.lida && (
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={onMarkRead}
                            className="text-green-nassau hover:text-green-nassau/80 mt-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold transition-colors disabled:opacity-50"
                        >
                            {isMarking ? <Spinner className="size-3" /> : <Check className="size-3" />}
                            Marcar como lida
                        </button>
                    )}
                </div>
            </div>
        </li>
    );
}

function NotificationsSkeleton() {
    return (
        <div className="divide-paragrafo/35 divide-y" role="status" aria-label="Carregando notificações">
            {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex items-start gap-2.5 px-4 py-3.5">
                    <Skeleton className="bg-foreground-nassau mt-1.5 size-2 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <Skeleton className="bg-foreground-nassau h-3.5 w-32" />
                            <Skeleton className="bg-foreground-nassau h-3 w-12" />
                        </div>
                        <Skeleton className="bg-foreground-nassau h-3 w-full" />
                        <Skeleton className="bg-foreground-nassau h-3 w-3/4" />
                    </div>
                </div>
            ))}
        </div>
    );
}
