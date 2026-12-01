import { useClassrooms, useCreateClassroom, type ClassroomType } from "@/hooks/classroom.hook";
import { useResources } from "@/hooks/resources.hook";
import { getColor } from "@/utils/class.types.colors";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { cn } from "cn";
import { School2Icon } from "lucide-react";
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

const MAX_CAPACIDADE = 2147483647;
const NO_BLOCK_VALUE = "__none__";
const ALL_BLOCKS_VALUE = "__all__";

const BLOCK_OPTIONS = [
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

export function ClassroomsForm() {
    const [isRoomForm, setIsRoomForm] = useState(false);
    const [search, setSearch] = useState("");
    const [selectedBlock, setSelectedBlock] = useState<string>(ALL_BLOCKS_VALUE);
    const { data, isPending, error } = useClassrooms();
    const { data: resources } = useResources();

    const resourceNames = useMemo(
        () => new Map(resources?.map((resource) => [resource.id, resource.nome])),
        [resources]
    );

    const blockFilterOptions = useMemo(() => {
        const knownBlocks = new Set(BLOCK_OPTIONS.filter((b) => b.value !== NO_BLOCK_VALUE).map((b) => b.value));
        for (const room of data ?? []) {
            if (room.bloco?.trim()) {
                knownBlocks.add(room.bloco.trim());
            }
        }

        const sortedBlocks = Array.from(knownBlocks).sort((a, b) => a.localeCompare(b, "pt-BR"));

        return [
            { label: "Todos os blocos", value: ALL_BLOCKS_VALUE },
            ...sortedBlocks.map((bloco) => ({ label: `Bloco ${bloco}`, value: bloco })),
            { label: "Sem bloco", value: NO_BLOCK_VALUE },
        ];
    }, [data]);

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
                cell: (room) => (
                    <div className="flex flex-wrap gap-1">
                        {room.recursos.map((resourceId) => {
                            const name = resourceNames.get(resourceId);
                            if (!name) return null;
                            return (
                                <Badge className="bg-green-nassau/65 px-3" key={resourceId}>
                                    {name}
                                </Badge>
                            );
                        })}
                    </div>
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
                headerClassName: "pl-4",
                cell: (room) =>
                    room.ativa ? (
                        <div className="relative mr-4 ml-auto size-3 rounded-full bg-green-500">
                            <div className="absolute size-3 animate-ping rounded-full bg-green-500" />
                        </div>
                    ) : null,
                skeleton: <Skeleton className="bg-foreground-nassau mr-4 ml-auto size-3 rounded-full" />,
            },
        ],
        [resourceNames]
    );

    const hasActiveFilters = search.trim().length > 0 || selectedBlock !== ALL_BLOCKS_VALUE;

    const handleClearFilters = () => {
        setSearch("");
        setSelectedBlock(ALL_BLOCKS_VALUE);
    };

    return (
        <CrudLayout isFormOpen={isRoomForm}>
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
                onAction={() => setIsRoomForm((prev) => !prev)}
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

            <NewClassroomCard onClose={() => setIsRoomForm(false)} />
        </CrudLayout>
    );
}

function NewClassroomCard({ onClose }: { onClose: () => void }) {
    const { data: resources, isPending: isLoadingResources } = useResources();
    const { mutate: createClassroom, isPending: isSaving } = useCreateClassroom();

    const form = useForm<ClassroomFormValues>({
        resolver: zodResolver(classroomSchema),
        defaultValues: DEFAULT_VALUES,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const onSubmit = (values: ClassroomFormValues) => {
        createClassroom(
            {
                ...values,
                bloco: values.bloco ?? null,
            },
            {
                onSuccess: (created) => {
                    toast.add({
                        title: "Sala cadastrada",
                        description: `A sala "${created.nome}" foi salva com sucesso.`,
                        type: "success",
                    });
                    form.reset(DEFAULT_VALUES);
                    onClose();
                },
                onError: (err) => {
                    if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === "object") {
                        const data = err.response.data as Record<string, string | string[]>;
                        const fieldNames: (keyof ClassroomFormValues)[] = [
                            "nome",
                            "bloco",
                            "tipo",
                            "andar",
                            "capacidade",
                            "ativa",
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
                        title: "Erro ao salvar sala",
                        description: "Não foi possível cadastrar a sala. Verifique os dados e tente novamente.",
                        type: "error",
                    });
                },
            }
        );
    };

    return (
        <CrudFormCard
            title="Nova sala"
            description="Defina capacidade e recursos da sala."
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel="Salvar sala"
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
                            items={BLOCK_OPTIONS}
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
                                    {BLOCK_OPTIONS.map((item) => (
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
