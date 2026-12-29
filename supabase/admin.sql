-- Soluções A & B · Área do administrador
-- Rode este arquivo inteiro uma vez em: Supabase › SQL Editor › New query › Run (depois do esquema.sql).
-- Pode rodar de novo sem perder dados.
--
-- Segurança: as tabelas abaixo não são acessíveis pelo site. Tudo passa por funções que conferem,
-- dentro do banco, se quem chamou está na tabela "admins". Cada ação do administrador fica registrada.

-- ---------- Tabelas ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

create table if not exists public.assinaturas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plano text not null default 'Grátis (teste)',
  valor numeric(10,2),
  vence_em date,
  telefone text,
  observacoes text,
  cancelado boolean not null default false,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.pagamentos (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  valor numeric(10,2) not null check (valor >= 0),
  pago_em date not null default current_date,
  forma text,
  referencia text,
  criado_em timestamptz not null default now(),
  criado_por uuid
);
create index if not exists pagamentos_user_idx on public.pagamentos (user_id, pago_em desc);

-- Versões anteriores dos dados de cada negócio (uma a cada 3 horas de uso, no máximo 15 por conta)
create table if not exists public.negocios_historico (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  dados jsonb not null,
  versao_de timestamptz,
  guardado_em timestamptz not null default now(),
  motivo text not null default 'automatico'
);
create index if not exists negocios_historico_user_idx on public.negocios_historico (user_id, guardado_em desc);

-- Registro das ações do administrador (sem chave estrangeira: continua depois que o cliente é apagado)
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid,
  cliente_id uuid,
  acao text not null,
  detalhe jsonb,
  em timestamptz not null default now()
);
create index if not exists admin_log_cliente_idx on public.admin_log (cliente_id, em desc);

alter table public.admins enable row level security;
alter table public.assinaturas enable row level security;
alter table public.pagamentos enable row level security;
alter table public.negocios_historico enable row level security;
alter table public.admin_log enable row level security;
revoke all on public.admins, public.assinaturas, public.pagamentos, public.negocios_historico, public.admin_log from anon, authenticated;

-- ---------- Versões automáticas ----------
create or replace function public.guardar_versao()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.negocios_historico h
    where h.user_id = old.user_id and h.guardado_em > now() - interval '3 hours'
  ) then
    insert into public.negocios_historico (user_id, dados, versao_de) values (old.user_id, old.dados, old.atualizado_em);
    delete from public.negocios_historico
    where user_id = old.user_id
      and id not in (select id from public.negocios_historico where user_id = old.user_id order by guardado_em desc limit 15);
  end if;
  return new;
end; $$;
revoke all on function public.guardar_versao() from public, anon, authenticated;

drop trigger if exists negocios_versao on public.negocios;
create trigger negocios_versao before update on public.negocios
  for each row when (old.dados is distinct from new.dados) execute function public.guardar_versao();

-- ---------- Conferência de administrador ----------
create or replace function public.eh_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create or replace function public.admin_exigir()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.eh_admin() then
    raise exception 'acesso restrito ao administrador' using errcode = '42501';
  end if;
end; $$;

create or replace function public.admin_registrar(p_cliente uuid, p_acao text, p_detalhe jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  insert into public.admin_log (admin_id, cliente_id, acao, detalhe) values (auth.uid(), p_cliente, left(p_acao, 60), p_detalhe);
end; $$;

-- ---------- Leitura ----------
create or replace function public.admin_clientes()
returns table (
  user_id uuid, email text, criado_em timestamptz, ultimo_login timestamptz, confirmado boolean, bloqueado boolean,
  negocio text, segmento text, fichas int, insumos int, compras int, salvo_em timestamptz, tamanho_kb int,
  plano text, valor numeric, vence_em date, telefone text, observacoes text, cancelado boolean,
  ultimo_pagamento date, administrador boolean
) language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  return query
  select
    u.id, u.email::text, u.created_at, u.last_sign_in_at,
    u.email_confirmed_at is not null,
    coalesce(u.banned_until > now(), false),
    n.dados -> 'cfg' ->> 'negocio',
    n.dados -> 'cfg' ->> 'segmento',
    case when jsonb_typeof(n.dados -> 'fichas') = 'array' then jsonb_array_length(n.dados -> 'fichas') else 0 end,
    case when jsonb_typeof(n.dados -> 'insumos') = 'array' then jsonb_array_length(n.dados -> 'insumos') else 0 end,
    case when jsonb_typeof(n.dados -> 'compras') = 'array' then jsonb_array_length(n.dados -> 'compras') else 0 end,
    n.atualizado_em,
    coalesce(pg_column_size(n.dados) / 1024, 0)::int,
    coalesce(a.plano, 'Grátis (teste)'),
    a.valor::numeric, a.vence_em, a.telefone, a.observacoes, coalesce(a.cancelado, false),
    (select max(p.pago_em) from public.pagamentos p where p.user_id = u.id),
    exists (select 1 from public.admins ad where ad.user_id = u.id)
  from auth.users u
  left join public.negocios n on n.user_id = u.id
  left join public.assinaturas a on a.user_id = u.id
  order by u.created_at desc;
end; $$;

create or replace function public.admin_recebido(p_inicio date, p_fim date)
returns table (total numeric, quantidade int) language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  return query select coalesce(sum(valor), 0)::numeric, count(*)::int from public.pagamentos where pago_em between p_inicio and p_fim;
end; $$;

create or replace function public.admin_pagamentos(p_cliente uuid)
returns table (id bigint, valor numeric, pago_em date, forma text, referencia text, criado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  return query select p.id, p.valor::numeric, p.pago_em, p.forma, p.referencia, p.criado_em
    from public.pagamentos p where p.user_id = p_cliente order by p.pago_em desc, p.id desc;
end; $$;

-- Abre o conteúdo das fichas de um cliente (fica registrado)
create or replace function public.admin_dados(p_cliente uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d jsonb;
begin
  perform public.admin_exigir();
  select dados into d from public.negocios where user_id = p_cliente;
  insert into public.admin_log (admin_id, cliente_id, acao) values (auth.uid(), p_cliente, 'abriu os dados');
  return d;
end; $$;

create or replace function public.admin_versoes(p_cliente uuid)
returns table (id bigint, versao_de timestamptz, guardado_em timestamptz, motivo text, fichas int, tamanho_kb int)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  return query select h.id, h.versao_de, h.guardado_em, h.motivo,
      case when jsonb_typeof(h.dados -> 'fichas') = 'array' then jsonb_array_length(h.dados -> 'fichas') else 0 end,
      (pg_column_size(h.dados) / 1024)::int
    from public.negocios_historico h where h.user_id = p_cliente order by h.guardado_em desc;
end; $$;

create or replace function public.admin_historico(p_cliente uuid)
returns table (em timestamptz, acao text, detalhe jsonb, admin_email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  return query select l.em, l.acao, l.detalhe, u.email::text
    from public.admin_log l left join auth.users u on u.id = l.admin_id
    where l.cliente_id = p_cliente order by l.em desc limit 100;
end; $$;

-- ---------- Cobrança (registrada à mão pelo administrador) ----------
create or replace function public.admin_salvar_assinatura(
  p_cliente uuid, p_plano text, p_valor numeric, p_vence date, p_telefone text, p_observacoes text, p_cancelado boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  insert into public.assinaturas (user_id, plano, valor, vence_em, telefone, observacoes, cancelado, atualizado_em)
  values (p_cliente, coalesce(nullif(trim(p_plano), ''), 'Grátis (teste)'), p_valor, p_vence, nullif(trim(p_telefone), ''), nullif(trim(p_observacoes), ''), coalesce(p_cancelado, false), now())
  on conflict (user_id) do update set plano = excluded.plano, valor = excluded.valor, vence_em = excluded.vence_em,
    telefone = excluded.telefone, observacoes = excluded.observacoes, cancelado = excluded.cancelado, atualizado_em = now();
  insert into public.admin_log (admin_id, cliente_id, acao, detalhe)
  values (auth.uid(), p_cliente, 'alterou a cobrança', jsonb_build_object('plano', p_plano, 'valor', p_valor, 'vence_em', p_vence, 'cancelado', p_cancelado));
end; $$;

-- Registra um pagamento e empurra o vencimento em p_meses meses. Devolve o novo vencimento.
create or replace function public.admin_registrar_pagamento(
  p_cliente uuid, p_valor numeric, p_pago_em date, p_forma text, p_referencia text, p_meses int default 1)
returns date language plpgsql security definer set search_path = '' as $$
declare v_atual date; v_novo date;
begin
  perform public.admin_exigir();
  if p_valor is null or p_valor < 0 then raise exception 'valor inválido'; end if;
  insert into public.pagamentos (user_id, valor, pago_em, forma, referencia, criado_por)
  values (p_cliente, p_valor, coalesce(p_pago_em, current_date), nullif(trim(p_forma), ''), nullif(trim(p_referencia), ''), auth.uid());
  select vence_em into v_atual from public.assinaturas where user_id = p_cliente;
  if coalesce(p_meses, 0) > 0 then
    v_novo := (case when v_atual is null or v_atual < coalesce(p_pago_em, current_date) then coalesce(p_pago_em, current_date) else v_atual end
               + make_interval(months => p_meses))::date;
    insert into public.assinaturas (user_id, vence_em, cancelado) values (p_cliente, v_novo, false)
    on conflict (user_id) do update set vence_em = v_novo, cancelado = false, atualizado_em = now();
  else
    v_novo := v_atual;
  end if;
  insert into public.admin_log (admin_id, cliente_id, acao, detalhe)
  values (auth.uid(), p_cliente, 'registrou pagamento', jsonb_build_object('valor', p_valor, 'pago_em', p_pago_em, 'forma', p_forma, 'novo_vencimento', v_novo));
  return v_novo;
end; $$;

create or replace function public.admin_apagar_pagamento(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.pagamentos;
begin
  perform public.admin_exigir();
  delete from public.pagamentos where id = p_id returning * into r;
  if r.id is not null then
    insert into public.admin_log (admin_id, cliente_id, acao, detalhe)
    values (auth.uid(), r.user_id, 'apagou pagamento', jsonb_build_object('valor', r.valor, 'pago_em', r.pago_em));
  end if;
end; $$;

-- ---------- Suporte ----------
create or replace function public.admin_confirmar_email(p_cliente uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = p_cliente;
  insert into public.admin_log (admin_id, cliente_id, acao) values (auth.uid(), p_cliente, 'confirmou o e-mail');
end; $$;

create or replace function public.admin_bloquear(p_cliente uuid, p_bloquear boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  if p_cliente = auth.uid() then raise exception 'você não pode bloquear a própria conta'; end if;
  update auth.users set banned_until = case when p_bloquear then now() + interval '100 years' else null end where id = p_cliente;
  insert into public.admin_log (admin_id, cliente_id, acao) values (auth.uid(), p_cliente, case when p_bloquear then 'bloqueou o acesso' else 'desbloqueou o acesso' end);
end; $$;

-- Volta os dados do cliente para uma versão anterior (a versão atual é guardada antes)
create or replace function public.admin_restaurar_versao(p_versao bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare h public.negocios_historico;
begin
  perform public.admin_exigir();
  select * into h from public.negocios_historico where id = p_versao;
  if h.id is null then raise exception 'versão não encontrada'; end if;
  insert into public.negocios_historico (user_id, dados, versao_de, motivo)
    select user_id, dados, atualizado_em, 'antes de restaurar' from public.negocios where user_id = h.user_id;
  insert into public.negocios (user_id, dados, atualizado_em) values (h.user_id, h.dados, now())
  on conflict (user_id) do update set dados = excluded.dados, atualizado_em = now();
  insert into public.admin_log (admin_id, cliente_id, acao, detalhe)
  values (auth.uid(), h.user_id, 'restaurou versão', jsonb_build_object('versao_de', h.versao_de));
end; $$;

create or replace function public.admin_apagar_cliente(p_cliente uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  perform public.admin_exigir();
  if p_cliente = auth.uid() then raise exception 'para apagar a própria conta, use Configurações no app'; end if;
  select email into v_email from auth.users where id = p_cliente;
  insert into public.admin_log (admin_id, cliente_id, acao, detalhe) values (auth.uid(), p_cliente, 'apagou o cliente', jsonb_build_object('email', v_email));
  delete from public.negocios where user_id = p_cliente;
  delete from auth.users where id = p_cliente;
end; $$;

-- ---------- Modo suporte: o administrador salva alterações na conta de um cliente ----------
-- Confere se é administrador, recusa se o cliente salvou algo depois que o admin abriu (p_base),
-- guarda a versão anterior (no máximo uma por hora) e registra no log (no máximo uma linha a cada 10 minutos).
create or replace function public.admin_salvar_dados(p_cliente uuid, p_dados jsonb, p_base timestamptz default null)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_atual timestamptz; v_agora timestamptz := clock_timestamp();
begin
  perform public.admin_exigir();
  if p_cliente = (select auth.uid()) then raise exception 'para a sua própria conta, use o app normalmente'; end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' then raise exception 'dados inválidos'; end if;
  if not exists (select 1 from auth.users where id = p_cliente) then raise exception 'cliente não encontrado'; end if;
  select atualizado_em into v_atual from public.negocios where user_id = p_cliente for update;
  if v_atual is not null and (p_base is null or v_atual > p_base) then
    raise exception 'o cliente alterou os dados depois que você abriu a conta' using errcode = '40001';
  end if;
  if v_atual is not null and not exists (
    select 1 from public.negocios_historico h
    where h.user_id = p_cliente and h.motivo = 'antes do modo suporte' and h.guardado_em > now() - interval '1 hour'
  ) then
    insert into public.negocios_historico (user_id, dados, versao_de, motivo)
      select user_id, dados, atualizado_em, 'antes do modo suporte' from public.negocios where user_id = p_cliente;
  end if;
  insert into public.negocios (user_id, dados, atualizado_em) values (p_cliente, p_dados, v_agora)
  on conflict (user_id) do update set dados = excluded.dados, atualizado_em = excluded.atualizado_em;
  if not exists (
    select 1 from public.admin_log l
    where l.cliente_id = p_cliente and l.admin_id = (select auth.uid()) and l.acao = 'alterou os dados (modo suporte)' and l.em > now() - interval '10 minutes'
  ) then
    insert into public.admin_log (admin_id, cliente_id, acao) values ((select auth.uid()), p_cliente, 'alterou os dados (modo suporte)');
  end if;
  return v_agora;
end; $$;
revoke all on function public.admin_salvar_dados(uuid, jsonb, timestamptz) from public, anon;
grant execute on function public.admin_salvar_dados(uuid, jsonb, timestamptz) to authenticated;

-- ---------- O cliente vê o próprio plano (só o dele; anotações e telefone ficam de fora) ----------
create or replace function public.minha_assinatura()
returns table (plano text, valor numeric, vence_em date, cancelado boolean, ultimo_pagamento date)
language sql stable security definer set search_path = '' as $$
  select coalesce(a.plano, 'Grátis (teste)'), a.valor::numeric, a.vence_em, coalesce(a.cancelado, false),
         (select max(p.pago_em) from public.pagamentos p where p.user_id = x.uid)
  from (select (select auth.uid()) as uid) x
  left join public.assinaturas a on a.user_id = x.uid
  where x.uid is not null;
$$;
revoke all on function public.minha_assinatura() from public, anon;
grant execute on function public.minha_assinatura() to authenticated;

-- ---------- Permissões das funções ----------
do $$
declare f text;
begin
  foreach f in array array[
    'eh_admin()', 'admin_registrar(uuid, text, jsonb)', 'admin_clientes()', 'admin_recebido(date, date)',
    'admin_pagamentos(uuid)', 'admin_dados(uuid)', 'admin_versoes(uuid)', 'admin_historico(uuid)',
    'admin_salvar_assinatura(uuid, text, numeric, date, text, text, boolean)',
    'admin_registrar_pagamento(uuid, numeric, date, text, text, int)', 'admin_apagar_pagamento(bigint)',
    'admin_confirmar_email(uuid)', 'admin_bloquear(uuid, boolean)', 'admin_restaurar_versao(bigint)', 'admin_apagar_cliente(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.admin_exigir() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- ---------- Tornar alguém administrador ----------
-- Rode separado, trocando o e-mail:
-- insert into public.admins (user_id) select id from auth.users where email = 'SEU-EMAIL@exemplo.com' on conflict do nothing;
