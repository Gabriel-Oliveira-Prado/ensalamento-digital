import { useClassrooms, useCreateClassroom, type ClassroomType } from "@/hooks/classroom.hook";
import { useResources } from "@/hooks/resources.hook";
import { getColor } from "@/utils/class.types.colors";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { cn } from "cn";
import { School2Icon, Search, Skull } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { InputText } from "./input.text";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "./ui/empty";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { Spinner } from "./ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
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

    const hasActiveFilters = search.trim().length > 0 || selectedBlock !== ALL_BLOCKS_VALUE;

    const handleClearFilters = () => {
        setSearch("");
        setSelectedBlock(ALL_BLOCKS_VALUE);
    };

    const renderContent = () => {
        if (isPending) return <SkeletonClassroom />;
        if (error) return <ErrorClassroom error={error} />;
        if (!data?.length) return <EmptyList />;
        if (!filteredClassrooms.length) {
            return <EmptyList isFiltered onClearFilters={handleClearFilters} />;
        }
        return <ClassroomTable classrooms={filteredClassrooms} />;
    };

    return (
        <div
            className="group grid grid-cols-1 gap-6 transition-all data-[new-classroom=false]:grid-cols-1! lg:grid-cols-3"
            data-new-classroom={isRoomForm}
        >
            <Card className="col-span-2 ring-0 transition-all">
                <CardHeader>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative flex-1 sm:max-w-75">
                            <Search className="text-apoio pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar sala"
                                aria-label="Buscar sala"
                                className="bg-foreground-nassau text-black-nassau placeholder:text-apoio border-paragrafo/50 h-12 pl-9"
                            />
                        </div>
                        <Select
                            items={blockFilterOptions}
                            value={selectedBlock}
                            onValueChange={(value) => {
                                if (value) setSelectedBlock(String(value));
                            }}
                        >
                            <SelectTrigger
                                aria-label="Filtrar por bloco"
                                className="border-paragrafo/50 text-black-nassau min-h-12 w-full bg-white px-4 font-bold sm:w-56"
                            >
                                <SelectValue className="text-sm font-bold" />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {blockFilterOptions.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleClearFilters}
                                className="text-apoio hover:text-black-nassau h-12 cursor-pointer px-3 font-semibold"
                            >
                                Limpar
                            </Button>
                        )}
                        <Button
                            onClick={() => setIsRoomForm((prev) => !prev)}
                            variant="default"
                            className="bg-green-nassau hover:bg-green-nassau/90 ml-auto h-12 w-fit cursor-pointer px-6 font-bold"
                        >
                            Nova Sala
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="px-0">{renderContent()}</CardContent>
            </Card>

            <NewClassroomCard onClose={() => setIsRoomForm(false)} />
        </div>
    );
}

//TODO: Refatorar e tornar esse componente mais generico pra aproveitar dps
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
        <Card className="h-fit p-2 ring-0 group-data-[new-classroom=false]:hidden">
            <CardHeader>
                <CardTitle className="text-black-nassau text-lg font-bold">Nova sala</CardTitle>
                <CardDescription className="text-apoio">Defina capacidade e recursos da sala.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
                    <FieldGroup className="gap-4">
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
                                        <FieldLabel
                                            className="text-black-nassau font-bold"
                                            htmlFor="classroom-capacidade"
                                        >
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
                                        <FieldLabel className="text-black-nassau font-bold">
                                            Recursos exigíveis
                                        </FieldLabel>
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

                        <div className="mt-2 grid grid-cols-2 gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleCancel}
                                disabled={isSaving}
                                className="border-paragrafo/50 text-black-nassau hover:bg-foreground-nassau h-12 w-full cursor-pointer bg-white font-bold"
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSaving}
                                className="bg-green-nassau hover:bg-green-nassau/90 h-12 w-full cursor-pointer font-bold text-white"
                            >
                                {isSaving && <Spinner />}
                                {isSaving ? "Salvando..." : "Salvar sala"}
                            </Button>
                        </div>
                    </FieldGroup>
                </form>
            </CardContent>
        </Card>
    );
}

function ClassroomTable({ classrooms }: { classrooms: ClassroomType[] }) {
    const { data: resources } = useResources();

    return (
        <Table>
            <TableHeader className="bg-foreground-nassau">
                <TableHead className="text-apoio w-48 pl-4 font-bold">Sala</TableHead>
                <TableHead className="text-apoio w-32 font-bold">Bloco</TableHead>
                <TableHead className="text-apoio w-32 font-bold">Andar</TableHead>
                <TableHead className="text-apoio w-48 font-bold">Tipo</TableHead>
                <TableHead className="text-apoio w-24 font-bold">Cap.</TableHead>
                <TableHead className="text-apoio pl-4 font-bold">Recursos</TableHead>
                <TableHead className="text-apoio pl-4 font-bold"></TableHead>
            </TableHeader>
            <TableBody>
                {classrooms.map((room) => (
                    <TableRow key={room.id} className="hover:bg-white">
                        <TableCell className="flex items-center gap-2 pl-4 font-bold">
                            <div className={cn("h-8 w-2 rounded-full", getColor(room.tipo))}></div>
                            {room.nome}
                        </TableCell>
                        <TableCell className="text-apoio">{room.bloco ? `Bloco ${room.bloco}` : "—"}</TableCell>
                        <TableCell>{room.andar}</TableCell>
                        <TableCell>{room.tipo}</TableCell>
                        <TableCell className="font-bold">{room.capacidade}</TableCell>
                        <TableCell>
                            <div className="flex flex-wrap gap-1">
                                {room.recursos.map((r) => {
                                    if (!resources) return;
                                    const name = resources.find((e) => e.id === r)?.nome;
                                    if (!name) return;
                                    return (
                                        <Badge className="bg-green-nassau/65 px-3" key={r}>
                                            {name}
                                        </Badge>
                                    );
                                })}
                            </div>
                        </TableCell>
                        <TableCell>
                            {room.ativa && (
                                <div className="relative mr-4 ml-auto size-3 rounded-full bg-green-500">
                                    <div className="absolute size-3 animate-ping rounded-full bg-green-500"></div>
                                </div>
                            )}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

function EmptyList({ isFiltered = false, onClearFilters }: { isFiltered?: boolean; onClearFilters?: () => void }) {
    return (
        <Empty className="h-full">
            <EmptyMedia variant="icon">
                <School2Icon />
            </EmptyMedia>
            <EmptyTitle className="font-bold">
                {isFiltered ? "Nenhuma sala encontrada" : "Sem salas registradas"}
            </EmptyTitle>
            <EmptyDescription className="text-apoio max-w-xs text-pretty">
                {isFiltered
                    ? "Tente ajustar o termo de busca ou selecionar outro bloco."
                    : "Não foi possível encontrar registros de sala. Crie uma ou reinicie a página."}
            </EmptyDescription>
            {isFiltered && onClearFilters && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={onClearFilters}
                    className="border-paragrafo/50 text-black-nassau mt-2 cursor-pointer bg-white font-bold"
                >
                    Limpar filtros
                </Button>
            )}
        </Empty>
    );
}

function ErrorClassroom({ error }: { error?: Error | null }) {
    return (
        <Empty className="h-full">
            <EmptyMedia variant="icon">
                <Skull className="text-destructive" />
            </EmptyMedia>
            <EmptyTitle className="font-bold">Algo deu errado</EmptyTitle>
            <EmptyDescription className="text-apoio max-w-xs text-pretty">
                Erro: {error ? error.message : "sem mensagem de erro."}
            </EmptyDescription>
        </Empty>
    );
}

function SkeletonClassroom() {
    return (
        <Table>
            <TableHeader className="bg-foreground-nassau">
                <TableHead className="text-apoio w-48 pl-4 font-bold">Sala</TableHead>
                <TableHead className="text-apoio w-32 font-bold">Bloco</TableHead>
                <TableHead className="text-apoio w-32 font-bold">Andar</TableHead>
                <TableHead className="text-apoio w-48 font-bold">Tipo</TableHead>
                <TableHead className="text-apoio w-24 font-bold">Cap.</TableHead>
                <TableHead className="text-apoio pl-4 font-bold">Recursos</TableHead>
                <TableHead className="text-apoio pl-4 font-bold"></TableHead>
            </TableHeader>
            <TableBody>
                {Array.from({ length: 10 }).map((_, index) => (
                    <TableRow key={index} className="hover:bg-white">
                        <TableCell className="flex items-center gap-2 pl-4">
                            <Skeleton className="bg-foreground-nassau h-8 w-2 rounded-full" />
                            <Skeleton className="bg-foreground-nassau h-5 w-28" />
                        </TableCell>
                        <TableCell>
                            <Skeleton className="bg-foreground-nassau h-5 w-16" />
                        </TableCell>
                        <TableCell>
                            <Skeleton className="bg-foreground-nassau h-5 w-20" />
                        </TableCell>
                        <TableCell>
                            <Skeleton className="bg-foreground-nassau h-5 w-24" />
                        </TableCell>
                        <TableCell>
                            <Skeleton className="bg-foreground-nassau h-5 w-10" />
                        </TableCell>
                        <TableCell>
                            <div className="flex gap-1">
                                <Skeleton className="bg-foreground-nassau h-5 w-16 rounded-full" />
                                <Skeleton className="bg-foreground-nassau h-5 w-20 rounded-full" />
                            </div>
                        </TableCell>
                        <TableCell>
                            <Skeleton className="bg-foreground-nassau mr-4 ml-auto size-3 rounded-full" />
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
