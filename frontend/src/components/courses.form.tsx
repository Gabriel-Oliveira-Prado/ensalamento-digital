import { useMe } from "@/hooks/auth.hook";
import { useCourses, useCreateCourse, useDeleteCourse, useUpdateCourse, type Course } from "@/hooks/courses.hook";
import { useTurmas, type Turno } from "@/hooks/turmas.hook";
import { applyApiFormErrors, extractApiErrorMessage } from "@/utils/api.errors";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { GraduationCapIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { InputText } from "./input.text";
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

function toFormValues(course: Course | null): CourseFormValues {
    if (!course) return DEFAULT_VALUES;
    return {
        nome: course.nome,
        sigla: course.sigla ?? "",
        area: course.area,
    };
}

interface CourseTurmaStats {
    turnos: Turno[];
    turmasCount: number;
}

export function CoursesForm() {
    const [isCourseForm, setIsCourseForm] = useState(false);
    const [editingCourse, setEditingCourse] = useState<Course | null>(null);
    const [viewingCourse, setViewingCourse] = useState<Course | null>(null);
    const [deletingCourse, setDeletingCourse] = useState<Course | null>(null);
    const [search, setSearch] = useState("");
    const [selectedArea, setSelectedArea] = useState<string>(ALL_AREAS_VALUE);

    const { data: currentUser } = useMe();
    const { data, isPending, error } = useCourses();
    const { data: turmas, isPending: isLoadingTurmas, error: turmasError } = useTurmas();
    const { mutate: deleteCourse, isPending: isDeleting } = useDeleteCourse();

    const canManage = currentUser?.tipo === "ADMINISTRADOR" || currentUser?.tipo === "COORDENADOR";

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
                headerClassName: "w-28",
                cellClassName: "font-bold",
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

    const handleNewAction = () => {
        if (!canManage) return;
        if (editingCourse) {
            setEditingCourse(null);
            setIsCourseForm(true);
            return;
        }
        setIsCourseForm((prev) => !prev);
    };

    const handleEditCourse = (course: Course) => {
        setEditingCourse(course);
        setIsCourseForm(true);
    };

    const handleCloseForm = () => {
        setEditingCourse(null);
        setIsCourseForm(false);
    };

    const handleConfirmDelete = () => {
        if (!deletingCourse) return;
        const target = deletingCourse;
        deleteCourse(target.id, {
            onSuccess: () => {
                if (editingCourse?.id === target.id) {
                    handleCloseForm();
                }
                setDeletingCourse(null);
                toast.add({
                    title: "Curso excluído",
                    description: `O curso "${target.nome}" foi removido com sucesso.`,
                    type: "success",
                });
            },
            onError: (err) => {
                setDeletingCourse(null);
                toast.add({
                    title: "Erro ao excluir curso",
                    description: extractApiErrorMessage(err, "Não foi possível excluir o curso."),
                    type: "error",
                });
            },
        });
    };

    return (
        <>
            <CrudLayout isFormOpen={canManage && isCourseForm}>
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
                    onAction={handleNewAction}
                    actionDisabled={!canManage}
                    rowClassName={(course) => (editingCourse?.id === course.id ? "bg-green-nassau/5" : undefined)}
                    rowActions={(course) => (
                        <CrudRowActions
                            itemLabel={`curso ${course.nome}`}
                            canManage={canManage}
                            onView={() => setViewingCourse(course)}
                            onEdit={() => handleEditCourse(course)}
                            onDelete={() => setDeletingCourse(course)}
                        />
                    )}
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

                {canManage && (
                    <CourseFormCard
                        key={editingCourse ? `edit-${editingCourse.id}` : "create"}
                        editingCourse={editingCourse}
                        onClose={handleCloseForm}
                    />
                )}
            </CrudLayout>

            <CrudDetailsDialog
                open={Boolean(viewingCourse)}
                onOpenChange={(open) => {
                    if (!open) setViewingCourse(null);
                }}
                title={viewingCourse?.nome ?? "Detalhes do curso"}
                description="Informações completas do curso cadastrado."
                onEdit={canManage && viewingCourse ? () => handleEditCourse(viewingCourse) : undefined}
                fields={
                    viewingCourse
                        ? [
                              { label: "Curso", value: viewingCourse.nome },
                              { label: "Sigla", value: viewingCourse.sigla || "—" },
                              { label: "Área", value: viewingCourse.area },
                              {
                                  label: "Turnos com turmas",
                                  value: turmaStatsByCourse.get(viewingCourse.id)?.turnos.join(", ") || "—",
                              },
                              {
                                  label: "Turmas vinculadas",
                                  value: turmaStatsByCourse.get(viewingCourse.id)?.turmasCount ?? 0,
                              },
                          ]
                        : []
                }
            />

            <CrudDeleteDialog
                open={Boolean(deletingCourse)}
                onOpenChange={(open) => {
                    if (!open) setDeletingCourse(null);
                }}
                title="Excluir curso"
                description={
                    <>
                        Tem certeza que deseja excluir o curso <strong>{deletingCourse?.nome}</strong>? Essa ação não
                        poderá ser desfeita.
                    </>
                }
                isDeleting={isDeleting}
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}

function CourseFormCard({ editingCourse, onClose }: { editingCourse: Course | null; onClose: () => void }) {
    const isEditing = Boolean(editingCourse);
    const { mutate: createCourse, isPending: isCreating } = useCreateCourse();
    const { mutate: updateCourse, isPending: isUpdating } = useUpdateCourse();
    const isSaving = isCreating || isUpdating;

    const initialValues = useMemo(() => toFormValues(editingCourse), [editingCourse]);

    const form = useForm<CourseFormValues>({
        resolver: zodResolver(courseSchema),
        defaultValues: initialValues,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const handleError = (err: unknown) => {
        const fieldNames: (keyof CourseFormValues)[] = ["nome", "sigla", "area"];
        if (applyApiFormErrors(err, form.setError, fieldNames)) {
            return;
        }

        toast.add({
            title: isEditing ? "Erro ao atualizar curso" : "Erro ao salvar curso",
            description: extractApiErrorMessage(
                err,
                isEditing
                    ? "Não foi possível atualizar o curso. Verifique os dados e tente novamente."
                    : "Não foi possível cadastrar o curso. Verifique os dados e tente novamente."
            ),
            type: "error",
        });
    };

    const onSubmit = (values: CourseFormValues) => {
        const payload = {
            nome: values.nome,
            sigla: values.sigla || null,
            area: values.area,
        };

        if (editingCourse) {
            updateCourse(
                { id: editingCourse.id, data: payload },
                {
                    onSuccess: (updated) => {
                        toast.add({
                            title: "Curso atualizado",
                            description: `O curso "${updated.nome}" foi atualizado com sucesso.`,
                            type: "success",
                        });
                        onClose();
                    },
                    onError: handleError,
                }
            );
            return;
        }

        createCourse(payload, {
            onSuccess: (created) => {
                toast.add({
                    title: "Curso cadastrado",
                    description: `O curso "${created.nome}" foi salvo com sucesso.`,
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
            title={isEditing ? "Editar curso" : "Novo curso"}
            description={isEditing ? "Atualize os dados básicos do curso." : "Informe os dados básicos do curso."}
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel={isEditing ? "Salvar alterações" : "Salvar curso"}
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
