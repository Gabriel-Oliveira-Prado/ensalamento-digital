import { api } from "./api";

const publicKey = import.meta.env.VITE_WEB_PUSH_VAPID_PUBLIC_KEY?.trim();

export const suportaPush =
    window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export const temChavePush = Boolean(publicKey);

export async function consultarPush() {
    if (!suportaPush) return null;
    const registro = await navigator.serviceWorker.getRegistration("/");
    return (await registro?.pushManager.getSubscription()) ?? null;
}

export async function ativarPush() {
    if (!publicKey || !suportaPush) throw new Error("Web Push indisponível.");
    const permissao = await Notification.requestPermission();
    if (permissao !== "granted") throw new Error("Permissão de notificações não concedida.");

    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    const registro = await navigator.serviceWorker.ready;
    const chave = publicKey.replace(/-/g, "+").replace(/_/g, "/");
    const applicationServerKey = Uint8Array.from(atob(chave), (letra) => letra.charCodeAt(0));
    const anterior = await registro.pushManager.getSubscription();
    const inscricao =
        anterior ?? (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }));

    try {
        await api.post("/ensalamento/web-push/inscricoes/", inscricao.toJSON());
    } catch (erro) {
        if (!anterior) await inscricao.unsubscribe();
        throw erro;
    }
}

export async function desativarPush() {
    const inscricao = await consultarPush();
    if (inscricao && !(await inscricao.unsubscribe()) && (await consultarPush())) {
        throw new Error("Não foi possível cancelar a inscrição.");
    }
}
