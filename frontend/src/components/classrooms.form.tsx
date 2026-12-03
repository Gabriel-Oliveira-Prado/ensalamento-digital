import { useMe } from "@/hooks/auth.hook";
import {
    useClassrooms,
    useCreateClassroom,
    useDeleteClassroom,
    useUpdateClassroom,
    type ClassroomType,
} from "@/hooks/classroom.hook";
import { useResources } from "@/hooks/resources.hook";
import { applyApiFormErrors, extractApiErrorMessage } from "@/utils/api.errors";
import { getColor } from "@/utils/class.types.colors";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { Power, PowerOff, School2Icon } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
import { Badge } from "./ui/badge";
import { Field, FieldDescription, FieldError, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { toast } from "./ui/toast";

const MAX_CAPACIDADE = 2147483647;
const NO_BLOCK_VALUE = "__none__";
const ALL_BLOCKS_VALUE = "__all__";

const BASE_BLOCK_OPTIONS = [
    { label: "Sem bloco", value: NO_BLOCK_VALUE },
    { label: "Bloco A", value: "A" },
    { label: "Bloco B", value: "B" },
];

function normalizeText(value: string) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

const ROOM_TYPE_OPTIONS = [
    { label: "Sala de aula", value: "Sala de aula" },
    { label: "Laboratório", value: "Laboratório" },
] as const;

const ROOM_STATUS_OPTIONS = [
    { label: "Ativa", value: true },
    { label: "Inativa", value: false },
] as const;

const classroomSchema = z.object({
    nome: z
        .string()
        .trim()
        .min(1, "Informe o número ou nome da sala.")
        .max(80, "O nome deve ter no máximo 80 caracteres."),
    tipo: z.enum(["Laboratório", "Sala de aula"], {
        error: "Selecione o tipo da sala.",
    }),
    bloco: z.string().trim().max(10, "O bloco deve ter no máximo 10 caracteres.").nullable(),
    andar: z.string().trim().min(1, "Informe o andar da sala.").max(20, "O andar deve ter no máximo 20 caracteres."),
    capacidade: z
        .number({ error: "Informe a capacidade da sala." })
        .int("A capacidade deve ser um número inteiro.")
        .min(1, "A capacidade deve ser no mínimo 1.")
        .max(MAX_CAPACIDADE, `A capacidade máxima é ${MAX_CAPACIDADE}.`),
    ativa: z.boolean(),
    recursos: z.array(z.number().int()),
});

type ClassroomFormValues = z.infer<typeof classroomSchema>;

const DEFAULT_VALUES: ClassroomFormValues = {
    nome: "",
    bloco: null,
    tipo: "Sala de aula",
    andar: "",
    capacidade: 45,
    ativa: true,
    recursos: [],
};

function toFormValues(room: ClassroomType | null): ClassroomFormValues {
    if (!room) return DEFAULT_VALUES;
    return {
        nome: room.nome,
        bloco: room.bloco ?? null,
        tipo: room.tipo,
        andar: room.andar,
        capacidade: room.capacidade,
        ativa: room.ativa,
        recursos: room.recursos.map((r) => r.id),
    };
}

export function ClassroomsForm() {
    const [isRoomForm, setIsRoomForm] = useState(false);
    const [editingRoom, setEditingRoom] = useState<ClassroomType | null>(null);
    const [viewingRoom, setViewingRoom] = useState<ClassroomType | null>(null);
    const [deletingRoom, setDeletingRoom] = useState<ClassroomType | null>(null);
    const [search, setSearch] = useState("");
    const [selectedBlock, setSelectedBlock] = useState<string>(ALL_BLOCKS_VALUE);

    const { data: currentUser } = useMe();
    const { data, isPending, error } = useClassrooms();
    const { mutate: updateClassroom, isPending: isToggling } = useUpdateClassroom();
    const { mutate: deleteClassroom, isPending: isDeleting } = useDeleteClassroom();

    const canManage = currentUser?.tipo === "ADMINISTRADOR" || currentUser?.tipo === "COORDENADOR";

    const knownSortedBlocks = useMemo(() => {
        const knownBlocks = new Set(BASE_BLOCK_OPTIONS.filter((b) => b.value !== NO_BLOCK_VALUE).map((b) => b.value));
        for (const room of data ?? []) {
            if (room.bloco?.trim()) {
                knownBlocks.add(room.bloco.trim());
            }
        }
        return Array.from(knownBlocks).sort((a, b) => a.localeCompare(b, "pt-BR"));
    }, [data]);

    const blockFilterOptions = useMemo(
        () => [
            { label: "Todos os blocos", value: ALL_BLOCKS_VALUE },
            ...knownSortedBlocks.map((bloco) => ({ label: `Bloco ${bloco}`, value: bloco })),
            { label: "Sem bloco", value: NO_BLOCK_VALUE },
        ],
        [knownSortedBlocks]
    );

    const formBlockOptions = useMemo(
        () => [
            { label: "Sem bloco", value: NO_BLOCK_VALUE },
            ...knownSortedBlocks.map((bloco) => ({ label: `Bloco ${bloco}`, value: bloco })),
        ],
        [knownSortedBlocks]
    );

    const filteredClassrooms = useMemo(() => {
        if (!data) return [];
        const normalizedQuery = normalizeText(search);

        return data.filter((room) => {
            if (selectedBlock === NO_BLOCK_VALUE && room.bloco) return false;
            if (selectedBlock !== ALL_BLOCKS_VALUE && selectedBlock !== NO_BLOCK_VALUE) {
                if ((room.bloco?.trim() ?? "") !== selectedBlock) return false;
            }

            if (!normalizedQuery) return true;

            const searchable = normalizeText(
                `${room.nome} ${room.bloco ? `bloco ${room.bloco}` : ""} ${room.andar} ${room.tipo}`
            );
            return searchable.includes(normalizedQuery);
        });
    }, [data, search, selectedBlock]);

    const columns = useMemo<CrudTableColumn<ClassroomType>[]>(
        () => [
            {
                id: "nome",
                header: "Sala",
                headerClassName: "w-48 pl-4",
                cellClassName: "pl-4 font-bold",
                cell: (room) => (
                    <div className="flex items-center gap-2">
                        <div className={cn("h-8 w-2 rounded-full", getColor(room.tipo))} />
                        {room.nome}
                    </div>
                ),
                skeleton: (
                    <div className="flex items-center gap-2">
                        <Skeleton className="bg-foreground-nassau h-8 w-2 rounded-full" />
                        <Skeleton className="bg-foreground-nassau h-5 w-28" />
                    </div>
                ),
            },
            {
                id: "bloco",
                header: "Bloco",
                headerClassName: "w-32",
                cellClassName: "text-apoio",
                cell: (room) => (room.bloco ? `Bloco ${room.bloco}` : "—"),
                skeletonClassName: "w-16",
            },
            {
                id: "andar",
                header: "Andar",
                headerClassName: "w-32",
                accessorKey: "andar",
                skeletonClassName: "w-20",
            },
            {
                id: "tipo",
                header: "Tipo",
                headerClassName: "w-48",
                accessorKey: "tipo",
                skeletonClassName: "w-24",
            },
            {
                id: "capacidade",
                header: "Cap.",
                headerClassName: "w-24",
                cellClassName: "font-bold",
                accessorKey: "capacidade",
                skeletonClassName: "w-10",
            },
            {
                id: "recursos",
                header: "Recursos",
                headerClassName: "pl-4",
                cell: (room) =>
                    room.recursos.length ? (
                        <div className="flex flex-wrap gap-1">
                            {room.recursos.map((resource) => (
                                <Badge className="bg-green-nassau/65 px-3" key={resource.id}>
                                    {resource.nome}
                                </Badge>
                            ))}
                        </div>
                    ) : (
                        <span className="text-apoio">—</span>
                    ),
                skeleton: (
                    <div className="flex gap-1">
                        <Skeleton className="bg-foreground-nassau h-5 w-16 rounded-full" />
                        <Skeleton className="bg-foreground-nassau h-5 w-20 rounded-full" />
                    </div>
                ),
            },
            {
                id: "ativa",
                header: "Status",
                headerClassName: "w-20 text-center",
                cell: (room) =>
                    room.ativa ? (
                        <div title="Sala ativa" className="relative mx-auto size-3 rounded-full bg-green-500">
                            <div className="absolute size-3 animate-ping rounded-full bg-green-500" />
                        </div>
                    ) : (
                        <div title="Sala inativa" className="bg-paragrafo mx-auto size-3 rounded-full" />
                    ),
                skeleton: <Skeleton className="bg-foreground-nassau mx-auto size-3 rounded-full" />,
            },
        ],
        []
    );

    const hasActiveFilters = search.trim().length > 0 || selectedBlock !== ALL_BLOCKS_VALUE;

    const handleClearFilters = () => {
        setSearch("");
        setSelectedBlock(ALL_BLOCKS_VALUE);
    };

    const handleNewAction = () => {
        if (!canManage) return;
        if (editingRoom) {
            setEditingRoom(null);
            setIsRoomForm(true);
            return;
        }
        setIsRoomForm((prev) => !prev);
    };

    const handleEditRoom = (room: ClassroomType) => {
        setEditingRoom(room);
        setIsRoomForm(true);
    };

    const handleCloseForm = () => {
        setEditingRoom(null);
        setIsRoomForm(false);
    };

    const handleToggleActive = (room: ClassroomType) => {
        const nextActive = !room.ativa;
        updateClassroom(
            { id: room.id, data: { ativa: nextActive } },
            {
                onSuccess: (updated) => {
                    if (editingRoom?.id === updated.id) {
                        setEditingRoom(updated);
                    }
                    toast.add({
                        title: updated.ativa ? "Sala ativada" : "Sala desativada",
                        description: `A sala "${updated.nome}" agora está ${updated.ativa ? "ativa" : "inativa"}.`,
                        type: "success",
                    });
                },
                onError: (err) => {
                    toast.add({
                        title: "Erro ao alterar status",
                        description: extractApiErrorMessage(err, "Não foi possível atualizar o status da sala."),
                        type: "error",
                    });
                },
            }
        );
    };

    const handleConfirmDelete = () => {
        if (!deletingRoom) return;
        const target = deletingRoom;
        deleteClassroom(target.id, {
            onSuccess: () => {
                if (editingRoom?.id === target.id) {
                    handleCloseForm();
                }
                setDeletingRoom(null);
                toast.add({
                    title: "Sala excluída",
                    description: `A sala "${target.nome}" foi removida com sucesso.`,
                    type: "success",
                });
            },
            onError: (err) => {
                setDeletingRoom(null);
                toast.add({
                    title: "Erro ao excluir sala",
                    description: extractApiErrorMessage(err, "Não foi possível excluir a sala."),
                    type: "error",
                });
            },
        });
    };

    return (
        <>
            <CrudLayout isFormOpen={canManage && isRoomForm}>
                <CrudTableCard
                    data={filteredClassrooms}
                    totalCount={data?.length}
                    columns={columns}
                    isLoading={isPending}
                    error={error}
                    searchValue={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Buscar sala"
                    filters={
                        <CrudFilterSelect
                            options={blockFilterOptions}
                            value={selectedBlock}
                            onValueChange={setSelectedBlock}
                            ariaLabel="Filtrar por bloco"
                        />
                    }
                    hasActiveFilters={hasActiveFilters}
                    onClearFilters={handleClearFilters}
                    actionLabel="Nova Sala"
                    onAction={handleNewAction}
                    actionDisabled={!canManage}
                    rowClassName={(room) => (editingRoom?.id === room.id ? "bg-green-nassau/5" : undefined)}
                    rowActions={(room) => (
                        <CrudRowActions
                            itemLabel={`sala ${room.nome}`}
                            canManage={canManage}
                            onView={() => setViewingRoom(room)}
                            onEdit={() => handleEditRoom(room)}
                            extraActions={[
                                {
                                    id: "toggle-active",
                                    label: room.ativa ? "Desativar sala" : "Ativar sala",
                                    icon: room.ativa ? (
                                        <PowerOff className="text-apoio size-4" />
                                    ) : (
                                        <Power className="text-apoio size-4" />
                                    ),
                                    disabled: isToggling,
                                    onClick: () => handleToggleActive(room),
                                },
                            ]}
                            onDelete={() => setDeletingRoom(room)}
                        />
                    )}
                    emptyState={{
                        icon: <School2Icon />,
                        title: "Sem salas registradas",
                        description: "Não foi possível encontrar registros de sala. Crie uma ou reinicie a página.",
                    }}
                    filteredEmptyState={{
                        title: "Nenhuma sala encontrada",
                        description: "Tente ajustar o termo de busca ou selecionar outro bloco.",
                    }}
                />

                {canManage && (
                    <ClassroomFormCard
                        key={editingRoom ? `edit-${editingRoom.id}-${editingRoom.ativa}` : "create"}
                        editingRoom={editingRoom}
                        blockOptions={formBlockOptions}
                        onClose={handleCloseForm}
                    />
                )}
            </CrudLayout>

            <CrudDetailsDialog
                open={Boolean(viewingRoom)}
                onOpenChange={(open) => {
                    if (!open) setViewingRoom(null);
                }}
                title={viewingRoom ? `Sala ${viewingRoom.nome}` : "Detalhes da sala"}
                description="Informações completas da sala cadastrada."
                onEdit={canManage && viewingRoom ? () => handleEditRoom(viewingRoom) : undefined}
                fields={
                    viewingRoom
                        ? [
                              { label: "Sala", value: viewingRoom.nome },
                              { label: "Bloco", value: viewingRoom.bloco ? `Bloco ${viewingRoom.bloco}` : "Sem bloco" },
                              { label: "Andar", value: viewingRoom.andar },
                              { label: "Tipo", value: viewingRoom.tipo },
                              { label: "Capacidade", value: `${viewingRoom.capacidade} lugares` },
                              {
                                  label: "Status",
                                  value: (
                                      <Badge
                                          className={cn(
                                              "px-3",
                                              viewingRoom.ativa ? "bg-green-nassau/80" : "bg-apoio/60"
                                          )}
                                      >
                                          {viewingRoom.ativa ? "Ativa" : "Inativa"}
                                      </Badge>
                                  ),
                              },
                              {
                                  label: "Recursos",
                                  value: viewingRoom.recursos.length ? (
                                      <div className="flex flex-wrap gap-1">
                                          {viewingRoom.recursos.map((resource) => (
                                              <Badge className="bg-green-nassau/65 px-3" key={resource.id}>
                                                  {resource.nome}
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
                open={Boolean(deletingRoom)}
                onOpenChange={(open) => {
                    if (!open) setDeletingRoom(null);
                }}
                title="Excluir sala"
                description={
                    <>
                        Tem certeza que deseja excluir a sala <strong>{deletingRoom?.nome}</strong>? Essa ação não
                        poderá ser desfeita.
                    </>
                }
                isDeleting={isDeleting}
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}

function ClassroomFormCard({
    editingRoom,
    blockOptions,
    onClose,
}: {
    editingRoom: ClassroomType | null;
    blockOptions: { label: string; value: string }[];
    onClose: () => void;
}) {
    const isEditing = Boolean(editingRoom);
    const { data: resources, isPending: isLoadingResources } = useResources();
    const { mutate: createClassroom, isPending: isCreating } = useCreateClassroom();
    const { mutate: updateClassroom, isPending: isUpdating } = useUpdateClassroom();
    const isSaving = isCreating || isUpdating;

    const initialValues = useMemo(() => toFormValues(editingRoom), [editingRoom]);

    const form = useForm<ClassroomFormValues>({
        resolver: zodResolver(classroomSchema),
        defaultValues: initialValues,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const handleError = (err: unknown) => {
        const fieldNames: (keyof ClassroomFormValues)[] = [
            "nome",
            "bloco",
            "tipo",
            "andar",
            "capacidade",
            "ativa",
            "recursos",
        ];

        if (applyApiFormErrors(err, form.setError, fieldNames)) {
            return;
        }

        toast.add({
            title: isEditing ? "Erro ao atualizar sala" : "Erro ao salvar sala",
            description: extractApiErrorMessage(
                err,
                isEditing
                    ? "Não foi possível atualizar a sala. Verifique os dados e tente novamente."
                    : "Não foi possível cadastrar a sala. Verifique os dados e tente novamente."
            ),
            type: "error",
        });
    };

    const onSubmit = (values: ClassroomFormValues) => {
        const payload = {
            ...values,
            bloco: values.bloco ?? null,
        };

        if (editingRoom) {
            updateClassroom(
                { id: editingRoom.id, data: payload },
                {
                    onSuccess: (updated) => {
                        toast.add({
                            title: "Sala atualizada",
                            description: `A sala "${updated.nome}" foi atualizada com sucesso.`,
                            type: "success",
                        });
                        onClose();
                    },
                    onError: handleError,
                }
            );
            return;
        }

        createClassroom(payload, {
            onSuccess: (created) => {
                toast.add({
                    title: "Sala cadastrada",
                    description: `A sala "${created.nome}" foi salva com sucesso.`,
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
            title={isEditing ? "Editar sala" : "Nova sala"}
            description={isEditing ? "Atualize os dados e recursos da sala." : "Defina capacidade e recursos da sala."}
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel={isEditing ? "Salvar alterações" : "Salvar sala"}
        >
            <InputText
                name="nome"
                control={form.control}
                label="Número ou nome"
                id="classroom-nome"
                placeholder="Ex.: 204"
                maxLength={80}
            />

            <Controller
                name="bloco"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold" htmlFor="classroom-bloco">
                            Bloco
                        </FieldLabel>
                        <Select
                            items={blockOptions}
                            value={field.value ?? NO_BLOCK_VALUE}
                            onValueChange={(value) => {
                                field.onChange(value === NO_BLOCK_VALUE || !value ? null : String(value));
                            }}
                        >
                            <SelectTrigger
                                id="classroom-bloco"
                                aria-invalid={fieldState.invalid}
                                className="border-paragrafo/50 text-black-nassau min-h-11.5 w-full bg-white px-3 font-bold"
                            >
                                <SelectValue className="text-sm font-bold" />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {blockOptions.map((item) => (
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

            <Controller
                name="tipo"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold" htmlFor="classroom-tipo">
                            Tipo
                        </FieldLabel>
                        <Select
                            items={ROOM_TYPE_OPTIONS}
                            value={field.value}
                            onValueChange={(value) => {
                                if (value) field.onChange(value);
                            }}
                        >
                            <SelectTrigger
                                id="classroom-tipo"
                                aria-invalid={fieldState.invalid}
                                className="border-paragrafo/50 text-black-nassau min-h-11.5 w-full bg-white px-3 font-bold"
                            >
                                <SelectValue className="text-sm font-bold" />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {ROOM_TYPE_OPTIONS.map((item) => (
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
                    name="capacidade"
                    control={form.control}
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel className="text-black-nassau font-bold" htmlFor="classroom-capacidade">
                                Capacidade
                            </FieldLabel>
                            <Input
                                id="classroom-capacidade"
                                type="number"
                                min={1}
                                max={MAX_CAPACIDADE}
                                step={1}
                                placeholder="45"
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

                <InputText
                    name="andar"
                    control={form.control}
                    label="Andar"
                    id="classroom-andar"
                    placeholder="Ex.: Térreo"
                    maxLength={20}
                />
            </div>

            <Controller
                name="ativa"
                control={form.control}
                render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-black-nassau font-bold">Disponibilidade</FieldLabel>
                        <div className="flex flex-wrap gap-2">
                            {ROOM_STATUS_OPTIONS.map((status) => {
                                const isSelected = field.value === status.value;
                                return (
                                    <button
                                        key={String(status.value)}
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() => field.onChange(status.value)}
                                        className={cn(
                                            "cursor-pointer rounded-full border px-4 py-1.5 text-sm font-bold transition-colors",
                                            isSelected
                                                ? "border-green-nassau bg-green-nassau hover:bg-green-nassau/90 text-white"
                                                : "border-paragrafo/50 text-black-nassau hover:bg-foreground-nassau bg-white"
                                        )}
                                    >
                                        {status.label}
                                    </button>
                                );
                            })}
                        </div>
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                )}
            />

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
                            <FieldLabel className="text-black-nassau font-bold">Recursos exigíveis</FieldLabel>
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
                                Disciplinas só entram em salas com os recursos exigidos.
                            </FieldDescription>
                            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                        </Field>
                    );
                }}
            />
        </CrudFormCard>
    );
}
