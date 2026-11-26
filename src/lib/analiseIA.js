// Leitura do resumo com IA (etapa 2 da caixa "O que encontrei no seu resumo").
// O portal (/api/crm-vendas/visitas/analisar) manda o texto ao Claude e devolve
// pessoas, culturas, interesses, retorno e passos já limpos contra as listas do app.
// Aqui viram as MESMAS sugestões das regras (lib/analiseResumo.js), sem repetir o
// que as regras já mostraram. Nada é gravado sozinho: cada uma tem o seu botão.
import { supabase } from './sync'
import { PORTAL } from './checklistVeiculo'
import { CULTURAS, TIPOS_PRODUTO } from './constants'

export const CARGOS = ['PROPRIETARIO', 'FAMILIAR', 'GERENTE', 'TRATORISTA', 'SECRETARIA', 'OUTROS']
export const MIN_RESUMO_IA = 40

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const primeiro = (s) => norm(s).split(/\s+/)[0] || ''
const dataBR = (iso) => String(iso).split('-').reverse().join('/')

/** O que vai ao portal. Só o necessário para ler o texto (sem telefone, sem CPF). */
export function contextoIA({ resumo, proximosPassos, dataVisita, cliente, cidade, pessoas = [], culturas = [], familiasComNegocio = [], colegas = [] }) {
  return {
    resumo: String(resumo || ''),
    proximosPassos: String(proximosPassos || ''),
    dataVisita: String(dataVisita || '').slice(0, 10) || undefined,
    cliente: cliente || '',
    cidade: cidade || '',
    pessoas: pessoas.map((p) => ({ id: p.id, nome: p.nome || '', cargo: p.cargo || null })),
    culturas,
    familiasComNegocio,
    colegas: colegas.filter(Boolean),
    listas: { culturas: CULTURAS, familias: TIPOS_PRODUTO, cargos: CARGOS },
  }
}

export async function lerComIA(payload) {
  const { data } = await supabase.auth.getSession()
  const t = data?.session?.access_token
  if (!t) throw new Error('Sessão expirada. Entre de novo.')
  const r = await fetch(`${PORTAL}/api/crm-vendas/visitas/analisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: JSON.stringify(payload),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || `Falhou (${r.status})`)
  return j.resultado
}

/**
 * Resultado da IA → sugestões no formato da caixa. `jaMostradas` = as sugestões das
 * regras (não repete o mesmo achado). `marcadas` = ids de pessoas já marcadas na visita.
 */
export function sugestoesDaIA(res, { jaMostradas = [], marcadas = [], pessoas = [], dataRetorno = '' } = {}) {
  if (!res) return []
  const out = []
  const tem = (pred) => jaMostradas.some(pred) || out.some(pred)
  const marc = new Set(marcadas.map(String))
  const porId = new Map(pessoas.map((p) => [String(p.id), p]))

  for (const p of res.pessoas || []) {
    if (p.pessoa_id) {
      const cad = porId.get(String(p.pessoa_id))
      if (!cad || marc.has(String(cad.id)) || tem((s) => s.tipo === 'pessoa_marcar' && String(s.pessoaId) === String(cad.id))) continue
      out.push({ chave: `ia:marcar:${cad.id}`, tipo: 'pessoa_marcar', pessoaId: cad.id, ia: true, titulo: `${String(cad.nome).trim()} está no resumo`, detalhe: 'Marcar como presente nesta visita?', botao: 'Marcar' })
      continue
    }
    if (p.nome) {
      const pn = primeiro(p.nome)
      if (pessoas.some((c) => primeiro(c.nome) === pn)) continue
      if (tem((s) => s.tipo === 'pessoa_nova' && s.nome && primeiro(s.nome) === pn)) continue
      out.push({ chave: `ia:pessoa:${pn}`, tipo: 'pessoa_nova', nome: p.nome, cargo: p.cargo || '', ia: true, titulo: `${p.nome} não está cadastrado(a)`, detalhe: p.motivo ? `"${p.motivo}" — cadastrar como contato?` : 'Cadastrar como contato deste cliente?', botao: 'Cadastrar' })
    } else if (p.cargo) {
      if (pessoas.some((c) => c.cargo === p.cargo) || tem((s) => s.tipo === 'pessoa_nova' && s.cargo === p.cargo)) continue
      out.push({ chave: `ia:cargo:${p.cargo}`, tipo: 'pessoa_nova', nome: '', cargo: p.cargo, ia: true, titulo: p.motivo ? `Você citou "${p.motivo}"` : 'Você citou um contato sem nome', detalhe: 'Cadastrar como contato? (nome e telefone)', botao: 'Cadastrar' })
    }
  }
  for (const c of res.culturas || []) {
    if (tem((s) => s.tipo === 'cultura' && s.cultura === c.cultura)) continue
    out.push({ chave: `ia:cultura:${c.cultura}`, tipo: 'cultura', cultura: c.cultura, ia: true, titulo: c.trecho ? `"${c.trecho}" → ${c.cultura}` : c.cultura, detalhe: 'Adicionar às culturas da propriedade?', botao: 'Adicionar' })
  }
  for (const i of res.interesses || []) {
    if (tem((s) => s.tipo === 'negocio' && s.familia === i.familia)) continue
    out.push({ chave: `ia:negocio:${i.familia}`, tipo: 'negocio', familia: i.familia, anoQueVem: i.ano_que_vem, ia: true, titulo: `Interesse em ${i.familia.toLowerCase()}`, detalhe: `${i.trecho ? `"${i.trecho}". ` : ''}${i.ano_que_vem ? 'Para o ano que vem. ' : ''}Criar prospecção?`, botao: 'Criar prospecção' })
  }
  if (res.retorno && !dataRetorno && !tem((s) => s.tipo === 'retorno')) {
    out.push({ chave: `ia:retorno:${res.retorno.data}`, tipo: 'retorno', data: res.retorno.data, alternativas: [], ia: true, titulo: res.retorno.trecho ? `"${res.retorno.trecho}" no texto` : 'Retorno combinado', detalhe: `Marcar o retorno em ${dataBR(res.retorno.data)}?`, botao: 'Marcar retorno' })
  }
  for (const p of res.passos || []) {
    if (tem((s) => s.tipo === 'passo' && norm(s.texto) === norm(p))) continue
    out.push({ chave: `ia:passo:${norm(p).slice(0, 40)}`, tipo: 'passo', texto: p, ia: true, titulo: p, detalhe: 'Anotar nos próximos passos?', botao: 'Anotar' })
  }
  return out
}
