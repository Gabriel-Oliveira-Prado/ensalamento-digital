import { cn } from "cn";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

interface InputSelectProps {
    label: string;
    items: { label: string; value: number | string }[];
    defaultValue?: number | string | null;
    value?: number | string | null;
    onValueChange?: (value: string) => void;
    className?: string;
    disabled?: boolean;
}

export function InputSelect({
    label,
    items,
    defaultValue,
    value,
    onValueChange,
    className,
    disabled,
}: InputSelectProps) {
    return (
        <Select
            items={items}
            defaultValue={defaultValue}
            value={value}
            disabled={disabled}
            onValueChange={onValueChange ? (next) => onValueChange(String(next)) : undefined}
        >
            <SelectTrigger
                className={cn(
                    "border-paragrafo/50 h-auto min-h-12 w-full bg-white py-1.5 sm:min-h-11 sm:max-w-44",
                    className
                )}
            >
                <span className="flex min-w-0 flex-col items-start leading-tight sm:flex-row sm:items-center sm:gap-1.5">
                    <span className="text-apoio text-[10px] font-semibold uppercase sm:text-sm sm:font-bold sm:text-inherit sm:normal-case">
                        {label}
                    </span>
                    <SelectValue className="block max-w-full truncate text-sm font-bold" />
                </span>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                    {items.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectGroup>
            </SelectContent>
        </Select>
    );
}
