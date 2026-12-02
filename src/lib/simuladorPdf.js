// =============================================================================
// PDF da simulação de consórcio (mesmo conteúdo das abas "Grupo" da planilha
// oenes.xlsx), feito no próprio celular com jsPDF — sem servidor, funciona
// offline. O jsPDF só é baixado quando o vendedor toca em "Gerar PDF"
// (import dinâmico), para não pesar na abertura do app.
// =============================================================================
import { AVISO_LEGAL, PRAZO } from './simuladorConsorcio'

const VERMELHO = [200, 16, 46]
const ESCURO = [17, 24, 39]
const CINZA = [100, 116, 139]
const LINHA = [226, 232, 240]

// o Intl usa espaço inseparável ("R$ 1.000"); a fonte do PDF prefere o comum
const limpa = (s) => String(s).replace(/[  ]/g, ' ')
const reais = (v) => limpa(Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const porc = (v) => `${limpa((v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }))}%`

async function imagem(url) {
  try {
    const resp = await fetch(url)
    if (!resp.ok) return null
    const blob = await resp.blob()
    return await new Promise((ok) => {
      const leitor = new FileReader()
      leitor.onload = () => ok(String(leitor.result))
      leitor.onerror = () => ok(null)
      leitor.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

export function nomeArquivo(cliente, grupo) {
  const base = String(cliente || 'cliente').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'cliente'
  return `simulacao-consorcio-${grupo}-${base}.pdf`
}

/** Devolve um File (application/pdf) pronto para compartilhar. */
export async function gerarPdfSimulacao({ cliente, grupo, r, vendedor, modelo, hoje = new Date() }) {
  const { jsPDF } = await import('jspdf')
  const [logo, trator] = await Promise.all([
    imagem('/consorcio/logo-consorcio-mahindra.png'),
    imagem('/consorcio/trator-simulacao.png'),
  ])
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const L = 16, R = 194, W = R - L
  let y = 16

  // ── cabeçalho ─────────────────────────────────────────────────────────────
  if (logo) doc.addImage(logo, 'PNG', L, y, 66, 10.7, 'logo', 'FAST')
  else { doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...VERMELHO); doc.text('Consórcio Nacional Mahindra', L, y + 8) }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...ESCURO)
  doc.text('Simulação', R, y + 5, { align: 'right' })
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...CINZA)
  doc.text(hoje.toLocaleDateString('pt-BR'), R, y + 10, { align: 'right' })
  y += 16
  doc.setDrawColor(...VERMELHO); doc.setLineWidth(0.8); doc.line(L, y, R, y)
  y += 8

  // ── dados + trator ────────────────────────────────────────────────────────
  const topoDados = y
  const dado = (rot, val, grande) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...CINZA)
    doc.text(rot.toUpperCase(), L, y)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(grande ? 15 : 12); doc.setTextColor(...ESCURO)
    const linhas = doc.splitTextToSize(limpa(val), 98)
    doc.text(linhas, L, y + (grande ? 6.5 : 5.5))
    y += (grande ? 13 : 12) + (linhas.length - 1) * 5
  }
  dado('Cliente', cliente || '-')
  if (modelo) dado('Trator', `${modelo.nome} (${modelo.codigo})`)
  dado('Crédito', reais(r.bem), true)
  dado('Grupo · prazo inicial', `${grupo.numero} · ${PRAZO} meses`)
  if (trator) doc.addImage(trator, 'PNG', R - 76, topoDados - 4, 76, 55, 'trator', 'FAST')

  // ── parcela em destaque ───────────────────────────────────────────────────
  y += 2
  doc.setFillColor(...VERMELHO); doc.roundedRect(L, y, W, 22, 3, 3, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
  doc.text('VALOR DA PARCELA', L + 6, y + 7)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20)
  doc.text(reais(r.parcela), L + 6, y + 16)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
  doc.text(`${PRAZO} parcelas, já com seguro`, R - 6, y + 9, { align: 'right' })
  doc.text('Sem juros: só taxa de administração', R - 6, y + 15, { align: 'right' })
  y += 30

  // ── duas colunas: liberação | simulação ───────────────────────────────────
  const meio = L + W / 2 + 3
  const titulo = (t, x, yy) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...VERMELHO)
    doc.text(t, x, yy)
  }
  const topoCols = y
  titulo('Modelo de liberação', L, y)
  y += 6
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...ESCURO)
  for (const regra of grupo.regras) {
    const linhas = doc.splitTextToSize(regra, W / 2 - 10)
    doc.setFillColor(...VERMELHO); doc.circle(L + 1.2, y - 1.2, 0.9, 'F')
    doc.text(linhas, L + 4.5, y)
    y += linhas.length * 4.6 + 1.2
  }
  const fimEsq = y

  y = topoCols
  titulo(r.lancePct > 0 ? 'Simulação do lance' : 'Simulação', meio, y)
  y += 6
  const linhaValor = (rot, val, forte) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...CINZA)
    doc.text(rot, meio, y)
    doc.setFont('helvetica', forte ? 'bold' : 'normal'); doc.setTextColor(...ESCURO)
    doc.text(val, R, y, { align: 'right' })
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(meio, y + 2, R, y + 2)
    y += 7
  }
  if (r.lancePct > 0) {
    linhaValor('Lance embutido', `${reais(r.valorEmbutido)} (${porc(r.embutidoPct)})`)
    linhaValor('Capital próprio', `${reais(r.valorProprio)} (${porc(r.proprioPct)})`)
    linhaValor('Total ofertado', `${reais(r.lanceTotal)} (${porc(r.lancePct)})`, true)
  } else {
    linhaValor('Lance', 'sem lance')
  }
  linhaValor('Valor para aquisição', reais(r.liberado), true)
  y = Math.max(fimEsq, y) + 6

  // ── investimento ──────────────────────────────────────────────────────────
  titulo('Investimento', L, y)
  y += 4
  const caixa = (x, rot, val) => {
    doc.setFillColor(248, 250, 252); doc.setDrawColor(...LINHA); doc.roundedRect(x, y, (W - 8) / 3, 17, 2, 2, 'FD')
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...CINZA)
    doc.text(rot.toUpperCase(), x + 4, y + 6)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(...ESCURO)
    doc.text(val, x + 4, y + 13)
  }
  const col = (W - 8) / 3 + 4
  caixa(L, 'Diário', reais(r.diario))
  caixa(L + col, 'Mensal', reais(r.parcela))
  caixa(L + col * 2, 'Anual', reais(r.anual))
  y += 24

  if (r.lancePct > 0) {
    doc.setFillColor(254, 242, 242); doc.roundedRect(L, y, W, 15, 2, 2, 'F')
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...ESCURO)
    doc.text('Depois da contemplação:', L + 5, y + 9.3)
    doc.setFont('helvetica', 'bold')
    doc.text(`${r.parcelasRestantes} parcelas restantes de aprox. ${reais(r.parcelaPos)}`, R - 5, y + 9.3, { align: 'right' })
    y += 22
  }

  // ── consultor ─────────────────────────────────────────────────────────────
  doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(L, y, R, y)
  y += 7
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...ESCURO)
  doc.text(vendedor?.nome ? `Consultor: ${vendedor.nome}` : 'Nova Tratores', L, y)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...CINZA)
  doc.text('Nova Tratores · concessionária Mahindra', L, y + 5)

  // ── aviso legal no pé da página ───────────────────────────────────────────
  doc.setFontSize(7.5); doc.setTextColor(...CINZA)
  const aviso = doc.splitTextToSize(AVISO_LEGAL.map((a) => `* ${a}`).join('\n'), W)
  doc.text(aviso, L, 297 - 12 - aviso.length * 3.3)

  const blob = doc.output('blob')
  return new File([blob], nomeArquivo(cliente, grupo.numero), { type: 'application/pdf' })
}
