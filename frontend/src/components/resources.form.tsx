import { useMe } from "@/hooks/auth.hook";
import { useClassrooms } from "@/hooks/classroom.hook";
import {
    useCreateResource,
    useDeleteResource,
    useResources,
    useUpdateResource,
    type Resource,
} from "@/hooks/resources.hook";
import { applyApiFormErrors, extractApiErrorMessage } from "@/utils/api.errors";
import { zodResolver } from "@hookform/resolvers/zod";
import { PackageIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { InputText } from "./input.text";
import {
    CrudDeleteDialog,
    CrudDetailsDialog,
    CrudFormCard,
    CrudLayout,
    CrudRowActions,
    CrudTableCard,
    type CrudTableColumn,
} from "./register.crud";
import { Badge } from "./ui/badge";
import { Skeleton } from "./ui/skeleton";
import { toast } from "./ui/toast";

function normalizeText(value: string) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

const resourceSchema = z.object({
    nome: z.string().trim().min(1, "Informe o nome do recurso.").max(100, "O nome deve ter no máximo 100 caracteres."),
});

type ResourceFormValues = z.infer<typeof resourceSchema>;

const DEFAULT_VALUES: ResourceFormValues = {
    nome: "",
};

export function ResourcesForm() {
    const [isResourceForm, setIsResourceForm] = useState(false);
    const [editingResource, setEditingResource] = useState<Resource | null>(null);
    const [viewingResource, setViewingResource] = useState<Resource | null>(null);
    const [deletingResource, setDeletingResource] = useState<Resource | null>(null);
    const [search, setSearch] = useState("");

    const { data: currentUser } = useMe();
    const { data, isPending, error } = useResources();
    const { data: classrooms, isPending: isLoadingClassrooms, error: classroomsError } = useClassrooms();
    const { mutate: deleteResource, isPending: isDeleting } = useDeleteResource();

    const canManage = currentUser?.tipo === "ADMINISTRADOR" || currentUser?.tipo === "COORDENADOR";

    const roomsByResource = useMemo(() => {
        const map = new Map<number, string[]>();
        for (const room of classrooms ?? []) {
            for (const resourceId of new Set(room.recursos.map((resource) => resource.id))) {
                const list = map.get(resourceId) ?? [];
                list.push(room.nome);
                map.set(resourceId, list);
            }
        }
        return map;
    }, [classrooms]);

    const filteredResources = useMemo(() => {
        if (!data) return [];
        const normalizedQuery = normalizeText(search);
        if (!normalizedQuery) return data;

        return data.filter((resource) => normalizeText(resource.nome).includes(normalizedQuery));
    }, [data, search]);

    const columns = useMemo<CrudTableColumn<Resource>[]>(
        () => [
            {
                id: "nome",
                header: "Recurso",
                headerClassName: "pl-4",
                cellClassName: "pl-4 font-bold",
                cell: (resource) => (
                    <div className="flex items-center gap-2">
                        <div className="bg-green-nassau h-8 w-2 rounded-full" />
                        {resource.nome}
                    </div>
                ),
                skeleton: (
                    <div className="flex items-center gap-2">
                        <Skeleton className="bg-foreground-nassau h-8 w-2 rounded-full" />
                        <Skeleton className="bg-foreground-nassau h-5 w-36" />
                    </div>
                ),
            },
            {
                id: "salas",
                header: "Salas",
                headerClassName: "w-36",
                cellClassName: "font-bold",
                cell: (resource) => {
                    if (isLoadingClassrooms) {
                        return <Skeleton className="bg-foreground-nassau h-5 w-10" />;
                    }
                    if (classroomsError) {
                        return "—";
                    }
                    return roomsByResource.get(resource.id)?.length ?? 0;
                },
                skeletonClassName: "w-10",
            },
        ],
        [roomsByResource, isLoadingClassrooms, classroomsError]
    );

    const hasActiveFilters = search.trim().length > 0;

    const handleClearFilters = () => {
        setSearch("");
    };

    const handleNewAction = () => {
        if (!canManage) return;
        if (editingResource) {
            setEditingResource(null);
            setIsResourceForm(true);
            return;
        }
        setIsResourceForm((prev) => !prev);
    };

    const handleEditResource = (resource: Resource) => {
        setEditingResource(resource);
        setIsResourceForm(true);
    };

    const handleCloseForm = () => {
        setEditingResource(null);
        setIsResourceForm(false);
    };

    const handleConfirmDelete = () => {
        if (!deletingResource) return;
        const target = deletingResource;
        deleteResource(target.id, {
            onSuccess: () => {
                if (editingResource?.id === target.id) {
                    handleCloseForm();
                }
                setDeletingResource(null);
                toast.add({
                    title: "Recurso excluído",
                    description: `O recurso "${target.nome}" foi removido com sucesso.`,
                    type: "success",
                });
            },
            onError: (err) => {
                setDeletingResource(null);
                toast.add({
                    title: "Erro ao excluir recurso",
                    description: extractApiErrorMessage(err, "Não foi possível excluir o recurso."),
                    type: "error",
                });
            },
        });
    };

    return (
        <>
            <CrudLayout isFormOpen={canManage && isResourceForm}>
                <CrudTableCard
                    data={filteredResources}
                    totalCount={data?.length}
                    columns={columns}
                    isLoading={isPending}
                    error={error}
                    searchValue={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Buscar recurso"
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={handleClearFilters}
                    actionLabel="Novo recurso"
                    onAction={handleNewAction}
                    actionDisabled={!canManage}
                    rowClassName={(resource) => (editingResource?.id === resource.id ? "bg-green-nassau/5" : undefined)}
                    rowActions={(resource) => (
                        <CrudRowActions
                            itemLabel={`recurso ${resource.nome}`}
                            canManage={canManage}
                            onView={() => setViewingResource(resource)}
                            onEdit={() => handleEditResource(resource)}
                            onDelete={() => setDeletingResource(resource)}
                        />
                    )}
                    emptyState={{
                        icon: <PackageIcon />,
                        title: "Sem recursos registrados",
                        description: "Não foi possível encontrar registros de recurso. Crie um ou reinicie a página.",
                    }}
                    filteredEmptyState={{
                        title: "Nenhum recurso encontrado",
                        description: "Tente ajustar o termo de busca.",
                    }}
                />

                {canManage && (
                    <ResourceFormCard
                        key={editingResource ? `edit-${editingResource.id}` : "create"}
                        editingResource={editingResource}
                        onClose={handleCloseForm}
                    />
                )}
            </CrudLayout>

            <CrudDetailsDialog
                open={Boolean(viewingResource)}
                onOpenChange={(open) => {
                    if (!open) setViewingResource(null);
                }}
                title={viewingResource?.nome ?? "Detalhes do recurso"}
                description="Informações do recurso cadastrado."
                onEdit={canManage && viewingResource ? () => handleEditResource(viewingResource) : undefined}
                fields={
                    viewingResource
                        ? [
                              { label: "Recurso", value: viewingResource.nome },
                              {
                                  label: "Quantidade de salas",
                                  value: roomsByResource.get(viewingResource.id)?.length ?? 0,
                              },
                              {
                                  label: "Salas com o recurso",
                                  value: roomsByResource.get(viewingResource.id)?.length ? (
                                      <div className="flex flex-wrap gap-1">
                                          {roomsByResource.get(viewingResource.id)!.map((roomName) => (
                                              <Badge className="bg-green-nassau/65 px-3" key={roomName}>
                                                  {roomName}
                                              </Badge>
                                          ))}
                                      </div>
                                  ) : (
                                      "—"
                                  ),
                              },
                          ]
                        : []
                }
            />

            <CrudDeleteDialog
                open={Boolean(deletingResource)}
                onOpenChange={(open) => {
                    if (!open) setDeletingResource(null);
                }}
                title="Excluir recurso"
                description={
                    <>
                        Tem certeza que deseja excluir o recurso <strong>{deletingResource?.nome}</strong>? Essa ação
                        não poderá ser desfeita.
                    </>
                }
                isDeleting={isDeleting}
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}

function ResourceFormCard({ editingResource, onClose }: { editingResource: Resource | null; onClose: () => void }) {
    const isEditing = Boolean(editingResource);
    const { mutate: createResource, isPending: isCreating } = useCreateResource();
    const { mutate: updateResource, isPending: isUpdating } = useUpdateResource();
    const isSaving = isCreating || isUpdating;

    const form = useForm<ResourceFormValues>({
        resolver: zodResolver(resourceSchema),
        defaultValues: editingResource ? { nome: editingResource.nome } : DEFAULT_VALUES,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const handleError = (err: unknown) => {
        if (applyApiFormErrors(err, form.setError, ["nome"])) {
            return;
        }

        toast.add({
            title: isEditing ? "Erro ao atualizar recurso" : "Erro ao salvar recurso",
            description: extractApiErrorMessage(
                err,
                isEditing
                    ? "Não foi possível atualizar o recurso. Verifique os dados e tente novamente."
                    : "Não foi possível cadastrar o recurso. Verifique os dados e tente novamente."
            ),
            type: "error",
        });
    };

    const onSubmit = (values: ResourceFormValues) => {
        if (editingResource) {
            updateResource(
                { id: editingResource.id, data: values },
                {
                    onSuccess: (updated) => {
                        toast.add({
                            title: "Recurso atualizado",
                            description: `O recurso "${updated.nome}" foi atualizado com sucesso.`,
                            type: "success",
                        });
                        onClose();
                    },
                    onError: handleError,
                }
            );
            return;
        }

        createResource(values, {
            onSuccess: (created) => {
                toast.add({
                    title: "Recurso cadastrado",
                    description: `O recurso "${created.nome}" foi salvo com sucesso.`,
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
            title={isEditing ? "Editar recurso" : "Novo recurso"}
            description={
                isEditing ? "Atualize o nome do recurso disponível." : "Cadastre um recurso disponível nas salas."
            }
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel={isEditing ? "Salvar alterações" : "Salvar recurso"}
        >
            <InputText
                name="nome"
                control={form.control}
                label="Nome do recurso"
                id="resource-nome"
                placeholder="Ex.: Projetor"
                maxLength={100}
            />
        </CrudFormCard>
    );
}
