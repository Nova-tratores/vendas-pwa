// Quests do vendedor — regras puras (sem rede nem banco).
// Uma quest tem um ALVO (trator, cliente ou livre) e uma lista de ITENS que o
// vendedor traz da visita: número (horímetro), fotos, texto (relatos) e
// sim/não. O supervisor cria (manual) ou aprova as sugeridas pelo portal
// (automáticas). Tabelas: supabase-quests.sql; rede/fila: lib/questsLocal.js.

import { mesmoDono } from './tratoresCliente'
import { cidadeCanonica } from './cidadesCanon'

export const ROTULO_REGRA = {
  revisao_chegando: 'Revisão chegando',
  aniversario_entrega: 'Aniversário de entrega',
  cliente_sumido: 'Cliente sumido',
  trator_sem_noticia: 'Trator sem notícia',
}

export const ROTULO_STATUS = {
  sugerida: 'Sugerida', aberta: 'Em andamento', concluida: 'Concluída', descartada: 'Descartada', cancelada: 'Cancelada',
}

// Itens prontos (os mesmos que o portal usa nas automáticas — lib/vendas-app/quests-regras.ts)
export const ITENS_PRONTOS = [
  { chave: 'horimetro', tipo: 'numero', rotulo: 'Horímetro (horas)', obrigatorio: true },
  { chave: 'fotos', tipo: 'fotos', rotulo: 'Fotos do trator (painel com o horímetro + trator inteiro)', obrigatorio: true, min: 2 },
  { chave: 'relato_operador', tipo: 'texto', rotulo: 'Relato do operador (como o trator está indo, algum problema?)', obrigatorio: true },
  { chave: 'relato_dono', tipo: 'texto', rotulo: 'Relato do dono (satisfação, planos, o que precisa)', obrigatorio: true },
  { chave: 'ofereceu_revisao', tipo: 'simnao', rotulo: 'Ofereceu a revisão ao cliente?', obrigatorio: false },
]

/** Chave livre para uma pergunta nova ("Pergunta 1" → "pergunta_1"). */
export function chaveDePergunta(rotulo, usadas = []) {
  const base = String(rotulo || 'pergunta').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'pergunta'
  let c = base, n = 2
  while (usadas.includes(c)) c = `${base}_${n++}`
  return c
}

const vazio = (v) => v == null || (typeof v === 'string' && !v.trim())

/**
 * O que falta para enviar: itens obrigatórios sem resposta e fotos abaixo do
 * mínimo. `respostas` = {chave: valor}; fotos = array (blobs ou caminhos).
 */
export function faltando(itens, respostas) {
  const out = []
  for (const it of itens || []) {
    const v = respostas?.[it.chave]
    if (it.tipo === 'fotos') {
      const n = Array.isArray(v) ? v.length : 0
      const min = it.obrigatorio ? Math.max(1, Number(it.min) || 1) : 0
      if (n < min) out.push(min > 1 ? `${it.rotulo}: ${min - n} foto${min - n > 1 ? 's' : ''} a mais` : it.rotulo)
      continue
    }
    if (!it.obrigatorio) continue
    if (it.tipo === 'numero' && numeroDigitado(v) == null) out.push(it.rotulo)
    else if (it.tipo === 'simnao' && v !== true && v !== false) out.push(it.rotulo)
    else if (it.tipo === 'texto' && vazio(v)) out.push(it.rotulo)
  }
  return out
}

/** Horímetro digitado ("1.234,5" / "1234") → número, ou null. */
export function numeroDigitado(v) {
  const s = String(v ?? '').trim().replace(/\s/g, '')
  if (!s) return null
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
  return Number.isFinite(n) ? n : null
}

/** Situação do prazo: atrasada, vence hoje/em N dias, ou sem prazo. */
export function situacaoPrazo(prazo, hoje = new Date()) {
  if (!prazo) return null
  const d0 = new Date(hoje); d0.setHours(12, 0, 0, 0)
  const dias = Math.round((new Date(`${prazo}T12:00:00`) - d0) / 86400000)
  if (dias < 0) return { atrasada: true, texto: `atrasada ${-dias} dia${dias < -1 ? 's' : ''}` }
  if (dias === 0) return { atrasada: false, texto: 'vence hoje' }
  return { atrasada: false, texto: `vence em ${dias} dia${dias > 1 ? 's' : ''}` }
}

/** XP das quests do vendedor: concluídas + as que estão na fila esperando internet (não conta em dobro). */
export function xpDasQuests(quests, idsNaFila = []) {
  const fila = new Set((idsNaFila || []).map(Number))
  return (quests || []).reduce((s, q) => s + ((q.status === 'concluida' || fila.has(Number(q.id))) ? Number(q.xp) || 0 : 0), 0)
}

/** Quests que o vendedor ainda tem para fazer (abertas e fora da fila), as atrasadas primeiro. */
export function questsAFazer(quests, idsNaFila = []) {
  const fila = new Set((idsNaFila || []).map(Number))
  return (quests || [])
    .filter((q) => q.status === 'aberta' && !fila.has(Number(q.id)))
    .sort((a, b) => String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')) || a.id - b.id)
}

/** Texto curto do alvo: "JIVO 2025 …F00710 · Paulo Rogério · Carlópolis". */
export function rotuloAlvo(q) {
  const trator = q.chassis ? `${q.modelo || 'Trator'} …${String(q.chassis).slice(-6)}` : null
  return [trator, q.cliente_nome, q.cidade].filter(Boolean).join(' · ')
}

/**
 * Telefone do cliente escrito na descrição da quest ("Telefone do cliente: (43) 99152-7562").
 * Devolve só os dígitos com DDD (10 ou 11), ou null.
 */
export function telefoneDaQuest(descricao) {
  const m = String(descricao || '').match(/telefone[^:\n]*:\s*([()\d\s.+-]{8,})/i)
  if (!m) return null
  let d = m[1].replace(/\D/g, '')
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2)
  return d.length === 10 || d.length === 11 ? d : null
}

// ─── Visita → quest ────────────────────────────────────────────────────────────
// A visita não conclui a quest: ela só ABRE o formulário da quest já com o que o
// vendedor escreveu na visita. Horímetro, fotos e perguntas continuam
// obrigatórios (decisão do supervisor, 26/11/2026).

const finalChassi = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-6)

/**
 * Quests ABERTAS que a visita atende.
 * - quest de cliente: mesma propriedade (id do servidor) → certa;
 * - quest de trator: chassi de uma máquina marcada na visita → certa;
 * - qualquer uma: o dono da quest (`cliente_nome`) é o mesmo nome do cliente
 *   da visita (mesmoDono) e a cidade bate (quando as duas existem) → provável.
 * @param visita { propriedadeId (do servidor, >0), nomes: string[], cidade, chassis: string[] }
 * @returns [{ quest, certa: boolean, motivo }]  certas primeiro
 */
export function questsDaVisita(quests, visita = {}, idsNaFila = []) {
  const fila = new Set((idsNaFila || []).map(Number))
  const propId = Number(visita.propriedadeId) > 0 ? Number(visita.propriedadeId) : null
  const finais = new Set((visita.chassis || []).map(finalChassi).filter((c) => c.length === 6))
  const nomes = (visita.nomes || []).filter(Boolean)
  const cidadeV = visita.cidade ? cidadeCanonica(visita.cidade).chave : ''
  const out = []
  for (const q of quests || []) {
    if (q.status !== 'aberta' || fila.has(Number(q.id))) continue
    if (propId && Number(q.propriedade_id) === propId) { out.push({ quest: q, certa: true, motivo: 'mesmo cliente' }); continue }
    if (q.chassis && finais.has(finalChassi(q.chassis))) { out.push({ quest: q, certa: true, motivo: 'trator marcado na visita' }); continue }
    if (q.cliente_nome && nomes.some((n) => mesmoDono(q.cliente_nome, n))) {
      const cidadeQ = q.cidade ? cidadeCanonica(q.cidade).chave : ''
      if (cidadeV && cidadeQ && cidadeV !== cidadeQ) continue
      out.push({ quest: q, certa: false, motivo: `mesmo nome: ${q.cliente_nome}` })
    }
  }
  return out.sort((a, b) => Number(b.certa) - Number(a.certa) || a.quest.id - b.quest.id)
}

/**
 * Respostas de texto preenchidas com a visita: o resumo vai para "como foi a
 * conversa / relato do dono" (ou o 1º texto livre) e os próximos passos para
 * "próximo passo". Número, fotos e sim/não ficam para o vendedor. Não apaga o
 * que já foi digitado.
 */
export function preencherComVisita(itens, visita, atuais = {}) {
  const v = { ...atuais }
  const textos = (itens || []).filter((i) => i.tipo === 'texto')
  const resumo = String(visita?.resumo || '').trim()
  const passos = String(visita?.proximos_passos || '').trim()
  const livre = (i) => v[i.chave] == null || !String(v[i.chave]).trim()
  const doPasso = textos.find((i) => /proximo|passo/i.test(i.chave))
  if (passos && doPasso && livre(doPasso)) v[doPasso.chave] = passos
  const doResumo = textos.find((i) => /relato_dono|conversa/i.test(i.chave)) || textos.find((i) => i !== doPasso && !/operador/i.test(i.chave))
  if (resumo && doResumo && livre(doResumo)) v[doResumo.chave] = resumo
  return v
}

/**
 * Visitas já feitas que servem para a quest (do vendedor, dos últimos `dias`):
 * mesma propriedade, ou dono com o mesmo nome. Mais recentes primeiro.
 * @param visitas  [{ id, propriedade_id, data_visita, resumo, deleted_at }]
 * @param props    Map/obj propriedade_id -> { id, nome, razao_social, nome_fantasia, cidade, donoNome, serverId }
 */
export function visitasDaQuest(quest, visitas, props, { dias = 60, hoje = new Date() } = {}) {
  const limite = new Date(hoje.getTime() - dias * 86400000).toISOString()
  const pegar = (id) => (props instanceof Map ? props.get(id) : props?.[id])
  return (visitas || [])
    .filter((x) => !x.deleted_at && String(x.data_visita || '') >= limite && String(x.resumo || '').trim())
    .filter((x) => {
      const p = pegar(x.propriedade_id)
      if (!p) return false
      return questsDaVisita([{ ...quest, status: 'aberta' }], {
        propriedadeId: p.serverId ?? (p.id > 0 ? p.id : null),
        nomes: [p.nome, p.razao_social, p.nome_fantasia, p.donoNome],
        cidade: p.cidade,
      }).length > 0
    })
    .sort((a, b) => String(b.data_visita).localeCompare(String(a.data_visita)))
}
