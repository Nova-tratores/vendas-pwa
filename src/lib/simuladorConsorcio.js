// =============================================================================
// Simulador do Consórcio Nacional Mahindra — as contas da planilha da
// administradora ("oenes.xlsx", aba "Base de Cálculo"), José, 02/12/2026.
//
// Cada linha abaixo diz de qual célula da planilha veio, para conferir lado a
// lado. As abas "Grupo 6008/6009/6005" só repetem estes números e mudam o texto
// das regras e a faixa de crédito aceita. O grupo 6007 está escondido na
// planilha e ficou de fora (decisão do José).
// =============================================================================

export const PRAZO = 120 // B12 das abas de grupo
export const TAXA = 0.16 // G5 = G4 × 16% + G4
export const SEGURO = 0.00084 // J3 = G5 × 0,084%
export const EMBUTIDO_MAX = 0.2 // "Utilização de até 20% de lance embutido"

// Créditos prontos por trator: "Tabela de Créditos de Tratores" de cada grupo
// (PDFs da administradora, vencimento 10/12/2026 nos grupos 6008/6009 e
// 26/11/2026 no 6005). Quando chegar tabela nova, é só trocar os valores aqui.
export const GRUPOS = [
  {
    numero: '6008',
    modelos: [
      { codigo: 'MH0903', nome: 'Mahindra 2025 25cv com carregador frontal L15', credito: 146685 },
      { codigo: 'MH0937', nome: 'Mahindra 5050 49cv', credito: 181286 },
    ],
    min: null, max: null, // K5 vazio: qualquer crédito
    regras: [
      'Sorteio',
      'Lance fixo de 30%',
      'Lance fixo de 40%',
      'Lance livre',
      'Utilização de até 20% de lance embutido',
      'Até 164 contemplações nos primeiros 30 meses',
      'Super assembleias com até 41 cartas contempladas',
    ],
  },
  {
    numero: '6009',
    modelos: [
      { codigo: 'MH0937', nome: 'Mahindra 5050 49cv', credito: 181286 },
      { codigo: 'MH0938', nome: 'Mahindra 6060 57cv MDA', credito: 231000 },
      { codigo: 'MH0936', nome: 'Mahindra 6075 80cv plataforma e redutor', credito: 278497 },
    ],
    min: null, max: null,
    regras: [
      'Sorteio',
      'Lance fixo de 30%',
      'Lance fixo de 40%',
      'Lance livre',
      'Utilização de até 20% de lance embutido',
      'Até 152 contemplações nos primeiros 30 meses',
      'Super assembleias com até 41 cartas contempladas',
    ],
  },
  {
    numero: '6005',
    modelos: [
      { codigo: 'MH0941', nome: 'Mahindra 6675F 4x4 75cv cabine', credito: 383250 },
      { codigo: 'MH0902', nome: 'Mahindra 86-110P 110cv cabine', credito: 468000 },
    ],
    min: 365000, max: 468000, // K5 e K6
    regras: ['Sorteio', 'Lance livre', 'Contemplações facilitadas', 'Sem juros', 'Grupo em andamento'],
  },
]

export const AVISO_LEGAL = [
  'A simulação acima é meramente para verificação conforme dados fornecidos pelo cliente.',
  'Não há nenhuma garantia oferecida de contemplação.',
  'A contemplação só acontece pelos meios estabelecidos pelas normas do Banco Central e no contrato assinado pelo cliente.',
  'Em caso de dúvida, procure uma de nossas revendas ou o site consorcionacionalmahindra.com.br · Tel. (11) 4858-2720 · WhatsApp (11) 91783-0719 · 0800 591 0777 · Ouvidoria 0800 591 0707 · contato@consorcioapice.com.br',
]

/** Cada trator uma vez só, com os grupos em que ele está (o 5050 está no 6008 e no 6009). */
export const TRATORES = (() => {
  const m = new Map()
  for (const g of GRUPOS) {
    for (const t of g.modelos) {
      if (!m.has(t.codigo)) m.set(t.codigo, { ...t, grupos: [] })
      m.get(t.codigo).grupos.push(g.numero)
    }
  }
  return [...m.values()].sort((a, b) => a.credito - b.credito)
})()

/** O crédito cabe no grupo? (B8 das abas: "NÃO SE APLICA" fora da faixa) */
export function creditoServe(grupo, credito) {
  if (!grupo) return false
  if (grupo.min != null && credito < grupo.min) return false
  if (grupo.max != null && credito > grupo.max) return false
  return credito > 0
}

/**
 * credito: valor do bem (G4) · embutido e proprio: 0 a 1 (F9 e F10).
 * Devolve todos os números que as abas de grupo mostram.
 */
export function simularConsorcio({ credito, embutido = 0, proprio = 0 }) {
  const bem = Math.max(0, Number(credito) || 0)
  const comTaxa = bem * TAXA + bem //                       G5
  const parcelaSemSeguro = comTaxa / PRAZO //               G6
  const seguro = comTaxa * SEGURO //                         J3
  const parcela = seguro + parcelaSemSeguro //               G7
  const lancePct = embutido + proprio //                     F8
  const lanceTotal = comTaxa * lancePct //                   G8
  const valorEmbutido = comTaxa * embutido //                G9
  const valorProprio = comTaxa * proprio //                  G10
  const parcelasAbatidas = lancePct / 0.00083333 / 10 //     G11
  const restantesExato = PRAZO - parcelasAbatidas //         K9
  const parcelasRestantes = restantesExato > 60 ? 60 : Math.round(restantesExato) // J9
  const saldoDevedor = parcela * restantesExato //           J8
  const parcelaPos = restantesExato > 60 ? saldoDevedor / 60 : parcela // J11
  return {
    bem,
    comTaxa,
    parcelaSemSeguro,
    seguro,
    parcela,
    embutidoPct: embutido,
    proprioPct: proprio,
    lancePct,
    lanceTotal,
    valorEmbutido,
    valorProprio,
    parcelasAbatidas,
    parcelasRestantes,
    saldoDevedor,
    parcelaPos,
    liberado: bem - valorEmbutido, //                        G12
    diario: parcela / 30, //                                 G20
    anual: parcela * 12, //                                  G21
  }
}
