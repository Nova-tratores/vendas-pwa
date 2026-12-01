// Próximo contato das PROPOSTAS COMERCIAIS do vendedor (marcado no Portal).
// Entra na Agenda e no sino junto com os retornos das visitas.
// Online: lê v_formulario no Supabase. Offline: usa a última lista guardada.
import { supabase } from './sync'

const CACHE = 'agenda_propostas'
const STATUS_ABERTO = ['Enviar Proposta', 'AGUARDANDO RESPOSTA CLIENTE', 'AGUARDANDO RESPOSTA BANCO']
export const TIPO_CONTATO = { visita: 'Visita', ligacao: 'Ligação', whatsapp: 'WhatsApp' }

function vendedorLogado() {
  try { return JSON.parse(localStorage.getItem('vendedor') || '{}') } catch { return {} }
}

function lerCache() {
  try { return JSON.parse(localStorage.getItem(CACHE) || '[]') } catch { return [] }
}

/** Propostas em aberto do vendedor logado que têm data de próximo contato. */
export async function carregarContatosPropostas() {
  const vend = vendedorLogado()
  if (!vend?.id) return []
  try {
    const { data, error } = await supabase.from('v_formulario')
      .select('id, Cliente, Cidade, Marca, Modelo, Valor_Total, status, proximo_contato, proximo_contato_tipo, proximo_contato_obs')
      .eq('vendedor_id', vend.id).is('deleted_at', null).in('status', STATUS_ABERTO)
      .not('proximo_contato', 'is', null)
      .order('proximo_contato')
    if (error) throw error
    try { localStorage.setItem(CACHE, JSON.stringify(data || [])) } catch { /* cheio */ }
    return data || []
  } catch (e) {
    console.warn('[agenda] propostas offline/erro:', e?.message || e)
    return lerCache()
  }
}

/** Troca a data (ou tira da agenda com data vazia). Precisa de internet. */
export async function alterarContatoProposta(id, novaData) {
  const patch = novaData
    ? { proximo_contato: novaData }
    : { proximo_contato: null, proximo_contato_tipo: null, proximo_contato_obs: null }
  const { error } = await supabase.from('Formulario').update(patch).eq('id', id)
  if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet — tente de novo quando tiver sinal.')
  try { localStorage.setItem(CACHE, JSON.stringify(lerCache().filter((p) => novaData || p.id !== id).map((p) => (p.id === id ? { ...p, ...patch } : p)))) } catch { /* nada */ }
}

/** "17.500,00" e "15500.00" -> número */
export function valorProposta(v) {
  if (v == null || v === '') return 0
  let s = String(v).replace(/[R$\s]/g, '')
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.')
  else if (s.includes(',')) s = s.replace(',', '.')
  const n = parseFloat(s)
  return Number.isNaN(n) ? 0 : n
}
