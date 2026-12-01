// Ligar ao Omie (supervisor): os clientes que os vendedores cadastraram no app
// (id_omie falso 99xxxxxxx) com os candidatos de quem JÁ COMPRA (cadastro do Omie):
// mesmo CPF/CNPJ, mesmo nome do dono, nome parecido na mesma cidade.
//   "É este cliente"     → vendas_juntar_propriedade: visitas, pessoas, máquinas, negócios,
//                          missões… passam para o cadastro do Omie e o do app some.
//   "Não é cliente do Omie" → sai da fila (dá para reabrir).
// Regras em lib/vinculoOmie.js; junção no banco (supabase-vinculo-omie.sql).
import { useEffect, useMemo, useState } from 'react'
import { Link2, Loader2, Search, Undo2, X } from 'lucide-react'
import { supabase } from '../lib/sync'
import { buscarTodas } from '../lib/paginar'
import { candidatosOmie, ehDoApp, prepararOmie } from '../lib/vinculoOmie'
import { normalizar } from '../lib/sugestao'

const ABAS = [['fila', 'Para ligar'], ['nao_e', 'Não são do Omie'], ['ligado', 'Ligados']]
const fmtDia = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '')

export default function SupervisorVinculoOmie() {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState('fila')
  const [busca, setBusca] = useState('')
  const [soComCandidato, setSoComCandidato] = useState(true)
  const [ocupado, setOcupado] = useState(null)
  const [buscaManual, setBuscaManual] = useState({}) // id do app → texto procurado no Omie

  async function carregar() {
    setErro('')
    try {
      const [props, donos, vinculos, visitas, vendedores] = await Promise.all([
        buscarTodas(() => supabase.from('portal_nt_clientes_PRINCIPAL').select('id, id_omie, nome_fantasia, razao_social, cidade, cnpj_cpf, cliente_dono_id, created_at').order('id')),
        buscarTodas(() => supabase.from('clientes_vendas').select('id, nome, vendedor_id').order('id')),
        supabase.from('vendas_vinculo_omie').select('*').then((r) => { if (r.error) throw r.error; return r.data || [] }),
        buscarTodas(() => supabase.from('visitas').select('id, propriedade_id').is('deleted_at', null).order('id')),
        supabase.from('vendedores').select('id, nome').then((r) => r.data || []),
      ])
      setDados({ props, donos, vinculos, visitas, vendedores })
    } catch (e) {
      setErro(/vendas_vinculo_omie|schema cache|does not exist/i.test(e.message || '') ? 'Falta aplicar supabase-vinculo-omie.sql no banco.' : (e.message || 'Erro ao carregar.'))
    }
  }
  useEffect(() => { carregar() }, [])

  const linhas = useMemo(() => {
    if (!dados) return []
    const base = prepararOmie(dados.props)
    const dono = new Map(dados.donos.map((d) => [d.id, d]))
    const vend = new Map(dados.vendedores.map((v) => [v.id, v.nome]))
    const dec = new Map(dados.vinculos.map((v) => [Number(v.propriedade_id), v]))
    const nVis = new Map()
    for (const v of dados.visitas) nVis.set(v.propriedade_id, (nVis.get(v.propriedade_id) || 0) + 1)
    return dados.props.filter(ehDoApp).map((p) => {
      const d = dono.get(p.cliente_dono_id)
      return {
        p, dono: d?.nome || '', vendedor: vend.get(d?.vendedor_id) || '', visitas: nVis.get(p.id) || 0,
        decisao: dec.get(Number(p.id))?.decisao || null,
        candidatos: candidatosOmie(p, base, { dono: d?.nome || '' }),
      }
    }).sort((a, b) => ((b.candidatos[0]?.score || 0) - (a.candidatos[0]?.score || 0)) || (b.visitas - a.visitas))
  }, [dados])

  const ligados = dados ? dados.vinculos.filter((v) => v.decisao === 'ligado') : []
  const omiePorId = useMemo(() => new Map((dados?.props || []).map((p) => [Number(p.id), p])), [dados])

  const visiveis = linhas.filter((l) => {
    if (aba === 'fila' && l.decisao) return false
    if (aba === 'nao_e' && l.decisao !== 'nao_e') return false
    if (aba === 'fila' && soComCandidato && !l.candidatos.length) return false
    const t = normalizar(busca)
    return !t || normalizar([l.p.nome_fantasia, l.dono, l.p.cidade, l.vendedor].join(' ')).includes(t)
  })

  async function ligar(l, omie) {
    if (!window.confirm(`Ligar "${l.p.nome_fantasia}" (${l.dono || 'sem dono'}) ao cliente do Omie "${omie.nome_fantasia || omie.razao_social}"?\n\nAs ${l.visitas} visita(s), pessoas, máquinas e negócios passam para o cadastro do Omie e o cadastro do app some.`)) return
    setOcupado(l.p.id)
    const { error } = await supabase.rpc('vendas_juntar_propriedade', { p_de: l.p.id, p_para: omie.id })
    setOcupado(null)
    if (error) { alert(error.message); return }
    carregar()
  }
  async function naoE(l) {
    setOcupado(l.p.id)
    const { error } = await supabase.rpc('vendas_nao_e_cliente_omie', { p_id: l.p.id })
    setOcupado(null)
    if (error) { alert(error.message); return }
    carregar()
  }
  async function reabrir(l) {
    setOcupado(l.p.id)
    const { error } = await supabase.rpc('vendas_vinculo_reabrir', { p_id: l.p.id })
    setOcupado(null)
    if (error) { alert(error.message); return }
    carregar()
  }

  // busca manual no Omie (quando o candidato certo não apareceu)
  function procurarOmie(texto) {
    const t = normalizar(texto)
    if (t.length < 3 || !dados) return []
    const dig = t.replace(/\D/g, '')
    return dados.props.filter((p) => !ehDoApp(p) && (
      normalizar(`${p.nome_fantasia} ${p.razao_social}`).includes(t) || (dig.length >= 6 && String(p.cnpj_cpf || '').replace(/\D/g, '').includes(dig))
    )).slice(0, 6)
  }

  if (erro) return <div className="p-4"><p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{erro}</p></div>
  if (!dados) return <div className="p-6 text-sm text-slate-500 flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Carregando os cadastros…</div>

  const naFila = linhas.filter((l) => !l.decisao)
  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-bold">Ligar ao Omie</h2>
        <p className="text-xs text-slate-500">Clientes que os vendedores cadastraram no app e talvez já comprem com a gente. Ligar junta visitas, pessoas, máquinas e negócios no cadastro do Omie.</p>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="px-2 py-1 rounded bg-slate-100">{naFila.length} na fila · {naFila.filter((l) => l.candidatos.length).length} com candidato</span>
        <span className="px-2 py-1 rounded bg-emerald-50 text-emerald-800">{ligados.length} ligados</span>
      </div>
      <div className="flex gap-1 border-b border-slate-200 overflow-x-auto">
        {ABAS.map(([k, r]) => (
          <button key={k} type="button" onClick={() => setAba(k)}
            className={`px-3 min-h-[40px] text-sm font-semibold border-b-2 whitespace-nowrap ${aba === k ? 'border-red-700 text-red-800' : 'border-transparent text-slate-500'}`}>{r}</button>
        ))}
      </div>

      {aba !== 'ligado' && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-2.5 top-3 text-slate-400" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente, dono, cidade, vendedor"
              className="w-full border border-slate-300 rounded-lg pl-8 pr-3 py-2 text-sm min-h-[40px]" />
          </div>
          {aba === 'fila' && (
            <label className="flex items-center gap-2 text-xs text-slate-600 min-h-[40px]">
              <input type="checkbox" checked={soComCandidato} onChange={(e) => setSoComCandidato(e.target.checked)} /> Só os que têm candidato
            </label>
          )}
        </div>
      )}

      {aba === 'ligado' ? (
        <div className="space-y-2">
          {!ligados.length && <p className="text-sm text-slate-500">Nenhum ligado ainda.</p>}
          {ligados.sort((a, b) => String(b.em).localeCompare(String(a.em))).map((v) => {
            const o = omiePorId.get(Number(v.omie_id))
            return (
              <div key={v.propriedade_id} className="bg-white border border-slate-200 rounded-lg p-3 text-sm">
                <p className="font-semibold">{o ? (o.nome_fantasia || o.razao_social) : `cadastro ${v.omie_id}`} <span className="text-xs text-slate-500">{o?.cidade}</span></p>
                <p className="text-xs text-slate-500">Ligado por {v.por} em {fmtDia(v.em)} · movido: {Object.entries(v.resumo || {}).map(([t, n]) => `${t} ${n}`).join(', ') || 'nada'}</p>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {!visiveis.length && <p className="text-sm text-slate-500">Nada aqui{aba === 'fila' && soComCandidato ? ' com candidato. Desmarque "Só os que têm candidato" para ver todos.' : '.'}</p>}
          {visiveis.slice(0, 150).map((l) => {
            const manual = buscaManual[l.p.id]
            const achados = manual != null ? procurarOmie(manual) : []
            return (
              <div key={l.p.id} className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold break-words">{l.p.nome_fantasia || '(sem nome)'}</p>
                    <p className="text-xs text-slate-500 break-words">{[l.dono && `dono: ${l.dono}`, l.p.cidade, l.vendedor && `vendedor: ${l.vendedor}`, `${l.visitas} visita(s)`, `criado ${fmtDia(l.p.created_at)}`].filter(Boolean).join(' · ')}</p>
                  </div>
                  {ocupado === l.p.id && <Loader2 size={16} className="animate-spin text-slate-400 shrink-0" />}
                </div>

                {aba === 'nao_e' ? (
                  <button type="button" disabled={!!ocupado} onClick={() => reabrir(l)}
                    className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-lg border border-slate-300 text-xs font-bold"><Undo2 size={14} /> Voltar para a fila</button>
                ) : (
                  <>
                    {l.candidatos.map((c) => (
                      <div key={c.omie.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold break-words">{c.omie.nome_fantasia || c.omie.razao_social}</p>
                          <p className="text-xs text-slate-500 break-words">{[c.omie.razao_social !== c.omie.nome_fantasia && c.omie.razao_social, c.omie.cidade, c.omie.cnpj_cpf].filter(Boolean).join(' · ')}</p>
                          <p className={`text-[11px] font-bold ${c.score >= 1.6 ? 'text-emerald-700' : 'text-amber-700'}`}>{c.motivo}</p>
                        </div>
                        <button type="button" disabled={!!ocupado} onClick={() => ligar(l, c.omie)}
                          className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-lg bg-emerald-700 text-white text-xs font-bold"><Link2 size={14} /> É este cliente</button>
                      </div>
                    ))}
                    {manual != null && (
                      <div className="space-y-1">
                        <input autoFocus value={manual} onChange={(e) => setBuscaManual((b) => ({ ...b, [l.p.id]: e.target.value }))}
                          placeholder="Nome ou CPF/CNPJ no Omie" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm min-h-[40px]" />
                        {achados.map((o) => (
                          <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 rounded-lg px-3 py-2">
                            <p className="text-xs break-words min-w-0"><b>{o.nome_fantasia || o.razao_social}</b> · {o.cidade} · {o.cnpj_cpf}</p>
                            <button type="button" disabled={!!ocupado} onClick={() => ligar(l, o)}
                              className="px-3 min-h-[40px] rounded-lg bg-emerald-700 text-white text-xs font-bold">É este</button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {manual == null && (
                        <button type="button" onClick={() => setBuscaManual((b) => ({ ...b, [l.p.id]: l.dono || l.p.nome_fantasia || '' }))}
                          className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-lg border border-slate-300 text-xs font-bold"><Search size={14} /> Procurar no Omie</button>
                      )}
                      <button type="button" disabled={!!ocupado} onClick={() => naoE(l)}
                        className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-lg border border-slate-300 text-xs font-bold text-slate-600"><X size={14} /> Não é cliente do Omie</button>
                    </div>
                  </>
                )}
              </div>
            )
          })}
          {visiveis.length > 150 && <p className="text-xs text-slate-500">Mostrando 150 de {visiveis.length}. Use a busca.</p>}
        </div>
      )}
    </div>
  )
}
