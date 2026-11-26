import { useState, useRef, useEffect } from 'react'
import { Mic } from 'lucide-react'
import { juntarTrechos, textoDaSessao } from '../lib/falaTexto'

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

/**
 * 26/11/2026: o "gago" continuava no Android (ex.: "most mostrei mostrei os mostrei os tra"):
 * o Chrome manda a fala CRESCENDO como trechos separados. Agora lib/falaTexto.js junta
 * os trechos entendendo isso, e a mesma junção cuida da emenda entre sessões — por isso
 * a gravação volta a recomeçar sozinha quando o celular encerra por silêncio (até o
 * vendedor apertar parar). Texto antigo abaixo, para a história.
 *
 * Por que essa estrategia (continuous=true, sem restart automatico):
 *
 * O bug "gago" (texto duplicado) acontecia porque usavamos continuous=false
 * + restart em onend. Quando a sessao terminava (silencio + timeout natural),
 * abriamos nova sessao -- e alguns navegadores re-emitem o final da sessao
 * anterior como contexto inicial da nova, gerando duplicacao.
 *
 * Com continuous=true a sessao mantem o event.results completo ao longo de
 * toda a gravacao. event.results e SEMPRE o estado total - reconstruimos o
 * texto da sessao a partir dele em cada onresult, sem precisar acumular nada
 * nos. Zero risco de duplicacao.
 *
 * Tradeoff: em alguns mobiles a sessao pode encerrar sozinha apos longo
 * silencio. O usuario apenas aperta o microfone de novo. Preferivel a duplicacao.
 */
export default function AudioTextInput({ value, onChange, placeholder, rows = 3 }) {
  const [gravando, setGravando] = useState(false)
  const [suportaAudio, setSupportaAudio] = useState(false)

  const recognitionRef = useRef(null)
  const baseValueRef = useRef('')   // texto que ja estava antes de iniciar
  const querGravarRef = useRef(false) // vendedor ainda nao apertou parar
  const reinicios = useRef(0)
  const valorRef = useRef(value || '')
  valorRef.current = value || ''

  useEffect(() => {
    setSupportaAudio(!!SpeechRecognition)
    return () => {
      // Limpa sessao orfa se o componente desmontar durante gravacao
      querGravarRef.current = false
      if (recognitionRef.current) {
        try { recognitionRef.current.stop() } catch { /* ignora */ }
        recognitionRef.current = null
      }
    }
  }, [])

  function iniciarGravacao(continuacao = false) {
    if (!SpeechRecognition) return
    if (recognitionRef.current) return  // ja gravando
    if (!continuacao) { querGravarRef.current = true; reinicios.current = 0 }

    baseValueRef.current = valorRef.current

    const rec = new SpeechRecognition()
    rec.lang = 'pt-BR'
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1

    rec.onresult = (event) => {
      // event.results e cumulativo: reconstroi o texto inteiro da sessao, juntando
      // os trechos que crescem/repetem (lib/falaTexto.js). A emenda com o texto que
      // ja estava passa pela mesma juncao (o Android as vezes repete o fim ao recomecar).
      const sess = textoDaSessao(event.results)
      const base = baseValueRef.current.trim()
      onChange(sess ? juntarTrechos([base, sess]) : base)
    }

    rec.onerror = (event) => {
      // no-speech e aborted sao normais; outros logamos
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        console.warn('[Speech]', event.error)
      }
      // Permissao negada / sem microfone: para de vez
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed' || event.error === 'audio-capture') querGravarRef.current = false
      recognitionRef.current = null
      if (!querGravarRef.current) setGravando(false)
    }

    rec.onend = () => {
      // Sessao terminou (por stop manual, ou pelo browser apos silencio em mobile).
      // NAO reiniciamos automaticamente -- vendedor aperta de novo se quiser continuar.
      // Isso elimina a duplicacao causada por restart em loop.
      recognitionRef.current = null
      // Celular encerrou sozinho (silencio): recomeca enquanto o vendedor nao apertar parar
      if (querGravarRef.current && reinicios.current < 20) {
        reinicios.current++
        setTimeout(() => { if (querGravarRef.current) iniciarGravacao(true) }, 250)
        return
      }
      querGravarRef.current = false
      setGravando(false)
    }

    recognitionRef.current = rec
    try {
      rec.start()
      setGravando(true)
    } catch (e) {
      console.warn('[Speech] start error', e)
      recognitionRef.current = null
      querGravarRef.current = false
      setGravando(false)
    }
  }

  function pararGravacao() {
    querGravarRef.current = false
    setGravando(false)
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignora */ }
      // onend vai disparar e setar setGravando(false)
    }
  }

  function toggleGravacao() {
    if (recognitionRef.current || querGravarRef.current) pararGravacao()
    else iniciarGravacao()
  }

  function limparCampo() {
    if (recognitionRef.current) pararGravacao()
    baseValueRef.current = ''
    onChange('')
  }

  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full border border-slate-300 rounded-lg px-3 py-2 pr-[6.5rem] text-sm"
      />
      {value && (
        <button
          type="button"
          onClick={limparCampo}
          className="absolute right-[3.25rem] top-2 w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 text-slate-500 active:bg-slate-200"
          title="Limpar campo"
        >
          ✕
        </button>
      )}
      {suportaAudio && (
        <button
          type="button"
          onClick={toggleGravacao}
          className={`absolute right-2 top-2 w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
            gravando
              ? 'bg-red-500 text-white animate-pulse'
              : 'bg-slate-100 text-slate-500 active:bg-slate-200'
          }`}
          title={gravando ? 'Parar gravação' : 'Gravar áudio'}
        >
          {gravando ? '■' : <Mic size={18} />}
        </button>
      )}
    </div>
  )
}
