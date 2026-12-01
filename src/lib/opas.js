// Opas do Portal que o líder do setor COMPARTILHOU com este vendedor
// (portal: sql/opa-compartilhar.sql → portal_opas.compartilhado_com = ids do login).
// Mesmo Supabase e mesmo login do portal. Só leitura: quem resolve é o líder, no portal.
import { supabase } from './sync'

const SETOR_ROTULO = { 'Pós Vendas': 'Pós-Vendas', tecnicos: 'Técnicos' }
export const rotuloSetor = (s) => (s ? SETOR_ROTULO[s] || s : '')

/** Opas ABERTOS compartilhados comigo, mais novos primeiro. Falhou/sem login → lista vazia. */
export async function buscarOpasCompartilhados() {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    const uid = session?.user?.id
    if (!uid) return []
    const { data, error } = await supabase
      .from('portal_opas')
      .select('id, titulo, descricao, setor, lider_nome, compartilhado_por_nome, created_at, portal_opas_anexos(id, url, tipo, momento)')
      .eq('status', 'aberto')
      .contains('compartilhado_com', [uid])
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) return []   // banco sem a coluna (sql/opa-compartilhar.sql) ou sem rede
    return data || []
  } catch {
    return []
  }
}
