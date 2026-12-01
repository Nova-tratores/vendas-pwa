import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { construirAlertas, getMensagens, marcarLido } from '../lib/notificacoes'
import { buscarOpasCompartilhados, rotuloSetor } from '../lib/opas'
import Icone from '../components/Icone'
import AvisosCelular from '../components/AvisosCelular'

const URG_CLS = {
  alta: 'border-l-red-500',
  media: 'border-l-amber-400',
  baixa: 'border-l-slate-300',
}

export default function Notificacoes() {
  const navigate = useNavigate()
  const vendedor = JSON.parse(localStorage.getItem('vendedor') || '{}')
  const [alertas, setAlertas] = useState([])
  const [mensagens, setMensagens] = useState([])
  const [opas, setOpas] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    Promise.all([construirAlertas(), getMensagens(vendedor.id), buscarOpasCompartilhados()]).then(([a, m, o]) => {
      if (!alive) return
      setAlertas(a)
      setMensagens(m)
      setOpas(o)
      setLoading(false)
      marcarLido() // abriu a tela: zera o badge de mensagens
    })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="pb-4">
      <button onClick={() => navigate(-1)} className="text-blue-700 text-sm inline-block mb-2">← Voltar</button>
      <h2 className="text-xl font-bold mb-4">Notificações</h2>
      <AvisosCelular />

      {loading ? (
        <p className="text-sm text-slate-500 text-center py-8">Carregando...</p>
      ) : (
        <>
          {/* Opa do Portal que o líder do setor compartilhou com você */}
          {opas.length > 0 && (
            <>
              <h3 className="text-xs font-bold uppercase tracking-wider text-red-600 mb-2">Opa</h3>
              <div className="space-y-2 mb-6">
                {opas.map((o) => {
                  const fotos = (o.portal_opas_anexos || []).filter((a) => a.momento !== 'solucao' && !(a.tipo || '').startsWith('video'))
                  return (
                    <div key={o.id} className="bg-white rounded-xl shadow p-3 border-l-4 border-l-red-500">
                      <div className="flex items-start gap-2">
                        <span className="text-red-600 mt-0.5"><TriangleAlert size={18} aria-hidden="true" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold">{o.titulo}</p>
                          {o.descricao && <p className="text-sm text-slate-700 whitespace-pre-line">{o.descricao}</p>}
                          {fotos.length > 0 && (
                            <div className="flex gap-2 mt-2 overflow-x-auto">
                              {fotos.map((a) => (
                                <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                                  <img src={a.url} alt="" loading="lazy" className="w-16 h-16 rounded-lg object-cover" />
                                </a>
                              ))}
                            </div>
                          )}
                          <p className="text-xs text-slate-400 mt-1">
                            {rotuloSetor(o.setor)}{o.compartilhado_por_nome ? ` · compartilhado por ${o.compartilhado_por_nome}` : ''} · {new Date(o.created_at).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}

          {/* Mensagens do supervisor */}
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Mensagens</h3>
          {mensagens.length === 0 ? (
            <p className="text-sm text-slate-400 mb-5">Nenhuma mensagem.</p>
          ) : (
            <div className="space-y-2 mb-6">
              {mensagens.map((m) => (
                <div key={m.id} className="bg-white rounded-xl shadow p-3 border-l-4 border-l-blue-500">
                  {m.titulo && <p className="text-sm font-bold">{m.titulo}</p>}
                  <p className="text-sm text-slate-700 whitespace-pre-line">{m.corpo}</p>
                  {/* link interno do app (ex.: portal pedindo checklist do carro) */}
                  {typeof m.link === 'string' && m.link.startsWith('/') && (
                    <button
                      onClick={() => navigate(m.link)}
                      className="mt-2 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-medium"
                    >
                      Abrir
                    </button>
                  )}
                  <p className="text-xs text-slate-400 mt-1">
                    {m.vendedor_id == null ? 'Para todos' : 'Para você'} · {new Date(m.created_at).toLocaleString('pt-BR')}
                    {m.created_by ? ` · ${m.created_by}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Alertas automáticos */}
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Avisos</h3>
          {alertas.length === 0 ? (
            <div className="text-center py-8">
              <p className="mb-2 flex justify-center text-green-600"><CircleCheck size={40} aria-hidden="true" /></p>
              <p className="text-slate-400 text-sm">Tudo em dia, nenhum aviso.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {alertas.map((a, i) => (
                <button
                  key={i}
                  onClick={() => navigate(a.link || destinoAlerta(a.tipo))}
                  className={`w-full text-left bg-white rounded-xl shadow p-3 border-l-4 ${URG_CLS[a.urgencia] || URG_CLS.baixa} active:bg-slate-50`}
                >
                  <div className="flex items-start gap-2">
                    <span className="text-slate-500 mt-0.5"><Icone nome={a.icon} size={18} /></span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{a.titulo}</p>
                      <p className="text-xs text-slate-500">{a.detalhe}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function destinoAlerta(tipo) {
  if (tipo === 'negocio') return '/negocios'
  if (tipo === 'contato') return '/agenda'
  return '/visitas'
}
