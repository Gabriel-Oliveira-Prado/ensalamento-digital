import { useCreateSchedule, useSchedules, type Schedule } from "@/hooks/schedules.hook";
import type { Turno } from "@/hooks/turmas.hook";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { cn } from "cn";
import { ClockIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { CrudFilterSelect, CrudFormCard, CrudLayout, CrudTableCard, type CrudTableColumn } from "./register.crud";
import { Field, FieldDescription, FieldError, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { toast } from "./ui/toast";

const ALL_DAYS_VALUE = "__all__";
const ALL_TURNOS_VALUE = "__all__";
const TURNO_OPTIONS: Turno[] = ["Manhã", "Tarde", "Noite"];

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

function getTurnoColor(turno: Turno) {
    if (turno === "Manhã") return "bg-gold-nassau";
    if (turno === "Tarde") return "bg-green-nassau";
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
        turno: z.enum(["Manhã", "Tarde", "Noite"], {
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

export function SchedulesForm() {
    const [isScheduleForm, setIsScheduleForm] = useState(false);
    const [search, setSearch] = useState("");
    const [selectedDay, setSelectedDay] = useState<string>(ALL_DAYS_VALUE);
    const [selectedTurno, setSelectedTurno] = useState<string>(ALL_TURNOS_VALUE);
    const { data, isPending, error } = useSchedules();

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
                headerClassName: "w-32 pr-4",
                cellClassName: "pr-4",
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

    return (
        <CrudLayout isFormOpen={isScheduleForm}>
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
                onAction={() => setIsScheduleForm((prev) => !prev)}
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

            <NewScheduleCard onClose={() => setIsScheduleForm(false)} />
        </CrudLayout>
    );
}

function NewScheduleCard({ onClose }: { onClose: () => void }) {
    const { mutate: createSchedule, isPending: isSaving } = useCreateSchedule();

    const form = useForm<ScheduleFormValues>({
        resolver: zodResolver(scheduleSchema),
        defaultValues: DEFAULT_VALUES,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const onSubmit = (values: ScheduleFormValues) => {
        createSchedule(values, {
            onSuccess: (created) => {
                const day = WEEKDAY_BY_NUMBER.get(created.dia_semana)?.label ?? `Dia ${created.dia_semana}`;
                toast.add({
                    title: "Horário cadastrado",
                    description: `${day}, ${formatTime(created.hora_inicio)} – ${formatTime(created.hora_fim)} (${created.turno}) salvo com sucesso.`,
                    type: "success",
                });
                form.reset(DEFAULT_VALUES);
                onClose();
            },
            onError: (err) => {
                if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === "object") {
                    const data = err.response.data as Record<string, string | string[]>;
                    const fieldNames: (keyof ScheduleFormValues)[] = ["dia_semana", "hora_inicio", "hora_fim", "turno"];

                    let hasFieldError = false;
                    for (const field of fieldNames) {
                        const rawError = data[field];
                        if (rawError) {
                            const message = Array.isArray(rawError) ? rawError[0] : rawError;
                            form.setError(field, { message });
                            hasFieldError = true;
                        }
                    }

                    if (hasFieldError) return;

                    const nonFieldError = data.non_field_errors ?? data.detail;
                    if (nonFieldError) {
                        const message = Array.isArray(nonFieldError) ? nonFieldError[0] : nonFieldError;
                        toast.add({
                            title: "Erro ao salvar horário",
                            description: message,
                            type: "error",
                        });
                        return;
                    }
                }

                toast.add({
                    title: "Erro ao salvar horário",
                    description: "Não foi possível cadastrar o horário. Verifique os dados e tente novamente.",
                    type: "error",
                });
            },
        });
    };

    return (
        <CrudFormCard
            title="Novo horário"
            description="Defina dia da semana, faixa horária e turno."
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel="Salvar horário"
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
