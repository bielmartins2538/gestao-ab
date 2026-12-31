-- Soluções A & B · Dados dos clientes criptografados dentro do banco (AES-256)
-- Rode depois de esquema.sql, admin.sql e do banco/checklist.sql do Checklist. Pode rodar de novo.
-- É uma transação só: confere se cada linha abre igual ao original e, se algo falhar, nada muda.
--
-- Como funciona:
--  - A chave é criada aqui dentro e fica no cofre do Supabase (Vault). Ela não passa pelo site nem por este arquivo.
--  - As tabelas guardam só a coluna "cifrado". O site não lê nem grava nas tabelas: usa as funções abaixo,
--    que conferem quem está logado e só abrem os dados da própria conta.
--  - Quem copiar as tabelas não lê nada sem a chave. Quem tem a senha de um cliente, a do administrador
--    ou a do painel do Supabase continua conseguindo ler: contra isso valem senha forte e duas etapas.
--  - ATENÇÃO ao mudar de projeto: a chave não vai junto. Leve os dados abertos (cópia do administrador) e rode isto no novo.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';

create schema if not exists cofre;
revoke all on schema cofre from public, anon, authenticated;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'solucoes_ab_dados') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'base64'), 'solucoes_ab_dados', 'Abre os dados dos clientes. Apagar esta chave perde tudo.');
  end if;
end $$;

create or replace function cofre.chave() returns text
language plpgsql stable security definer set search_path = '' as $$
declare k text;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'solucoes_ab_dados';
  if k is null then raise exception 'chave dos dados não encontrada'; end if;
  return k;
end; $$;

create or replace function cofre.fechar(p jsonb) returns bytea
language sql volatile security definer set search_path = '' as $$
  select extensions.pgp_sym_encrypt(p::text, cofre.chave(), 'cipher-algo=aes256, compress-algo=1, s2k-mode=1, s2k-digest-algo=sha256');
$$;
create or replace function cofre.abrir(p bytea) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when p is null then null else extensions.pgp_sym_decrypt(p, cofre.chave())::jsonb end;
$$;
revoke all on function cofre.chave(), cofre.fechar(jsonb), cofre.abrir(bytea) from public, anon, authenticated;

-- ---------- Passa o que já existe para a coluna criptografada ----------
drop trigger if exists negocios_versao on public.negocios;
do $$
declare t text; ruins bigint;
begin
  foreach t in array array['negocios', 'negocios_historico', 'checklist_config', 'checklist_registros'] loop
    execute format('alter table public.%I add column if not exists cifrado bytea', t);
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t and column_name = 'dados') then
      execute format('lock table public.%I in access exclusive mode', t);
      execute format('alter table public.%I disable trigger user', t);
      execute format('update public.%I set cifrado = cofre.fechar(dados)', t);
      execute format('alter table public.%I enable trigger user', t);
      execute format('select count(*) from public.%I where cifrado is null or cofre.abrir(cifrado) is distinct from dados', t) into ruins;
      if ruins > 0 then raise exception 'a conferência falhou em %: % linhas. Nada foi mudado.', t, ruins; end if;
      execute format('alter table public.%I alter column cifrado set not null', t);
      execute format('alter table public.%I drop column dados', t);
    end if;
  end loop;

  alter table public.assinaturas add column if not exists contato_cifrado bytea;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'assinaturas' and column_name = 'telefone') then
    lock table public.assinaturas in access exclusive mode;
    update public.assinaturas set contato_cifrado = cofre.fechar(jsonb_build_object('telefone', telefone, 'observacoes', observacoes))
      where telefone is not null or observacoes is not null;
    select count(*) into ruins from public.assinaturas
      where (cofre.abrir(contato_cifrado) ->> 'telefone') is distinct from telefone or (cofre.abrir(contato_cifrado) ->> 'observacoes') is distinct from observacoes;
    if ruins > 0 then raise exception 'a conferência falhou em assinaturas. Nada foi mudado.'; end if;
    alter table public.assinaturas drop column telefone, drop column observacoes;
  end if;
end $$;

-- O site deixa de ter acesso direto às tabelas
revoke all on public.negocios, public.negocios_historico, public.assinaturas, public.checklist_config, public.checklist_registros from anon, authenticated;

-- ---------- Fichas: a própria conta ----------
create or replace function public.negocio_ler()
returns table (dados jsonb, atualizado_em timestamptz) language sql stable security definer set search_path = '' as $$
  select cofre.abrir(n.cifrado), n.atualizado_em from public.negocios n where n.user_id = (select auth.uid());
$$;

create or replace function public.negocio_salvar(p_dados jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_em timestamptz := clock_timestamp();
begin
  if v_uid is null then raise exception 'não autenticado' using errcode = '42501'; end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' then raise exception 'dados inválidos' using errcode = '22023'; end if;
  if pg_column_size(p_dados) > 8388608 then raise exception 'negocios_tamanho: passou de 8 MB' using errcode = '23514'; end if;
  insert into public.negocios (user_id, cifrado, atualizado_em) values (v_uid, cofre.fechar(p_dados), v_em)
  on conflict (user_id) do update set cifrado = excluded.cifrado, atualizado_em = excluded.atualizado_em;
  return v_em;
end; $$;

-- Versões automáticas: uma a cada 3 horas de uso, no máximo 15 por conta (já saem criptografadas)
create or replace function public.guardar_versao()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.negocios_historico h
    where h.user_id = old.user_id and h.guardado_em > now() - interval '3 hours'
  ) and cofre.abrir(old.cifrado) is distinct from cofre.abrir(new.cifrado) then
    insert into public.negocios_historico (user_id, cifrado, versao_de) values (old.user_id, old.cifrado, old.atualizado_em);
    delete from public.negocios_historico
    where user_id = old.user_id
      and id not in (select id from public.negocios_historico where user_id = old.user_id order by guardado_em desc limit 15);
  end if;
  return new;
end; $$;
revoke all on function public.guardar_versao() from public, anon, authenticated;
create trigger negocios_versao before update on public.negocios
  for each row when (old.cifrado is distinct from new.cifrado) execute function public.guardar_versao();

-- ---------- Checklist: a própria conta ----------
-- p_tendo: a versão que o aparelho já tem. Se for a mesma, os dados não vêm de novo (só a hora).
create or replace function public.checklist_config_ler(p_tendo timestamptz default null)
returns table (dados jsonb, atualizado_em timestamptz) language sql stable security definer set search_path = '' as $$
  select case when c.atualizado_em = p_tendo then null else cofre.abrir(c.cifrado) end, c.atualizado_em
  from public.checklist_config c where c.user_id = (select auth.uid());
$$;

-- p_base: a versão de onde a mudança partiu (vazio = conta ainda sem checklist). Devolve a hora nova,
-- ou nada quando outro aparelho gravou antes: aí o app junta os dois e tenta de novo.
create or replace function public.checklist_config_gravar(p_dados jsonb, p_base timestamptz default null)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_em timestamptz;
begin
  if v_uid is null then raise exception 'não autenticado' using errcode = '42501'; end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' then raise exception 'dados inválidos' using errcode = '22023'; end if;
  if pg_column_size(p_dados) > 2097152 then raise exception 'checklist_config_tamanho: passou de 2 MB' using errcode = '23514'; end if;
  if p_base is null then
    insert into public.checklist_config as c (user_id, cifrado) values (v_uid, cofre.fechar(p_dados))
    on conflict (user_id) do nothing returning c.atualizado_em into v_em;
  else
    update public.checklist_config c set cifrado = cofre.fechar(p_dados)
    where c.user_id = v_uid and c.atualizado_em = p_base returning c.atualizado_em into v_em;
  end if;
  return v_em;
end; $$;

create or replace function public.checklist_registros_ler(p_em timestamptz default null, p_id text default null, p_limite int default 500)
returns table (id text, dados jsonb, atualizado_em timestamptz) language sql stable security definer set search_path = '' as $$
  select x.id, cofre.abrir(x.cifrado), x.atualizado_em from (
    select r.id, r.cifrado, r.atualizado_em from public.checklist_registros r
    where r.user_id = (select auth.uid())
      and (p_em is null or (p_id is null and r.atualizado_em >= p_em) or (p_id is not null and (r.atualizado_em, r.id) > (p_em, p_id)))
    order by r.atualizado_em, r.id limit least(greatest(coalesce(p_limite, 500), 1), 500)
  ) x order by x.atualizado_em, x.id;
$$;

create or replace function public.checklist_registros_gravar(p_lista jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); n int;
begin
  if v_uid is null then raise exception 'não autenticado' using errcode = '42501'; end if;
  if p_lista is null or jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) > 500 then raise exception 'lista inválida' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_lista) x where jsonb_typeof(x -> 'dados') is distinct from 'object' or pg_column_size(x -> 'dados') > 65536) then
    raise exception 'checklist_registros_tamanho: registro inválido ou maior que 64 KB' using errcode = '23514';
  end if;
  insert into public.checklist_registros (user_id, id, cifrado)
    select v_uid, x ->> 'id', cofre.fechar(x -> 'dados') from jsonb_array_elements(p_lista) x
  on conflict (user_id, id) do update set cifrado = excluded.cifrado;
  get diagnostics n = row_count;
  return n;
end; $$;

-- ---------- Administrador ----------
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
  with aberto as materialized (select n.user_id as uid, n.atualizado_em as em, octet_length(n.cifrado) as bytes, cofre.abrir(n.cifrado) as d from public.negocios n)
  select
    u.id, u.email::text, u.created_at, u.last_sign_in_at,
    u.email_confirmed_at is not null,
    coalesce(u.banned_until > now(), false),
    n.d -> 'cfg' ->> 'negocio',
    n.d -> 'cfg' ->> 'segmento',
    case when jsonb_typeof(n.d -> 'fichas') = 'array' then jsonb_array_length(n.d -> 'fichas') else 0 end,
    case when jsonb_typeof(n.d -> 'insumos') = 'array' then jsonb_array_length(n.d -> 'insumos') else 0 end,
    case when jsonb_typeof(n.d -> 'compras') = 'array' then jsonb_array_length(n.d -> 'compras') else 0 end,
    n.em,
    coalesce(n.bytes / 1024, 0)::int,
    coalesce(a.plano, 'Grátis (teste)'),
    a.valor::numeric, a.vence_em, c.d ->> 'telefone', c.d ->> 'observacoes', coalesce(a.cancelado, false),
    (select max(p.pago_em) from public.pagamentos p where p.user_id = u.id),
    exists (select 1 from public.admins ad where ad.user_id = u.id)
  from auth.users u
  left join aberto n on n.uid = u.id
  left join public.assinaturas a on a.user_id = u.id
  left join lateral (select cofre.abrir(a.contato_cifrado) as d) c on true
  order by u.created_at desc;
end; $$;

create or replace function public.admin_dados(p_cliente uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d jsonb;
begin
  perform public.admin_exigir();
  select cofre.abrir(cifrado) into d from public.negocios where user_id = p_cliente;
  insert into public.admin_log (admin_id, cliente_id, acao) values (auth.uid(), p_cliente, 'abriu os dados');
  return d;
end; $$;

create or replace function public.admin_versoes(p_cliente uuid)
returns table (id bigint, versao_de timestamptz, guardado_em timestamptz, motivo text, fichas int, tamanho_kb int)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_exigir();
  return query select h.id, h.versao_de, h.guardado_em, h.motivo,
      case when jsonb_typeof(x.d -> 'fichas') = 'array' then jsonb_array_length(x.d -> 'fichas') else 0 end,
      (octet_length(h.cifrado) / 1024)::int
    from public.negocios_historico h, lateral (select cofre.abrir(h.cifrado) as d offset 0) x
    where h.user_id = p_cliente order by h.guardado_em desc;
end; $$;

create or replace function public.admin_salvar_assinatura(
  p_cliente uuid, p_plano text, p_valor numeric, p_vence date, p_telefone text, p_observacoes text, p_cancelado boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_tel text := nullif(trim(p_telefone), ''); v_obs text := nullif(trim(p_observacoes), ''); v_contato bytea;
begin
  perform public.admin_exigir();
  if v_tel is not null or v_obs is not null then v_contato := cofre.fechar(jsonb_build_object('telefone', v_tel, 'observacoes', v_obs)); end if;
  insert into public.assinaturas (user_id, plano, valor, vence_em, contato_cifrado, cancelado, atualizado_em)
  values (p_cliente, coalesce(nullif(trim(p_plano), ''), 'Grátis (teste)'), p_valor, p_vence, v_contato, coalesce(p_cancelado, false), now())
  on conflict (user_id) do update set plano = excluded.plano, valor = excluded.valor, vence_em = excluded.vence_em,
    contato_cifrado = excluded.contato_cifrado, cancelado = excluded.cancelado, atualizado_em = now();
  insert into public.admin_log (admin_id, cliente_id, acao, detalhe)
  values (auth.uid(), p_cliente, 'alterou a cobrança', jsonb_build_object('plano', p_plano, 'valor', p_valor, 'vence_em', p_vence, 'cancelado', p_cancelado));
end; $$;

create or replace function public.admin_restaurar_versao(p_versao bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare h public.negocios_historico;
begin
  perform public.admin_exigir();
  select * into h from public.negocios_historico where id = p_versao;
  if h.id is null then raise exception 'versão não encontrada'; end if;
  insert into public.negocios_historico (user_id, cifrado, versao_de, motivo)
    select user_id, cifrado, atualizado_em, 'antes de restaurar' from public.negocios where user_id = h.user_id;
  insert into public.negocios (user_id, cifrado, atualizado_em) values (h.user_id, h.cifrado, now())
  on conflict (user_id) do update set cifrado = excluded.cifrado, atualizado_em = now();
  insert into public.admin_log (admin_id, cliente_id, acao, detalhe)
  values (auth.uid(), h.user_id, 'restaurou versão', jsonb_build_object('versao_de', h.versao_de));
end; $$;

-- O histórico continua depois que o cliente é apagado, então guarda só um pedaço do e-mail
create or replace function public.admin_apagar_cliente(p_cliente uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  perform public.admin_exigir();
  if p_cliente = auth.uid() then raise exception 'para apagar a própria conta, use Configurações no app'; end if;
  select left(split_part(email, '@', 1), 2) || '***@' || split_part(email, '@', 2) into v_email from auth.users where id = p_cliente;
  insert into public.admin_log (admin_id, cliente_id, acao, detalhe) values (auth.uid(), p_cliente, 'apagou o cliente', jsonb_build_object('email', v_email));
  delete from public.negocios where user_id = p_cliente;
  delete from auth.users where id = p_cliente;
end; $$;

create or replace function public.admin_salvar_dados(p_cliente uuid, p_dados jsonb, p_base timestamptz default null)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_atual timestamptz; v_agora timestamptz := clock_timestamp();
begin
  perform public.admin_exigir();
  if p_cliente = (select auth.uid()) then raise exception 'para a sua própria conta, use o app normalmente'; end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' then raise exception 'dados inválidos'; end if;
  if pg_column_size(p_dados) > 8388608 then raise exception 'negocios_tamanho: passou de 8 MB' using errcode = '23514'; end if;
  if not exists (select 1 from auth.users where id = p_cliente) then raise exception 'cliente não encontrado'; end if;
  select atualizado_em into v_atual from public.negocios where user_id = p_cliente for update;
  if v_atual is not null and (p_base is null or v_atual > p_base) then
    raise exception 'o cliente alterou os dados depois que você abriu a conta' using errcode = '40001';
  end if;
  if v_atual is not null and not exists (
    select 1 from public.negocios_historico h
    where h.user_id = p_cliente and h.motivo = 'antes do modo suporte' and h.guardado_em > now() - interval '1 hour'
  ) then
    insert into public.negocios_historico (user_id, cifrado, versao_de, motivo)
      select user_id, cifrado, atualizado_em, 'antes do modo suporte' from public.negocios where user_id = p_cliente;
  end if;
  insert into public.negocios (user_id, cifrado, atualizado_em) values (p_cliente, cofre.fechar(p_dados), v_agora)
  on conflict (user_id) do update set cifrado = excluded.cifrado, atualizado_em = excluded.atualizado_em;
  if not exists (
    select 1 from public.admin_log l
    where l.cliente_id = p_cliente and l.admin_id = (select auth.uid()) and l.acao = 'alterou os dados (modo suporte)' and l.em > now() - interval '10 minutes'
  ) then
    insert into public.admin_log (admin_id, cliente_id, acao) values ((select auth.uid()), p_cliente, 'alterou os dados (modo suporte)');
  end if;
  return v_agora;
end; $$;

-- ---------- Permissões: só quem entrou na conta chama, e cada função confere de quem são os dados ----------
do $$
declare f text;
begin
  foreach f in array array[
    'negocio_ler()', 'negocio_salvar(jsonb)', 'checklist_config_ler(timestamptz)', 'checklist_config_gravar(jsonb, timestamptz)',
    'checklist_registros_ler(timestamptz, text, int)', 'checklist_registros_gravar(jsonb)',
    'admin_clientes()', 'admin_dados(uuid)', 'admin_versoes(uuid)', 'admin_restaurar_versao(bigint)', 'admin_apagar_cliente(uuid)',
    'admin_salvar_assinatura(uuid, text, numeric, date, text, text, boolean)', 'admin_salvar_dados(uuid, jsonb, timestamptz)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;

-- Rode separado, depois de conferir: apaga do disco as cópias antigas que ainda estavam abertas.
-- vacuum (full, analyze) public.negocios;
-- vacuum (full, analyze) public.negocios_historico;
-- vacuum (full, analyze) public.assinaturas;
