// Placa só com letras/números, maiúscula: "VOYAGE-SEB9J47" e "SEB-9J47" → comparáveis.
const limpa = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Acha em SupaPlacas ([{ IdPlaca, NumPlaca }]) a linha da placa pedida (texto ou IdPlaca). */
export function acharPlaca(placas, pedida) {
  const alvo = limpa(pedida)
  if (!alvo) return null
  return placas.find((p) => String(p.IdPlaca) === String(pedida))
    || placas.find((p) => limpa(p.NumPlaca).endsWith(alvo))
    || null
}

/**
 * Carros do vendedor primeiro na lista da visita: os que ele mais usou nas próprias
 * visitas dos últimos `dias` (empate = o mais recente) + os vinculados a ele na Frota.
 * Devolve { meus: [NumPlaca...] na ordem, padrao: NumPlaca a pré-marcar | '' }.
 * `visitas` = [{ veiculo (NumPlaca), data_visita }]; `vinculadas` = placas da Frota.
 */
export function carrosDoVendedor(placas, visitas = [], vinculadas = [], hoje = new Date(), dias = 60) {
  const desde = hoje.getTime() - dias * 86400000
  const uso = new Map()
  for (const v of visitas) {
    const p = acharPlaca(placas, v.veiculo)
    const t = new Date(v.data_visita || 0).getTime()
    if (!p || !(t >= desde)) continue
    const u = uso.get(p.NumPlaca) || { n: 0, ultima: 0 }
    uso.set(p.NumPlaca, { n: u.n + 1, ultima: Math.max(u.ultima, t) })
  }
  const usadas = [...uso.entries()].sort((a, b) => (b[1].n - a[1].n) || (b[1].ultima - a[1].ultima)).map(([p]) => p)
  const frota = vinculadas.map((x) => acharPlaca(placas, x)?.NumPlaca).filter(Boolean)
  const meus = [...new Set([...usadas, ...frota])]
  return { meus, padrao: usadas[0] || frota[0] || '' }
}
