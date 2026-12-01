// Ligar o cliente que o vendedor cadastrou no app ao cliente que já compra (Omie).
// Cadastro do app = linha de portal_nt_clientes_PRINCIPAL com id_omie FALSO
// (990000000–999999999); o resto são clientes reais do Omie (quase todos com CPF/CNPJ).
// Regras PURAS: quem é do app, documento válido e os candidatos do Omie para cada um.
// A junção em si roda no banco (supabase-vinculo-omie.sql → vendas_juntar_propriedade).
import { normalizar, similaridadeNome } from './sugestao'
import { cidadeCanonica } from './cidadesCanon'

export const ehDoApp = (p) => { const n = Number(p?.id_omie); return n >= 990000000 && n < 1000000000 }

export const digitos = (s) => String(s || '').replace(/\D/g, '')

/** CPF (11) ou CNPJ (14) com dígitos verificadores certos; "000.000.000-00" não vale. */
export function docValido(s) {
  const d = digitos(s)
  if (!/^(\d{11}|\d{14})$/.test(d) || /^(\d)\1+$/.test(d)) return false
  if (d.length === 11) {
    const dv = (n) => { let t = 0; for (let i = 0; i < n; i++) t += Number(d[i]) * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r }
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
  }
  const dv = (n) => { const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let t = 0; for (let i = 0; i < n; i++) t += Number(d[i]) * pesos[i]; const r = t % 11; return r < 2 ? 0 : 11 - r }
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13])
}

/** Máscara do jeito que o cadastro do Omie guarda (000.000.000-00 / 00.000.000/0000-00). */
export function formatarDoc(s) {
  const d = digitos(s)
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
  return s
}

/** Máscara enquanto digita (até 14 dígitos). */
export function mascaraDoc(s) {
  const d = digitos(s).slice(0, 14)
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4')
  return d.replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2')
}

const nomeCidade = (c) => normalizar(cidadeCanonica(c).nome)

/** Prepara a base do Omie uma vez (índice por documento e por cidade). */
export function prepararOmie(omie) {
  const porDoc = new Map(), porCidade = new Map(), porNome = new Map()
  for (const p of omie) {
    if (ehDoApp(p)) continue
    const d = digitos(p.cnpj_cpf)
    if (docValido(d)) porDoc.set(d, [...(porDoc.get(d) || []), p])
    const c = nomeCidade(p.cidade)
    if (c) porCidade.set(c, [...(porCidade.get(c) || []), p])
    for (const n of [p.nome_fantasia, p.razao_social]) {
      const k = normalizar(n)
      if (k.length >= 5) porNome.set(k, [...(porNome.get(k) || []), p])
    }
  }
  return { porDoc, porCidade, porNome }
}

/**
 * Candidatos do Omie para um cadastro do app: mesmo documento (certo), mesmo nome
 * exato em qualquer cidade, ou nome parecido na mesma cidade. `dono` = nome do dono
 * (clientes_vendas). Cada um: { omie, score, motivo }.
 */
export function candidatosOmie(app, base, { dono = '', doc = '', max = 3 } = {}) {
  const out = new Map()
  const por = (p, score, motivo) => { const a = out.get(p.id); if (!a || a.score < score) out.set(p.id, { omie: p, score, motivo }) }
  const d = digitos(doc || app.cnpj_cpf)
  if (docValido(d)) for (const p of base.porDoc.get(d) || []) por(p, 3, 'mesmo CPF/CNPJ')
  const nomes = [app.nome_fantasia, app.nome, dono].filter((n) => normalizar(n).length >= 3)
  const cidade = nomeCidade(app.cidade)
  // nome igual: o do DONO vale em qualquer cidade; o da FAZENDA ("Boa Esperança") só na mesma
  if (normalizar(dono).length >= 5) for (const p of base.porNome.get(normalizar(dono)) || []) por(p, 1.6, 'mesmo nome do dono')
  for (const n of [app.nome_fantasia, app.nome]) for (const p of base.porNome.get(normalizar(n)) || []) {
    if (cidade && nomeCidade(p.cidade) === cidade) por(p, 1.6, 'mesmo nome, mesma cidade')
    else por(p, 1.05, 'mesmo nome de fazenda, outra cidade')
  }
  for (const p of (cidade && base.porCidade.get(cidade)) || []) {
    let s = 0
    for (const n of nomes) for (const o of [p.nome_fantasia, p.razao_social]) s = Math.max(s, similaridadeNome(n, o))
    if (s >= 0.5) por(p, 1 + s * 0.5, s >= 0.85 ? 'nome quase igual, mesma cidade' : 'nome parecido, mesma cidade')
  }
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, max)
}
