import { describe, it, expect } from 'vitest'
import { analisarResumo, culturasDoTexto, interessesDoTexto, nomesDoTexto, datasDoTexto, semRetornoVazio, tirarSemRetornoVazio } from '../lib/analiseResumo'

const TEREZA = 'conversei com Dona Tereza que é a proprietário aqui do sítio ela e o filho que que toma conta mexe com café e goiaba No momento não estão precisando de nada mas tiveram interesse numa trincha Mostrei a foto da trincha e o valor para ela e as formas de pagamento falei que a gente vai ter um evento dia 13 e dia 4 passei a localização e vamos conversar'
const NETO = 'Vim na fazenda são Sebastião proprietário Neto Ribeiro \nA pedido de Dougras de um orçamento de dois tanque pulverizador e uma trincha já foi passado para Gabriel que é o responsável na compra e orçamentos \nFalei com Gabriel expliquei os itens e forma de pagamento para poder fechar negócio na melhor forma \nGabriel vai analisar e vai falar com Rodrigo sobre esse assunto \nVai me passar o retorno hoje ou amanhã'
const ARI = 'conversei com Ari um dos proprietários irmão do Paulo Giovani Conversamos bastante eles tem três trator mahindra gosto muito do trator falou com o rendimento do trator para eles é muito bom eles mexe com estufa estufa de pimentão mais de 10 estufa então para eles é um movimento muito grande e o trator é bem trabalhado aqui para eles perguntei se eles têm assistência falei para eles que eles precisaram voltar à disposição implemento se precisar de tratores peça manutenção deixei meu contato'

describe('visita da Dona Tereza (25/11)', () => {
  const s = analisarResumo({
    resumo: TEREZA, proximosPassos: 'Sem retorno: ,\nVamos se falando', dataVisita: '2026-11-25T13:41:00Z',
    pessoasDaProp: [{ id: 352, nome: 'Tereza ', cargo: 'PROPRIETARIO' }], pessoasMarcadas: [352], culturasDaProp: ['Café'],
  })
  const por = (t) => s.filter((x) => x.tipo === t)
  it('acha o filho, a goiaba, a trincha, o retorno 04/12, o evento e o sem retorno vazio', () => {
    expect(por('pessoa_nova').map((x) => x.cargo)).toEqual(['FAMILIAR'])
    expect(por('cultura').map((x) => x.cultura)).toEqual(['Fruticultura'])
    expect(por('negocio').map((x) => x.familia)).toEqual(['Trincha'])
    expect(por('retorno')[0].data).toBe('2026-12-04')
    expect(por('retorno')[0].alternativas.map((x) => x.data)).toEqual(['2026-12-13'])
    expect(por('passo')[0].texto).toBe('Convidado para o evento (04/12 e 13/12)')
    expect(por('aviso')).toHaveLength(1)
  })
  it('a Tereza já cadastrada e marcada não vira sugestão', () => {
    expect(s.some((x) => /Tereza/.test(x.titulo))).toBe(false)
  })
})

describe('Fazenda Neto Ribeiro (26/11)', () => {
  it('pulverizador + trincha; Gabriel marcado; Rodrigo novo; Dougras é colega', () => {
    const s = analisarResumo({ resumo: NETO, dataVisita: '2026-11-26T12:33:00Z', pessoasDaProp: [{ id: 292, nome: 'Gabriel ', cargo: 'SECRETARIA' }], pessoasMarcadas: [292], culturasDaProp: ['Café'], colegas: ['DOUGRAS MOGRS'] })
    expect(s.filter((x) => x.tipo === 'negocio').map((x) => x.familia).sort()).toEqual(['Pulverizador', 'Trincha'])
    expect(s.filter((x) => x.tipo === 'pessoa_nova').map((x) => x.nome || x.cargo)).toEqual(['Rodrigo']) // "Gabriel que é o responsável": o cargo fica com o Gabriel
    expect(s.find((x) => x.tipo === 'retorno').data).toBe('2026-11-27')
  })
})

describe('casos que NÃO devem gerar prospecção', () => {
  it('"se precisar de tratores" e "tem três trator" não são interesse', () => {
    expect(interessesDoTexto(ARI)).toEqual([])
  })
  it('"não estão precisando de nada" sozinho não é interesse', () => {
    expect(interessesDoTexto('cliente tem trincha e roçadeira, não estão precisando de nada')).toEqual([])
  })
  it('"interesse numa trincha mas só ano que vem" marca o ano que vem', () => {
    expect(interessesDoTexto('ele tem interesse em uma trincha mas não agora só ano que vem')[0]).toMatchObject({ familia: 'Trincha', anoQueVem: true })
  })
})

describe('peças soltas', () => {
  it('culturas', () => {
    expect(culturasDoTexto(ARI).map((c) => c.cultura)).toEqual(['Estufa', 'Hortaliça'])
    expect(culturasDoTexto('tem gado de leite e milho').map((c) => c.cultura)).toEqual(['Corte/Leite', 'Cereais'])
  })
  it('nomes', () => {
    expect(nomesDoTexto(ARI)).toEqual(['Ari'])
    expect(nomesDoTexto('Seu Darci conversei com o proprietário')).toEqual(['Darci'])
    expect(nomesDoTexto('conversei com ele e com o pessoal')).toEqual([])
  })
  it('datas', () => {
    const base = new Date(2026, 10, 26) // qui 26/11
    expect(datasDoTexto('volto na sexta', base)[0].data).toBe('2026-11-27')
    expect(datasDoTexto('semana que vem passo lá', base)[0].data).toBe('2026-12-03')
    expect(datasDoTexto('dia 26 eu volto', base)[0].data).toBe('2026-12-26')
  })
  it('sem retorno vazio', () => {
    expect(semRetornoVazio('Sem retorno: ,\nVamos se falando')).toBe(true)
    expect(semRetornoVazio('Sem retorno: cliente vendeu a fazenda')).toBe(false)
    expect(tirarSemRetornoVazio('Sem retorno: ,\nVamos se falando')).toBe('Vamos se falando')
  })
  it('resumo curto não gera nada', () => {
    expect(analisarResumo({ resumo: 'visita ok' })).toEqual([])
  })
})
