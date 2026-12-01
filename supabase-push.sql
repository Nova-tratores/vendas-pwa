-- ============================================================================
-- RODAR NO PROJETO citrhumdkfivdzbmayde (PORTAL — o mesmo banco do app de vendas).
-- Avisos do app de vendas no celular com o app FECHADO (web push) — 26/11/2026.
-- Idempotente: pode rodar de novo.
--   * vendas_push_inscricoes: aparelhos de cada vendedor (o app grava pelo portal)
--   * vendas_push_enviados: cada aviso sai uma vez só (chave)
--   * gatilho: mensagem nova do supervisor (mensagens_vendedor) → push na hora
--   * agendador: 07:30 retornos do dia · 17:30 visitas de hoje sem próximo contato (seg–sáb)
-- ============================================================================

create table if not exists vendas_push_inscricoes (
  endpoint        text primary key,
  vendedor_id     bigint not null,
  inscricao       jsonb not null,           -- { endpoint, keys: { p256dh, auth } }
  user_agent      text,
  falhas          integer not null default 0,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  ultimo_envio_em timestamptz
);
create index if not exists vendas_push_inscricoes_vend_idx on vendas_push_inscricoes (vendedor_id);
comment on table vendas_push_inscricoes is 'Celulares dos vendedores que recebem avisos do app de vendas com o app fechado (web push). Escrita só pelo portal (/api/crm-vendas/push).';

create table if not exists vendas_push_enviados (
  chave      text primary key,              -- manha:<vend>:<dia> | tarde:<vend>:<dia> | msg:<id>
  enviado_em timestamptz not null default now()
);

alter table vendas_push_inscricoes enable row level security;
alter table vendas_push_enviados   enable row level security;
revoke all on vendas_push_inscricoes, vendas_push_enviados from anon, authenticated;

-- Mensagem do supervisor → push (pg_net é assíncrono: não atrasa nem derruba o insert)
create extension if not exists pg_net;

create or replace function vendas_mensagem_push()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform net.http_post(
    url := 'https://portal.novatratores.com/api/crm-vendas/push/mensagem',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 10000
  );
  return new;
exception when others then
  return new; -- push nunca impede a mensagem de ser gravada
end;
$$;

drop trigger if exists vendas_mensagem_push on mensagens_vendedor;
create trigger vendas_mensagem_push
  after insert on mensagens_vendedor
  for each row execute function vendas_mensagem_push();

-- Agendador do portal (tarefa vendas-push-avisos em src/lib/agendador/tarefas.ts)
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, intervalo_min, janela_inicio, janela_fim, dias_semana, parametros, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('vendas-push-manha', 'vendas-push-avisos', 'App de vendas: retornos do dia (celular)', 'Comercial',
   'Avisa no celular de cada vendedor os retornos combinados para hoje e os atrasados (últimos 30 dias).',
   'diario', '07:30', null, null, null, '{1,2,3,4,5,6}', '{"momento":"manha"}', 'rapido', false, null, 5, true),
  ('vendas-push-tarde', 'vendas-push-avisos', 'App de vendas: visitas sem próximo contato (celular)', 'Comercial',
   'Às 17:30 avisa no celular do vendedor as visitas de hoje sem data de retorno nem motivo do "sem retorno".',
   'diario', '17:30', null, null, null, '{1,2,3,4,5,6}', '{"momento":"tarde"}', 'rapido', false, null, 5, true)
on conflict (chave) do nothing;

-- Limpeza: 60 dias de "já enviado"
delete from vendas_push_enviados where enviado_em < now() - interval '60 days';

notify pgrst, 'reload schema';

-- Conferência:
--   select vendedor_id, count(*), max(ultimo_envio_em) from vendas_push_inscricoes group by 1;
--   select * from vendas_push_enviados order by enviado_em desc limit 20;
-- Rollback:
--   drop trigger if exists vendas_mensagem_push on mensagens_vendedor; drop function if exists vendas_mensagem_push();
--   delete from agendamentos where chave in ('vendas-push-manha','vendas-push-tarde');
--   drop table vendas_push_enviados; drop table vendas_push_inscricoes;
