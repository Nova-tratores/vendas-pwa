-- ============================================================================
-- RODAR NO PROJETO citrhumdkfivdzbmayde (PORTAL — o mesmo banco do app de vendas).
-- Ligar o cliente que o vendedor cadastrou no app ao cliente que já compra (Omie) — 26/11/2026.
-- Idempotente: pode rodar de novo.
--
-- Cliente criado pelo app vira linha em portal_nt_clientes_PRINCIPAL com id_omie FALSO
-- (faixa 990000000–999999999). Na fila "Ligar ao Omie" do supervisor:
--   * vendas_juntar_propriedade(de, para): passa TUDO que aponta para o cadastro do app
--     (toda tabela do schema public com coluna propriedade_id: visitas, pessoas, máquinas,
--     negócios, missões, localização…) para o cadastro do Omie, completa no do Omie o que
--     faltava (dono, culturas, telefone, GPS) e apaga o do app. Tudo ou nada.
--   * vendas_nao_e_cliente_omie(id): anota que não é cliente do Omie (sai da fila).
-- Só supervisor ativo (supervisores.auth_uid = auth.uid()) pode chamar.
-- ============================================================================

create table if not exists vendas_vinculo_omie (
  propriedade_id  bigint primary key,        -- cadastro do app (id_omie falso)
  decisao         text not null check (decisao in ('ligado', 'nao_e')),
  omie_id         bigint,                     -- cadastro do Omie que ficou (decisao = ligado)
  resumo          jsonb,                      -- o que foi movido (tabela → linhas)
  por             text,
  em              timestamptz not null default now()
);
alter table vendas_vinculo_omie enable row level security;
drop policy if exists vendas_vinculo_omie_ler on vendas_vinculo_omie;
create policy vendas_vinculo_omie_ler on vendas_vinculo_omie for select to authenticated using (true);
revoke insert, update, delete on vendas_vinculo_omie from anon, authenticated;

create or replace function vendas_supervisor_nome()
returns text language sql stable security definer set search_path = public as $$
  select nome from supervisores where auth_uid = auth.uid() and coalesce(ativo, true) limit 1
$$;

create or replace function vendas_juntar_propriedade(p_de bigint, p_para bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sup  text := vendas_supervisor_nome();
  v_de   record;
  v_para record;
  v_tab  record;
  v_n    bigint;
  v_res  jsonb := '{}'::jsonb;
begin
  if v_sup is null then raise exception 'Só o supervisor pode ligar cadastros.'; end if;
  select * into v_de from "portal_nt_clientes_PRINCIPAL" where id = p_de;
  select * into v_para from "portal_nt_clientes_PRINCIPAL" where id = p_para;
  if v_de.id is null or v_para.id is null then raise exception 'Cadastro não encontrado.'; end if;
  if not (v_de.id_omie between 990000000 and 999999999) then raise exception 'O primeiro cadastro precisa ser um criado pelo app.'; end if;
  if v_para.id_omie between 990000000 and 999999999 then raise exception 'O segundo cadastro precisa ser um cliente do Omie.'; end if;

  -- tudo que aponta para o cadastro do app passa para o do Omie
  for v_tab in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'propriedade_id'
      and t.table_type = 'BASE TABLE' and c.table_name <> 'vendas_vinculo_omie'
  loop
    execute format('update %I set propriedade_id = $1 where propriedade_id = $2', v_tab.table_name) using p_para, p_de;
    get diagnostics v_n = row_count;
    if v_n > 0 then v_res := v_res || jsonb_build_object(v_tab.table_name, v_n); end if;
  end loop;

  -- completa no cadastro do Omie o que só o do app tinha
  update "portal_nt_clientes_PRINCIPAL" set
    cliente_dono_id = coalesce(cliente_dono_id, v_de.cliente_dono_id),
    culturas        = coalesce(culturas, v_de.culturas),
    telefone        = coalesce(nullif(telefone, ''), v_de.telefone),
    latitude        = coalesce(latitude, v_de.latitude),
    longitude       = coalesce(longitude, v_de.longitude)
  where id = p_para;

  delete from "portal_nt_clientes_PRINCIPAL" where id = p_de;

  insert into vendas_vinculo_omie (propriedade_id, decisao, omie_id, resumo, por)
  values (p_de, 'ligado', p_para, v_res, v_sup)
  on conflict (propriedade_id) do update set decisao = 'ligado', omie_id = excluded.omie_id, resumo = excluded.resumo, por = excluded.por, em = now();

  -- celulares dos vendedores recarregam o cadastro (o id antigo sumiu)
  update vendedores set force_resync_at = now() where coalesce(ativo, true);

  return v_res;
end;
$$;

create or replace function vendas_nao_e_cliente_omie(p_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_sup text := vendas_supervisor_nome();
begin
  if v_sup is null then raise exception 'Só o supervisor pode marcar.'; end if;
  insert into vendas_vinculo_omie (propriedade_id, decisao, por) values (p_id, 'nao_e', v_sup)
  on conflict (propriedade_id) do update set decisao = 'nao_e', omie_id = null, por = excluded.por, em = now();
end;
$$;

-- Desfazer o "não é cliente" (volta para a fila)
create or replace function vendas_vinculo_reabrir(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if vendas_supervisor_nome() is null then raise exception 'Só o supervisor.'; end if;
  delete from vendas_vinculo_omie where propriedade_id = p_id and decisao = 'nao_e';
end;
$$;

revoke all on function vendas_juntar_propriedade(bigint, bigint), vendas_nao_e_cliente_omie(bigint), vendas_vinculo_reabrir(bigint), vendas_supervisor_nome() from anon;
grant execute on function vendas_juntar_propriedade(bigint, bigint), vendas_nao_e_cliente_omie(bigint), vendas_vinculo_reabrir(bigint) to authenticated;

notify pgrst, 'reload schema';

-- Conferência:
--   select decisao, count(*) from vendas_vinculo_omie group by 1;
--   select count(*) from "portal_nt_clientes_PRINCIPAL" where id_omie between 990000000 and 999999999;
-- Rollback (não desfaz junções já feitas — o resumo de cada uma fica em vendas_vinculo_omie):
--   drop function vendas_juntar_propriedade(bigint, bigint); drop function vendas_nao_e_cliente_omie(bigint);
--   drop function vendas_vinculo_reabrir(bigint); drop function vendas_supervisor_nome(); drop table vendas_vinculo_omie;
