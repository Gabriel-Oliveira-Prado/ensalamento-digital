export type Tokens = { access: string; refresh: string };

export class ApiError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

export async function request<T>(path: string, access?: string, body?: object, method = body ? "POST" : "GET"): Promise<T> {
    const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "");
    if (!base) throw new Error("Configure EXPO_PUBLIC_API_URL.");
    const response = await fetch(base + path, {
        method,
        headers: {
            Accept: "application/json",
            ...(body && { "Content-Type": "application/json" }),
            ...(access && { Authorization: `Bearer ${access}` }),
        },
        body: body && JSON.stringify(body),
    });
    const data = response.status === 204 ? undefined : await response.json().catch(() => undefined);
    if (!response.ok) {
        const details = data?.detalhe ?? data?.detail;
        const fieldError = Object.values(data?.campos ?? data ?? {}).find(Array.isArray)?.[0];
        throw new ApiError(response.status, typeof details === "string" ? details :
            typeof fieldError === "string" ? fieldError : `A API respondeu com HTTP ${response.status}.`);
    }
    return data as T;
}

type Session = { tokens: Tokens; expired: () => void; pending?: Promise<void> };
let session: Session | undefined;

export function setSession(tokens?: Tokens, expired: () => void = () => {}) {
    session = tokens ? { tokens, expired } : undefined;
}

export async function authenticated<T>(path: string, body?: object, method?: string): Promise<T> {
    const current = session;
    if (!current) throw new ApiError(401, "Sessão encerrada.");
    const access = current.tokens.access;
    try {
        return await request<T>(path, access, body, method);
    } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401 || current !== session) throw error;
    }
    if (access === current.tokens.access) {
        current.pending ??= request<{ access: string; refresh?: string }>(
            "/auth/token/refresh/", undefined, { refresh: current.tokens.refresh }
        ).then((tokens) => {
            current.tokens = { ...current.tokens, ...tokens };
        }).catch((error) => {
            if (current === session && error instanceof ApiError && [400, 401, 403].includes(error.status)) {
                setSession();
                current.expired();
            }
            throw error;
        }).finally(() => { current.pending = undefined; });
        await current.pending;
    }
    if (current !== session) throw new ApiError(401, "Sessão encerrada.");
    return request<T>(path, current.tokens.access, body, method);
}
