// Pedidos de proposta: o vendedor pede a proposta de uma máquina (do estoque, do
// catálogo ou escrita à mão). O pedido cai no Portal (Proposta Comercial › Pedidos
// dos vendedores); quando a proposta é aberta, o PDF aparece aqui e chega aviso no sino.
// Fala com o Portal pela rota /api/vendas-app/pedidos-proposta (precisa de internet).
import { useEffect, useMemo, useState } from 'react'
import { FileText, Plus, RefreshCw, Search, X } from 'lucide-react'
import { supabase } from '../lib/sync'
import PullToRefresh from '../components/PullToRefresh'

const PORTAL = (import.meta.env.VITE_PORTAL_ORIGIN || 'https://portal.novatratores.com').replace(/\/+$/, '')
const URL_API = `${PORTAL}/api/vendas-app/pedidos-proposta`

async function chamar(metodo, query = '', corpo) {
  if (!navigator.onLine) throw new Error('Sem internet. Os pedidos de proposta precisam de conexão.')
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw new Error('Sessão expirada. Entre de novo no app.')
  let res
  try {
    res = await fetch(URL_API + query, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
  } catch { throw new Error('Não foi possível falar com o Portal agora. Tente de novo mais tarde.') }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || `Falha ao falar com o Portal (${res.status})`)
  return json
}

const SIT = {
  pedido: { l: 'Esperando proposta', c: 'bg-amber-100 text-amber-800' },
  aberta: { l: 'Proposta aberta', c: 'bg-blue-100 text-blue-800' },
  vendida: { l: 'Vendida', c: 'bg-emerald-100 text-emerald-800' },
  perdida: { l: 'Perdida', c: 'bg-slate-100 text-slate-600' },
  concluida: { l: 'Concluída', c: 'bg-slate-100 text-slate-600' },
  cancelado: { l: 'Não atendido', c: 'bg-slate-100 text-slate-500' },
}
const semAcento = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const dataBR = (iso) => { try { return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) } catch { return '' } }
const brl = (v) => { let s = String(v ?? '').replace(/[R$\s]/g, ''); if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.'); else if (s.includes(',')) s = s.replace(',', '.'); const n = parseFloat(s); return Number.isFinite(n) && n > 0 ? `R$ ${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}` : '' }

function NovoPedido({ onCriado, onFechar }) {
  const [cat, setCat] = useState(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState('estoque')     // estoque | catalogo | livre
  const [busca, setBusca] = useState('')
  const [item, setItem] = useState(null)        // { origem, item_tipo, item_marca, item_modelo, item_ref }
  const [form, setForm] = useState({ cliente_nome: '', cliente_cidade: '', cliente_telefone: '', qtd: 1, obs: '', livre: '' })
  const [enviando, setEnviando] = useState(false)

  useEffect(() => { chamar('GET', '?catalogo=1').then(setCat).catch((e) => setErro(e.message)) }, [])

  const lista = useMemo(() => {
    if (!cat) return []
    const q = semAcento(busca)
    const base = aba === 'estoque'
      ? cat.estoque.map((e) => ({ k: `e${e.ref}`, titulo: e.descricao, sub: `${e.marca ? e.marca + ' · ' : ''}${e.familia} · ${e.qtd} em estoque`, item: { origem: 'estoque', item_tipo: e.familia, item_marca: e.marca, item_modelo: e.descricao, item_ref: e.ref } }))
      : cat.catalogo.map((c) => ({ k: `c${c.tipo}${c.ref}`, titulo: `${c.marca} ${c.modelo}`.trim(), sub: c.tipo, item: { origem: 'catalogo', item_tipo: c.tipo, item_marca: c.marca, item_modelo: c.modelo, item_ref: c.ref } }))
    return base.filter((l) => !q || semAcento(`${l.titulo} ${l.sub}`).includes(q)).slice(0, 60)
  }, [cat, aba, busca])

  async function enviar() {
    setErro('')
    const escolhido = aba === 'livre' ? (form.livre.trim() ? { origem: 'livre', item_modelo: form.livre.trim() } : null) : item
    if (!form.cliente_nome.trim()) { setErro('Coloque o nome do cliente.'); return }
    if (!escolhido) { setErro('Escolha a máquina (ou escreva em "Outra").'); return }
    setEnviando(true)
    try {
      await chamar('POST', '', { ...form, ...escolhido })
      onCriado()
    } catch (e) { setErro(e.message) }
    setEnviando(false)
  }

  const input = 'w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm bg-white'
  const tab = (on) => `flex-1 py-2 text-sm font-medium rounded-lg ${on ? 'bg-blue-700 text-white' : 'text-slate-600'}`
  return (
    <div className="bg-white rounded-xl shadow p-3 mb-3 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="font-bold">Pedir proposta</p>
        <button onClick={onFechar} className="p-1 text-slate-400" aria-label="Fechar"><X size={18} /></button>
      </div>
      <input className={input} placeholder="Nome do cliente *" value={form.cliente_nome} onChange={(e) => setForm({ ...form, cliente_nome: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <input className={input} placeholder="Cidade" value={form.cliente_cidade} onChange={(e) => setForm({ ...form, cliente_cidade: e.target.value })} />
        <input className={input} placeholder="Telefone" inputMode="tel" value={form.cliente_telefone} onChange={(e) => setForm({ ...form, cliente_telefone: e.target.value })} />
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-500 mb-1">Máquina *</p>
        <div className="flex gap-1 bg-slate-100 rounded-lg p-1 mb-2">
          <button className={tab(aba === 'estoque')} onClick={() => { setAba('estoque'); setItem(null) }}>Em estoque</button>
          <button className={tab(aba === 'catalogo')} onClick={() => { setAba('catalogo'); setItem(null) }}>Outros modelos</button>
          <button className={tab(aba === 'livre')} onClick={() => { setAba('livre'); setItem(null) }}>Outra</button>
        </div>
        {aba === 'livre' ? (
          <input className={input} placeholder="Escreva a máquina (marca e modelo)" value={form.livre} onChange={(e) => setForm({ ...form, livre: e.target.value })} />
        ) : item ? (
          <div className="flex items-center justify-between gap-2 border border-blue-200 bg-blue-50 rounded-lg px-3 py-2">
            <span className="text-sm font-medium">{[item.item_marca, item.item_modelo].filter(Boolean).join(' ')}</span>
            <button onClick={() => setItem(null)} className="text-xs text-blue-700 font-medium">trocar</button>
          </div>
        ) : (
          <>
            <div className="relative mb-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className={`${input} pl-9`} placeholder="Buscar modelo…" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
            <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {!cat && !erro && <p className="text-sm text-slate-400 p-3">Carregando…</p>}
              {cat && lista.length === 0 && <p className="text-sm text-slate-400 p-3">Nada encontrado. Use "Outra".</p>}
              {lista.map((l) => (
                <button key={l.k} onClick={() => setItem(l.item)} className="w-full text-left px-3 py-2 active:bg-blue-50">
                  <p className="text-sm font-medium">{l.titulo}</p>
                  <p className="text-xs text-slate-500">{l.sub}</p>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-[90px_1fr] gap-2">
        <input className={input} type="number" min="1" value={form.qtd} onChange={(e) => setForm({ ...form, qtd: e.target.value })} aria-label="Quantidade" />
        <input className={input} placeholder="Recado (forma de pagamento, troca…)" value={form.obs} onChange={(e) => setForm({ ...form, obs: e.target.value })} />
      </div>
      {erro && <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{erro}</p>}
      <button onClick={enviar} disabled={enviando} className="w-full py-3 rounded-lg bg-blue-700 text-white font-semibold disabled:opacity-50">
        {enviando ? 'Enviando…' : 'Enviar pedido'}
      </button>
    </div>
  )
}

export default function PedidosProposta() {
  const [pedidos, setPedidos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [novo, setNovo] = useState(false)
  const [ok, setOk] = useState('')

  async function carregar() {
    setCarregando(true)
    try { const j = await chamar('GET'); setPedidos(j.pedidos || []); setErro('') }
    catch (e) { setErro(e.message) }
    setCarregando(false)
  }
  useEffect(() => { carregar() }, [])

  return (
    <PullToRefresh onRefresh={carregar}>
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-xl font-bold">Pedidos de proposta</h2>
            <p className="text-sm text-slate-500">Peça aqui; o PDF aparece quando a proposta for aberta.</p>
          </div>
          <button onClick={carregar} className="p-2 text-slate-500" aria-label="Atualizar"><RefreshCw size={18} className={carregando ? 'animate-spin' : ''} /></button>
        </div>

        {ok && <p className="text-sm text-emerald-800 bg-emerald-50 rounded-lg px-3 py-2 mb-3">{ok}</p>}
        {novo
          ? <NovoPedido onFechar={() => setNovo(false)} onCriado={() => { setNovo(false); setOk('Pedido enviado! Você é avisado quando a proposta for aberta.'); carregar() }} />
          : <button onClick={() => { setNovo(true); setOk('') }} className="w-full mb-3 py-3 rounded-xl bg-blue-700 text-white font-semibold flex items-center justify-center gap-2"><Plus size={18} /> Pedir proposta</button>}

        {erro && <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2 mb-3">{erro}</p>}
        {!carregando && !erro && pedidos.length === 0 && <p className="text-center text-slate-400 py-10">Nenhum pedido ainda.</p>}

        <div className="space-y-2">
          {pedidos.map((p) => {
            const s = SIT[p.situacao] || SIT.pedido
            return (
              <div key={p.id} className="bg-white rounded-xl shadow p-3">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <p className="font-bold text-sm">{p.cliente_nome}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${s.c}`}>{s.l}</span>
                </div>
                <p className="text-xs text-slate-600">{p.qtd > 1 ? `${p.qtd}× ` : ''}{[p.item_marca, p.item_modelo].filter(Boolean).join(' ')}</p>
                <p className="text-xs text-slate-400">pedido em {dataBR(p.criado_em)}{p.cliente_cidade ? ` · ${p.cliente_cidade}` : ''}</p>
                {p.cancelado_motivo && <p className="text-xs text-slate-500 mt-1">Motivo: {p.cancelado_motivo}</p>}
                {p.proposta_id && (
                  <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-600">Proposta nº {p.proposta_id}{brl(p.proposta_valor) && ` · ${brl(p.proposta_valor)}`}</span>
                    {p.pdf
                      ? <a href={p.pdf} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-medium"><FileText size={14} /> Ver PDF</a>
                      : <span className="text-xs text-slate-400">PDF ainda não disponível</span>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </PullToRefresh>
  )
}
