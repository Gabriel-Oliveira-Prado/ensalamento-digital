import { useCourses } from "@/hooks/courses.hook";
import { useCreateTurma, useTurmas, type Turma, type Turno } from "@/hooks/turmas.hook";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { cn } from "cn";
import { UsersIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { CrudFilterSelect, CrudFormCard, CrudLayout, CrudTableCard, type CrudTableColumn } from "./register.crud";
import { Field, FieldDescription, FieldError, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { toast } from "./ui/toast";

const ALL_COURSES_VALUE = "__all__";
const ALL_TURNOS_VALUE = "__all__";
const MAX_QTD_ALUNO = 2147483647;
const TURNO_OPTIONS: Turno[] = ["Manhã", "Noite"];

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

function getAreaColor(area?: string) {
    if (!area) return "bg-green-nassau";
    const normalized = normalizeText(area);
    if (normalized.includes("tecnolog") || normalized.includes("exat")) {
        return "bg-blue-nassau";
    }
    if (normalized.includes("saud")) {
        return "bg-green-nassau";
    }
    if (normalized.includes("human")) {
        return "bg-gold-nassau";
    }
    return "bg-sky-nassau";
}

const turmaSchema = z.object({
    curso: z
        .number({ error: "Selecione o curso da turma." })
        .int("Selecione um curso válido.")
        .positive("Selecione o curso da turma."),
    periodo: z
        .number({ error: "Informe o período da turma." })
        .int("O período deve ser um número inteiro.")
        .min(1, "O período deve ser entre 1 e 12.")
        .max(12, "O período deve ser entre 1 e 12."),
    grupo: z
        .number({ error: "Informe o grupo da turma." })
        .int("O grupo deve ser um número inteiro.")
        .min(1, "O grupo deve ser no mínimo 1."),
    turno: z.enum(["Manhã", "Noite"], {
        error: "Selecione o turno da turma.",
    }),
    qtd_aluno: z
        .number({ error: "Informe uma quantidade válida de alunos." })
        .int("A quantidade de alunos deve ser um número inteiro.")
        .min(1, "A quantidade de alunos deve ser maior que zero.")
        .max(MAX_QTD_ALUNO, `A quantidade máxima é ${MAX_QTD_ALUNO}.`)
        .nullable(),
});

type TurmaFormValues = z.infer<typeof turmaSchema>;

const DEFAULT_VALUES: TurmaFormValues = {
    curso: 0,
    periodo: 1,
    grupo: 1,
    turno: "Manhã",
    qtd_aluno: null,
};

export function TurmasForm() {
    const [isTurmaForm, setIsTurmaForm] = useState(false);
    const [search, setSearch] = useState("");
    const [selectedCourse, setSelectedCourse] = useState<string>(ALL_COURSES_VALUE);
    const [selectedTurno, setSelectedTurno] = useState<string>(ALL_TURNOS_VALUE);
    const { data, isPending, error } = useTurmas();
    const { data: courses, isPending: isLoadingCourses } = useCourses();

    const coursesById = useMemo(() => new Map(courses?.map((course) => [course.id, course])), [courses]);

    const courseFilterOptions = useMemo(() => {
        const sortedCourses = [...(courses ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        return [
            { label: "Todos os cursos", value: ALL_COURSES_VALUE },
            ...sortedCourses.map((course) => ({ label: course.nome, value: String(course.id) })),
        ];
    }, [courses]);

    const filteredTurmas = useMemo(() => {
        if (!data) return [];
        const normalizedQuery = normalizeText(search);

        return data.filter((turma) => {
            if (selectedCourse !== ALL_COURSES_VALUE && String(turma.curso) !== selectedCourse) {
                return false;
            }
            if (selectedTurno !== ALL_TURNOS_VALUE && turma.turno !== selectedTurno) {
                return false;
            }

            if (!normalizedQuery) return true;

            const course = coursesById.get(turma.curso);
            const searchable = normalizeText(
                `${course?.nome ?? ""} ${course?.sigla ?? ""} ${turma.periodo}º ${turma.turno} grupo ${turma.grupo}`
            );
            return searchable.includes(normalizedQuery);
        });
    }, [data, search, selectedCourse, selectedTurno, coursesById]);

    const columns = useMemo<CrudTableColumn<Turma>[]>(
        () => [
            {
                id: "curso",
                header: "Curso",
                headerClassName: "pl-4",
                cellClassName: "pl-4 font-bold",
                cell: (turma) => {
                    if (isLoadingCourses) {
                        return (
                            <div className="flex items-center gap-2">
                                <Skeleton className="bg-foreground-nassau h-8 w-2 rounded-full" />
                                <Skeleton className="bg-foreground-nassau h-5 w-40" />
                            </div>
                        );
                    }
                    const course = coursesById.get(turma.curso);
                    return (
                        <div className="flex items-center gap-2">
                            <div className={cn("h-8 w-2 shrink-0 rounded-full", getAreaColor(course?.area))} />
                            {course?.nome ?? `Curso #${turma.curso}`}
                        </div>
                    );
                },
                skeleton: (
                    <div className="flex items-center gap-2">
                        <Skeleton className="bg-foreground-nassau h-8 w-2 rounded-full" />
                        <Skeleton className="bg-foreground-nassau h-5 w-40" />
                    </div>
                ),
            },
            {
                id: "periodo",
                header: "Período",
                headerClassName: "w-28",
                cellClassName: "font-bold",
                cell: (turma) => `${turma.periodo}º`,
                skeletonClassName: "w-10",
            },
            {
                id: "grupo",
                header: "Grupo",
                headerClassName: "w-28",
                cellClassName: "text-apoio",
                cell: (turma) => `Grupo ${turma.grupo}`,
                skeletonClassName: "w-16",
            },
            {
                id: "qtd_aluno",
                header: "Alunos",
                headerClassName: "w-28",
                cellClassName: "font-bold",
                cell: (turma) => (turma.qtd_aluno !== null ? turma.qtd_aluno : "—"),
                skeletonClassName: "w-10",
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
        [coursesById, isLoadingCourses]
    );

    const hasActiveFilters =
        search.trim().length > 0 || selectedCourse !== ALL_COURSES_VALUE || selectedTurno !== ALL_TURNOS_VALUE;

    const handleClearFilters = () => {
        setSearch("");
        setSelectedCourse(ALL_COURSES_VALUE);
        setSelectedTurno(ALL_TURNOS_VALUE);
    };

    return (
        <CrudLayout isFormOpen={isTurmaForm}>
            <CrudTableCard
                data={filteredTurmas}
                totalCount={data?.length}
                columns={columns}
                isLoading={isPending}
                error={error}
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar turma ou curso"
                filters={
                    <>
                        <CrudFilterSelect
                            options={courseFilterOptions}
                            value={selectedCourse}
                            onValueChange={setSelectedCourse}
                            ariaLabel="Filtrar por curso"
                            className="sm:w-52"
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
                actionLabel="Nova turma"
                onAction={() => setIsTurmaForm((prev) => !prev)}
                emptyState={{
                    icon: <UsersIcon />,
                    title: "Sem turmas registradas",
                    description: "Não foi possível encontrar registros de turma. Crie uma ou reinicie a página.",
                }}
                filteredEmptyState={{
                    title: "Nenhuma turma encontrada",
                    description: "Tente ajustar o termo de busca ou selecionar outro curso ou turno.",
                }}
            />

            <NewTurmaCard onClose={() => setIsTurmaForm(false)} />
        </CrudLayout>
    );
}

function NewTurmaCard({ onClose }: { onClose: () => void }) {
    const { data: courses, isPending: isLoadingCourses } = useCourses();
    const { mutate: createTurma, isPending: isSaving } = useCreateTurma();

    const courseOptions = useMemo(() => {
        const sortedCourses = [...(courses ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        return sortedCourses.map((course) => ({
            label: course.nome,
            value: String(course.id),
        }));
    }, [courses]);

    const form = useForm<TurmaFormValues>({
        resolver: zodResolver(turmaSchema),
        defaultValues: DEFAULT_VALUES,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const onSubmit = (values: TurmaFormValues) => {
        createTurma(
            {
                curso: values.curso,
                periodo: values.periodo,
                grupo: values.grupo,
                turno: values.turno,
                qtd_aluno: values.qtd_aluno ?? null,
            },
            {
                onSuccess: (created) => {
                    toast.add({
                        title: "Turma cadastrada",
                        description: `A turma do ${created.periodo}º período (${created.turno}, Grupo ${created.grupo}) foi salva com sucesso.`,
                        type: "success",
                    });
                    form.reset(DEFAULT_VALUES);
                    onClose();
                },
                onError: (err) => {
                    if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === "object") {
                        const data = err.response.data as Record<string, string | string[]>;
                        const fieldNames: (keyof TurmaFormValues)[] = [
                            "curso",
                            "periodo",
                            "grupo",
                            "turno",
                            "qtd_aluno",
                        ];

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
                                title: "Erro ao salvar turma",
                                description: message,
                                type: "error",
                            });
                            return;
                        }
                    }

                    toast.add({
                        title: "Erro ao salvar turma",
                        description: "Não foi possível cadastrar a turma. Verifique os dados e tente novamente.",
                        type: "error",
                    });
                },
            }
        );
    };

    return (
        <CrudFormCard
            title="Nova turma"
            description="Defina curso, período, turno e quantidade de alunos."
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel="Salvar turma"
        >
            <Controller
                name="curso"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold" htmlFor="turma-curso">
                            Curso
                        </FieldLabel>
                        <Select
                            items={courseOptions}
                            value={field.value ? String(field.value) : null}
                            disabled={isLoadingCourses || !courseOptions.length}
                            onValueChange={(value) => {
                                field.onChange(value ? Number(value) : 0);
                            }}
                        >
                            <SelectTrigger
                                id="turma-curso"
                                aria-invalid={fieldState.invalid}
                                className="border-paragrafo/50 text-black-nassau min-h-11.5 w-full bg-white px-3 font-bold"
                            >
                                <SelectValue
                                    className="text-sm font-bold"
                                    placeholder={
                                        isLoadingCourses
                                            ? "Carregando cursos..."
                                            : courseOptions.length
                                              ? "Selecione um curso"
                                              : "Nenhum curso cadastrado"
                                    }
                                />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {courseOptions.map((item) => (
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
                    name="periodo"
                    control={form.control}
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel className="text-black-nassau font-bold" htmlFor="turma-periodo">
                                Período
                            </FieldLabel>
                            <Input
                                id="turma-periodo"
                                type="number"
                                min={1}
                                max={12}
                                step={1}
                                placeholder="Ex.: 2"
                                aria-invalid={fieldState.invalid}
                                className="bg-foreground-nassau border-paragrafo/50 h-11.5"
                                name={field.name}
                                ref={field.ref}
                                onBlur={field.onBlur}
                                value={Number.isNaN(field.value) ? "" : field.value}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    field.onChange(raw === "" ? Number.NaN : e.target.valueAsNumber);
                                }}
                            />
                            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                    )}
                />

                <Controller
                    name="grupo"
                    control={form.control}
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel className="text-black-nassau font-bold" htmlFor="turma-grupo">
                                Grupo
                            </FieldLabel>
                            <Input
                                id="turma-grupo"
                                type="number"
                                min={1}
                                step={1}
                                placeholder="1"
                                aria-invalid={fieldState.invalid}
                                className="bg-foreground-nassau border-paragrafo/50 h-11.5"
                                name={field.name}
                                ref={field.ref}
                                onBlur={field.onBlur}
                                value={Number.isNaN(field.value) ? "" : field.value}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    field.onChange(raw === "" ? Number.NaN : e.target.valueAsNumber);
                                }}
                            />
                            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                    )}
                />
            </div>

            <Controller
                name="qtd_aluno"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold" htmlFor="turma-qtd-aluno">
                            Alunos
                        </FieldLabel>
                        <Input
                            id="turma-qtd-aluno"
                            type="number"
                            min={1}
                            max={MAX_QTD_ALUNO}
                            step={1}
                            placeholder="Ex.: 45"
                            aria-invalid={fieldState.invalid}
                            className="bg-foreground-nassau border-paragrafo/50 h-11.5"
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value === null || Number.isNaN(field.value) ? "" : field.value}
                            onChange={(e) => {
                                const raw = e.target.value;
                                field.onChange(raw === "" ? null : e.target.valueAsNumber);
                            }}
                        />
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                )}
            />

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
                            A turma é ensalada conforme o turno.
                        </FieldDescription>
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                )}
            />
        </CrudFormCard>
    );
}
