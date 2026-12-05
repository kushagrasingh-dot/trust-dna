-- TRUST DNA schema. Clients get read access (filtered by row level security);
-- every write goes through a function that checks who is calling.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 40),
  created_at timestamptz not null default now()
);

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 50),
  invite_code text not null unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  requester_name text not null,
  recipient_name text not null,
  note text not null check (char_length(btrim(note)) between 3 and 200),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','expired','cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes',
  responded_at timestamptz,
  constraint no_self_verification check (requester_id <> recipient_id),
  constraint five_minute_window check (expires_at = created_at + interval '5 minutes')
);
create unique index one_pending_per_pair
  on public.verification_requests (requester_id, recipient_id) where status = 'pending';
create index requests_family_idx on public.verification_requests (family_id, created_at desc);
create index requests_recipient_idx on public.verification_requests (recipient_id);
create index requests_pending_idx on public.verification_requests (expires_at) where status = 'pending';

create table public.activity_events (
  id bigint generated always as identity primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  request_id uuid not null references public.verification_requests(id) on delete cascade,
  type text not null check (type in ('requested','approved','rejected','expired','cancelled')),
  requester_name text not null,
  recipient_name text not null,
  note text not null,
  created_at timestamptz not null
);
create index events_family_idx on public.activity_events (family_id, created_at desc, id desc);
create index events_request_idx on public.activity_events (request_id);
create index families_creator_idx on public.families (created_by);

-- Profiles are created automatically at sign-up.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n text := left(btrim(coalesce(new.raw_user_meta_data->>'display_name', '')), 40);
begin
  if char_length(btrim(n)) < 2 then n := 'Family member'; end if;
  insert into public.profiles (id, display_name) values (new.id, btrim(n));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- A decided request can never be changed, and its parties can never be swapped.
create function private.guard_request() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status <> 'pending' then raise exception 'This request is already closed.'; end if;
  if (new.requester_id, new.recipient_id, new.family_id, new.note, new.created_at, new.expires_at)
     is distinct from
     (old.requester_id, old.recipient_id, old.family_id, old.note, old.created_at, old.expires_at)
  then raise exception 'Request details cannot be edited.'; end if;
  if new.status in ('approved','rejected') and clock_timestamp() >= old.expires_at then
    raise exception 'This request has expired.';
  end if;
  return new;
end $$;
create trigger guard_request before update on public.verification_requests
  for each row execute function private.guard_request();

create function private.log_request_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status = old.status then return new; end if;
  insert into public.activity_events
    (family_id, request_id, type, requester_name, recipient_name, note, created_at)
  values (new.family_id, new.id,
    case when tg_op = 'INSERT' then 'requested' else new.status end,
    new.requester_name, new.recipient_name, new.note,
    case when tg_op = 'INSERT' then new.created_at
         when new.status = 'expired' then new.expires_at
         else coalesce(new.responded_at, now()) end);
  return new;
end $$;
create trigger log_request_event after insert or update on public.verification_requests
  for each row execute function private.log_request_event();

create function private.my_family_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select family_id from public.family_members where user_id = (select auth.uid())
$$;

create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'Sign in to continue.' using errcode = '42501'; end if;
  return u;
end $$;

create function private.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea; code text; i int;
begin
  loop
    bytes := extensions.gen_random_bytes(10);
    code := '';
    for i in 0..9 loop
      code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
      if i = 4 then code := code || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.families f where f.invite_code = code);
  end loop;
  return code;
end $$;

create function private.expire_stale() returns void
language sql security definer set search_path = '' as $$
  update public.verification_requests set status = 'expired'
  where status = 'pending' and expires_at <= clock_timestamp()
$$;

create function private.cancel_pending_for(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.expire_stale();
  update public.verification_requests set status = 'cancelled', responded_at = now()
  where status = 'pending' and (requester_id = p_user or recipient_id = p_user);
end $$;

-- Public API ---------------------------------------------------------------
create function public.server_now() returns timestamptz
language sql volatile set search_path = '' as $$ select clock_timestamp() $$;

create function public.expire_stale_requests() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  perform private.expire_stale();
end $$;

create function public.create_family(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); fid uuid; n text := btrim(coalesce(p_name,''));
begin
  if char_length(n) < 2 or char_length(n) > 50 then
    raise exception 'Family name must be 2 to 50 characters.';
  end if;
  if private.my_family_id() is not null then raise exception 'You already belong to a family space.'; end if;
  insert into public.families (name, invite_code, created_by)
    values (n, private.new_invite_code(), u) returning id into fid;
  insert into public.family_members (family_id, user_id, role) values (fid, u, 'owner');
  return fid;
end $$;

create function public.join_family(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); fid uuid; c text;
begin
  c := regexp_replace(upper(coalesce(p_code,'')), '[^A-Z0-9]', '', 'g');
  if char_length(c) <> 10 then raise exception 'Invitation codes have 10 characters, like ABCDE-23456.'; end if;
  c := left(c,5) || '-' || right(c,5);
  if private.my_family_id() is not null then raise exception 'You already belong to a family space.'; end if;
  select id into fid from public.families where invite_code = c for update;
  if fid is null then raise exception 'No family matches that code. Check it, or ask for a new one.'; end if;
  if (select count(*) from public.family_members where family_id = fid) >= 20 then
    raise exception 'This family space is full (20 members).';
  end if;
  insert into public.family_members (family_id, user_id) values (fid, u);
  return fid;
end $$;

create function public.leave_family() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); fid uuid; r text;
begin
  select family_id into fid from public.family_members where user_id = u;
  if fid is null then raise exception 'You are not in a family space.'; end if;
  perform 1 from public.families where id = fid for update;
  select role into r from public.family_members where user_id = u;
  perform private.cancel_pending_for(u);
  delete from public.family_members where user_id = u;
  if not exists (select 1 from public.family_members where family_id = fid) then
    delete from public.families where id = fid;
  elsif r = 'owner' then
    update public.family_members set role = 'owner' where user_id =
      (select user_id from public.family_members where family_id = fid order by joined_at, user_id limit 1);
  end if;
end $$;

create function public.remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); fid uuid;
begin
  select family_id into fid from public.family_members where user_id = u and role = 'owner';
  if fid is null then raise exception 'Only the family owner can remove members.' using errcode = '42501'; end if;
  if p_user = u then raise exception 'To remove yourself, leave the family instead.'; end if;
  if not exists (select 1 from public.family_members where family_id = fid and user_id = p_user) then
    raise exception 'That person is not in your family space.';
  end if;
  perform private.cancel_pending_for(p_user);
  delete from public.family_members where family_id = fid and user_id = p_user;
  -- the removed person may know the old code
  update public.families set invite_code = private.new_invite_code() where id = fid;
end $$;

create function public.rotate_invite_code() returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); fid uuid; c text;
begin
  select family_id into fid from public.family_members where user_id = u and role = 'owner';
  if fid is null then raise exception 'Only the family owner can replace the invitation code.' using errcode = '42501'; end if;
  c := private.new_invite_code();
  update public.families set invite_code = c where id = fid;
  return c;
end $$;

create function public.create_verification_request(p_recipient uuid, p_note text)
returns public.verification_requests
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := private.require_user(); fid uuid; n text := btrim(coalesce(p_note,''));
  r public.verification_requests; t timestamptz;
begin
  if p_recipient = u then raise exception 'You cannot send a verification request to yourself.'; end if;
  if char_length(n) < 3 or char_length(n) > 200 then
    raise exception 'Describe what needs confirming in 3 to 200 characters.';
  end if;
  select family_id into fid from public.family_members where user_id = u for share;
  if fid is null then raise exception 'Create or join a family space first.'; end if;
  perform 1 from public.family_members where family_id = fid and user_id = p_recipient for share;
  if not found then raise exception 'That person is not in your family space.' using errcode = '42501'; end if;
  perform private.expire_stale();
  if (select count(*) from public.verification_requests
      where requester_id = u and created_at > now() - interval '10 minutes') >= 10 then
    raise exception 'Too many requests. Wait a few minutes and try again.';
  end if;
  if exists (select 1 from public.verification_requests
             where requester_id = u and recipient_id = p_recipient and status = 'pending') then
    raise exception 'You already have an open request to this person.';
  end if;
  t := clock_timestamp();
  insert into public.verification_requests
    (family_id, requester_id, recipient_id, requester_name, recipient_name, note, created_at, expires_at)
  values (fid, u, p_recipient,
    (select display_name from public.profiles where id = u),
    (select display_name from public.profiles where id = p_recipient),
    n, t, t + interval '5 minutes')
  returning * into r;
  return r;
end $$;

create function public.respond_to_request(p_request uuid, p_approve boolean)
returns public.verification_requests
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); r public.verification_requests;
begin
  if p_approve is null then raise exception 'Choose approve or reject.'; end if;
  select * into r from public.verification_requests where id = p_request for update;
  -- same answer for "missing" and "not yours", so ids cannot be probed
  if r.id is null or r.recipient_id <> u or r.family_id is distinct from private.my_family_id() then
    raise exception 'Only the intended recipient can respond to this request.' using errcode = '42501';
  end if;
  if r.status = 'expired' then return r; end if;
  if r.status <> 'pending' then raise exception 'This request is already closed.'; end if;
  if clock_timestamp() >= r.expires_at then
    update public.verification_requests set status = 'expired' where id = r.id returning * into r;
    return r;  -- returned, not raised, so the expiry is saved
  end if;
  update public.verification_requests
    set status = case when p_approve then 'approved' else 'rejected' end, responded_at = clock_timestamp()
    where id = r.id returning * into r;
  return r;
end $$;

create function public.cancel_request(p_request uuid) returns public.verification_requests
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); r public.verification_requests;
begin
  select * into r from public.verification_requests where id = p_request for update;
  if r.id is null or r.requester_id <> u or r.family_id is distinct from private.my_family_id() then
    raise exception 'Only the sender can withdraw this request.' using errcode = '42501';
  end if;
  if r.status = 'expired' then return r; end if;
  if r.status <> 'pending' then raise exception 'This request is already closed.'; end if;
  update public.verification_requests
    set status = case when clock_timestamp() >= r.expires_at then 'expired' else 'cancelled' end,
        responded_at = case when clock_timestamp() >= r.expires_at then null else clock_timestamp() end
    where id = r.id returning * into r;
  return r;
end $$;

-- Access control -------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.verification_requests enable row level security;
alter table public.activity_events enable row level security;

revoke all on public.profiles, public.families, public.family_members,
  public.verification_requests, public.activity_events from anon, authenticated;
grant select on public.profiles, public.families, public.family_members,
  public.verification_requests, public.activity_events to authenticated;

create policy profiles_read on public.profiles for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from public.family_members m
    where m.user_id = profiles.id and m.family_id = (select private.my_family_id())));
create policy families_read on public.families for select to authenticated
  using (id = (select private.my_family_id()));
create policy members_read on public.family_members for select to authenticated
  using (family_id = (select private.my_family_id()));
create policy requests_read on public.verification_requests for select to authenticated
  using (family_id = (select private.my_family_id()));
create policy events_read on public.activity_events for select to authenticated
  using (family_id = (select private.my_family_id()));

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_family_id() to authenticated;
revoke execute on function
  public.server_now(), public.expire_stale_requests(), public.create_family(text), public.join_family(text),
  public.leave_family(), public.remove_member(uuid), public.rotate_invite_code(),
  public.create_verification_request(uuid,text), public.respond_to_request(uuid,boolean),
  public.cancel_request(uuid) from public, anon;
grant execute on function
  public.server_now(), public.expire_stale_requests(), public.create_family(text), public.join_family(text),
  public.leave_family(), public.remove_member(uuid), public.rotate_invite_code(),
  public.create_verification_request(uuid,text), public.respond_to_request(uuid,boolean),
  public.cancel_request(uuid) to authenticated;

-- Live updates (Supabase Realtime applies the read policies above)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.verification_requests, public.family_members;
  end if;
end $$;
