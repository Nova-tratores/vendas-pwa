// "O que encontrei no seu resumo" — caixa abaixo do resumo da visita com o que
// o texto cita e ainda não foi registrado (regras em lib/analiseResumo.js).
// Nada é criado sozinho: cada linha tem o seu botão, e o ✕ dispensa.
import { X } from 'lucide-react'

const ICONE = { pessoa_nova: '👤', pessoa_marcar: '👤', cultura: '🌱', negocio: '🚜', retorno: '📅', passo: '📝', aviso: '⚠️' }
const dataBR = (iso) => iso.split('-').reverse().join('/')

export default function AnaliseResumo({ sugestoes, onAcao, onIgnorar }) {
  if (!sugestoes?.length) return null
  return (
    <div className="mt-2 bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-2">
      <p className="text-xs font-extrabold text-indigo-900">🔎 O que encontrei no seu resumo</p>
      {sugestoes.map((s) => (
        <div key={s.chave} className="bg-white rounded-lg border border-indigo-100 px-3 py-2 flex items-start gap-2">
          <span className="text-base leading-6 shrink-0">{ICONE[s.tipo] || '•'}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight break-words">{s.titulo}</p>
            <p className="text-xs text-slate-500">{s.detalhe}</p>
            <div className="flex flex-wrap gap-2 mt-1.5">
              {s.botao && (
                <button type="button" onClick={() => onAcao(s)}
                  className="px-3 rounded-lg bg-indigo-700 text-white text-xs font-bold min-h-[40px]">{s.botao}</button>
              )}
              {s.tipo === 'retorno' && (s.alternativas || []).map((a) => (
                <button key={a.data} type="button" onClick={() => onAcao({ ...s, data: a.data })}
                  className="px-3 rounded-lg border border-indigo-300 text-indigo-800 text-xs font-bold min-h-[40px]">ou {dataBR(a.data)}</button>
              ))}
            </div>
          </div>
          <button type="button" onClick={() => onIgnorar(s.chave)} aria-label="Dispensar"
            className="shrink-0 w-10 h-10 -mr-2 -mt-1 flex items-center justify-center text-slate-400"><X size={16} /></button>
        </div>
      ))}
    </div>
  )
}
