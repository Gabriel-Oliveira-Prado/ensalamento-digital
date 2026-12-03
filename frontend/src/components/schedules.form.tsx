import { useMe } from "@/hooks/auth.hook";
import {
    useCreateSchedule,
    useDeleteSchedule,
    useSchedules,
    useUpdateSchedule,
    type Schedule,
} from "@/hooks/schedules.hook";
import type { Turno } from "@/hooks/turmas.hook";
import { applyApiFormErrors, extractApiErrorMessage } from "@/utils/api.errors";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { ClockIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import {
    CrudDeleteDialog,
    CrudDetailsDialog,
    CrudFilterSelect,
    CrudFormCard,
    CrudLayout,
    CrudRowActions,
    CrudTableCard,
    type CrudTableColumn,
} from "./register.crud";
import { Field, FieldDescription, FieldError, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { toast } from "./ui/toast";

const ALL_DAYS_VALUE = "__all__";
const ALL_TURNOS_VALUE = "__all__";
const TURNO_OPTIONS: Turno[] = ["Manhã", "Noite"];

const WEEKDAY_OPTIONS = [
    { value: "1", label: "Segunda-feira", short: "Seg" },
    { value: "2", label: "Terça-feira", short: "Ter" },
    { value: "3", label: "Quarta-feira", short: "Qua" },
    { value: "4", label: "Quinta-feira", short: "Qui" },
    { value: "5", label: "Sexta-feira", short: "Sex" },
    { value: "6", label: "Sábado", short: "Sáb" },
] as const;

const WEEKDAY_BY_NUMBER = new Map<number, (typeof WEEKDAY_OPTIONS)[number]>(
    WEEKDAY_OPTIONS.map((item) => [Number(item.value), item])
);

const DAY_FILTER_OPTIONS = [
    { label: "Todos os dias", value: ALL_DAYS_VALUE },
    ...WEEKDAY_OPTIONS.map((day) => ({ label: day.label, value: day.value })),
];

const TURNO_FILTER_OPTIONS = [
    { label: "Todos os turnos", value: ALL_TURNOS_VALUE },
    ...TURNO_OPTIONS.map((turno) => ({ label: turno, value: turno })),
];

function normalizeText(value: string) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function formatTime(value: string) {
    return value.slice(0, 5);
}

function timeToMinutes(value: string) {
    const [hours, minutes] = value.split(":").map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return Number.NaN;
    return hours * 60 + minutes;
}

function formatDuration(start: string, end: string) {
    const diff = timeToMinutes(end) - timeToMinutes(start);
    if (Number.isNaN(diff) || diff <= 0) return "—";
    const hours = Math.floor(diff / 60);
    const minutes = diff % 60;
    if (hours === 0) return `${minutes}min`;
    if (minutes === 0) return `${hours}h`;
    return `${hours}h ${minutes}min`;
}

function formatScheduleLabel(schedule: Schedule) {
    const day = WEEKDAY_BY_NUMBER.get(schedule.dia_semana)?.label ?? `Dia ${schedule.dia_semana}`;
    return `${day}, ${formatTime(schedule.hora_inicio)} – ${formatTime(schedule.hora_fim)}`;
}

function getTurnoColor(turno: Turno) {
    if (turno === "Manhã") return "bg-gold-nassau";
    return "bg-blue-nassau";
}

const TIME_PATTERN = /^\d{2}:\d{2}(:\d{2})?$/;

const scheduleSchema = z
    .object({
        dia_semana: z
            .number({ error: "Selecione o dia da semana." })
            .int("Selecione um dia válido.")
            .min(1, "Selecione um dia entre segunda e sábado.")
            .max(6, "Selecione um dia entre segunda e sábado."),
        hora_inicio: z.string().trim().regex(TIME_PATTERN, "Informe o horário de início."),
        hora_fim: z.string().trim().regex(TIME_PATTERN, "Informe o horário de término."),
        turno: z.enum(["Manhã", "Noite"], {
            error: "Selecione o turno.",
        }),
    })
    .refine(
        (values) => {
            if (!TIME_PATTERN.test(values.hora_inicio) || !TIME_PATTERN.test(values.hora_fim)) {
                return true;
            }
            return timeToMinutes(values.hora_fim) > timeToMinutes(values.hora_inicio);
        },
        {
            message: "A hora final deve ser posterior à inicial.",
            path: ["hora_fim"],
        }
    );

type ScheduleFormValues = z.infer<typeof scheduleSchema>;

const DEFAULT_VALUES: ScheduleFormValues = {
    dia_semana: 1,
    hora_inicio: "08:20",
    hora_fim: "10:00",
    turno: "Manhã",
};

function toFormValues(schedule: Schedule | null): ScheduleFormValues {
    if (!schedule) return DEFAULT_VALUES;
    return {
        dia_semana: schedule.dia_semana,
        hora_inicio: formatTime(schedule.hora_inicio),
        hora_fim: formatTime(schedule.hora_fim),
        turno: schedule.turno,
    };
}

export function SchedulesForm() {
    const [isScheduleForm, setIsScheduleForm] = useState(false);
    const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
    const [viewingSchedule, setViewingSchedule] = useState<Schedule | null>(null);
    const [deletingSchedule, setDeletingSchedule] = useState<Schedule | null>(null);
    const [search, setSearch] = useState("");
    const [selectedDay, setSelectedDay] = useState<string>(ALL_DAYS_VALUE);
    const [selectedTurno, setSelectedTurno] = useState<string>(ALL_TURNOS_VALUE);

    const { data: currentUser } = useMe();
    const { data, isPending, error } = useSchedules();
    const { mutate: deleteSchedule, isPending: isDeleting } = useDeleteSchedule();

    const canManage = currentUser?.tipo === "ADMINISTRADOR" || currentUser?.tipo === "COORDENADOR";

    const filteredSchedules = useMemo(() => {
        if (!data) return [];
        const normalizedQuery = normalizeText(search);

        return data.filter((schedule) => {
            if (selectedDay !== ALL_DAYS_VALUE && String(schedule.dia_semana) !== selectedDay) {
                return false;
            }
            if (selectedTurno !== ALL_TURNOS_VALUE && schedule.turno !== selectedTurno) {
                return false;
            }

            if (!normalizedQuery) return true;

            const day = WEEKDAY_BY_NUMBER.get(schedule.dia_semana);
            const searchable = normalizeText(
                `${day?.label ?? ""} ${day?.short ?? ""} ${formatTime(schedule.hora_inicio)} ${formatTime(schedule.hora_fim)} ${schedule.turno}`
            );
            return searchable.includes(normalizedQuery);
        });
    }, [data, search, selectedDay, selectedTurno]);

    const columns = useMemo<CrudTableColumn<Schedule>[]>(
        () => [
            {
                id: "dia_semana",
                header: "Dia",
                headerClassName: "pl-4",
                cellClassName: "pl-4 font-bold",
                cell: (schedule) => {
                    const day = WEEKDAY_BY_NUMBER.get(schedule.dia_semana);
                    return (
                        <div className="flex items-center gap-2">
                            <div className={cn("h-8 w-2 shrink-0 rounded-full", getTurnoColor(schedule.turno))} />
                            {day?.label ?? `Dia ${schedule.dia_semana}`}
                        </div>
                    );
                },
                skeleton: (
                    <div className="flex items-center gap-2">
                        <Skeleton className="bg-foreground-nassau h-8 w-2 rounded-full" />
                        <Skeleton className="bg-foreground-nassau h-5 w-32" />
                    </div>
                ),
            },
            {
                id: "faixa",
                header: "Faixa horária",
                headerClassName: "w-44",
                cellClassName: "font-bold",
                cell: (schedule) => `${formatTime(schedule.hora_inicio)} – ${formatTime(schedule.hora_fim)}`,
                skeletonClassName: "w-28",
            },
            {
                id: "duracao",
                header: "Duração",
                headerClassName: "w-32",
                cellClassName: "text-apoio",
                cell: (schedule) => formatDuration(schedule.hora_inicio, schedule.hora_fim),
                skeletonClassName: "w-16",
            },
            {
                id: "turno",
                header: "Turno",
                headerClassName: "w-32",
                accessorKey: "turno",
                skeletonClassName: "w-16",
            },
        ],
        []
    );

    const hasActiveFilters =
        search.trim().length > 0 || selectedDay !== ALL_DAYS_VALUE || selectedTurno !== ALL_TURNOS_VALUE;

    const handleClearFilters = () => {
        setSearch("");
        setSelectedDay(ALL_DAYS_VALUE);
        setSelectedTurno(ALL_TURNOS_VALUE);
    };

    const handleNewAction = () => {
        if (!canManage) return;
        if (editingSchedule) {
            setEditingSchedule(null);
            setIsScheduleForm(true);
            return;
        }
        setIsScheduleForm((prev) => !prev);
    };

    const handleEditSchedule = (schedule: Schedule) => {
        setEditingSchedule(schedule);
        setIsScheduleForm(true);
    };

    const handleCloseForm = () => {
        setEditingSchedule(null);
        setIsScheduleForm(false);
    };

    const handleConfirmDelete = () => {
        if (!deletingSchedule) return;
        const target = deletingSchedule;
        const label = formatScheduleLabel(target);
        deleteSchedule(target.id, {
            onSuccess: () => {
                if (editingSchedule?.id === target.id) {
                    handleCloseForm();
                }
                setDeletingSchedule(null);
                toast.add({
                    title: "Horário excluído",
                    description: `O horário "${label}" foi removido com sucesso.`,
                    type: "success",
                });
            },
            onError: (err) => {
                setDeletingSchedule(null);
                toast.add({
                    title: "Erro ao excluir horário",
                    description: extractApiErrorMessage(err, "Não foi possível excluir o horário."),
                    type: "error",
                });
            },
        });
    };

    return (
        <>
            <CrudLayout isFormOpen={canManage && isScheduleForm}>
                <CrudTableCard
                    data={filteredSchedules}
                    totalCount={data?.length}
                    columns={columns}
                    isLoading={isPending}
                    error={error}
                    searchValue={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Buscar dia, horário ou turno"
                    filters={
                        <>
                            <CrudFilterSelect
                                options={DAY_FILTER_OPTIONS}
                                value={selectedDay}
                                onValueChange={setSelectedDay}
                                ariaLabel="Filtrar por dia da semana"
                                className="sm:w-48"
                            />
                            <CrudFilterSelect
                                options={TURNO_FILTER_OPTIONS}
                                value={selectedTurno}
                                onValueChange={setSelectedTurno}
                                ariaLabel="Filtrar por turno"
                                className="sm:w-44"
                            />
                        </>
                    }
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={handleClearFilters}
                    actionLabel="Novo horário"
                    onAction={handleNewAction}
                    actionDisabled={!canManage}
                    rowClassName={(schedule) => (editingSchedule?.id === schedule.id ? "bg-green-nassau/5" : undefined)}
                    rowActions={(schedule) => (
                        <CrudRowActions
                            itemLabel={`horário ${formatScheduleLabel(schedule)}`}
                            canManage={canManage}
                            onView={() => setViewingSchedule(schedule)}
                            onEdit={() => handleEditSchedule(schedule)}
                            onDelete={() => setDeletingSchedule(schedule)}
                        />
                    )}
                    emptyState={{
                        icon: <ClockIcon />,
                        title: "Sem horários registrados",
                        description: "Não foi possível encontrar registros de horário. Crie um ou reinicie a página.",
                    }}
                    filteredEmptyState={{
                        title: "Nenhum horário encontrado",
                        description: "Tente ajustar o termo de busca ou selecionar outro dia ou turno.",
                    }}
                />

                {canManage && (
                    <ScheduleFormCard
                        key={editingSchedule ? `edit-${editingSchedule.id}` : "create"}
                        editingSchedule={editingSchedule}
                        onClose={handleCloseForm}
                    />
                )}
            </CrudLayout>

            <CrudDetailsDialog
                open={Boolean(viewingSchedule)}
                onOpenChange={(open) => {
                    if (!open) setViewingSchedule(null);
                }}
                title={viewingSchedule ? formatScheduleLabel(viewingSchedule) : "Detalhes do horário"}
                description="Informações completas da faixa horária cadastrada."
                onEdit={canManage && viewingSchedule ? () => handleEditSchedule(viewingSchedule) : undefined}
                fields={
                    viewingSchedule
                        ? [
                              {
                                  label: "Dia da semana",
                                  value:
                                      WEEKDAY_BY_NUMBER.get(viewingSchedule.dia_semana)?.label ??
                                      `Dia ${viewingSchedule.dia_semana}`,
                              },
                              {
                                  label: "Faixa horária",
                                  value: `${formatTime(viewingSchedule.hora_inicio)} – ${formatTime(viewingSchedule.hora_fim)}`,
                              },
                              {
                                  label: "Duração",
                                  value: formatDuration(viewingSchedule.hora_inicio, viewingSchedule.hora_fim),
                              },
                              { label: "Turno", value: viewingSchedule.turno },
                          ]
                        : []
                }
            />

            <CrudDeleteDialog
                open={Boolean(deletingSchedule)}
                onOpenChange={(open) => {
                    if (!open) setDeletingSchedule(null);
                }}
                title="Excluir horário"
                description={
                    <>
                        Tem certeza que deseja excluir o horário{" "}
                        <strong>{deletingSchedule ? formatScheduleLabel(deletingSchedule) : ""}</strong>? Essa ação não
                        poderá ser desfeita.
                    </>
                }
                isDeleting={isDeleting}
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}

function ScheduleFormCard({ editingSchedule, onClose }: { editingSchedule: Schedule | null; onClose: () => void }) {
    const isEditing = Boolean(editingSchedule);
    const { mutate: createSchedule, isPending: isCreating } = useCreateSchedule();
    const { mutate: updateSchedule, isPending: isUpdating } = useUpdateSchedule();
    const isSaving = isCreating || isUpdating;

    const initialValues = useMemo(() => toFormValues(editingSchedule), [editingSchedule]);

    const form = useForm<ScheduleFormValues>({
        resolver: zodResolver(scheduleSchema),
        defaultValues: initialValues,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const handleError = (err: unknown) => {
        const fieldNames: (keyof ScheduleFormValues)[] = ["dia_semana", "hora_inicio", "hora_fim", "turno"];
        if (applyApiFormErrors(err, form.setError, fieldNames)) {
            return;
        }

        toast.add({
            title: isEditing ? "Erro ao atualizar horário" : "Erro ao salvar horário",
            description: extractApiErrorMessage(
                err,
                isEditing
                    ? "Não foi possível atualizar o horário. Verifique os dados e tente novamente."
                    : "Não foi possível cadastrar o horário. Verifique os dados e tente novamente."
            ),
            type: "error",
        });
    };

    const onSubmit = (values: ScheduleFormValues) => {
        if (editingSchedule) {
            updateSchedule(
                { id: editingSchedule.id, data: values },
                {
                    onSuccess: (updated) => {
                        toast.add({
                            title: "Horário atualizado",
                            description: `${formatScheduleLabel(updated)} (${updated.turno}) atualizado com sucesso.`,
                            type: "success",
                        });
                        onClose();
                    },
                    onError: handleError,
                }
            );
            return;
        }

        createSchedule(values, {
            onSuccess: (created) => {
                toast.add({
                    title: "Horário cadastrado",
                    description: `${formatScheduleLabel(created)} (${created.turno}) salvo com sucesso.`,
                    type: "success",
                });
                form.reset(DEFAULT_VALUES);
                onClose();
            },
            onError: handleError,
        });
    };

    return (
        <CrudFormCard
            title={isEditing ? "Editar horário" : "Novo horário"}
            description={
                isEditing
                    ? "Atualize dia da semana, faixa horária e turno."
                    : "Defina dia da semana, faixa horária e turno."
            }
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel={isEditing ? "Salvar alterações" : "Salvar horário"}
        >
            <Controller
                name="dia_semana"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold" htmlFor="schedule-dia-semana">
                            Dia da semana
                        </FieldLabel>
                        <Select
                            items={WEEKDAY_OPTIONS}
                            value={String(field.value)}
                            onValueChange={(value) => {
                                if (value) field.onChange(Number(value));
                            }}
                        >
                            <SelectTrigger
                                id="schedule-dia-semana"
                                aria-invalid={fieldState.invalid}
                                className="border-paragrafo/50 text-black-nassau min-h-11.5 w-full bg-white px-3 font-bold"
                            >
                                <SelectValue className="text-sm font-bold" />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {WEEKDAY_OPTIONS.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                )}
            />

            <div className="grid grid-cols-2 gap-3">
                <Controller
                    name="hora_inicio"
                    control={form.control}
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel className="text-black-nassau font-bold" htmlFor="schedule-hora-inicio">
                                Início
                            </FieldLabel>
                            <Input
                                id="schedule-hora-inicio"
                                type="time"
                                aria-invalid={fieldState.invalid}
                                className="bg-foreground-nassau border-paragrafo/50 h-11.5"
                                {...field}
                            />
                            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                    )}
                />

                <Controller
                    name="hora_fim"
                    control={form.control}
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel className="text-black-nassau font-bold" htmlFor="schedule-hora-fim">
                                Fim
                            </FieldLabel>
                            <Input
                                id="schedule-hora-fim"
                                type="time"
                                aria-invalid={fieldState.invalid}
                                className="bg-foreground-nassau border-paragrafo/50 h-11.5"
                                {...field}
                            />
                            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                    )}
                />
            </div>

            <Controller
                name="turno"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold">Turno</FieldLabel>
                        <div className="flex flex-wrap gap-2">
                            {TURNO_OPTIONS.map((turno) => {
                                const isSelected = field.value === turno;
                                return (
                                    <button
                                        key={turno}
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() => field.onChange(turno)}
                                        className={cn(
                                            "cursor-pointer rounded-full border px-4 py-1.5 text-sm font-bold transition-colors",
                                            isSelected
                                                ? "border-green-nassau bg-green-nassau hover:bg-green-nassau/90 text-white"
                                                : "border-paragrafo/50 text-black-nassau hover:bg-foreground-nassau bg-white"
                                        )}
                                    >
                                        {turno}
                                    </button>
                                );
                            })}
                        </div>
                        <FieldDescription className="text-apoio text-xs">
                            Faixas semanais utilizadas nas alocações de aulas.
                        </FieldDescription>
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                )}
            />
        </CrudFormCard>
    );
}
