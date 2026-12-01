import { useEffect, useMemo, useState } from 'react'
import { Check, MessageCircle, Search, X } from 'lucide-react'
import { getRecord } from '../lib/db'
import { semAcento } from '../lib/propriedadesUnicas'
import { montarDestinatarios, personalizar, linkTransmissao } from '../lib/listaTransmissao'

const RASCUNHO = 'lista-transmissao:rascunho'

function lerRascunho() {
  try { return localStorage.getItem(RASCUNHO) || '' } catch { return '' }
}
function salvarRascunho(t) {
  try { localStorage.setItem(RASCUNHO, t) } catch { /* sem armazenamento: só não lembra */ }
}

// Mesma mensagem para vários clientes das visitas. Etapa 1: escreve e marca.
// Etapa 2: fila, um toque por cliente abre o WhatsApp com o texto pronto.
export default function ListaTransmissao({ visitas, onFechar }) {
  const [destinos, setDestinos] = useState(null) // null = carregando
  const [texto, setTexto] = useState(lerRascunho)
  const [marcados, setMarcados] = useState(() => new Set())
  const [busca, setBusca] = useState('')
  const [etapa, setEtapa] = useState('escrever')
  const [enviados, setEnviados] = useState(() => new Set())

  // Monta a lista uma vez, ao abrir. (A tela de Visitas recria o array a cada
  // desenho; depender dele faria a lista recarregar sem parar.)
  useEffect(() => {
    let vivo = true
    montarDestinatarios(visitas, getRecord).then((d) => { if (vivo) setDestinos(d) })
    return () => { vivo = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { salvarRascunho(texto) }, [texto])

  const visiveis = useMemo(() => {
    const q = semAcento(busca.trim().toLowerCase())
    if (!q || !destinos) return destinos || []
    return destinos.filter((d) => semAcento(`${d.nome} ${d.propriedade} ${d.cidade}`.toLowerCase()).includes(q))
  }, [destinos, busca])

  const fila = (destinos || []).filter((d) => marcados.has(d.chave))
  const proximo = fila.find((d) => !enviados.has(d.chave))
  const todosVisiveisMarcados = visiveis.length > 0 && visiveis.every((d) => marcados.has(d.chave))

  function alternar(chave) {
    setMarcados((s) => {
      const n = new Set(s)
      if (n.has(chave)) n.delete(chave); else n.add(chave)
      return n
    })
  }
  function alternarTodos() {
    setMarcados((s) => {
      const n = new Set(s)
      for (const d of visiveis) { if (todosVisiveisMarcados) n.delete(d.chave); else n.add(d.chave) }
      return n
    })
  }
  function marcarEnviado(chave) {
    setEnviados((s) => new Set(s).add(chave))
  }
  // Tocou "Enviar" sem querer (ou foi teste): volta para a fila.
  function desmarcarEnviado(chave) {
    setEnviados((s) => {
      const n = new Set(s)
      n.delete(chave)
      return n
    })
  }

  const exemplo = fila[0] || destinos?.[0]
  const podeAvancar = texto.trim() && fila.length > 0

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50">
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col max-h-[92vh] animate-scale-in">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h3 className="font-bold text-lg">Lista de transmissão</h3>
          <button onClick={onFechar} aria-label="Fechar" className="p-1.5 rounded-lg text-slate-500 active:bg-slate-100"><X size={20} /></button>
        </div>

        {etapa === 'escrever' ? (
          <>
            <div className="px-4 space-y-2">
              <textarea
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                rows={4}
                placeholder="Bom dia, {nome}! Quinta e sexta tem evento na Nova Tratores..."
                className="w-full border border-slate-300 rounded-lg p-3 text-sm"
              />
              <p className="text-xs text-slate-500">
                Escreva <b>{'{nome}'}</b> onde quiser o primeiro nome do cliente.
              </p>
              {texto.trim() && exemplo && (
                <p className="text-xs bg-green-50 text-green-900 rounded-lg p-2 whitespace-pre-wrap">
                  <span className="font-semibold">Para {exemplo.nome}: </span>{personalizar(texto, exemplo.nome)}
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar cliente ou cidade"
                    className="w-full border border-slate-300 rounded-lg pl-8 pr-2 py-2 text-sm"
                  />
                </div>
                <button onClick={alternarTodos} disabled={!visiveis.length} className="text-sm font-medium text-blue-700 px-2 py-2 disabled:opacity-40">
                  {todosVisiveisMarcados ? 'Desmarcar' : 'Todos'}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2 min-h-[120px]">
              {destinos === null ? (
                <p className="text-sm text-slate-400 py-6 text-center">Carregando clientes...</p>
              ) : visiveis.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  {destinos.length ? 'Nenhum cliente com essa busca.' : 'Nenhum cliente das visitas tem WhatsApp cadastrado.'}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {visiveis.map((d) => (
                    <li key={d.chave}>
                      <label className="flex items-center gap-3 py-2.5 cursor-pointer">
                        <input type="checkbox" checked={marcados.has(d.chave)} onChange={() => alternar(d.chave)} className="w-5 h-5 accent-blue-700 shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium truncate">{d.nome}</span>
                          <span className="block text-xs text-slate-500 truncate">{[d.propriedade, d.cidade].filter(Boolean).join(' · ')}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-4 border-t border-slate-100">
              <button
                onClick={() => { setEnviados(new Set()); setEtapa('enviar') }}
                disabled={!podeAvancar}
                className="w-full bg-blue-700 text-white py-3 rounded-lg font-semibold text-sm disabled:opacity-40"
              >
                {fila.length ? `Preparar envio para ${fila.length} ${fila.length === 1 ? 'cliente' : 'clientes'}` : 'Marque os clientes'}
              </button>
              {fila.length > 0 && !texto.trim() && <p className="text-xs text-slate-500 text-center mt-2">Escreva a mensagem primeiro.</p>}
            </div>
          </>
        ) : (
          <>
            <div className="px-4">
              <p className="text-sm text-slate-600">
                Toque em cada um: o WhatsApp abre com a mensagem pronta, você aperta enviar e volta aqui.
              </p>
              <p className="text-xs font-semibold text-slate-500 mt-2">{enviados.size} de {fila.length} enviados</p>
              <div className="h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden">
                <div className="h-full bg-green-600 transition-all" style={{ width: `${(enviados.size / fila.length) * 100}%` }} />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2">
              <ul className="space-y-2">
                {fila.map((d) => {
                  const feito = enviados.has(d.chave)
                  const ehProximo = proximo?.chave === d.chave
                  return (
                    <li key={d.chave} className={`flex items-center gap-3 rounded-xl border p-3 ${ehProximo ? 'border-green-600 bg-green-50' : 'border-slate-200'}`}>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm font-medium truncate ${feito ? 'text-slate-400' : ''}`}>{d.nome}</span>
                        <span className="block text-xs text-slate-500 truncate">{[d.propriedade, d.cidade].filter(Boolean).join(' · ')}</span>
                      </span>
                      {feito ? (
                        <button
                          onClick={() => desmarcarEnviado(d.chave)}
                          title="Tocar para desmarcar"
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-green-700 active:bg-green-50"
                        >
                          <Check size={16} /> Enviado <span className="font-normal text-slate-400">· desfazer</span>
                        </button>
                      ) : (
                        <a
                          href={linkTransmissao(d.fone, texto, d.nome)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => marcarEnviado(d.chave)}
                          className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-white ${ehProximo ? 'bg-green-600' : 'bg-green-600/70'}`}
                        >
                          <MessageCircle size={16} /> Enviar
                        </a>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="p-4 border-t border-slate-100 flex gap-2">
              <button onClick={() => setEtapa('escrever')} className="flex-1 bg-slate-100 text-slate-700 py-3 rounded-lg font-medium text-sm">Voltar</button>
              <button onClick={onFechar} className="flex-1 bg-blue-700 text-white py-3 rounded-lg font-semibold text-sm">
                {proximo ? 'Fechar' : 'Pronto'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
