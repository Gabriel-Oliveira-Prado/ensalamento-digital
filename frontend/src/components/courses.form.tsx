import { useCourses, useCreateCourse, type Course } from "@/hooks/courses.hook";
import { useTurmas, type Turno } from "@/hooks/turmas.hook";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { cn } from "cn";
import { GraduationCapIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { InputText } from "./input.text";
import { CrudFilterSelect, CrudFormCard, CrudLayout, CrudTableCard, type CrudTableColumn } from "./register.crud";
import { Skeleton } from "./ui/skeleton";
import { toast } from "./ui/toast";

const ALL_AREAS_VALUE = "__all__";
const TURNO_ORDER: Turno[] = ["Manhã", "Noite"];

function normalizeText(value: string) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function getAreaColor(area: string) {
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

const courseSchema = z.object({
    nome: z.string().trim().min(1, "Informe o nome do curso.").max(120, "O nome deve ter no máximo 120 caracteres."),
    sigla: z.string().trim().max(15, "A sigla deve ter no máximo 15 caracteres."),
    area: z.string().trim().min(1, "Informe a área do curso.").max(40, "A área deve ter no máximo 40 caracteres."),
});

type CourseFormValues = z.infer<typeof courseSchema>;

const DEFAULT_VALUES: CourseFormValues = {
    nome: "",
    sigla: "",
    area: "",
};

interface CourseTurmaStats {
    turnos: Turno[];
    turmasCount: number;
}

export function CoursesForm() {
    const [isCourseForm, setIsCourseForm] = useState(false);
    const [search, setSearch] = useState("");
    const [selectedArea, setSelectedArea] = useState<string>(ALL_AREAS_VALUE);
    const { data, isPending, error } = useCourses();
    const { data: turmas, isPending: isLoadingTurmas, error: turmasError } = useTurmas();

    const turmaStatsByCourse = useMemo(() => {
        const stats = new Map<number, { turnos: Set<Turno>; count: number }>();

        for (const turma of turmas ?? []) {
            const courseId = turma.curso.id;
            const current = stats.get(courseId) ?? { turnos: new Set<Turno>(), count: 0 };
            current.turnos.add(turma.turno);
            current.count += 1;
            stats.set(courseId, current);
        }

        const result = new Map<number, CourseTurmaStats>();
        for (const [courseId, value] of stats) {
            const orderedTurnos = TURNO_ORDER.filter((turno) => value.turnos.has(turno));
            result.set(courseId, {
                turnos: orderedTurnos,
                turmasCount: value.count,
            });
        }

        return result;
    }, [turmas]);

    const areaFilterOptions = useMemo(() => {
        const areas = new Set<string>();
        for (const course of data ?? []) {
            if (course.area?.trim()) {
                areas.add(course.area.trim());
            }
        }

        const sortedAreas = Array.from(areas).sort((a, b) => a.localeCompare(b, "pt-BR"));

        return [
            { label: "Todas as áreas", value: ALL_AREAS_VALUE },
            ...sortedAreas.map((area) => ({ label: area, value: area })),
        ];
    }, [data]);

    const filteredCourses = useMemo(() => {
        if (!data) return [];
        const normalizedQuery = normalizeText(search);

        return data.filter((course) => {
            if (selectedArea !== ALL_AREAS_VALUE && course.area.trim() !== selectedArea) {
                return false;
            }

            if (!normalizedQuery) return true;

            const searchable = normalizeText(`${course.nome} ${course.sigla ?? ""} ${course.area}`);
            return searchable.includes(normalizedQuery);
        });
    }, [data, search, selectedArea]);

    const columns = useMemo<CrudTableColumn<Course>[]>(
        () => [
            {
                id: "nome",
                header: "Curso",
                headerClassName: "pl-4",
                cellClassName: "pl-4 font-bold",
                cell: (course) => (
                    <div className="flex items-center gap-2">
                        <div className={cn("h-8 w-2 shrink-0 rounded-full", getAreaColor(course.area))} />
                        {course.nome}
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
                id: "sigla",
                header: "Sigla",
                headerClassName: "w-32",
                cellClassName: "text-apoio font-medium",
                cell: (course) => course.sigla || "—",
                skeletonClassName: "w-14",
            },
            {
                id: "area",
                header: "Área",
                headerClassName: "w-40",
                accessorKey: "area",
                skeletonClassName: "w-24",
            },
            {
                id: "turnos",
                header: "Turnos",
                headerClassName: "w-44",
                cell: (course) => {
                    if (isLoadingTurmas) {
                        return <Skeleton className="bg-foreground-nassau h-5 w-20" />;
                    }
                    if (turmasError) {
                        return "—";
                    }
                    const turnos = turmaStatsByCourse.get(course.id)?.turnos;
                    return turnos?.length ? turnos.join(", ") : "—";
                },
                skeletonClassName: "w-20",
            },
            {
                id: "turmas",
                header: "Turmas",
                headerClassName: "w-28 pr-4",
                cellClassName: "pr-4 font-bold",
                cell: (course) => {
                    if (isLoadingTurmas) {
                        return <Skeleton className="bg-foreground-nassau h-5 w-10" />;
                    }
                    if (turmasError) {
                        return "—";
                    }
                    return turmaStatsByCourse.get(course.id)?.turmasCount ?? 0;
                },
                skeletonClassName: "w-10",
            },
        ],
        [turmaStatsByCourse, isLoadingTurmas, turmasError]
    );

    const hasActiveFilters = search.trim().length > 0 || selectedArea !== ALL_AREAS_VALUE;

    const handleClearFilters = () => {
        setSearch("");
        setSelectedArea(ALL_AREAS_VALUE);
    };

    return (
        <CrudLayout isFormOpen={isCourseForm}>
            <CrudTableCard
                data={filteredCourses}
                totalCount={data?.length}
                columns={columns}
                isLoading={isPending}
                error={error}
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar curso ou sigla"
                filters={
                    <CrudFilterSelect
                        options={areaFilterOptions}
                        value={selectedArea}
                        onValueChange={setSelectedArea}
                        ariaLabel="Filtrar por área"
                    />
                }
                hasActiveFilters={hasActiveFilters}
                onClearFilters={handleClearFilters}
                actionLabel="Novo curso"
                onAction={() => setIsCourseForm((prev) => !prev)}
                emptyState={{
                    icon: <GraduationCapIcon />,
                    title: "Sem cursos registrados",
                    description: "Não foi possível encontrar registros de curso. Crie um ou reinicie a página.",
                }}
                filteredEmptyState={{
                    title: "Nenhum curso encontrado",
                    description: "Tente ajustar o termo de busca ou selecionar outra área.",
                }}
            />

            <NewCourseCard onClose={() => setIsCourseForm(false)} />
        </CrudLayout>
    );
}

function NewCourseCard({ onClose }: { onClose: () => void }) {
    const { mutate: createCourse, isPending: isSaving } = useCreateCourse();

    const form = useForm<CourseFormValues>({
        resolver: zodResolver(courseSchema),
        defaultValues: DEFAULT_VALUES,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const onSubmit = (values: CourseFormValues) => {
        createCourse(
            {
                nome: values.nome,
                sigla: values.sigla || null,
                area: values.area,
            },
            {
                onSuccess: (created) => {
                    toast.add({
                        title: "Curso cadastrado",
                        description: `O curso "${created.nome}" foi salvo com sucesso.`,
                        type: "success",
                    });
                    form.reset(DEFAULT_VALUES);
                    onClose();
                },
                onError: (err) => {
                    if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === "object") {
                        const data = err.response.data as Record<string, string | string[]>;
                        const fieldNames: (keyof CourseFormValues)[] = ["nome", "sigla", "area"];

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
                        title: "Erro ao salvar curso",
                        description: "Não foi possível cadastrar o curso. Verifique os dados e tente novamente.",
                        type: "error",
                    });
                },
            }
        );
    };

    return (
        <CrudFormCard
            title="Novo curso"
            description="Informe os dados básicos do curso."
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel="Salvar curso"
        >
            <InputText
                name="nome"
                control={form.control}
                label="Nome do curso"
                id="course-nome"
                placeholder="Ex.: Direito"
                maxLength={120}
            />

            <InputText
                name="sigla"
                control={form.control}
                label="Sigla"
                id="course-sigla"
                placeholder="Ex.: DIR"
                maxLength={15}
            />

            <InputText
                name="area"
                control={form.control}
                label="Área"
                id="course-area"
                placeholder="Ex.: Humanas"
                maxLength={40}
            />
        </CrudFormCard>
    );
}
