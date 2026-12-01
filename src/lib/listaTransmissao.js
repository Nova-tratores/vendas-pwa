// Lista de transmissão do vendedor: a mesma mensagem para vários clientes das
// visitas, enviada UM POR VEZ pelo wa.me (o WhatsApp não aceita vários de uma vez).
import { foneWhats, nomeBonito } from './whatsVendedor'

// Um destinatário por cliente (propriedade). Telefone: pessoa atendida
// primeiro, depois o dono, depois o da propriedade. O mesmo número entra uma vez só.
// `visitas` já vem da mais nova para a mais antiga; `buscar(store, id)` lê do aparelho.
export async function montarDestinatarios(visitas, buscar) {
  const lista = []
  const props = new Set()
  const fones = new Set()
  for (const v of visitas) {
    if (v.propriedade_id == null || props.has(v.propriedade_id)) continue
    props.add(v.propriedade_id)
    const p = await buscar('propriedades', v.propriedade_id)
    if (!p) continue
    const c = p.cliente_dono_id ? await buscar('clientes', p.cliente_dono_id) : null
    const pessoas = (await Promise.all((v.pessoa_ids || []).map((id) => buscar('pessoas', id)))).filter(Boolean)
    const candidatos = [
      ...pessoas.map((pe) => ({ nome: pe.nome, tel: pe.telefone })),
      c && { nome: c.nome, tel: c.telefone },
      { nome: p.razao_social || p.nome, tel: p.telefone },
    ].filter(Boolean)
    const achado = candidatos.find((x) => foneWhats(x.tel) && !fones.has(foneWhats(x.tel)))
    if (!achado) continue
    const fone = foneWhats(achado.tel)
    fones.add(fone)
    lista.push({
      chave: String(v.propriedade_id),
      nome: String(achado.nome || c?.nome || p.razao_social || p.nome || '').trim(),
      propriedade: p.nome || '',
      cidade: p.cidade || '',
      fone,
      ultimaVisita: v.data_visita,
    })
  }
  return lista
}

// {nome} vira o primeiro nome do cliente ("Erdeval"). Sem nome, some sem deixar ", ,".
export function personalizar(texto, nome) {
  const primeiro = nomeBonito(String(nome || '').trim().split(/\s+/)[0])
  const t = String(texto || '')
  if (primeiro) return t.replace(/\{nome\}/gi, primeiro).trim()
  return t.replace(/,?[ \t]*\{nome\}/gi, '').replace(/ {2,}/g, ' ').trim()
}

export function linkTransmissao(fone, texto, nome) {
  return `https://wa.me/${fone}?text=${encodeURIComponent(personalizar(texto, nome))}`
}
