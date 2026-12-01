// "O que encontrei no seu resumo" — lê o resumo da visita (sem IA, funciona
// offline) e sugere o que o vendedor esqueceu de registrar: contato citado e não
// cadastrado, cultura que falta na propriedade, interesse em máquina sem negócio,
// data de retorno citada no texto, motivo do "sem retorno" vazio. Nada é criado
// sozinho: cada sugestão é um botão que o vendedor toca. Regras puras.
// Etapa 2 (depois): IA com a chave Claude pelo servidor do portal.

import { PREFIXO_SEM_RETORNO } from './completudeVisita'

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const palavras = (s) => norm(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// ─── Culturas (rótulos da lista do app — lib/constants CULTURAS) ────────────────
const CULTURA_POR_PALAVRA = [
  [/^cafe(zal|icultura)?$/, 'Café'],
  [/^(goiaba|banana|uva|manga|abacate|maracuja|morango|mamao|caqui|pessego|figo|lichia|fruta|frutas|pomar)s?$/, 'Fruticultura'],
  [/^(laranja|limao|tangerina|mexerica|ponkan|citros)s?$/, 'Citricultura'],
  [/^(estufa)s?$/, 'Estufa'],
  [/^(pimentao|tomate|alface|verdura|hortalica|horta|pepino|abobrinha|repolho)s?$/, 'Hortaliça'],
  [/^(milho|trigo|arroz|sorgo|aveia)$/, 'Cereais'],
  [/^(soja|feijao|graos?)$/, 'Grãos'],
  [/^(cana|canavial)$/, 'Cana'],
  [/^(gado|leite|leiteiro|vaca|vacas|boi|bois|bezerro|bezerros|confinamento|pecuaria|novilha|novilhas)$/, 'Corte/Leite'],
  [/^(porco|porcos|suino|suinos|suinocultura|granja)$/, 'Suínos'],
  [/^(galinha|galinhas|frango|frangos|aviario|aviarios|ovos|avicultura)$/, 'Aves'],
  [/^feno$/, 'Feno'],
]

/** Culturas citadas no texto, com a palavra que as revelou. */
export function culturasDoTexto(texto) {
  const out = new Map()
  for (const p of palavras(texto)) {
    const achou = CULTURA_POR_PALAVRA.find(([re]) => re.test(p))
    if (achou && !out.has(achou[1])) out.set(achou[1], p)
  }
  return [...out].map(([cultura, palavra]) => ({ cultura, palavra }))
}

// ─── Máquinas com interesse (famílias de lib/constants TIPOS_PRODUTO) ───────────
const FAMILIA_POR_PALAVRA = [
  [/^trinchas?$/, 'Trincha'],
  [/^rocadeiras?$/, 'Roçadeira'],
  [/^(pulverizador|pulverizadores|atomizador|atomizadores|arbo|turbo|bomba)$/, 'Pulverizador'],
  [/^(plantadeira|plantadeiras|semeadeira|semeadeiras|plantadora)$/, 'Plantadeira/Semeadeira'],
  [/^graneleiras?$/, 'Carreta Graneleira'],
  [/^(carreta|carretas|carretinha|carroceria)$/, 'Carreta'],
  [/^(vagao|vagoes)$/, 'Vagões'],
  [/^(distribuidor|distribuidores|calcareadeira|adubadeira|esparramadeira)$/, 'Distribuidor'],
  [/^(subsolador|escarificador|terraceador)$/, 'Subsolador/Escarificador/Terraceador'],
  [/^(forrageira|forrageiras|ensiladeira|ensiladeiras)$/, 'Forrageiras'],
  [/^(grade|grades|gradao)$/, 'Grade'],
  [/^(utv|quadriciclo|quadriciclos|atv)$/, 'ATV e UTV'],
  [/^(trator|tratores|tratorzinho)$/, 'Trator Novo'],
]
// Palavras que mostram interesse de compra. "gostou", "mostrei", "valor" NÃO
// contam: "mostrei os tratores, ele gostou" é apresentação, não negócio.
const INTERESSE_FORTE = /^(interesse|interessad[oa]s?|interessou|quer|querem|queria|querendo|orcamento|orcamentos|proposta|comprar|adquirir|adiquirir|trocar|troca|negociar|negociando|negociacao|negocio|fechar|cotar|cotacao|pensando)$/
const INTERESSE_FRACO = /^(precisa|precisam|precisando|precisar|vai precisar)$/ // só vale para implemento, não para trator
const NEGA = new Set(['nao', 'nunca', 'nem', 'se'])
const JANELA = 8
const JANELA_TRATOR = 5

/**
 * Máquinas pelas quais o cliente mostrou interesse: família citada perto
 * (até 10 palavras) de uma palavra de interesse que não está negada
 * ("não estão precisando", "se precisar").
 */
export function interessesDoTexto(texto) {
  const ps = palavras(texto)
  const negada = (i) => ps.slice(Math.max(0, i - 3), i).some((x) => NEGA.has(x))
  const forte = ps.map((p, i) => INTERESSE_FORTE.test(p) && !negada(i))
  const fraco = ps.map((p, i) => INTERESSE_FRACO.test(p) && !negada(i))
  const out = new Map()
  ps.forEach((p, i) => {
    let familia = FAMILIA_POR_PALAVRA.find(([re]) => re.test(p))?.[1]
    // "tanque" só quando é de pulverizar ("tanque pulverizador", "tanque de arrasto de 2000 l")
    if (!familia && /^tanques?$/.test(p) && ps.slice(i + 1, i + 4).some((x) => /^(pulveriz|arrasto|turbo|litros?|lt|l|maozinha)/.test(x))) familia = 'Pulverizador'
    if (!familia || out.has(familia)) return
    const trator = familia === 'Trator Novo'
    const j = trator ? JANELA_TRATOR : JANELA
    const ini = Math.max(0, i - j), fim = Math.min(ps.length, i + j + 1)
    if (!forte.slice(ini, fim).some(Boolean) && (trator || !fraco.slice(ini, fim).some(Boolean))) return
    const perto = ps.slice(ini, fim).join(' ')
    if (familia === 'Trator Novo' && /\b(seminovo|usado)\b/.test(perto)) familia = 'Trator Seminovo'
    out.set(familia, { familia, palavra: p, anoQueVem: /\bano que vem\b|\bproximo ano\b/.test(perto) })
  })
  return [...out.values()]
}

// ─── Pessoas ───────────────────────────────────────────────────────────────────
const RELACOES = [
  [/^(filho|filha|filhos|esposa|marido|mulher|irmao|irma|irmaos|pai|mae|genro|nora|sobrinho|sobrinha|cunhado|cunhada|sogro|sogra)$/, 'FAMILIAR'],
  [/^(gerente|administrador|encarregado|responsavel)$/, 'GERENTE'],
  [/^(tratorista|operador|operadores)$/, 'TRATORISTA'],
  [/^(caseiro|funcionario|funcionarios|empregado|colono|comprador)$/, 'OUTROS'],
  [/^(socio|socios|socia)$/, 'PROPRIETARIO'],
]
const VERBOS_FALA = ['conversei', 'conversamos', 'conversando', 'conversar', 'falei', 'falamos', 'falando', 'falar', 'atendido', 'atendida', 'recebido', 'recebida', 'encontrei']
  .map((v) => `[${v[0]}${v[0].toUpperCase()}]${v.slice(1)}`).join('|')
const NOME = String.raw`([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)?)`
const ANTES_DO_NOME = new RegExp(String.raw`\b(?:${VERBOS_FALA})\s+com\s+(?:o|a|os|as)?\s*(?:(?:[Dd]ona|[Ss]eu|[Ss]r|[Ss]ra|[Ss]enhor|[Ss]enhora)\.?\s+)?` + NOME, 'g')
const TRATAMENTO = /\b(?:Dona|Seu|Sr\.?|Sra\.?)\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)?)/g
const NAO_E_NOME = new Set(['ele', 'ela', 'eles', 'elas', 'cliente', 'pessoal', 'proprietario', 'dono', 'dona', 'mahindra', 'nova', 'loja', 'todos', 'gente', 'equipe', 'fazenda', 'sitio'])

/** Nomes próprios citados como gente com quem o vendedor falou. */
export function nomesDoTexto(texto) {
  const t = String(texto || '')
  const out = new Map()
  for (const re of [ANTES_DO_NOME, TRATAMENTO]) {
    for (const m of t.matchAll(re)) {
      // "Gabriel Que" / "Tereza Sobre": a 2ª palavra só conta se também for nome (não começa frase comum)
      let nome = m[1].trim()
      const [p1, p2] = nome.split(/\s+/)
      if (p2 && (norm(p2) === norm(p1) || NAO_E_NOME.has(norm(p2)) || /^(Que|Sobre|Para|Pra|Mas|Hoje|Ele|Ela|No|Na|Do|Da|E|O|A)$/.test(p2))) nome = p1
      const chave = norm(nome.split(/\s+/)[0])
      if (NAO_E_NOME.has(chave) || chave.length < 3) continue
      if (!out.has(chave)) out.set(chave, nome)
    }
  }
  return [...out.values()]
}

/** Relações citadas ("o filho", "o gerente") com o cargo do cadastro de pessoa. */
export function relacoesDoTexto(texto) {
  const out = new Map()
  for (const p of palavras(texto)) {
    const r = RELACOES.find(([re]) => re.test(p))
    if (r && !out.has(p.replace(/s$/, ''))) out.set(p.replace(/s$/, ''), { palavra: p.replace(/s$/, ''), cargo: r[1] })
  }
  return [...out.values()]
}

// ─── Datas ─────────────────────────────────────────────────────────────────────
const DIAS_SEMANA = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 }

/** Datas futuras citadas ("dia 4", "amanhã", "semana que vem", "sexta"), em ordem. */
export function datasDoTexto(texto, base = new Date()) {
  const t = ` ${palavras(texto).join(' ')} `
  const b = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  const mais = (n) => new Date(b.getFullYear(), b.getMonth(), b.getDate() + n)
  const out = new Map()
  const add = (d, trecho) => { const k = iso(d); if (d > b && !out.has(k)) out.set(k, { data: k, trecho }) }
  for (const m of t.matchAll(/ dia (\d{1,2})(?: de \w+)? /g)) {
    const n = Number(m[1]); if (n < 1 || n > 31) continue
    let d = new Date(b.getFullYear(), b.getMonth(), n)
    if (d <= b) d = new Date(b.getFullYear(), b.getMonth() + 1, n)
    add(d, `dia ${n}`)
  }
  for (const m of t.matchAll(/ (\d{1,2})\/(\d{1,2}) /g)) {
    let d = new Date(b.getFullYear(), Number(m[2]) - 1, Number(m[1]))
    if (d <= b) d = new Date(b.getFullYear() + 1, Number(m[2]) - 1, Number(m[1]))
    add(d, `${m[1]}/${m[2]}`)
  }
  if (/ amanha /.test(t)) add(mais(1), 'amanhã')
  for (const m of t.matchAll(/ daqui (?:a )?(\d{1,2}) dias /g)) add(mais(Number(m[1])), `daqui ${m[1]} dias`)
  if (/ (semana que vem|proxima semana) /.test(t)) add(mais(7), 'semana que vem')
  if (/ (mes que vem|proximo mes) /.test(t)) add(mais(30), 'mês que vem')
  for (const [nome, dow] of Object.entries(DIAS_SEMANA)) {
    if (new RegExp(` (na|nessa|nesta|proxima|ate|ate a) ${nome}( feira)? `).test(t)) add(mais(((dow - b.getDay() + 7) % 7) || 7), nome)
  }
  return [...out.values()].sort((a, c) => a.data.localeCompare(c.data))
}

// ─── Sem retorno ───────────────────────────────────────────────────────────────
/** "Sem retorno: ," — o motivo ficou sem nenhuma palavra. */
export function semRetornoVazio(proximosPassos) {
  const primeira = String(proximosPassos || '').split('\n')[0].trim()
  if (!norm(primeira).startsWith(norm(PREFIXO_SEM_RETORNO))) return false
  return (primeira.slice(PREFIXO_SEM_RETORNO.length).match(/[a-zA-ZÀ-ú]/g) || []).length < 3
}

/** Tira a linha "Sem retorno: ," (vazia) dos próximos passos. */
export function tirarSemRetornoVazio(proximosPassos) {
  if (!semRetornoVazio(proximosPassos)) return proximosPassos
  return String(proximosPassos).split('\n').slice(1).join('\n').trim()
}

// ─── Junta tudo ────────────────────────────────────────────────────────────────
const primeiroNome = (s) => norm(String(s || '').trim().split(/\s+/)[0])

/**
 * Sugestões para a visita.
 * @param ctx {
 *   resumo, proximosPassos, dataRetorno, dataVisita,
 *   pessoasDaProp: [{id, nome, cargo}], pessoasMarcadas: [id],
 *   culturasDaProp: string[], familiasComNegocio: string[] (negócios abertos da propriedade ou o vinculado),
 *   colegas: string[] (nomes de vendedores/supervisores, para não sugerir cadastrar o colega)
 * }
 * @returns [{ chave, tipo, titulo, detalhe, ... }]
 */
export function analisarResumo(ctx = {}) {
  const resumo = String(ctx.resumo || '')
  if (resumo.trim().length < 30) return []
  const texto = `${resumo}\n${ctx.proximosPassos || ''}`
  const out = []
  const pessoas = ctx.pessoasDaProp || []
  const marcadas = new Set((ctx.pessoasMarcadas || []).map(String))
  const colegas = new Set((ctx.colegas || []).map(primeiroNome))

  // contatos: um nome citado ganha o cargo que aparece colado nele
  // ("Rogério ele é o gerente", "Enzo é filho do proprietário"); cargo sem nome
  // vira "Você citou o filho".
  const ps = palavras(resumo)
  const posicoes = (palavra) => ps.reduce((acc, x, i) => (x === palavra || x === `${palavra}s` ? [...acc, i] : acc), [])
  const relacoes = relacoesDoTexto(resumo).map((r) => ({ ...r, pos: posicoes(r.palavra), usada: false }))
  const cargoPerto = (nome) => {
    const pos = posicoes(norm(nome.split(/\s+/)[0]))
    const r = relacoes.find((x) => !x.usada && x.pos.some((i) => pos.some((j) => Math.abs(i - j) <= 5)))
    if (r) r.usada = true
    return r?.cargo || ''
  }
  for (const nome of nomesDoTexto(resumo)) {
    const pn = primeiroNome(nome)
    if (colegas.has(pn)) continue
    const cargo = cargoPerto(nome)
    const existente = pessoas.find((p) => primeiroNome(p.nome) === pn)
    if (existente) {
      if (!marcadas.has(String(existente.id))) out.push({ chave: `marcar:${existente.id}`, tipo: 'pessoa_marcar', pessoaId: existente.id, titulo: `${String(existente.nome).trim()} está no resumo`, detalhe: 'Marcar como presente nesta visita?', botao: 'Marcar' })
      continue
    }
    out.push({ chave: `pessoa:${pn}`, tipo: 'pessoa_nova', nome, cargo, titulo: `${nome} não está cadastrado(a)`, detalhe: 'Cadastrar como contato deste cliente?', botao: 'Cadastrar' })
  }
  const cargosCadastrados = new Set(pessoas.map((p) => p.cargo).filter(Boolean))
  const cargosSugeridos = new Set()
  for (const r of relacoes) {
    if (r.usada || cargosCadastrados.has(r.cargo) || cargosSugeridos.has(r.cargo)) continue
    cargosSugeridos.add(r.cargo)
    out.push({ chave: `relacao:${r.palavra}`, tipo: 'pessoa_nova', nome: '', cargo: r.cargo, titulo: `Você citou "o ${r.palavra}"`, detalhe: 'Cadastrar como contato? (nome e telefone)', botao: 'Cadastrar' })
  }

  // culturas
  const temCultura = new Set((ctx.culturasDaProp || []).map(norm))
  for (const c of culturasDoTexto(resumo)) {
    if (temCultura.has(norm(c.cultura))) continue
    out.push({ chave: `cultura:${c.cultura}`, tipo: 'cultura', cultura: c.cultura, titulo: `"${c.palavra}" → ${c.cultura}`, detalhe: 'Adicionar às culturas da propriedade?', botao: 'Adicionar' })
  }

  // interesse sem negócio
  const comNegocio = new Set((ctx.familiasComNegocio || []).map(norm))
  for (const i of interessesDoTexto(resumo)) {
    if (comNegocio.has(norm(i.familia))) continue
    out.push({ chave: `negocio:${i.familia}`, tipo: 'negocio', familia: i.familia, anoQueVem: i.anoQueVem, titulo: `Interesse em ${i.familia.toLowerCase()}`, detalhe: i.anoQueVem ? 'Para o ano que vem. Criar prospecção?' : 'Criar prospecção ligada a esta visita?', botao: 'Criar prospecção' })
  }

  // retorno citado no texto
  const base = ctx.dataVisita ? new Date(ctx.dataVisita) : new Date()
  const datas = datasDoTexto(texto, Number.isNaN(base.getTime()) ? new Date() : base)
  if (!ctx.dataRetorno && datas.length) {
    const [d] = datas
    out.push({ chave: `retorno:${d.data}`, tipo: 'retorno', data: d.data, alternativas: datas.slice(1, 3), titulo: `"${d.trecho}" no texto`, detalhe: `Marcar o retorno em ${d.data.split('-').reverse().join('/')}?`, botao: 'Marcar retorno' })
  }
  if (/\b(evento|feira|dia de campo|demonstracao)\b/.test(norm(resumo)) && !/\b(evento|feira|dia de campo|demonstracao)\b/.test(norm(ctx.proximosPassos))) {
    const quando = datas.length ? ` (${datas.map((d) => d.data.split('-').reverse().slice(0, 2).join('/')).join(' e ')})` : ''
    out.push({ chave: 'evento', tipo: 'passo', texto: `Convidado para o evento${quando}`, titulo: 'Você convidou para um evento', detalhe: 'Anotar nos próximos passos?', botao: 'Anotar' })
  }
  if (semRetornoVazio(ctx.proximosPassos)) {
    out.push({ chave: 'sem-retorno-vazio', tipo: 'aviso', titulo: 'O "sem retorno" ficou sem motivo', detalhe: datas.length ? 'Marque o retorno acima ou escreva por que não haverá.' : 'Escolha uma data de retorno ou escreva por que não haverá.' })
  }
  return out
}
