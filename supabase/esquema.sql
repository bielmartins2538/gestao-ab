-- Soluções A & B · Banco de dados no Supabase
-- Rode este arquivo inteiro uma vez em: Supabase › SQL Editor › New query › Run.
-- Cada conta tem uma linha com todos os dados do negócio (fichas, compras, cotações etc.).

create table if not exists public.negocios (
  user_id uuid primary key references auth.users (id) on delete cascade,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Segurança: cada pessoa só enxerga e altera a própria linha.
alter table public.negocios enable row level security;

drop policy if exists "ver o proprio negocio" on public.negocios;
drop policy if exists "criar o proprio negocio" on public.negocios;
drop policy if exists "alterar o proprio negocio" on public.negocios;
drop policy if exists "apagar o proprio negocio" on public.negocios;

create policy "ver o proprio negocio" on public.negocios
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "criar o proprio negocio" on public.negocios
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "alterar o proprio negocio" on public.negocios
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "apagar o proprio negocio" on public.negocios
  for delete to authenticated using ((select auth.uid()) = user_id);

grant usage on schema public to anon, authenticated;
revoke all on public.negocios from anon;
-- visitantes (anon) não têm nenhuma permissão na tabela: recebem "permission denied" (teste de 15/12/2026).
-- A Data API continua enxergando a tabela para usuários logados.
grant select, insert, update, delete on public.negocios to authenticated;

-- Direito de exclusão (LGPD): a própria pessoa apaga a conta e os dados pelo app.
create or replace function public.apagar_minha_conta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'não autenticado';
  end if;
  delete from public.negocios where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.apagar_minha_conta() from public, anon;
grant execute on function public.apagar_minha_conta() to authenticated;

notify pgrst, 'reload schema';

-- Limite de tamanho por conta (8 MB): impede que uma conta sozinha encha o banco.
-- O próprio navegador guarda no máximo uns 5 MB, então um uso normal nunca chega nele.
alter table public.negocios drop constraint if exists negocios_tamanho;
alter table public.negocios add constraint negocios_tamanho check (pg_column_size(dados) <= 8388608);
