// Registra o service worker (app shell offline + Web Push) apenas em produção,
// para o cache não atrapalhar o desenvolvimento com HMR.
export function registrarServiceWorker() {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((erro) => {
            console.error("Falha ao registrar o service worker:", erro);
        });
    });
}
