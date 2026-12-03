import { useMe, useUsers } from "@/hooks/auth.hook";
import {
    useCreateProfessor,
    useDeleteProfessor,
    useProfessors,
    useUpdateProfessor,
    type Professor,
} from "@/hooks/professors.hook";
import type { SystemUser } from "@/stores/auth.store";
import { applyApiFormErrors, extractApiErrorMessage } from "@/utils/api.errors";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserCheckIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "./ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { toast } from "./ui/toast";

const NO_USER_VALUE = "__none__";

function normalizeText(value: string) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

const professorSchema = z.object({
    nome: z
        .string()
        .trim()
        .min(1, "Informe o nome completo do professor.")
        .max(150, "O nome deve ter no máximo 150 caracteres."),
    email: z
        .string()
        .trim()
        .max(254, "O e-mail deve ter no máximo 254 caracteres.")
        .refine((value) => !value || z.email().safeParse(value).success, "Informe um e-mail válido."),
    usuario: z.number().int().positive().nullable(),
});

type ProfessorFormValues = z.infer<typeof professorSchema>;

const DEFAULT_VALUES: ProfessorFormValues = {
    nome: "",
    email: "",
    usuario: null,
};

function toFormValues(professor: Professor | null): ProfessorFormValues {
    if (!professor) return DEFAULT_VALUES;
    return {
        nome: professor.nome,
        email: professor.email ?? "",
        usuario: professor.usuario ?? null,
    };
}

export function ProfessorsForm() {
    const [isProfessorForm, setIsProfessorForm] = useState(false);
    const [editingProfessor, setEditingProfessor] = useState<Professor | null>(null);
    const [viewingProfessor, setViewingProfessor] = useState<Professor | null>(null);
    const [deletingProfessor, setDeletingProfessor] = useState<Professor | null>(null);
    const [search, setSearch] = useState("");

    const { data: currentUser } = useMe();
    const { data, isPending, error } = useProfessors();
    const { mutate: deleteProfessor, isPending: isDeleting } = useDeleteProfessor();

    const canManageProfessors = currentUser?.tipo === "ADMINISTRADOR" || currentUser?.tipo === "COORDENADOR";

    const filteredProfessors = useMemo(() => {
        if (!data) return [];
        const normalizedQuery = normalizeText(search);
        if (!normalizedQuery) return data;

        return data.filter((professor) => {
            const searchable = normalizeText(`${professor.nome} ${professor.email ?? ""}`);
            return searchable.includes(normalizedQuery);
        });
    }, [data, search]);

    const columns = useMemo<CrudTableColumn<Professor>[]>(
        () => [
            {
                id: "nome",
                header: "Professor",
                headerClassName: "pl-4",
                cellClassName: "pl-4 font-bold",
                cell: (professor) => (
                    <div className="flex items-center gap-2">
                        <div className="bg-green-nassau h-8 w-2 shrink-0 rounded-full" />
                        {professor.nome}
                    </div>
                ),
                skeleton: (
                    <div className="flex items-center gap-2">
                        <Skeleton className="bg-foreground-nassau h-8 w-2 rounded-full" />
                        <Skeleton className="bg-foreground-nassau h-5 w-44" />
                    </div>
                ),
            },
            {
                id: "email",
                header: "E-mail",
                headerClassName: "w-72",
                cellClassName: "text-apoio",
                cell: (professor) => professor.email || "—",
                skeletonClassName: "w-44",
            },
            {
                id: "usuario",
                header: "Conta vinculada",
                headerClassName: "w-40",
                cell: (professor) =>
                    professor.usuario !== null ? (
                        <Badge className="bg-green-nassau/65 px-3">Vinculada</Badge>
                    ) : (
                        <span className="text-apoio">—</span>
                    ),
                skeleton: <Skeleton className="bg-foreground-nassau h-5 w-20 rounded-full" />,
            },
        ],
        []
    );

    const hasActiveFilters = search.trim().length > 0;

    const handleClearFilters = () => {
        setSearch("");
    };

    const handleNewAction = () => {
        if (!canManageProfessors) return;
        if (editingProfessor) {
            setEditingProfessor(null);
            setIsProfessorForm(true);
            return;
        }
        setIsProfessorForm((prev) => !prev);
    };

    const handleEditProfessor = (professor: Professor) => {
        setEditingProfessor(professor);
        setIsProfessorForm(true);
    };

    const handleCloseForm = () => {
        setEditingProfessor(null);
        setIsProfessorForm(false);
    };

    const handleConfirmDelete = () => {
        if (!deletingProfessor) return;
        const target = deletingProfessor;
        deleteProfessor(target.id, {
            onSuccess: () => {
                if (editingProfessor?.id === target.id) {
                    handleCloseForm();
                }
                setDeletingProfessor(null);
                toast.add({
                    title: "Professor excluído",
                    description: `O professor "${target.nome}" foi removido com sucesso.`,
                    type: "success",
                });
            },
            onError: (err) => {
                setDeletingProfessor(null);
                toast.add({
                    title: "Erro ao excluir professor",
                    description: extractApiErrorMessage(err, "Não foi possível excluir o professor."),
                    type: "error",
                });
            },
        });
    };

    return (
        <>
            <CrudLayout isFormOpen={canManageProfessors && isProfessorForm}>
                <CrudTableCard
                    data={filteredProfessors}
                    totalCount={data?.length}
                    columns={columns}
                    isLoading={isPending}
                    error={error}
                    searchValue={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Buscar professor"
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={handleClearFilters}
                    actionLabel="Novo professor"
                    onAction={handleNewAction}
                    actionDisabled={!canManageProfessors}
                    rowClassName={(professor) =>
                        editingProfessor?.id === professor.id ? "bg-green-nassau/5" : undefined
                    }
                    rowActions={(professor) => (
                        <CrudRowActions
                            itemLabel={`professor ${professor.nome}`}
                            canManage={canManageProfessors}
                            onView={() => setViewingProfessor(professor)}
                            onEdit={() => handleEditProfessor(professor)}
                            onDelete={() => setDeletingProfessor(professor)}
                        />
                    )}
                    emptyState={{
                        icon: <UserCheckIcon />,
                        title: "Sem professores registrados",
                        description: "Não foi possível encontrar registros de professor. Crie um ou reinicie a página.",
                    }}
                    filteredEmptyState={{
                        title: "Nenhum professor encontrado",
                        description: "Tente ajustar o termo de busca.",
                    }}
                />

                {canManageProfessors && (
                    <ProfessorFormCard
                        key={editingProfessor ? `edit-${editingProfessor.id}` : "create"}
                        editingProfessor={editingProfessor}
                        professors={data ?? []}
                        onClose={handleCloseForm}
                    />
                )}
            </CrudLayout>

            <CrudDetailsDialog
                open={Boolean(viewingProfessor)}
                onOpenChange={(open) => {
                    if (!open) setViewingProfessor(null);
                }}
                title={viewingProfessor?.nome ?? "Detalhes do professor"}
                description="Informações cadastrais do professor."
                onEdit={
                    canManageProfessors && viewingProfessor ? () => handleEditProfessor(viewingProfessor) : undefined
                }
                fields={
                    viewingProfessor
                        ? [
                              { label: "Nome", value: viewingProfessor.nome },
                              { label: "E-mail", value: viewingProfessor.email || "—" },
                              {
                                  label: "Conta vinculada",
                                  value:
                                      viewingProfessor.usuario !== null ? (
                                          <Badge className="bg-green-nassau/65 px-3">Vinculada</Badge>
                                      ) : (
                                          "Sem vínculo"
                                      ),
                              },
                          ]
                        : []
                }
            />

            <CrudDeleteDialog
                open={Boolean(deletingProfessor)}
                onOpenChange={(open) => {
                    if (!open) setDeletingProfessor(null);
                }}
                title="Excluir professor"
                description={
                    <>
                        Tem certeza que deseja excluir o professor <strong>{deletingProfessor?.nome}</strong>? Essa ação
                        não poderá ser desfeita.
                    </>
                }
                isDeleting={isDeleting}
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}

function ProfessorFormCard({
    editingProfessor,
    professors,
    onClose,
}: {
    editingProfessor: Professor | null;
    professors: Professor[];
    onClose: () => void;
}) {
    const isEditing = Boolean(editingProfessor);
    const { data: users, isPending: isLoadingUsers } = useUsers(true);
    const { mutate: createProfessor, isPending: isCreating } = useCreateProfessor();
    const { mutate: updateProfessor, isPending: isUpdating } = useUpdateProfessor();
    const isSaving = isCreating || isUpdating;

    const getUserEmail = (user: SystemUser) =>
        user.email ?? ("professor" in user ? user.professor?.email : undefined) ?? "";

    const availableProfessorUsers = useMemo(() => {
        const linkedIds = new Set(
            professors
                .filter((p) => p.id !== editingProfessor?.id)
                .map((p) => p.usuario)
                .filter((id): id is number => id !== null)
        );
        return (users ?? [])
            .filter((user) => user.tipo === "PROFESSOR" && !linkedIds.has(user.id))
            .sort((a, b) => (a.nome || getUserEmail(a)).localeCompare(b.nome || getUserEmail(b), "pt-BR"));
    }, [users, professors, editingProfessor?.id]);

    const usersById = useMemo(
        () => new Map<number, SystemUser>(availableProfessorUsers.map((user) => [user.id, user])),
        [availableProfessorUsers]
    );

    const userOptions = useMemo(
        () => [
            { label: "Sem usuário vinculado", value: NO_USER_VALUE },
            ...availableProfessorUsers.map((user) => {
                const email = getUserEmail(user);
                return {
                    label: user.nome && email ? `${user.nome} (${email})` : user.nome || email,
                    value: String(user.id),
                };
            }),
        ],
        [availableProfessorUsers]
    );

    const initialValues = useMemo(() => toFormValues(editingProfessor), [editingProfessor]);

    const form = useForm<ProfessorFormValues>({
        resolver: zodResolver(professorSchema),
        defaultValues: initialValues,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const handleError = (err: unknown) => {
        const fieldNames: (keyof ProfessorFormValues)[] = ["nome", "email", "usuario"];
        if (applyApiFormErrors(err, form.setError, fieldNames)) {
            return;
        }

        toast.add({
            title: isEditing ? "Erro ao atualizar professor" : "Erro ao salvar professor",
            description: extractApiErrorMessage(
                err,
                isEditing
                    ? "Não foi possível atualizar o professor. Verifique os dados e tente novamente."
                    : "Não foi possível cadastrar o professor. Verifique os dados e tente novamente."
            ),
            type: "error",
        });
    };

    const onSubmit = (values: ProfessorFormValues) => {
        const payload = {
            nome: values.nome,
            email: values.email || null,
            usuario: values.usuario ?? null,
        };

        if (editingProfessor) {
            updateProfessor(
                { id: editingProfessor.id, data: payload },
                {
                    onSuccess: (updated) => {
                        toast.add({
                            title: "Professor atualizado",
                            description: `O professor "${updated.nome}" foi atualizado com sucesso.`,
                            type: "success",
                        });
                        onClose();
                    },
                    onError: handleError,
                }
            );
            return;
        }

        createProfessor(payload, {
            onSuccess: (created) => {
                toast.add({
                    title: "Professor cadastrado",
                    description: `O professor "${created.nome}" foi salvo com sucesso.`,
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
            title={isEditing ? "Editar professor" : "Novo professor"}
            description={isEditing ? "Atualize os dados do professor." : "Cadastre os dados do professor."}
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel={isEditing ? "Salvar alterações" : "Salvar professor"}
        >
            <InputText
                name="nome"
                control={form.control}
                label="Nome completo"
                id="professor-nome"
                placeholder="Ex.: Ana Lima"
                maxLength={150}
            />

            <InputText
                name="email"
                control={form.control}
                label="E-mail"
                id="professor-email"
                type="email"
                placeholder="nome@uninassau.edu.br"
                maxLength={254}
            />

            <Controller
                name="usuario"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold" htmlFor="professor-usuario">
                            Usuário vinculado
                        </FieldLabel>
                        <Select
                            items={userOptions}
                            value={field.value ? String(field.value) : NO_USER_VALUE}
                            disabled={isLoadingUsers}
                            onValueChange={(value) => {
                                if (!value || value === NO_USER_VALUE) {
                                    field.onChange(null);
                                    return;
                                }

                                const selectedId = Number(value);
                                field.onChange(selectedId);

                                const selectedUser = usersById.get(selectedId);
                                if (selectedUser) {
                                    if (!form.getValues("nome").trim() && selectedUser.nome) {
                                        form.setValue("nome", selectedUser.nome, { shouldValidate: true });
                                    }
                                    const selectedEmail = getUserEmail(selectedUser);
                                    if (!form.getValues("email").trim() && selectedEmail) {
                                        form.setValue("email", selectedEmail, { shouldValidate: true });
                                    }
                                }
                            }}
                        >
                            <SelectTrigger
                                id="professor-usuario"
                                aria-invalid={fieldState.invalid}
                                className="border-paragrafo/50 text-black-nassau min-h-11.5 w-full bg-white px-3 font-bold"
                            >
                                <SelectValue
                                    className="text-sm font-bold"
                                    placeholder={isLoadingUsers ? "Carregando usuários..." : "Sem usuário vinculado"}
                                />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {userOptions.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        <FieldDescription className="text-apoio text-xs">
                            Opcional. Vincula a uma conta já cadastrada com perfil de professor.
                        </FieldDescription>
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                )}
            />
        </CrudFormCard>
    );
}
