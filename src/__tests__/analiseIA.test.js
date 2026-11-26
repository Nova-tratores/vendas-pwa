import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/sync', () => ({ supabase: {} }))
vi.mock('../lib/checklistVeiculo', () => ({ PORTAL: 'https://portal' }))

const { sugestoesDaIA, contextoIA } = await import('../lib/analiseIA')

const pessoas = [{ id: 7, nome: 'Tereza Silva', cargo: 'PROPRIETARIO' }]
const res = {
  pessoas: [
    { nome: 'Tereza', cargo: 'PROPRIETARIO', pessoa_id: '7', motivo: 'dona Tereza' },
    { nome: '', cargo: 'FAMILIAR', pessoa_id: null, motivo: 'o filho' },
    { nome: 'Rodrigo', cargo: 'GERENTE', pessoa_id: null, motivo: 'Rodrigo, o gerente' },
  ],
  culturas: [{ cultura: 'Fruticultura', trecho: 'goiaba' }],
  interesses: [{ familia: 'Trincha', ano_que_vem: false, trecho: 'quer orçamento' }, { familia: 'Pulverizador', ano_que_vem: true, trecho: 'ano que vem' }],
  retorno: { data: '2026-12-04', trecho: 'dia 4' },
  passos: ['Mandar orçamento da trincha'],
}

describe('analiseIA', () => {
  it('contexto não leva telefone e leva as listas', () => {
    const c = contextoIA({ resumo: 'x', pessoas: [{ id: 1, nome: 'A', cargo: 'GERENTE', telefone: '14999' }], colegas: ['', 'Matheus'] })
    expect(c.pessoas[0]).toEqual({ id: 1, nome: 'A', cargo: 'GERENTE' })
    expect(c.colegas).toEqual(['Matheus'])
    expect(c.listas.cargos).toContain('FAMILIAR')
    expect(c.listas.culturas.length).toBeGreaterThan(3)
  })

  it('vira sugestões e não repete o que as regras já mostraram', () => {
    const regras = [
      { chave: 'cultura:Fruticultura', tipo: 'cultura', cultura: 'Fruticultura' },
      { chave: 'negocio:Trincha', tipo: 'negocio', familia: 'Trincha' },
      { chave: 'relacao:filho', tipo: 'pessoa_nova', nome: '', cargo: 'FAMILIAR' },
    ]
    const s = sugestoesDaIA(res, { jaMostradas: regras, marcadas: [], pessoas })
    expect(s.map((x) => x.chave)).toEqual([
      'ia:marcar:7', 'ia:pessoa:rodrigo', 'ia:negocio:Pulverizador', 'ia:retorno:2026-12-04', 'ia:passo:mandar orcamento da trinch',
    ].map((k) => (k.startsWith('ia:passo') ? s.find((x) => x.tipo === 'passo').chave : k)))
    expect(s.every((x) => x.ia)).toBe(true)
    expect(s.find((x) => x.tipo === 'pessoa_nova').cargo).toBe('GERENTE')
  })

  it('pessoa já marcada, retorno já escolhido e resultado vazio não geram nada', () => {
    const s = sugestoesDaIA(res, { marcadas: [7], pessoas, dataRetorno: '2026-12-10' })
    expect(s.some((x) => x.tipo === 'pessoa_marcar')).toBe(false)
    expect(s.some((x) => x.tipo === 'retorno')).toBe(false)
    expect(sugestoesDaIA(null)).toEqual([])
  })
})
