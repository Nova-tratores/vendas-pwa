import { describe, expect, it } from 'vitest'
import { candidatosOmie, docValido, ehDoApp, formatarDoc, mascaraDoc, prepararOmie } from '../lib/vinculoOmie'

describe('vinculoOmie', () => {
  it('reconhece o cadastro do app pelo id_omie falso', () => {
    expect(ehDoApp({ id_omie: 990100548 })).toBe(true)
    expect(ehDoApp({ id_omie: 6061272592 })).toBe(false)
  })

  it('documento: dígitos verificadores, zeros não valem, máscara', () => {
    expect(docValido('529.982.247-25')).toBe(true)
    expect(docValido('529.982.247-24')).toBe(false)
    expect(docValido('000.000.000-00')).toBe(false)
    expect(docValido('11.222.333/0001-81')).toBe(true)
    expect(formatarDoc('52998224725')).toBe('529.982.247-25')
    expect(formatarDoc('11222333000181')).toBe('11.222.333/0001-81')
    expect(mascaraDoc('5299822')).toBe('529.982.2')
    expect(mascaraDoc('11222333000181')).toBe('11.222.333/0001-81')
  })

  it('candidatos: documento > nome igual > parecido na mesma cidade', () => {
    const base = prepararOmie([
      { id: 1, id_omie: 111, nome_fantasia: 'SITIO SANTA TEREZINHA', razao_social: 'JOAO DA SILVA', cidade: 'CARLOPOLIS (PR)', cnpj_cpf: '529.982.247-25' },
      { id: 2, id_omie: 222, nome_fantasia: 'FAZENDA MONTE AZUL', razao_social: 'PEDRO SOUZA', cidade: 'CARLOPOLIS (PR)', cnpj_cpf: '' },
      { id: 3, id_omie: 333, nome_fantasia: 'FAZENDA MONTE AZUL', razao_social: 'OUTRO', cidade: 'FARTURA (SP)', cnpj_cpf: '' },
      { id: 4, id_omie: 990000010, nome_fantasia: 'Fazenda Monte Azul', cidade: 'Carlópolis' }, // do app: fora da base
    ])
    const app = { id: 9, id_omie: 990100543, nome_fantasia: 'Fazenda Monte azul ', cidade: 'Carlópolis' }
    const c = candidatosOmie(app, base, { dono: 'Pedro Souza' })
    expect(c.map((x) => x.omie.id)).toEqual([2, 3])
    expect(c[0].motivo).toBe('mesmo nome do dono')
    expect(c[1]).toMatchObject({ motivo: 'mesmo nome de fazenda, outra cidade' })
    const porDoc = candidatosOmie({ id: 8, id_omie: 990100544, nome_fantasia: 'Sítio sem nome', cidade: 'Carlópolis' }, base, { doc: '52998224725' })
    expect(porDoc[0]).toMatchObject({ motivo: 'mesmo CPF/CNPJ', score: 3 })
    expect(porDoc[0].omie.id).toBe(1)
    const parecido = candidatosOmie({ id: 7, id_omie: 990100545, nome_fantasia: 'Sítio Santa Terezinha bairro jacinto', cidade: 'Carlópolis' }, base)
    expect(parecido[0].omie.id).toBe(1)
  })
})
