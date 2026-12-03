import axios from "axios";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

function pickFirstMessage(raw: unknown): string | null {
    if (typeof raw === "string" && raw.trim()) return raw.trim();
    if (Array.isArray(raw)) {
        for (const item of raw) {
            const found = pickFirstMessage(item);
            if (found) return found;
        }
    }
    return null;
}

export function extractApiErrorMessage(error: unknown, fallback: string): string {
    if (axios.isAxiosError(error) && error.response?.data) {
        const data = error.response.data as Record<string, unknown>;
        if (typeof data === "object" && data !== null) {
            const campos =
                typeof data.campos === "object" && data.campos !== null
                    ? (data.campos as Record<string, unknown>)
                    : null;

            const nonField =
                pickFirstMessage(campos?.non_field_errors) ??
                pickFirstMessage(data.non_field_errors) ??
                pickFirstMessage(campos?.detail);
            if (nonField) return nonField;

            const detail = pickFirstMessage(data.detalhe) ?? pickFirstMessage(data.detail);
            if (detail) return detail;
        }
    }
    return fallback;
}

export function applyApiFormErrors<TFieldValues extends FieldValues>(
    error: unknown,
    setError: UseFormSetError<TFieldValues>,
    fieldNames: readonly Path<TFieldValues>[]
): boolean {
    if (!axios.isAxiosError(error) || !error.response?.data || typeof error.response.data !== "object") {
        return false;
    }

    const data = error.response.data as Record<string, unknown>;
    const campos =
        typeof data.campos === "object" && data.campos !== null ? (data.campos as Record<string, unknown>) : null;

    let hasFieldError = false;
    for (const field of fieldNames) {
        const key = String(field);
        const rawError = campos?.[key] ?? data[key];
        const message = pickFirstMessage(rawError);
        if (message) {
            setError(field, { message });
            hasFieldError = true;
        }
    }

    return hasFieldError;
}
