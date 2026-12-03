self.addEventListener("push", (event) => {
    if (!event.data) return;

    const { titulo, mensagem } = event.data.json();
    event.waitUntil(
        self.registration.showNotification(titulo, {
            body: mensagem,
            icon: "/pwa-icon-192.png",
        })
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const destino = new URL("/admin", self.location.origin).href;
    event.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
            const aberta = janelas.find((janela) => janela.url.startsWith(self.location.origin));
            if (!aberta) return self.clients.openWindow(destino);
            return aberta.focus();
        })
    );
});
