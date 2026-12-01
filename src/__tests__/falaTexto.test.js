import { describe, expect, it } from 'vitest'
import { juntarTrechos, textoDaSessao } from '../lib/falaTexto'

describe('falaTexto', () => {
  it('trechos que crescem viram um só (visita #1847)', () => {
    expect(juntarTrechos(['me', 'me aprese', 'Me apresente', 'me apresentei', 'most', 'mostrei', 'mostrei os', 'mostrei os tra', 'mostrei os trato', 'mostrei os tratores', 'imp', 'imple', 'implementos']))
      .toBe('me apresentei mostrei os tratores implementos')
  })

  it('fim do anterior repetido no começo do novo (visita #2059)', () => {
    expect(juntarTrechos(['Pietra ficou de me', 'de me passar uma resposta', 'uma resposta sobre o projeto']))
      .toBe('Pietra ficou de me passar uma resposta sobre o projeto')
  })

  it('repetição idêntica ou encolhida some; fala nova entra', () => {
    expect(juntarTrechos(['falei com o Davi', 'falei com o Davi', 'falei com', 'ele é filho do seu Luiz'])).toBe('falei com o Davi ele é filho do seu Luiz')
    expect(juntarTrechos(['bom dia', 'vamos conversar amanhã'])).toBe('bom dia vamos conversar amanhã')
  })

  it('uma palavra repetida de propósito não é cortada', () => {
    expect(juntarTrechos(['muito bom', 'bom de serviço'])).toBe('muito bom bom de serviço')
  })

  it('lê event.results com o provisório no fim', () => {
    const r = (t, f) => Object.assign([{ transcript: t }], { isFinal: f })
    expect(textoDaSessao([r('conversei com', true), r('conversei com o gerente', true), r('o gerente Rodrigo', false)]))
      .toBe('conversei com o gerente Rodrigo')
  })
})
