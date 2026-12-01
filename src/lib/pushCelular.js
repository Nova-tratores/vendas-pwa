// Avisos no celular com o app FECHADO (web push): retornos do dia às 07:30,
// visitas sem próximo contato às 17:30 e as mensagens do supervisor na hora.
// O portal guarda a inscrição (/api/crm-vendas/push) e manda os avisos; o
// service worker (public/push-sw.js) mostra e abre o app no lugar certo.
// iPhone: só funciona com o app instalado na tela de início (iOS 16.4+).
import { supabase } from './sync'
import { PORTAL } from './checklistVeiculo'

const URL_API = `${PORTAL}/api/crm-vendas/push`

export function pushSuportado() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export function ehIphoneSemInstalar() {
  if (typeof navigator === 'undefined') return false
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
  const instalado = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true
  return ios && !instalado
}

async function token() {
  const { data } = await supabase.auth.getSession()
  const t = data?.session?.access_token
  if (!t) throw new Error('Sessão expirada. Entre de novo.')
  return t
}

function chaveParaBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

/** 'ligado' | 'desligado' | 'negado' | 'sem_suporte' */
export async function estadoPush() {
  if (!pushSuportado()) return 'sem_suporte'
  if (Notification.permission === 'denied') return 'negado'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'ligado' : 'desligado'
}

export async function ligarPush() {
  if (!pushSuportado()) throw new Error('Este celular não recebe avisos pelo navegador.')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Permissão negada. Libere as notificações do app nas configurações do celular.')
  const t = await token()
  const cfg = await fetch(URL_API, { headers: { Authorization: `Bearer ${t}` } }).then((r) => r.json()).catch(() => ({}))
  if (!cfg.chave) throw new Error(cfg.error || 'Os avisos ainda não foram ligados no portal.')
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(cfg.chave) })
  const r = await fetch(URL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: JSON.stringify({ inscricao: sub.toJSON() }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || `Falhou (${r.status})`)
  return j
}

export async function desligarPush() {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  try {
    const t = await token()
    await fetch(URL_API, { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ endpoint: sub.endpoint }) })
  } catch { /* sem rede: o aparelho deixa de receber mesmo assim */ }
  await sub.unsubscribe()
}
