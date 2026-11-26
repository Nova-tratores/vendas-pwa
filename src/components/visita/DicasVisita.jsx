// "💡 Como deixar esta visita melhor?" — a IA lê a visita e aponta ao vendedor o
// que faltou ou ficou vago (lib/orientarVisita.js). Cada dica tem a pergunta para
// fazer/responder e o botão que leva ao campo. Não preenche nada.
import { Sparkles, Loader2, RotateCw, ArrowDown } from 'lucide-react'
import { CAMPO_INFO, irParaCampo } from '../../lib/orientarVisita'

export default function DicasVisita({ estado, onPedir, desatualizada }) {
  const { carregando, erro, orientacao } = estado
  return (
    <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-extrabold text-amber-900">💡 Como deixar esta visita melhor?</p>
        {(!orientacao || desatualizada) && (
          <button type="button" onClick={onPedir} disabled={carregando}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-bold min-h-[40px] disabled:opacity-60">
            {carregando ? <Loader2 size={14} className="animate-spin" /> : orientacao ? <RotateCw size={14} /> : <Sparkles size={14} />}
            {carregando ? 'Lendo a visita…' : orientacao ? 'Ver de novo' : 'Pedir dicas da IA'}
          </button>
        )}
      </div>
      {!orientacao && !carregando && !erro && (
        <p className="text-xs text-amber-900/80">A IA lê o que você escreveu e mostra o que dá para completar antes de registrar.</p>
      )}
      {erro && <p className="text-xs text-amber-900 bg-white border border-amber-200 rounded-lg px-2 py-1.5">{erro}</p>}
      {orientacao && (
        <>
          {orientacao.comentario && <p className="text-sm text-slate-800">{orientacao.comentario}</p>}
          {!orientacao.dicas.length && <p className="text-sm font-bold text-emerald-800">✅ Visita bem registrada. Pode registrar.</p>}
          {orientacao.dicas.map((d, i) => (
            <div key={i} className="bg-white rounded-lg border border-amber-100 px-3 py-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800">{CAMPO_INFO[d.campo]?.rotulo || 'Resumo'}</p>
              <p className="text-sm font-semibold leading-snug break-words">{d.dica}</p>
              {d.pergunta && <p className="text-xs text-slate-600 italic mt-0.5 break-words">Pergunte: “{d.pergunta}”</p>}
              <button type="button" onClick={() => irParaCampo(d.campo)}
                className="mt-1.5 inline-flex items-center gap-1 px-3 rounded-lg bg-amber-600 text-white text-xs font-bold min-h-[40px]">
                <ArrowDown size={14} /> Ir para {CAMPO_INFO[d.campo]?.destino || CAMPO_INFO[d.campo]?.rotulo?.toLowerCase() || 'o resumo'}
              </button>
            </div>
          ))}
          {desatualizada && <p className="text-[11px] text-amber-900/70">Você mudou a visita depois das dicas. Toque em “Ver de novo” para atualizar.</p>}
        </>
      )}
    </div>
  )
}
