import { useClassrooms } from "@/hooks/classroom.hook";
import { useCreateResource, useResources, type Resource } from "@/hooks/resources.hook";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { PackageIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { InputText } from "./input.text";
import { CrudFormCard, CrudLayout, CrudTableCard, type CrudTableColumn } from "./register.crud";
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
    const [search, setSearch] = useState("");
    const { data, isPending, error } = useResources();
    const { data: classrooms, isPending: isLoadingClassrooms, error: classroomsError } = useClassrooms();

    const roomCountByResource = useMemo(() => {
        const counts = new Map<number, number>();
        for (const room of classrooms ?? []) {
            for (const resourceId of new Set(room.recursos.map((resource) => resource.id))) {
                counts.set(resourceId, (counts.get(resourceId) ?? 0) + 1);
            }
        }
        return counts;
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
                headerClassName: "w-36 pr-4",
                cellClassName: "pr-4 font-bold",
                cell: (resource) => {
                    if (isLoadingClassrooms) {
                        return <Skeleton className="bg-foreground-nassau h-5 w-10" />;
                    }
                    if (classroomsError) {
                        return "—";
                    }
                    return roomCountByResource.get(resource.id) ?? 0;
                },
                skeletonClassName: "w-10",
            },
        ],
        [roomCountByResource, isLoadingClassrooms, classroomsError]
    );

    const hasActiveFilters = search.trim().length > 0;

    const handleClearFilters = () => {
        setSearch("");
    };

    return (
        <CrudLayout isFormOpen={isResourceForm}>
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
                onAction={() => setIsResourceForm((prev) => !prev)}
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

            <NewResourceCard onClose={() => setIsResourceForm(false)} />
        </CrudLayout>
    );
}

function NewResourceCard({ onClose }: { onClose: () => void }) {
    const { mutate: createResource, isPending: isSaving } = useCreateResource();

    const form = useForm<ResourceFormValues>({
        resolver: zodResolver(resourceSchema),
        defaultValues: DEFAULT_VALUES,
        mode: "onChange",
    });

    const handleCancel = () => {
        form.reset(DEFAULT_VALUES);
        onClose();
    };

    const onSubmit = (values: ResourceFormValues) => {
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
            onError: (err) => {
                if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === "object") {
                    const data = err.response.data as Record<string, string | string[]>;
                    const rawError = data.nome;
                    if (rawError) {
                        const message = Array.isArray(rawError) ? rawError[0] : rawError;
                        form.setError("nome", { message });
                        return;
                    }
                }

                toast.add({
                    title: "Erro ao salvar recurso",
                    description: "Não foi possível cadastrar o recurso. Verifique os dados e tente novamente.",
                    type: "error",
                });
            },
        });
    };

    return (
        <CrudFormCard
            title="Novo recurso"
            description="Cadastre um recurso disponível nas salas."
            onSubmit={form.handleSubmit(onSubmit)}
            onCancel={handleCancel}
            isSubmitting={isSaving}
            submitLabel="Salvar recurso"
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
