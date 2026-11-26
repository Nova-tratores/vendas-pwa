// Avisos no celular com o app fechado (web push) — importado pelo service worker
// gerado pelo vite-plugin-pwa (workbox.importScripts no vite.config.js).
// O portal manda { titulo, corpo, link, tag }; tocar no aviso abre o app no link.
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { corpo: event.data ? event.data.text() : '' } }
  const titulo = d.titulo || 'NT Vendas'
  event.waitUntil(self.registration.showNotification(titulo, {
    body: d.corpo || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { link: d.link || '/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const link = (event.notification.data && event.notification.data.link) || '/'
  const destino = new URL(link, self.location.origin).href
  event.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of abertas) {
      if (c.url.startsWith(self.location.origin)) {
        await c.focus()
        if ('navigate' in c) { try { await c.navigate(destino) } catch { /* outra origem */ } }
        return
      }
    }
    await self.clients.openWindow(destino)
  })())
})
