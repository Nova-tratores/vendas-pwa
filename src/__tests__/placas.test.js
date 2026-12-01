// "Pedir checklist" do portal abre o app com ?placa=...: a placa tem que achar
// o veículo em SupaPlacas mesmo com o modelo na frente ("VOYAGE-SEB9J47").
import { describe, it, expect } from 'vitest'
import { acharPlaca } from '../lib/placas'

const placas = [
  { IdPlaca: 19, NumPlaca: 'VOYAGE-SEB9J47' },
  { IdPlaca: 20, NumPlaca: 'SAVEIRO - TKY6E68' },
]

describe('acharPlaca', () => {
  it('acha pelo texto da placa, com ou sem hífen', () => {
    expect(acharPlaca(placas, 'SEB9J47').IdPlaca).toBe(19)
    expect(acharPlaca(placas, 'tky-6e68').IdPlaca).toBe(20)
  })
  it('acha pelo IdPlaca; sem placa ou desconhecida → null', () => {
    expect(acharPlaca(placas, '20').IdPlaca).toBe(20)
    expect(acharPlaca(placas, '')).toBeNull()
    expect(acharPlaca(placas, 'ZZZ9Z99')).toBeNull()
  })
})

import { carrosDoVendedor } from '../lib/placas'
describe('carrosDoVendedor', () => {
  const placas = [{ IdPlaca: 1, NumPlaca: 'SAVEIRO-ABC1D23' }, { IdPlaca: 2, NumPlaca: 'STRADA-XYZ9K88' }, { IdPlaca: 3, NumPlaca: 'HILUX-QQQ1A11' }]
  const hoje = new Date('2026-11-26T12:00:00Z')
  it('o mais usado nos últimos 60 dias vem primeiro e já marcado; Frota entra depois', () => {
    const r = carrosDoVendedor(placas, [
      { veiculo: 'STRADA-XYZ9K88', data_visita: '2026-11-20T10:00:00Z' },
      { veiculo: 'STRADA-XYZ9K88', data_visita: '2026-11-21T10:00:00Z' },
      { veiculo: 'SAVEIRO-ABC1D23', data_visita: '2026-11-25T10:00:00Z' },
      { veiculo: 'HILUX-QQQ1A11', data_visita: '2026-06-01T10:00:00Z' }, // antigo
      { veiculo: '', data_visita: '2026-11-25T10:00:00Z' },
    ], ['QQQ1A11'], hoje)
    expect(r).toEqual({ meus: ['STRADA-XYZ9K88', 'SAVEIRO-ABC1D23', 'HILUX-QQQ1A11'], padrao: 'STRADA-XYZ9K88' })
  })
  it('sem histórico usa o da Frota; sem nada, vazio', () => {
    expect(carrosDoVendedor(placas, [], ['ABC1D23'], hoje)).toEqual({ meus: ['SAVEIRO-ABC1D23'], padrao: 'SAVEIRO-ABC1D23' })
    expect(carrosDoVendedor(placas, [], [], hoje)).toEqual({ meus: [], padrao: '' })
  })
})
