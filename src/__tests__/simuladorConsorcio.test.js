import { describe, it, expect } from 'vitest'
import { GRUPOS, TRATORES, creditoServe, simularConsorcio } from '../lib/simuladorConsorcio'

// Valores tirados da própria planilha (oenes.xlsx), com crédito de R$ 200.000,
// 10% de lance embutido e 22% de recurso próprio.
describe('simulador igual à planilha', () => {
  const r = simularConsorcio({ credito: 200000, embutido: 0.1, proprio: 0.22 })

  it('parcela e seguro', () => {
    expect(r.comTaxa).toBe(232000)
    expect(r.seguro).toBeCloseTo(194.88, 6)
    expect(r.parcelaSemSeguro).toBeCloseTo(1933.333333, 5)
    expect(r.parcela).toBeCloseTo(2128.21333333333, 8)
  })

  it('lance', () => {
    expect(r.lancePct).toBeCloseTo(0.32, 10)
    expect(r.lanceTotal).toBeCloseTo(74240, 6)
    expect(r.valorEmbutido).toBeCloseTo(23200, 6)
    expect(r.valorProprio).toBeCloseTo(51040, 6)
    expect(r.parcelasAbatidas).toBeCloseTo(38.4001536006144, 8)
    expect(r.liberado).toBeCloseTo(176800, 6)
  })

  it('depois da contemplação', () => {
    expect(r.parcelasRestantes).toBe(60)
    expect(r.parcelaPos).toBeCloseTo(2894.36468508541, 6)
    expect(r.diario).toBeCloseTo(70.9404444444444, 8)
    expect(r.anual).toBeCloseTo(25538.56, 6)
  })

  it('lance grande: restam menos de 60 e a parcela não muda', () => {
    const g = simularConsorcio({ credito: 200000, embutido: 0.2, proprio: 0.4 })
    expect(g.parcelasRestantes).toBe(48)
    expect(g.parcelaPos).toBeCloseTo(g.parcela, 8)
  })

  it('faixa de crédito do grupo', () => {
    const [g6008, , g6005] = GRUPOS
    expect(creditoServe(g6008, 200000)).toBe(true)
    expect(creditoServe(g6005, 200000)).toBe(false)
    expect(creditoServe(g6005, 400000)).toBe(true)
    expect(creditoServe(g6005, 468001)).toBe(false)
  })
})

// Valores impressos nas "Tabelas de Créditos de Tratores" dos grupos (PDFs da administradora)
describe('créditos prontos batem com as tabelas', () => {
  const tabela = {
    MH0903: [1560.88, 52.03, 112654],
    MH0937: [1929.08, 64.30, 139228],
    MH0938: [2458.09, 81.94, 177408],
    MH0936: [2963.51, 98.78, 213886],
    MH0941: [4078.19, 135.94, 294336],
    MH0902: [4980.02, 166.00, 359424],
  }
  it.each(TRATORES.map((t) => [t.codigo, t]))('%s', (codigo, t) => {
    const [parcela, dia, disponivel] = tabela[codigo]
    const r = simularConsorcio({ credito: t.credito, embutido: 0.2 })
    expect(Math.round(r.parcela * 100) / 100).toBe(parcela)
    expect(Math.round(r.diario * 100) / 100).toBe(dia)
    expect(Math.round(r.liberado)).toBe(disponivel)
    for (const g of t.grupos) expect(creditoServe(GRUPOS.find((x) => x.numero === g), t.credito)).toBe(true)
  })
  it('5050 está nos grupos 6008 e 6009', () => {
    expect(TRATORES.find((t) => t.codigo === 'MH0937').grupos).toEqual(['6008', '6009'])
  })
})
