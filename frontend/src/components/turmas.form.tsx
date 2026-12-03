import { useMe } from "@/hooks/auth.hook";
import { useCourses } from "@/hooks/courses.hook";
import { useCreateTurma, useDeleteTurma, useTurmas, useUpdateTurma, type Turma, type Turno } from "@/hooks/turmas.hook";
import { applyApiFormErrors, extractApiErrorMessage } from "@/utils/api.errors";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { UsersIcon } from "lucide-react";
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

function formatTurmaLabel(turma: Turma) {
    const courseName = turma.curso?.sigla || turma.curso?.nome || "Turma";
    return `${courseName} · ${turma.periodo}º período (${turma.turno}, Grupo ${turma.grupo})`;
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

function toFormValues(turma: Turma | null): TurmaFormValues {
    if (!turma) return DEFAULT_VALUES;
    return {
        curso: turma.curso.id,
        periodo: turma.periodo,
        grupo: turma.grupo,
        turno: turma.turno,
        qtd_aluno: turma.qtd_aluno ?? null,
    };
}

export function TurmasForm() {
    const [isTurmaForm, setIsTurmaForm] = useState(false);
    const [editingTurma, setEditingTurma] = useState<Turma | null>(null);
    const [viewingTurma, setViewingTurma] = useState<Turma | null>(null);
    const [deletingTurma, setDeletingTurma] = useState<Turma | null>(null);
    const [search, setSearch] = useState("");
    const [selectedCourse, setSelectedCourse] = useState<string>(ALL_COURSES_VALUE);
    const [selectedTurno, setSelectedTurno] = useState<string>(ALL_TURNOS_VALUE);

    const { data: currentUser } = useMe();
    const { data, isPending, error } = useTurmas();
    const { data: courses } = useCourses();
    const { mutate: deleteTurma, isPending: isDeleting } = useDeleteTurma();

    const canManage = currentUser?.tipo === "ADMINISTRADOR" || currentUser?.tipo === "COORDENADOR";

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
            if (selectedCourse !== ALL_COURSES_VALUE && String(turma.curso.id) !== selectedCourse) {
                return false;
            }
            if (selectedTurno !== ALL_TURNOS_VALUE && turma.turno !== selectedTurno) {
                return false;
            }

            if (!normalizedQuery) return true;

            const searchable = normalizeText(
                `${turma.curso?.nome ?? ""} ${turma.curso?.sigla ?? ""} ${turma.periodo}º ${turma.turno} grupo ${turma.grupo}`
            );
            return searchable.includes(normalizedQuery);
        });
    }, [data, search, selectedCourse, selectedTurno]);

    const columns = useMemo<CrudTableColumn<Turma>[]>(
        () => [
            {
                id: "curso",
                header: "Curso",
                headerClassName: "pl-4",
                cellClassName: "pl-4 font-bold",
                cell: (turma) => (
                    <div className="flex items-center gap-2">
                        <div className={cn("h-8 w-2 shrink-0 rounded-full", getAreaColor(turma.curso?.area))} />
                        {turma.curso?.nome ?? "—"}
                    </div>
                ),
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
                headerClassName: "w-32",
                accessorKey: "turno",
                skeletonClassName: "w-16",
            },
        ],
        []
    );

    const hasActiveFilters =
        search.trim().length > 0 || selectedCourse !== ALL_COURSES_VALUE || selectedTurno !== ALL_TURNOS_VALUE;

    const handleClearFilters = () => {
        setSearch("");
        setSelectedCourse(ALL_COURSES_VALUE);
        setSelectedTurno(ALL_TURNOS_VALUE);
    };

    const handleNewAction = () => {
        if (!canManage) return;
        if (editingTurma) {
            setEditingTurma(null);
            setIsTurmaForm(true);
            return;
        }
        setIsTurmaForm((prev) => !prev);
    };

    const handleEditTurma = (turma: Turma) => {
        setEditingTurma(turma);
        setIsTurmaForm(true);
    };

    const handleCloseForm = () => {
        setEditingTurma(null);
        setIsTurmaForm(false);
    };

    const handleConfirmDelete = () => {
        if (!deletingTurma) return;
        const target = deletingTurma;
        const label = formatTurmaLabel(target);
        deleteTurma(target.id, {
            onSuccess: () => {
                if (editingTurma?.id === target.id) {
                    handleCloseForm();
                }
                setDeletingTurma(null);
                toast.add({
                    title: "Turma excluída",
                    description: `A turma "${label}" foi removida com sucesso.`,
                    type: "success",
                });
            },
            onError: (err) => {
                setDeletingTurma(null);
                toast.add({
                    title: "Erro ao excluir turma",
                    description: extractApiErrorMessage(err, "Não foi possível excluir a turma."),
                    type: "error",
                });
            },
        });
    };

    return (
        <>
            <CrudLayout isFormOpen={canManage && isTurmaForm}>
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
                    onAction={handleNewAction}
                    actionDisabled={!canManage}
                    rowClassName={(turma) => (editingTurma?.id === turma.id ? "bg-green-nassau/5" : undefined)}
                    rowActions={(turma) => (
                        <CrudRowActions
                            itemLabel={formatTurmaLabel(turma)}
                            canManage={canManage}
                            onView={() => setViewingTurma(turma)}
                            onEdit={() => handleEditTurma(turma)}
                            onDelete={() => setDeletingTurma(turma)}
                        />
                    )}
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

                {canManage && (
                    <TurmaFormCard
                        key={editingTurma ? `edit-${editingTurma.id}` : "create"}
                        editingTurma={editingTurma}
                        onClose={handleCloseForm}
                    />
                )}
            </CrudLayout>

            <CrudDetailsDialog
                open={Boolean(viewingTurma)}
                onOpenChange={(open) => {
                    if (!open) setViewingTurma(null);
                }}
                title={viewingTurma ? formatTurmaLabel(viewingTurma) : "Detalhes da turma"}
                description="Informações completas da turma cadastrada."
                onEdit={canManage && viewingTurma ? () => handleEditTurma(viewingTurma) : undefined}
                fields={
                    viewingTurma
                        ? [
                              { label: "Curso", value: viewingTurma.curso?.nome ?? "—" },
                              { label: "Período", value: `${viewingTurma.periodo}º período` },
                              { label: "Grupo", value: `Grupo ${viewingTurma.grupo}` },
                              { label: "Turno", value: viewingTurma.turno },
                              {
                                  label: "Alunos",
                                  value: viewingTurma.qtd_aluno !== null ? viewingTurma.qtd_aluno : "—",
                              },
                          ]
                        : []
                }
            />

            <CrudDeleteDialog
                open={Boolean(deletingTurma)}
                onOpenChange={(open) => {
                    if (!open) setDeletingTurma(null);
                }}
                title="Excluir turma"
                description={
                    <>
                        Tem certeza que deseja excluir a turma{" "}
                        <strong>{deletingTurma ? formatTurmaLabel(deletingTurma) : ""}</strong>? Essa ação não poderá
                        ser desfeita.
                    </>
                }
                isDeleting={isDeleting}
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}

function TurmaFormCard({ editingTurma, onClose }: { editingTurma: Turma | null; onClose: () => void }) {
    const isEditing = Boolean(editingTurma);
    const { data: courses, isPending: isLoadingCourses } = useCourses();
    const { mutate: createTurma, isPending: isCreating } = useCreateTurma();
    const { mutate: updateTurma, isPending: isUpdating } = useUpdateTurma();
    const isSaving = isCreating || isUpdating;

    const courseOptions = useMemo(() => {
        const sortedCourses = [...(courses ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        return sortedCourses.map((course) => ({
            label: course.nome,
            value: String(course.id),
        }));
    }, [courses]);

    const initialValues = useMemo(() => toFormValues(editingTurma), [editingTurma]);

    const form = useForm<TurmaFormValues>({
        resolver: zodResolver(turmaSchema),
        defaultValues: initialValues,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const handleError = (err: unknown) => {
        const fieldNames: (keyof TurmaFormValues)[] = ["curso", "periodo", "grupo", "turno", "qtd_aluno"];
        if (applyApiFormErrors(err, form.setError, fieldNames)) {
            return;
        }

        toast.add({
            title: isEditing ? "Erro ao atualizar turma" : "Erro ao salvar turma",
            description: extractApiErrorMessage(
                err,
                isEditing
                    ? "Não foi possível atualizar a turma. Verifique os dados e tente novamente."
                    : "Não foi possível cadastrar a turma. Verifique os dados e tente novamente."
            ),
            type: "error",
        });
    };

    const onSubmit = (values: TurmaFormValues) => {
        const payload = {
            curso: values.curso,
            periodo: values.periodo,
            grupo: values.grupo,
            turno: values.turno,
            qtd_aluno: values.qtd_aluno ?? null,
        };

        if (editingTurma) {
            updateTurma(
                { id: editingTurma.id, data: payload },
                {
                    onSuccess: (updated) => {
                        toast.add({
                            title: "Turma atualizada",
                            description: `A turma do ${updated.periodo}º período (${updated.turno}, Grupo ${updated.grupo}) foi atualizada com sucesso.`,
                            type: "success",
                        });
                        onClose();
                    },
                    onError: handleError,
                }
            );
            return;
        }

        createTurma(payload, {
            onSuccess: (created) => {
                toast.add({
                    title: "Turma cadastrada",
                    description: `A turma do ${created.periodo}º período (${created.turno}, Grupo ${created.grupo}) foi salva com sucesso.`,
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
            title={isEditing ? "Editar turma" : "Nova turma"}
            description={
                isEditing
                    ? "Atualize curso, período, turno e quantidade de alunos."
                    : "Defina curso, período, turno e quantidade de alunos."
            }
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel={isEditing ? "Salvar alterações" : "Salvar turma"}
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
