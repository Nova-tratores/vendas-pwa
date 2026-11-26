// "Como deixar esta visita melhor?" — manda a visita (resumo + o que já foi
// preenchido) ao portal (/api/crm-vendas/visitas/orientar), onde o Claude aponta
// o que faltou ou ficou vago, com a pergunta para o vendedor fazer/responder.
// Não preenche nada: só orienta.
import { supabase } from './sync'
import { PORTAL } from './checklistVeiculo'

export const MIN_RESUMO_DICA = 15

// Onde cada dica leva o vendedor (ids dos blocos do formulário em pages/Visitas.jsx)
export const CAMPO_INFO = {
  resumo: { rotulo: 'Resumo', ancora: 'visita-campo-resumo' },
  pessoas: { rotulo: 'Com quem conversou', ancora: 'visita-campo-pessoas' },
  culturas: { rotulo: 'Culturas', ancora: 'visita-campo-resumo', destino: 'o resumo' },
  maquinas: { rotulo: 'Máquinas', ancora: 'visita-campo-maquinas' },
  proximos_passos: { rotulo: 'Próximos passos', ancora: 'visita-campo-passos' },
  retorno: { rotulo: 'Próximo contato', ancora: 'visita-campo-retorno' },
  negocio: { rotulo: 'Negócio', ancora: 'visita-campo-negocio' },
}

const maquinaTexto = (m) => [
  [m.marca, m.modelo].filter(Boolean).join(' ') || m.tipo,
  m.ano, m.horimetro ? `${m.horimetro} h` : null, m.estado,
].filter(Boolean).join(' · ')

/** O que vai ao portal. Sem telefone, sem documento. */
export function visitaParaOrientar({ form, cliente, cidade, pessoas = [], culturas = [], maquinas = [], negocio = null, nota }) {
  return {
    resumo: String(form.resumo || ''),
    proximosPassos: String(form.proximos_passos || ''),
    dataRetorno: form.data_proximo_contato || null,
    tipo: form.tipo || '',
    cliente: cliente || '',
    cidade: cidade || '',
    pessoas: pessoas.map((p) => ({ nome: p.nome || '', cargo: p.cargo || null })),
    culturas,
    maquinas: maquinas.map(maquinaTexto).filter(Boolean),
    negocio: negocio ? { familia: negocio.maquina_familia || null, status: negocio.status || null } : null,
    nota: nota?.nota,
    faltam: nota?.faltam || [],
  }
}

export async function pedirDicas(payload) {
  const { data } = await supabase.auth.getSession()
  const t = data?.session?.access_token
  if (!t) throw new Error('Sessão expirada. Entre de novo.')
  const r = await fetch(`${PORTAL}/api/crm-vendas/visitas/orientar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: JSON.stringify(payload),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || `Falhou (${r.status})`)
  return j.orientacao
}

export function irParaCampo(campo) {
  const el = document.getElementById(CAMPO_INFO[campo]?.ancora || 'visita-campo-resumo')
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const alvo = el.querySelector('textarea, input, select, button')
  if (alvo) setTimeout(() => alvo.focus({ preventScroll: true }), 350)
}
