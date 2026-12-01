// Lista de transmissão: um contato por cliente, sem número repetido, e o {nome}.
import { describe, it, expect } from 'vitest'
import { montarDestinatarios, personalizar, linkTransmissao } from '../lib/listaTransmissao'

const banco = {
  propriedades: {
    1: { id: 1, nome: 'Sítio Pedregulho', cidade: 'Taguaí', cliente_dono_id: 10 },
    2: { id: 2, nome: 'Fazenda Conceição', cidade: 'Taguaí', razao_social: 'NIVAL CATULA', telefone: '(14) 99706-7892' },
    3: { id: 3, nome: 'Sítio Sem Fone' },
    4: { id: 4, nome: 'Sítio do Mesmo Número', cliente_dono_id: 10 },
  },
  clientes: { 10: { id: 10, nome: 'Erdeval Bergamur', telefone: '(14) 99786-9390' } },
  pessoas: { 50: { id: 50, nome: 'Filho do Erdeval', telefone: '14 98888-1111' } },
}
const buscar = async (store, id) => banco[store]?.[id] || null

describe('lista de transmissão', () => {
  it('um por cliente, pula sem telefone e número repetido', async () => {
    const visitas = [
      { propriedade_id: 1, data_visita: '2026-11-30' },
      { propriedade_id: 1, data_visita: '2026-11-20' },
      { propriedade_id: 2, data_visita: '2026-11-29' },
      { propriedade_id: 3, data_visita: '2026-11-28' },
      { propriedade_id: 4, data_visita: '2026-11-27' },
    ]
    const d = await montarDestinatarios(visitas, buscar)
    expect(d.map((x) => x.nome)).toEqual(['Erdeval Bergamur', 'NIVAL CATULA'])
    expect(d[0].fone).toBe('5514997869390')
  })

  it('pessoa atendida na visita vem antes do dono', async () => {
    const d = await montarDestinatarios([{ propriedade_id: 1, pessoa_ids: [50] }], buscar)
    expect(d[0].nome).toBe('Filho do Erdeval')
    expect(d[0].fone).toBe('5514988881111')
  })

  it('{nome} vira o primeiro nome; sem nome não sobra vírgula solta', () => {
    expect(personalizar('Bom dia, {nome}! Tem evento sexta.', 'ERDEVAL BERGAMUR')).toBe('Bom dia, Erdeval! Tem evento sexta.')
    expect(personalizar('Bom dia, {nome}! Tem evento.', '')).toBe('Bom dia! Tem evento.')
    expect(personalizar('Oi {nome}, tudo bem?', null)).toBe('Oi, tudo bem?')
  })

  it('link do wa.me com o texto codificado', () => {
    expect(linkTransmissao('5514997869390', 'Oi {nome}!', 'nival')).toBe('https://wa.me/5514997869390?text=Oi%20Nival!')
  })
})
