// Cartão "Avisos no celular": liga/desliga o push deste aparelho (lib/pushCelular.js).
import { useEffect, useState } from 'react'
import { BellRing, BellOff, Loader2 } from 'lucide-react'
import { desligarPush, ehIphoneSemInstalar, estadoPush, ligarPush } from '../lib/pushCelular'

export default function AvisosCelular() {
  const [estado, setEstado] = useState('carregando')
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => { estadoPush().then(setEstado).catch(() => setEstado('sem_suporte')) }, [])

  async function alternar() {
    setOcupado(true); setMsg('')
    try {
      if (estado === 'ligado') { await desligarPush(); setEstado('desligado'); setMsg('Avisos desligados neste celular.') }
      else { await ligarPush(); setEstado('ligado'); setMsg('Pronto! Mandamos um aviso de teste.') }
    } catch (e) {
      setMsg(e.message || 'Não deu certo agora.')
      setEstado(await estadoPush().catch(() => 'desligado'))
    } finally { setOcupado(false) }
  }

  if (estado === 'carregando') return null
  const iphone = ehIphoneSemInstalar()
  const ligado = estado === 'ligado'

  return (
    <div className={`rounded-xl border p-3 mb-4 ${ligado ? 'bg-emerald-50 border-emerald-200' : 'bg-blue-50 border-blue-200'}`}>
      <div className="flex items-start gap-3">
        <span className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${ligado ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
          {ligado ? <BellRing size={20} /> : <BellOff size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{ligado ? 'Avisos ligados neste celular' : 'Receber avisos com o app fechado'}</p>
          <p className="text-xs text-slate-600">07:30 retornos do dia · 17:30 visitas sem próximo contato · mensagens do supervisor na hora.</p>
          {estado === 'negado' && <p className="text-xs text-amber-800 mt-1">As notificações estão bloqueadas. Libere nas configurações do celular (Notificações do navegador/app) e volte aqui.</p>}
          {estado === 'sem_suporte' && <p className="text-xs text-amber-800 mt-1">{iphone ? 'No iPhone, primeiro instale o app: Compartilhar → "Adicionar à Tela de Início", e abra por lá.' : 'Este navegador não recebe avisos. Use o Chrome no Android.'}</p>}
          {msg && <p className="text-xs text-slate-700 mt-1">{msg}</p>}
        </div>
      </div>
      {(estado === 'ligado' || estado === 'desligado') && (
        <button type="button" onClick={alternar} disabled={ocupado}
          className={`mt-2 w-full min-h-[44px] rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 ${ligado ? 'bg-white border border-emerald-300 text-emerald-800' : 'bg-blue-700 text-white'}`}>
          {ocupado && <Loader2 size={16} className="animate-spin" />}
          {ligado ? 'Desligar neste celular' : 'Ligar avisos'}
        </button>
      )}
    </div>
  )
}
