// =============================================================================
// Aba "Simulador" do /consorcio — a planilha da administradora (oenes.xlsx)
// dentro do app (José, 02/12/2026). O vendedor escolhe o trator (crédito vem da
// tabela da administradora), o grupo e o lance; no fim gera o PDF e manda pelo "Compartilhar" do celular, que anexa o
// arquivo de verdade no WhatsApp (o wa.me só leva texto).
// Contas: lib/simuladorConsorcio.js · PDF: lib/simuladorPdf.js
// =============================================================================
import { Suspense, lazy, useMemo, useState } from 'react'
import { Download, FileText, Gavel, Loader2, Share2, Tractor, Users } from 'lucide-react'
import { EMBUTIDO_MAX, GRUPOS, PRAZO, TRATORES, creditoServe, simularConsorcio } from '../../lib/simuladorConsorcio'
import { gerarPdfSimulacao } from '../../lib/simuladorPdf'
import { Cartao, Conta, brl, num } from '../iv/ferramentas/kit'
import { Regua } from '../iv/ferramentas/campos'

// o visualizador traz o PDF.js (pesado): só carrega quando abrir
const PdfViewerModal = lazy(() => import('../PdfViewerModal'))

const primeiroNome = (n) => {
  const p = String(n || '').trim().split(/\s+/)[0] || ''
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()
}
const faixa = (g) => (g.min == null ? 'qualquer crédito' : `de ${brl(g.min)} a ${brl(g.max)}`)

function baixar(arquivo) {
  const url = URL.createObjectURL(arquivo)
  const a = document.createElement('a')
  a.href = url
  a.download = arquivo.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export default function SimuladorPlanilha({ vendedor }) {
  const [cliente, setCliente] = useState('')
  const [codigo, setCodigo] = useState(TRATORES[0].codigo)
  const trator = TRATORES.find((t) => t.codigo === codigo)
  const [grupoNum, setGrupoNum] = useState(trator.grupos[0])
  const escolherTrator = (t) => {
    setCodigo(t.codigo)
    if (!t.grupos.includes(grupoNum)) setGrupoNum(t.grupos[0])
  }
  const credito = trator.credito
  const [embutido, setEmbutido] = useState(0)
  const [proprio, setProprio] = useState(0)
  const [gerando, setGerando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [previa, setPrevia] = useState(null) // blob: URL do PDF aberto na tela

  const grupo = GRUPOS.find((g) => g.numero === grupoNum)
  const serve = creditoServe(grupo, credito)
  const r = useMemo(() => simularConsorcio({ credito, embutido: embutido / 100, proprio: proprio / 100 }), [credito, embutido, proprio])
  const temLance = r.lancePct > 0

  async function gerar(modo) {
    setAviso('')
    if (!serve) { setAviso(`O grupo ${grupo.numero} só aceita crédito ${faixa(grupo)}.`); return }
    setGerando(true)
    try {
      const arquivo = await gerarPdfSimulacao({ cliente: cliente.trim(), grupo, r, vendedor, modelo: trator })
      if (modo === 'ver') { setPrevia(URL.createObjectURL(arquivo)); return }
      if (modo === 'baixar') { baixar(arquivo); return }
      const texto = `${cliente.trim() ? `Olá, ${primeiroNome(cliente)}! ` : ''}Segue a simulação do Consórcio Nacional Mahindra (grupo ${grupo.numero}).${vendedor?.nome ? `\n${vendedor.nome} · Nova Tratores` : ''}`
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo], text: texto, title: 'Simulação de consórcio' })
          return
        } catch (e) {
          if (e?.name === 'AbortError') return // vendedor fechou a tela de compartilhar
        }
      }
      baixar(arquivo)
      setAviso('Este aparelho não deixa compartilhar arquivo direto. O PDF foi baixado: anexe ele na conversa do cliente no WhatsApp.')
    } catch (e) {
      setAviso(`Não consegui gerar o PDF (${e?.message || e}).`)
    } finally {
      setGerando(false)
    }
  }

  return (
    <div className="grid gap-3">
      <Cartao titulo="Cliente" icone={Users}>
        <label className="block text-[12.5px] font-semibold text-slate-600 mb-1">Nome do cliente (sai no PDF)</label>
        <input value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nome do produtor"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-red-500/40" />
      </Cartao>

      <Cartao titulo="Trator" icone={Tractor}>
        <div className="grid gap-2">
          {TRATORES.map((t) => {
            const ativo = t.codigo === codigo
            return (
              <button key={t.codigo} type="button" onClick={() => escolherTrator(t)}
                className={`text-left rounded-xl border px-3 py-2.5 transition ${ativo ? 'border-red-600 bg-red-50 ring-1 ring-red-600' : 'border-slate-200 bg-white'}`}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-bold text-[14px] text-slate-900 leading-snug">{t.nome.replace(/^Mahindra /, '')}</span>
                  <span className="font-black text-[14px] text-slate-900 tabular-nums shrink-0">{brl(t.credito)}</span>
                </span>
                <span className="block text-[11.5px] text-slate-500 mt-0.5">{t.codigo} · grupo {t.grupos.join(' ou ')}</span>
              </button>
            )
          })}
        </div>
      </Cartao>

      {trator.grupos.length > 1 && (
        <Cartao titulo="Grupo" icone={Users}>
          <p className="text-[12.5px] text-slate-500 mb-2">Este trator está em {trator.grupos.length} grupos. Escolha um:</p>
          <div className="grid gap-2">
            {GRUPOS.filter((g) => trator.grupos.includes(g.numero)).map((g) => {
              const ativo = g.numero === grupoNum
              return (
                <button key={g.numero} type="button" onClick={() => setGrupoNum(g.numero)}
                  className={`text-left rounded-xl border px-3 py-2.5 transition ${ativo ? 'border-red-600 bg-red-50 ring-1 ring-red-600' : 'border-slate-200 bg-white'}`}>
                  <span className="font-black text-[15px] text-slate-900">Grupo {g.numero}</span>
                  <span className="block text-[12px] text-slate-600 leading-snug mt-0.5">{g.regras.join(' · ')}</span>
                </button>
              )
            })}
          </div>
        </Cartao>
      )}
      {trator.grupos.length === 1 && (
        <p className="text-[12.5px] text-slate-600 bg-white border border-slate-200 rounded-xl px-3 py-2">
          <b>Grupo {grupo.numero}:</b> {grupo.regras.join(' · ')}
        </p>
      )}

      <Cartao titulo="Lance" icone={Gavel}>
        <div className="grid gap-4">
          <Regua rotulo="Lance embutido (sai da própria carta)" valor={embutido} onMuda={setEmbutido} min={0} max={EMBUTIDO_MAX * 100} passo={1}
            formato={(v) => `${v}%`} extra={embutido > 0 ? brl(r.valorEmbutido) : null} />
          <Regua rotulo="Recurso próprio (dinheiro do cliente)" valor={proprio} onMuda={setProprio} min={0} max={80} passo={1}
            formato={(v) => `${v}%`} extra={proprio > 0 ? brl(r.valorProprio) : null} />
          {temLance && (
            <p className="text-[12.5px] text-slate-600 leading-snug">
              Lance total de <b>{num(r.lancePct * 100)}%</b> ({brl(r.lanceTotal)}). Com o embutido, o cliente recebe <b>{brl(r.liberado)}</b> para comprar.
            </p>
          )}
        </div>
      </Cartao>

      <section className="ivf-entra rounded-3xl p-4 text-white shadow-[0_12px_30px_rgba(153,27,27,.35)]" style={{ background: 'linear-gradient(135deg, #DC2626, #7F1D1D)' }}>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-80">Parcela com seguro · grupo {grupo.numero}</p>
        <p className="text-[34px] font-black leading-none mt-1 tabular-nums"><Conta valor={r.parcela} formato={(v) => brl(v, 2)} /></p>
        <p className="text-[12.5px] opacity-85 mt-1">{PRAZO} meses · sem juros, só taxa de administração</p>
        <div className="grid grid-cols-3 gap-2 mt-4 text-center">
          {[['Diário', r.diario], ['Mensal', r.parcela], ['Anual', r.anual]].map(([rot, v]) => (
            <div key={rot} className="rounded-2xl px-2 py-2 border border-white/15" style={{ background: 'rgba(255,255,255,0.1)' }}>
              <div className="text-[10.5px] font-bold uppercase tracking-wide opacity-80">{rot}</div>
              <div className="text-[14px] font-black tabular-nums">{brl(v, 2)}</div>
            </div>
          ))}
        </div>
        {temLance && (
          <p className="text-[13px] mt-3 bg-black/20 rounded-xl px-3 py-2">
            Depois da contemplação: <b>{r.parcelasRestantes} parcelas</b> de aprox. <b>{brl(r.parcelaPos, 2)}</b>
          </p>
        )}
      </section>

      {aviso && <p className="text-[13px] bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3 py-2">{aviso}</p>}

      <button type="button" disabled={gerando || !serve} onClick={() => gerar('enviar')}
        className="inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 font-bold text-[15px] bg-green-600 text-white active:bg-green-700 disabled:opacity-50">
        {gerando ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />}
        {gerando ? 'Gerando PDF…' : 'Gerar PDF e mandar no WhatsApp'}
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={gerando || !serve} onClick={() => gerar('ver')}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-bold text-[13.5px] bg-white border border-slate-300 text-slate-800 disabled:opacity-50">
          <FileText size={16} /> Ver o PDF antes
        </button>
        <button type="button" disabled={gerando || !serve}
          onClick={() => gerar('baixar')}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-bold text-[13.5px] bg-white border border-slate-300 text-slate-800 disabled:opacity-50">
          <Download size={16} /> Baixar PDF
        </button>
      </div>
      <p className="text-[11.5px] text-slate-400 text-center">Contas iguais à planilha da administradora. Simulação sem garantia de contemplação.</p>
      {previa && (
        <Suspense fallback={null}>
          <PdfViewerModal url={previa} titulo={`Simulação · grupo ${grupo.numero}`}
            onFechar={() => { URL.revokeObjectURL(previa); setPrevia(null) }} />
        </Suspense>
      )}
    </div>
  )
}
