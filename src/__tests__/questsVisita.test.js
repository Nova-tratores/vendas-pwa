import { describe, it, expect } from 'vitest'
import { questsDaVisita, preencherComVisita, visitasDaQuest, ITENS_PRONTOS } from '../lib/quests'

// casos reais do Matheus (26/11/2026)
const q111 = { id: 111, status: 'aberta', alvo_tipo: 'trator', chassis: 'MBN1KGCBFRGJ01767', cliente_nome: 'PAULO GIOVANI DE ALMEIDA', cidade: 'Fartura' }
const q269 = { id: 269, status: 'aberta', alvo_tipo: 'cliente', propriedade_id: 72959, cliente_nome: 'José Afonso Gabriel Filho', cidade: 'Fartura' }
const q241 = { id: 241, status: 'aberta', alvo_tipo: 'cliente', propriedade_id: 72963, cliente_nome: 'Laudeir Juvêncio Natal', cidade: 'Carlópolis' }

describe('questsDaVisita', () => {
  it('trator do Paulo Giovani: visita no cadastro do Omie com o mesmo nome é provável', () => {
    const r = questsDaVisita([q111, q241], { propriedadeId: 2292, nomes: ['PAULO GIOVANI DE ALMEIDA'], cidade: 'FARTURA (SP)' })
    expect(r.map((x) => x.quest.id)).toEqual([111])
    expect(r[0].certa).toBe(false)
  })
  it('mesma propriedade = certa', () => {
    const r = questsDaVisita([q241], { propriedadeId: 72963, nomes: [] })
    expect(r[0]).toMatchObject({ certa: true })
  })
  it('cadastro duplicado do José Afonso Gabriel casa pelo dono', () => {
    const r = questsDaVisita([q269], { propriedadeId: 292064, nomes: ['Sítio são gabriel', 'José Afonso gabriel'], cidade: 'Fartura' })
    expect(r).toHaveLength(1)
  })
  it('vizinho do bairro Jacinto não casa', () => {
    expect(questsDaVisita([q241], { propriedadeId: 304462, nomes: ['Sítio são João bairro jacinto', 'João Batista do Nascimento'], cidade: 'Carlópolis' })).toEqual([])
  })
  it('chassi marcado na visita = certa; cidade diferente barra o nome', () => {
    expect(questsDaVisita([q111], { chassis: ['...GJ01767'] })[0].certa).toBe(true)
    expect(questsDaVisita([q111], { nomes: ['Paulo Giovani de Almeida'], cidade: 'Taguaí' })).toEqual([])
  })
  it('ignora quest concluída e a que está na fila', () => {
    expect(questsDaVisita([{ ...q241, status: 'concluida' }], { propriedadeId: 72963 })).toEqual([])
    expect(questsDaVisita([q241], { propriedadeId: 72963 }, [241])).toEqual([])
  })
})

describe('preencherComVisita', () => {
  it('resumo vai para o relato do dono; horímetro e operador ficam vazios', () => {
    const v = preencherComVisita(ITENS_PRONTOS, { resumo: 'Conversei com o Ari', proximos_passos: 'voltar' })
    expect(v).toEqual({ relato_dono: 'Conversei com o Ari' })
  })
  it('quest de cliente: conversa + próximo passo; não apaga o digitado', () => {
    const itens = [{ chave: 'relato_dono', tipo: 'texto' }, { chave: 'tem_interesse', tipo: 'simnao' }, { chave: 'proximo_passo', tipo: 'texto' }]
    expect(preencherComVisita(itens, { resumo: 'R', proximos_passos: 'P' }, { relato_dono: 'já escrito' }))
      .toEqual({ relato_dono: 'já escrito', proximo_passo: 'P' })
  })
})

describe('visitasDaQuest', () => {
  it('acha as visitas do Paulo Giovani de 24/11', () => {
    const props = { 2292: { id: 2292, razao_social: 'PAULO GIOVANI DE ALMEIDA', cidade: 'FARTURA (SP)' }, 9: { id: 9, nome: 'Outro', cidade: 'Fartura' } }
    const visitas = [
      { id: 2099, propriedade_id: 2292, data_visita: '2026-11-24T13:38:00Z', resumo: 'a' },
      { id: 2101, propriedade_id: 2292, data_visita: '2026-11-24T17:19:00Z', resumo: 'b' },
      { id: 5, propriedade_id: 9, data_visita: '2026-11-24T10:00:00Z', resumo: 'c' },
      { id: 6, propriedade_id: 2292, data_visita: '2026-06-01T10:00:00Z', resumo: 'velha' },
    ]
    expect(visitasDaQuest(q111, visitas, props, { hoje: new Date('2026-11-26') }).map((v) => v.id)).toEqual([2101, 2099])
  })
})
