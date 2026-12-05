-- Minimal stand-in for the parts of Supabase the schema relies on (local tests only).
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticator') then create role authenticator login password 'local' noinherit; end if;
end $$;
grant anon, authenticated to authenticator;
create schema extensions; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password_hash text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as
$$ select (nullif(current_setting('request.jwt.claims', true), '')::json->>'sub')::uuid $$;
grant usage on schema public, auth, extensions to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
