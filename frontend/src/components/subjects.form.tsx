import { useCourses } from "@/hooks/courses.hook";
import { useResources } from "@/hooks/resources.hook";
import { useCreateSubject, useSubjects, type Subject } from "@/hooks/subjects.hook";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { cn } from "cn";
import { BookOpenIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { InputText } from "./input.text";
import { CrudFilterSelect, CrudFormCard, CrudLayout, CrudTableCard, type CrudTableColumn } from "./register.crud";
import { Badge } from "./ui/badge";
import { Field, FieldDescription, FieldError, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { toast } from "./ui/toast";

const ALL_COURSES_VALUE = "__all__";
const MAX_CARGA_HORARIA = 2147483647;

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

const subjectSchema = z.object({
    nome: z
        .string()
        .trim()
        .min(1, "Informe o nome da disciplina.")
        .max(150, "O nome deve ter no máximo 150 caracteres."),
    curso: z
        .number({ error: "Selecione o curso da disciplina." })
        .int("Selecione um curso válido.")
        .positive("Selecione o curso da disciplina."),
    codigo: z.string().trim().max(20, "O código deve ter no máximo 20 caracteres."),
    carga_horaria: z
        .number({ error: "Informe uma carga horária válida." })
        .int("A carga horária deve ser um número inteiro.")
        .min(1, "A carga horária deve ser maior que zero.")
        .max(MAX_CARGA_HORARIA, `A carga horária máxima é ${MAX_CARGA_HORARIA}.`)
        .nullable(),
    recursos: z.array(z.number().int()),
});

type SubjectFormValues = z.infer<typeof subjectSchema>;

const DEFAULT_VALUES: SubjectFormValues = {
    nome: "",
    curso: 0,
    codigo: "",
    carga_horaria: null,
    recursos: [],
};

export function SubjectsForm() {
    const [isSubjectForm, setIsSubjectForm] = useState(false);
    const [search, setSearch] = useState("");
    const [selectedCourse, setSelectedCourse] = useState<string>(ALL_COURSES_VALUE);
    const { data, isPending, error } = useSubjects();
    const { data: courses, isPending: isLoadingCourses } = useCourses();
    const { data: resources } = useResources();

    const coursesById = useMemo(() => new Map(courses?.map((course) => [course.id, course])), [courses]);

    const resourceNames = useMemo(
        () => new Map(resources?.map((resource) => [resource.id, resource.nome])),
        [resources]
    );

    const courseFilterOptions = useMemo(() => {
        const sortedCourses = [...(courses ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        return [
            { label: "Todos os cursos", value: ALL_COURSES_VALUE },
            ...sortedCourses.map((course) => ({ label: course.nome, value: String(course.id) })),
        ];
    }, [courses]);

    const filteredSubjects = useMemo(() => {
        if (!data) return [];
        const normalizedQuery = normalizeText(search);

        return data.filter((subject) => {
            if (selectedCourse !== ALL_COURSES_VALUE && String(subject.curso) !== selectedCourse) {
                return false;
            }

            if (!normalizedQuery) return true;

            const course = coursesById.get(subject.curso);
            const searchable = normalizeText(
                `${subject.nome} ${subject.codigo ?? ""} ${course?.nome ?? ""} ${course?.sigla ?? ""}`
            );
            return searchable.includes(normalizedQuery);
        });
    }, [data, search, selectedCourse, coursesById]);

    const columns = useMemo<CrudTableColumn<Subject>[]>(
        () => [
            {
                id: "nome",
                header: "Disciplina",
                headerClassName: "pl-4",
                cellClassName: "pl-4 font-bold",
                cell: (subject) => {
                    const course = coursesById.get(subject.curso);
                    return (
                        <div className="flex items-center gap-2">
                            <div className={cn("h-8 w-2 shrink-0 rounded-full", getAreaColor(course?.area))} />
                            {subject.nome}
                        </div>
                    );
                },
                skeleton: (
                    <div className="flex items-center gap-2">
                        <Skeleton className="bg-foreground-nassau h-8 w-2 rounded-full" />
                        <Skeleton className="bg-foreground-nassau h-5 w-44" />
                    </div>
                ),
            },
            {
                id: "codigo",
                header: "Código",
                headerClassName: "w-32",
                cellClassName: "text-apoio font-medium",
                cell: (subject) => subject.codigo || "—",
                skeletonClassName: "w-16",
            },
            {
                id: "curso",
                header: "Curso",
                headerClassName: "w-56",
                cell: (subject) => {
                    if (isLoadingCourses) {
                        return <Skeleton className="bg-foreground-nassau h-5 w-28" />;
                    }
                    return coursesById.get(subject.curso)?.nome ?? "—";
                },
                skeletonClassName: "w-28",
            },
            {
                id: "carga_horaria",
                header: "C.H.",
                headerClassName: "w-24",
                cellClassName: "font-bold",
                cell: (subject) => (subject.carga_horaria ? `${subject.carga_horaria}h` : "—"),
                skeletonClassName: "w-12",
            },
            {
                id: "recursos",
                header: "Recursos exigidos",
                headerClassName: "pl-4 pr-4",
                cellClassName: "pl-4 pr-4",
                cell: (subject) => {
                    const badges = subject.recursos
                        .map((resourceId) => {
                            const name = resourceNames.get(resourceId);
                            if (!name) return null;
                            return (
                                <Badge className="bg-green-nassau/65 px-3" key={resourceId}>
                                    {name}
                                </Badge>
                            );
                        })
                        .filter(Boolean);

                    if (!badges.length) return <span className="text-apoio">—</span>;
                    return <div className="flex flex-wrap gap-1">{badges}</div>;
                },
                skeleton: (
                    <div className="flex gap-1">
                        <Skeleton className="bg-foreground-nassau h-5 w-16 rounded-full" />
                        <Skeleton className="bg-foreground-nassau h-5 w-20 rounded-full" />
                    </div>
                ),
            },
        ],
        [coursesById, isLoadingCourses, resourceNames]
    );

    const hasActiveFilters = search.trim().length > 0 || selectedCourse !== ALL_COURSES_VALUE;

    const handleClearFilters = () => {
        setSearch("");
        setSelectedCourse(ALL_COURSES_VALUE);
    };

    return (
        <CrudLayout isFormOpen={isSubjectForm}>
            <CrudTableCard
                data={filteredSubjects}
                totalCount={data?.length}
                columns={columns}
                isLoading={isPending}
                error={error}
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar disciplina"
                filters={
                    <CrudFilterSelect
                        options={courseFilterOptions}
                        value={selectedCourse}
                        onValueChange={setSelectedCourse}
                        ariaLabel="Filtrar por curso"
                    />
                }
                hasActiveFilters={hasActiveFilters}
                onClearFilters={handleClearFilters}
                actionLabel="Nova disciplina"
                onAction={() => setIsSubjectForm((prev) => !prev)}
                emptyState={{
                    icon: <BookOpenIcon />,
                    title: "Sem disciplinas registradas",
                    description: "Não foi possível encontrar registros de disciplina. Crie uma ou reinicie a página.",
                }}
                filteredEmptyState={{
                    title: "Nenhuma disciplina encontrada",
                    description: "Tente ajustar o termo de busca ou selecionar outro curso.",
                }}
            />

            <NewSubjectCard onClose={() => setIsSubjectForm(false)} />
        </CrudLayout>
    );
}

function NewSubjectCard({ onClose }: { onClose: () => void }) {
    const { data: courses, isPending: isLoadingCourses } = useCourses();
    const { data: resources, isPending: isLoadingResources } = useResources();
    const { mutate: createSubject, isPending: isSaving } = useCreateSubject();

    const courseOptions = useMemo(() => {
        const sortedCourses = [...(courses ?? [])].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
        return sortedCourses.map((course) => ({
            label: course.nome,
            value: String(course.id),
        }));
    }, [courses]);

    const form = useForm<SubjectFormValues>({
        resolver: zodResolver(subjectSchema),
        defaultValues: DEFAULT_VALUES,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const onSubmit = (values: SubjectFormValues) => {
        createSubject(
            {
                nome: values.nome,
                curso: values.curso,
                codigo: values.codigo || null,
                carga_horaria: values.carga_horaria,
                recursos: values.recursos,
            },
            {
                onSuccess: (created) => {
                    toast.add({
                        title: "Disciplina cadastrada",
                        description: `A disciplina "${created.nome}" foi salva com sucesso.`,
                        type: "success",
                    });
                    form.reset(DEFAULT_VALUES);
                    onClose();
                },
                onError: (err) => {
                    if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === "object") {
                        const data = err.response.data as Record<string, string | string[]>;
                        const fieldNames: (keyof SubjectFormValues)[] = [
                            "nome",
                            "curso",
                            "codigo",
                            "carga_horaria",
                            "recursos",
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
                    }

                    toast.add({
                        title: "Erro ao salvar disciplina",
                        description: "Não foi possível cadastrar a disciplina. Verifique os dados e tente novamente.",
                        type: "error",
                    });
                },
            }
        );
    };

    return (
        <CrudFormCard
            title="Nova disciplina"
            description="Defina carga horária e recursos exigidos."
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel="Salvar disciplina"
        >
            <InputText
                name="nome"
                control={form.control}
                label="Nome da disciplina"
                id="subject-nome"
                placeholder="Ex.: Cálculo II"
                maxLength={150}
            />

            <Controller
                name="curso"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold" htmlFor="subject-curso">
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
                                id="subject-curso"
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
                    name="carga_horaria"
                    control={form.control}
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel className="text-black-nassau font-bold" htmlFor="subject-carga-horaria">
                                Carga horária
                            </FieldLabel>
                            <Input
                                id="subject-carga-horaria"
                                type="number"
                                min={1}
                                max={MAX_CARGA_HORARIA}
                                step={1}
                                placeholder="Ex.: 80"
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

                <InputText
                    name="codigo"
                    control={form.control}
                    label="Código"
                    id="subject-codigo"
                    placeholder="Ex.: CALC02"
                    maxLength={20}
                />
            </div>

            <Controller
                name="recursos"
                control={form.control}
                render={({ field, fieldState }) => {
                    const toggleResource = (resourceId: number) => {
                        const current = field.value ?? [];
                        const next = current.includes(resourceId)
                            ? current.filter((id) => id !== resourceId)
                            : [...current, resourceId];
                        field.onChange(next);
                    };

                    return (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel className="text-black-nassau font-bold">Recursos exigidos</FieldLabel>
                            <div className="flex flex-wrap gap-2">
                                {isLoadingResources ? (
                                    <>
                                        <Skeleton className="bg-foreground-nassau h-9 w-22 rounded-full" />
                                        <Skeleton className="bg-foreground-nassau h-9 w-24 rounded-full" />
                                        <Skeleton className="bg-foreground-nassau h-9 w-28 rounded-full" />
                                    </>
                                ) : resources?.length ? (
                                    resources.map((resource) => {
                                        const isSelected = field.value.includes(resource.id);
                                        return (
                                            <button
                                                key={resource.id}
                                                type="button"
                                                aria-pressed={isSelected}
                                                onClick={() => toggleResource(resource.id)}
                                                className={cn(
                                                    "cursor-pointer rounded-full border px-4 py-1.5 text-sm font-bold transition-colors",
                                                    isSelected
                                                        ? "border-green-nassau bg-green-nassau hover:bg-green-nassau/90 text-white"
                                                        : "border-paragrafo/50 text-black-nassau hover:bg-foreground-nassau bg-white"
                                                )}
                                            >
                                                {resource.nome}
                                            </button>
                                        );
                                    })
                                ) : (
                                    <span className="text-apoio text-xs">Nenhum recurso cadastrado.</span>
                                )}
                            </div>
                            <FieldDescription className="text-apoio text-xs">
                                Só entram em salas com esses recursos.
                            </FieldDescription>
                            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                    );
                }}
            />
        </CrudFormCard>
    );
}
