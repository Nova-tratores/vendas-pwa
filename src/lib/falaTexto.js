// Junta os trechos que o reconhecimento de voz devolve num texto só, sem o "gago".
//
// O Chrome do Android (continuous=true) manda a mesma fala CRESCENDO como trechos
// separados: "most" → "mostrei" → "mostrei os" → "mostrei os tra" → "mostrei os tratores".
// Somar tudo dava "most mostrei mostrei os mostrei os tra mostrei os tratores" (caso real,
// visita #1847). Também chega o trecho novo começando com o fim do anterior
// ("de me" + "me passar"). Regras:
//   1. trecho novo que COMEÇA com o anterior (mesmo no meio da palavra) → substitui
//   2. trecho novo que é o começo do anterior (repetição encolhida) → ignora
//   3. o fim do anterior igual ao começo do novo (2+ palavras) → junta sem repetir
//   4. senão → é fala nova, entra depois

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

export function juntarTrechos(trechos) {
  const out = []
  for (const bruto of trechos) {
    const t = String(bruto || '').trim()
    if (!t) continue
    if (!out.length) { out.push(t); continue }
    const ult = out[out.length - 1]
    const nu = norm(ult), nt = norm(t)
    if (nt.startsWith(nu)) { out[out.length - 1] = t; continue }
    if (nu.startsWith(nt)) continue
    const wu = nu.split(' '), wt = nt.split(' ')
    let k = Math.min(wu.length, wt.length - 1)
    for (; k >= 2; k--) if (wu.slice(-k).join(' ') === wt.slice(0, k).join(' ')) break
    if (k >= 2) {
      const resto = t.split(/\s+/).slice(k).join(' ')
      out[out.length - 1] = `${ult} ${resto}`.trim()
      continue
    }
    out.push(t)
  }
  return out.join(' ').replace(/\s+/g, ' ').trim()
}

/** event.results do SpeechRecognition → texto da sessão (finais + o provisório no fim). */
export function textoDaSessao(results) {
  const trechos = []
  let provisorio = ''
  for (let i = 0; i < results.length; i++) {
    const t = String(results[i][0]?.transcript || '').trim()
    if (!t) continue
    if (results[i].isFinal) trechos.push(t)
    else provisorio = t
  }
  if (provisorio) trechos.push(provisorio)
  return juntarTrechos(trechos)
}
