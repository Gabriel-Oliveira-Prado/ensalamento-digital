import { cn } from "cn";
import { Ellipsis, Eye, Inbox, Pencil, Search, Skull, Trash2 } from "lucide-react";
import type { FormEventHandler, Key, ReactNode } from "react";
import { Button } from "./ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "./ui/empty";
import { FieldGroup } from "./ui/field";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { Spinner } from "./ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

export interface CrudLayoutProps {
    isFormOpen: boolean;
    children: ReactNode;
    className?: string;
}

export function CrudLayout({ isFormOpen, children, className }: CrudLayoutProps) {
    return (
        <div
            className={cn(
                "group/crud grid grid-cols-1 gap-6 transition-all data-[form-open=true]:lg:grid-cols-3",
                className
            )}
            data-form-open={isFormOpen}
        >
            {children}
        </div>
    );
}

export interface CrudTableColumn<T> {
    id: string;
    header?: ReactNode;
    accessorKey?: keyof T;
    cell?: (row: T, index: number) => ReactNode;
    headerClassName?: string;
    cellClassName?: string | ((row: T, index: number) => string | undefined);
    skeleton?: ReactNode;
    skeletonClassName?: string;
    skeletonCellClassName?: string;
}

export interface CrudTableProps<T> {
    data: T[];
    columns: CrudTableColumn<T>[];
    getRowKey?: (row: T, index: number) => Key;
    isLoading?: boolean;
    skeletonRows?: number;
    rowClassName?: string | ((row: T, index: number) => string | undefined);
    onRowClick?: (row: T, index: number) => void;
    rowActions?: (row: T, index: number) => ReactNode;
    tableClassName?: string;
    headerClassName?: string;
    emptyCellFallback?: ReactNode;
}

function resolveRowKey<T>(row: T, index: number, getRowKey?: (row: T, index: number) => Key): Key {
    if (getRowKey) return getRowKey(row, index);
    if (typeof row === "object" && row !== null && "id" in row) {
        const id = (row as { id: unknown }).id;
        if (typeof id === "string" || typeof id === "number") {
            return id;
        }
    }
    return index;
}

function renderColumnCell<T>(column: CrudTableColumn<T>, row: T, index: number, emptyCellFallback: ReactNode) {
    if (column.cell) return column.cell(row, index);
    if (column.accessorKey !== undefined) {
        const value = row[column.accessorKey];
        if (value === null || value === undefined || value === "") {
            return emptyCellFallback;
        }
        return String(value);
    }
    return emptyCellFallback;
}

export function CrudTable<T>({
    data,
    columns,
    getRowKey,
    isLoading = false,
    skeletonRows = 10,
    rowClassName,
    onRowClick,
    rowActions,
    tableClassName,
    headerClassName,
    emptyCellFallback = "—",
}: CrudTableProps<T>) {
    return (
        <Table className={tableClassName}>
            <TableHeader className={cn("bg-foreground-nassau", headerClassName)}>
                <TableRow className="border-b-0 hover:bg-transparent">
                    {columns.map((column) => (
                        <TableHead key={column.id} className={cn("text-apoio font-bold", column.headerClassName)}>
                            {column.header}
                        </TableHead>
                    ))}
                    {rowActions && (
                        <TableHead className="text-apoio w-14 pr-4 text-right font-bold">
                            <span className="sr-only">Ações</span>
                        </TableHead>
                    )}
                </TableRow>
            </TableHeader>
            <TableBody>
                {isLoading
                    ? Array.from({ length: skeletonRows }).map((_, rowIndex) => (
                          <TableRow key={rowIndex} className="hover:bg-white">
                              {columns.map((column) => {
                                  const cellClass =
                                      column.skeletonCellClassName ??
                                      (typeof column.cellClassName === "string" ? column.cellClassName : undefined);

                                  return (
                                      <TableCell key={column.id} className={cellClass}>
                                          {column.skeleton ?? (
                                              <Skeleton
                                                  className={cn(
                                                      "bg-foreground-nassau h-5 w-24",
                                                      column.skeletonClassName
                                                  )}
                                              />
                                          )}
                                      </TableCell>
                                  );
                              })}
                              {rowActions && (
                                  <TableCell className="w-14 pr-4 text-right">
                                      <Skeleton className="bg-foreground-nassau ml-auto size-8 rounded-lg" />
                                  </TableCell>
                              )}
                          </TableRow>
                      ))
                    : data.map((row, rowIndex) => {
                          const resolvedRowClassName =
                              typeof rowClassName === "function" ? rowClassName(row, rowIndex) : rowClassName;

                          return (
                              <TableRow
                                  key={resolveRowKey(row, rowIndex, getRowKey)}
                                  onClick={onRowClick ? () => onRowClick(row, rowIndex) : undefined}
                                  className={cn(
                                      onRowClick
                                          ? "hover:bg-foreground-nassau/50 cursor-pointer"
                                          : "hover:bg-foreground-nassau/35",
                                      resolvedRowClassName
                                  )}
                              >
                                  {columns.map((column) => {
                                      const resolvedCellClassName =
                                          typeof column.cellClassName === "function"
                                              ? column.cellClassName(row, rowIndex)
                                              : column.cellClassName;

                                      return (
                                          <TableCell key={column.id} className={resolvedCellClassName}>
                                              {renderColumnCell(column, row, rowIndex, emptyCellFallback)}
                                          </TableCell>
                                      );
                                  })}
                                  {rowActions && (
                                      <TableCell className="w-14 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                                          {rowActions(row, rowIndex)}
                                      </TableCell>
                                  )}
                              </TableRow>
                          );
                      })}
            </TableBody>
        </Table>
    );
}

export interface CrudExtraAction {
    id: string;
    label: string;
    icon?: ReactNode;
    onClick: () => void;
    variant?: "default" | "destructive";
    disabled?: boolean;
}

export interface CrudRowActionsProps {
    itemLabel: string;
    onView?: () => void;
    onEdit?: () => void;
    onDelete?: () => void;
    extraActions?: CrudExtraAction[];
    canManage?: boolean;
}

export function CrudRowActions({
    itemLabel,
    onView,
    onEdit,
    onDelete,
    extraActions = [],
    canManage = true,
}: CrudRowActionsProps) {
    const showEdit = canManage && Boolean(onEdit);
    const showDelete = canManage && Boolean(onDelete);
    const visibleExtraActions = canManage ? extraActions : [];

    if (!onView && !showEdit && !showDelete && !visibleExtraActions.length) {
        return null;
    }

    const hasPrimaryActions = Boolean(onView || showEdit || visibleExtraActions.length);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Mais ações para ${itemLabel}`}
                        className="text-apoio hover:bg-foreground-nassau hover:text-black-nassau aria-expanded:bg-foreground-nassau aria-expanded:text-black-nassau size-8 cursor-pointer rounded-lg"
                    />
                }
            >
                <Ellipsis className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
                {onView && (
                    <DropdownMenuItem onClick={onView}>
                        <Eye className="text-apoio size-4" />
                        Visualizar detalhes
                    </DropdownMenuItem>
                )}
                {showEdit && (
                    <DropdownMenuItem onClick={onEdit}>
                        <Pencil className="text-apoio size-4" />
                        Editar
                    </DropdownMenuItem>
                )}
                {visibleExtraActions.map((action) => (
                    <DropdownMenuItem
                        key={action.id}
                        variant={action.variant}
                        disabled={action.disabled}
                        onClick={action.onClick}
                    >
                        {action.icon}
                        {action.label}
                    </DropdownMenuItem>
                ))}
                {showDelete && hasPrimaryActions && <DropdownMenuSeparator />}
                {showDelete && (
                    <DropdownMenuItem variant="destructive" onClick={onDelete}>
                        <Trash2 className="size-4" />
                        Excluir
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export interface CrudDetailField {
    label: string;
    value: ReactNode;
}

export interface CrudDetailsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description?: string;
    fields: CrudDetailField[];
    onEdit?: () => void;
}

export function CrudDetailsDialog({ open, onOpenChange, title, description, fields, onEdit }: CrudDetailsDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-black-nassau text-lg font-bold">{title}</DialogTitle>
                    {description && <DialogDescription className="text-apoio">{description}</DialogDescription>}
                </DialogHeader>
                <dl className="divide-border divide-y rounded-xl border bg-white px-4">
                    {fields.map((field) => (
                        <div key={field.label} className="grid grid-cols-3 items-start gap-3 py-3 text-sm">
                            <dt className="text-apoio font-semibold">{field.label}</dt>
                            <dd className="text-black-nassau col-span-2 font-medium break-words">
                                {field.value === null || field.value === undefined || field.value === ""
                                    ? "—"
                                    : field.value}
                            </dd>
                        </div>
                    ))}
                </dl>
                <DialogFooter className="bg-foreground-nassau/60">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        className="border-paragrafo/50 text-black-nassau cursor-pointer bg-white font-bold"
                    >
                        Fechar
                    </Button>
                    {onEdit && (
                        <Button
                            type="button"
                            onClick={() => {
                                onOpenChange(false);
                                onEdit();
                            }}
                            className="bg-green-nassau hover:bg-green-nassau/90 cursor-pointer font-bold text-white"
                        >
                            <Pencil className="size-4" />
                            Editar
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export interface CrudDeleteDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: ReactNode;
    onConfirm: () => void;
    isDeleting?: boolean;
    confirmLabel?: string;
}

export function CrudDeleteDialog({
    open,
    onOpenChange,
    title,
    description,
    onConfirm,
    isDeleting = false,
    confirmLabel = "Excluir",
}: CrudDeleteDialogProps) {
    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!isDeleting) onOpenChange(nextOpen);
            }}
        >
            <DialogContent className="sm:max-w-md" showCloseButton={!isDeleting}>
                <DialogHeader>
                    <div className="bg-destructive/10 text-destructive mb-1 flex size-10 items-center justify-center rounded-full">
                        <Trash2 className="size-5" />
                    </div>
                    <DialogTitle className="text-black-nassau text-lg font-bold">{title}</DialogTitle>
                    <DialogDescription className="text-apoio">{description}</DialogDescription>
                </DialogHeader>
                <DialogFooter className="bg-foreground-nassau/60">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={isDeleting}
                        onClick={() => onOpenChange(false)}
                        className="border-paragrafo/50 text-black-nassau cursor-pointer bg-white font-bold"
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="button"
                        disabled={isDeleting}
                        onClick={onConfirm}
                        className="bg-destructive hover:bg-destructive/90 cursor-pointer font-bold text-white"
                    >
                        {isDeleting && <Spinner />}
                        {isDeleting ? "Excluindo..." : confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export interface CrudFilterOption<TValue extends string = string> {
    label: string;
    value: TValue;
}

export interface CrudFilterSelectProps<TValue extends string = string> {
    options: readonly CrudFilterOption<TValue>[];
    value: TValue;
    onValueChange: (value: TValue) => void;
    ariaLabel: string;
    placeholder?: string;
    className?: string;
    disabled?: boolean;
}

export function CrudFilterSelect<TValue extends string = string>({
    options,
    value,
    onValueChange,
    ariaLabel,
    placeholder,
    className,
    disabled,
}: CrudFilterSelectProps<TValue>) {
    return (
        <Select
            items={options}
            value={value}
            disabled={disabled}
            onValueChange={(nextValue) => {
                if (nextValue !== null && nextValue !== undefined) {
                    onValueChange(nextValue as TValue);
                }
            }}
        >
            <SelectTrigger
                aria-label={ariaLabel}
                className={cn(
                    "border-paragrafo/50 text-black-nassau min-h-12 w-full bg-white px-4 font-bold sm:w-56",
                    className
                )}
            >
                <SelectValue className="text-sm font-bold" placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                    {options.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectGroup>
            </SelectContent>
        </Select>
    );
}

export interface CrudEmptyState {
    icon?: ReactNode;
    title: string;
    description?: string;
    action?: ReactNode;
}

export interface CrudTableCardProps<T> {
    data: T[];
    columns: CrudTableColumn<T>[];
    totalCount?: number;
    getRowKey?: (row: T, index: number) => Key;
    isLoading?: boolean;
    skeletonRows?: number;
    error?: unknown;
    errorTitle?: string;
    errorDescription?: string;
    searchValue?: string;
    onSearchChange?: (value: string) => void;
    searchPlaceholder?: string;
    searchAriaLabel?: string;
    filters?: ReactNode;
    hasActiveFilters?: boolean;
    onClearFilters?: () => void;
    clearFiltersLabel?: string;
    actionLabel?: string;
    onAction?: () => void;
    actionDisabled?: boolean;
    headerActions?: ReactNode;
    headerTop?: ReactNode;
    toolbar?: ReactNode;
    isFilteredEmpty?: boolean;
    emptyState?: Partial<CrudEmptyState>;
    filteredEmptyState?: Partial<CrudEmptyState>;
    rowClassName?: string | ((row: T, index: number) => string | undefined);
    onRowClick?: (row: T, index: number) => void;
    rowActions?: (row: T, index: number) => ReactNode;
    tableClassName?: string;
    headerClassName?: string;
    emptyCellFallback?: ReactNode;
    renderContent?: () => ReactNode;
    footer?: ReactNode;
    className?: string;
    contentClassName?: string;
}

function getErrorMessage(error: unknown) {
    if (error instanceof Error && error.message) return error.message;
    if (typeof error === "string" && error.trim()) return error;
    return "sem mensagem de erro.";
}

export function CrudTableCard<T>({
    data,
    columns,
    totalCount,
    getRowKey,
    isLoading = false,
    skeletonRows = 10,
    error,
    errorTitle = "Algo deu errado",
    errorDescription,
    searchValue = "",
    onSearchChange,
    searchPlaceholder = "Buscar...",
    searchAriaLabel,
    filters,
    hasActiveFilters = false,
    onClearFilters,
    clearFiltersLabel = "Limpar",
    actionLabel,
    onAction,
    actionDisabled = false,
    headerActions,
    headerTop,
    toolbar,
    isFilteredEmpty,
    emptyState,
    filteredEmptyState,
    rowClassName,
    onRowClick,
    rowActions,
    tableClassName,
    headerClassName,
    emptyCellFallback,
    renderContent,
    footer,
    className,
    contentClassName,
}: CrudTableCardProps<T>) {
    const hasDefaultToolbar = Boolean(
        onSearchChange || filters || (hasActiveFilters && onClearFilters) || (actionLabel && onAction) || headerActions
    );
    const hasHeader = Boolean(headerTop || toolbar || hasDefaultToolbar);

    const resolveContent = () => {
        if (renderContent) return renderContent();

        if (isLoading) {
            return (
                <CrudTable
                    data={[]}
                    columns={columns}
                    isLoading
                    skeletonRows={skeletonRows}
                    rowActions={rowActions}
                    tableClassName={tableClassName}
                    headerClassName={headerClassName}
                />
            );
        }

        if (error) {
            return (
                <Empty className="h-full">
                    <EmptyMedia variant="icon">
                        <Skull className="text-destructive" />
                    </EmptyMedia>
                    <EmptyTitle className="font-bold">{errorTitle}</EmptyTitle>
                    <EmptyDescription className="text-apoio max-w-xs text-pretty">
                        {errorDescription ?? `Erro: ${getErrorMessage(error)}`}
                    </EmptyDescription>
                </Empty>
            );
        }

        if (!data.length) {
            const isFiltered =
                isFilteredEmpty ?? (totalCount !== undefined ? totalCount > 0 : Boolean(hasActiveFilters));

            const icon = (isFiltered ? filteredEmptyState?.icon : undefined) ?? emptyState?.icon ?? <Inbox />;
            const title = isFiltered
                ? (filteredEmptyState?.title ?? "Nenhum resultado encontrado")
                : (emptyState?.title ?? "Sem registros cadastrados");
            const description = isFiltered
                ? (filteredEmptyState?.description ?? "Tente ajustar o termo de busca ou os filtros aplicados.")
                : (emptyState?.description ??
                  "Não foi possível encontrar registros. Crie um novo ou recarregue a página.");
            const customAction = isFiltered ? filteredEmptyState?.action : emptyState?.action;

            return (
                <Empty className="h-full">
                    <EmptyMedia variant="icon">{icon}</EmptyMedia>
                    <EmptyTitle className="font-bold">{title}</EmptyTitle>
                    {description && (
                        <EmptyDescription className="text-apoio max-w-xs text-pretty">{description}</EmptyDescription>
                    )}
                    {customAction ??
                        (isFiltered && onClearFilters && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onClearFilters}
                                className="border-paragrafo/50 text-black-nassau mt-2 cursor-pointer bg-white font-bold"
                            >
                                Limpar filtros
                            </Button>
                        ))}
                </Empty>
            );
        }

        return (
            <CrudTable
                data={data}
                columns={columns}
                getRowKey={getRowKey}
                rowClassName={rowClassName}
                onRowClick={onRowClick}
                rowActions={rowActions}
                tableClassName={tableClassName}
                headerClassName={headerClassName}
                emptyCellFallback={emptyCellFallback}
            />
        );
    };

    return (
        <Card className={cn("min-w-0 ring-0 transition-all group-data-[form-open=true]/crud:lg:col-span-2", className)}>
            {hasHeader && (
                <CardHeader>
                    {headerTop}
                    {toolbar ??
                        (hasDefaultToolbar && (
                            <div className="flex flex-wrap items-center gap-3">
                                {onSearchChange && (
                                    <div className="relative flex-1 sm:max-w-75">
                                        <Search className="text-apoio pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                                        <Input
                                            value={searchValue}
                                            onChange={(e) => onSearchChange(e.target.value)}
                                            placeholder={searchPlaceholder}
                                            aria-label={searchAriaLabel ?? searchPlaceholder}
                                            className="bg-foreground-nassau text-black-nassau placeholder:text-apoio border-paragrafo/50 h-12 pl-9"
                                        />
                                    </div>
                                )}
                                {filters}
                                {hasActiveFilters && onClearFilters && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={onClearFilters}
                                        className="text-apoio hover:text-black-nassau h-12 cursor-pointer px-3 font-semibold"
                                    >
                                        {clearFiltersLabel}
                                    </Button>
                                )}
                                {headerActions ? (
                                    <div className="ml-auto flex items-center gap-2">{headerActions}</div>
                                ) : (
                                    actionLabel &&
                                    onAction && (
                                        <Button
                                            type="button"
                                            onClick={onAction}
                                            disabled={actionDisabled}
                                            variant="default"
                                            className="bg-green-nassau hover:bg-green-nassau/90 ml-auto h-12 w-fit cursor-pointer px-6 font-bold"
                                        >
                                            {actionLabel}
                                        </Button>
                                    )
                                )}
                            </div>
                        ))}
                </CardHeader>
            )}
            <CardContent className={cn("px-0", contentClassName)}>{resolveContent()}</CardContent>
            {footer && <CardFooter>{footer}</CardFooter>}
        </Card>
    );
}

export interface CrudFormCardProps {
    title: string;
    description?: string;
    open?: boolean;
    onSubmit: FormEventHandler<HTMLFormElement>;
    onCancel?: () => void;
    isSubmitting?: boolean;
    submitDisabled?: boolean;
    submitLabel?: string;
    submittingLabel?: string;
    cancelLabel?: string;
    hideCancel?: boolean;
    headerAction?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
    className?: string;
    contentClassName?: string;
    fieldGroupClassName?: string;
}

export function CrudFormCard({
    title,
    description,
    open,
    onSubmit,
    onCancel,
    isSubmitting = false,
    submitDisabled = false,
    submitLabel = "Salvar",
    submittingLabel = "Salvando...",
    cancelLabel = "Cancelar",
    hideCancel = false,
    headerAction,
    footer,
    children,
    className,
    contentClassName,
    fieldGroupClassName,
}: CrudFormCardProps) {
    const showCancel = !hideCancel && Boolean(onCancel);

    return (
        <Card
            className={cn(
                "h-fit p-2 ring-0",
                open === undefined ? "group-data-[form-open=false]/crud:hidden" : !open && "hidden",
                className
            )}
        >
            <CardHeader>
                <CardTitle className="text-black-nassau text-lg font-bold">{title}</CardTitle>
                {description && <CardDescription className="text-apoio">{description}</CardDescription>}
                {headerAction && <CardAction>{headerAction}</CardAction>}
            </CardHeader>
            <CardContent className={contentClassName}>
                <form onSubmit={onSubmit} noValidate>
                    <FieldGroup className={cn("gap-4", fieldGroupClassName)}>
                        {children}

                        {footer ?? (
                            <div className={cn("mt-2 grid gap-3", showCancel ? "grid-cols-2" : "grid-cols-1")}>
                                {showCancel && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={onCancel}
                                        disabled={isSubmitting}
                                        className="border-paragrafo/50 text-black-nassau hover:bg-foreground-nassau h-12 w-full cursor-pointer bg-white font-bold"
                                    >
                                        {cancelLabel}
                                    </Button>
                                )}
                                <Button
                                    type="submit"
                                    disabled={isSubmitting || submitDisabled}
                                    className="bg-green-nassau hover:bg-green-nassau/90 h-12 w-full cursor-pointer font-bold text-white"
                                >
                                    {isSubmitting && <Spinner />}
                                    {isSubmitting ? submittingLabel : submitLabel}
                                </Button>
                            </div>
                        )}
                    </FieldGroup>
                </form>
            </CardContent>
        </Card>
    );
}
