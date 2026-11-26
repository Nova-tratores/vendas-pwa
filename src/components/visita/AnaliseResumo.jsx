// "O que encontrei no seu resumo" — caixa abaixo do resumo da visita com o que
// o texto cita e ainda não foi registrado (regras em lib/analiseResumo.js e, com
// o botão "Ler com IA", a leitura do Claude pelo portal — lib/analiseIA.js).
// Nada é criado sozinho: cada linha tem o seu botão, e o ✕ dispensa.
import { X, Sparkles, Loader2 } from 'lucide-react'

const ICONE = { pessoa_nova: '👤', pessoa_marcar: '👤', cultura: '🌱', negocio: '🚜', retorno: '📅', passo: '📝', aviso: '⚠️' }
const dataBR = (iso) => iso.split('-').reverse().join('/')

export default function AnaliseResumo({ sugestoes, onAcao, onIgnorar, ia }) {
  if (!sugestoes?.length && !ia) return null
  return (
    <div className="mt-2 bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-extrabold text-indigo-900">🔎 O que encontrei no seu resumo</p>
        {ia && !ia.lida && (
          <button type="button" onClick={ia.onLer} disabled={ia.carregando}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 rounded-lg bg-white border border-indigo-300 text-indigo-800 text-xs font-bold min-h-[40px] disabled:opacity-60">
            {ia.carregando ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {ia.carregando ? 'Lendo…' : 'Ler com IA'}
          </button>
        )}
      </div>
      {ia?.erro && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5">{ia.erro}</p>}
      {!sugestoes?.length && (
        <p className="text-xs text-slate-500">{ia?.lida ? 'A IA leu o resumo e não achou nada novo para registrar.' : 'Nada pendente pelas regras. A IA pode ler o texto com mais atenção.'}</p>
      )}
      {sugestoes.map((s) => (
        <div key={s.chave} className="bg-white rounded-lg border border-indigo-100 px-3 py-2 flex items-start gap-2">
          <span className="text-base leading-6 shrink-0">{ICONE[s.tipo] || '•'}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight break-words">
              {s.titulo}
              {s.ia && <span className="ml-1.5 align-middle inline-flex items-center gap-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold px-1 py-px"><Sparkles size={9} />IA</span>}
            </p>
            <p className="text-xs text-slate-500 break-words">{s.detalhe}</p>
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
