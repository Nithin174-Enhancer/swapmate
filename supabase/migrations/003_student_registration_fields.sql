-- =============================================================================
-- Migration 003: Student Registration Fields (register_number, department,
-- academic_year) + Exact Index Verification + Strict auth.users Trigger Check
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Strict pre-check of existing register_number values (no silent rewrites)
-- -----------------------------------------------------------------------------
do $$
declare
  v_bad_reg integer := 0;
  v_dup_reg integer := 0;
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'register_number'
  ) then
    select count(*) into v_bad_reg
    from public.profiles
    where register_number is not null
      and (
        register_number = ''
        or register_number <> btrim(register_number)
        or register_number !~ '^[A-Za-z0-9]{8}$'
      );

    if v_bad_reg > 0 then
      raise exception 'Aborting migration 003: % existing profile(s) have empty, whitespace-padded, or non-8-char alphanumeric register_number values. Correct those rows manually first.', v_bad_reg;
    end if;

    select count(*) into v_dup_reg
    from (
      select lower(register_number)
      from public.profiles
      where register_number is not null
      group by lower(register_number)
      having count(*) > 1
    ) d;

    if v_dup_reg > 0 then
      raise exception 'Aborting migration 003: % case-insensitive duplicate register_number value(s) found.', v_dup_reg;
    end if;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 2. Add student fields + exact CHECK & catalog-level index verification
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists register_number text,
  add column if not exists department text not null default '',
  add column if not exists academic_year text not null default '';

create or replace function public.profiles_normalize_student_fields()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.register_number is not null then
    new.register_number := nullif(btrim(new.register_number), '');
  end if;
  new.department := coalesce(btrim(new.department), '');
  new.academic_year := coalesce(btrim(new.academic_year), '');
  return new;
end;
$$;

drop trigger if exists trg_profiles_normalize_student_fields on public.profiles;
create trigger trg_profiles_normalize_student_fields
  before insert or update on public.profiles
  for each row execute procedure public.profiles_normalize_student_fields();

do $$
declare
  v_def text;
  v_norm text;
  v_idx record;
  v_norm_idx text;
  v_norm_pred text;
begin
  select pg_catalog.pg_get_constraintdef(oid) into v_def
  from pg_catalog.pg_constraint
  where conrelid = 'public.profiles'::regclass
    and conname = 'profiles_register_number_format_check';

  if v_def is null then
    alter table public.profiles
      add constraint profiles_register_number_format_check
      check (register_number is null or register_number ~ '^[A-Za-z0-9]{8}$');
  else
    v_norm := regexp_replace(v_def, '\s+', ' ', 'g');
    if v_norm !~ '^CHECK \(\(?\(?register_number IS NULL\)? OR \(?register_number ~ ''\^\[A-Za-z0-9\]\{8\}\$''(?:::(?:text|character varying|varchar))?\)?\)?\)$' then
      raise exception 'Existing constraint profiles_register_number_format_check has unexpected definition (%). Manual review required.', v_def;
    end if;
  end if;

  select
    tbl.oid as tbl_oid,
    ix.indisunique,
    ix.indisvalid,
    ix.indisready,
    ix.indnatts,
    ix.indnkeyatts,
    am.amname,
    pg_catalog.pg_get_expr(ix.indexprs, ix.indrelid) as index_exprs,
    pg_catalog.pg_get_expr(ix.indpred, ix.indrelid) as pred_expr,
    pg_catalog.pg_get_indexdef(idx.oid) as idx_def
  into v_idx
  from pg_catalog.pg_class idx
  join pg_catalog.pg_namespace ns on ns.oid = idx.relnamespace
  join pg_catalog.pg_index ix on ix.indexrelid = idx.oid
  join pg_catalog.pg_class tbl on tbl.oid = ix.indrelid
  join pg_catalog.pg_am am on am.oid = idx.relam
  where ns.nspname = 'public'
    and idx.relname = 'profiles_register_number_unique_idx'
    and idx.relkind = 'i';

  if found then
    v_norm_idx := regexp_replace(coalesce(v_idx.index_exprs, ''), '\s+', ' ', 'g');
    v_norm_pred := regexp_replace(coalesce(v_idx.pred_expr, ''), '\s+', ' ', 'g');

    if v_idx.tbl_oid <> 'public.profiles'::regclass
       or v_idx.indisunique is distinct from true
       or v_idx.indisvalid is distinct from true
       or v_idx.indisready is distinct from true
       or v_idx.indnatts <> 1
       or v_idx.indnkeyatts <> 1
       or v_idx.amname <> 'btree'
       or v_norm_idx <> 'lower(register_number)'
       or v_norm_pred !~ '^\(?register_number IS NOT NULL\)?$' then
      raise exception 'Existing index "profiles_register_number_unique_idx" does not match expected definition (%). Manual review required.', v_idx.idx_def;
    end if;
  else
    create unique index profiles_register_number_unique_idx
      on public.profiles (lower(register_number))
      where register_number is not null;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 3. Update handle_new_user() and verify strictly enabled AFTER INSERT ROW
--    trigger on auth.users (no UPDATE/DELETE/TRUNCATE events, no duplicates)
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_reg text;
begin
  v_reg := nullif(btrim(new.raw_user_meta_data->>'register_number'), '');

  insert into public.profiles (
    id,
    full_name,
    avatar_url,
    location,
    register_number,
    department,
    academic_year
  )
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      split_part(new.email, '@', 1)
    ),
    coalesce(
      new.raw_user_meta_data->>'avatar_url',
      new.raw_user_meta_data->>'picture'
    ),
    coalesce(new.raw_user_meta_data->>'location', ''),
    v_reg,
    coalesce(new.raw_user_meta_data->>'department', ''),
    coalesce(new.raw_user_meta_data->>'academic_year', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

do $$
declare
  v_exact_count integer;
  v_bad_handler_count integer;
  v_conflicting_name_exists boolean;
begin
  -- Bitmask 127 = INSTEAD(64)|TRUNCATE(32)|UPDATE(16)|DELETE(8)|INSERT(4)|BEFORE(2)|ROW(1)
  -- Exact value 5 = AFTER INSERT FOR EACH ROW ONLY (no UPDATE/DELETE/TRUNCATE)
  select count(*) into v_bad_handler_count
  from pg_catalog.pg_trigger tg
  join pg_catalog.pg_proc p on p.oid = tg.tgfoid
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where tg.tgrelid = 'auth.users'::regclass
    and not tg.tgisinternal
    and n.nspname = 'public'
    and p.proname = 'handle_new_user'
    and (tg.tgenabled not in ('O', 'A') or (tg.tgtype & 127) <> 5);

  if v_bad_handler_count > 0 then
    raise exception 'Found % trigger(s) on auth.users calling public.handle_new_user() with wrong events, timing, or disabled state. Inspect auth.users triggers manually.', v_bad_handler_count;
  end if;

  select count(*) into v_exact_count
  from pg_catalog.pg_trigger tg
  join pg_catalog.pg_proc p on p.oid = tg.tgfoid
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where tg.tgrelid = 'auth.users'::regclass
    and not tg.tgisinternal
    and tg.tgenabled in ('O', 'A')
    and (tg.tgtype & 127) = 5
    and n.nspname = 'public'
    and p.proname = 'handle_new_user';

  if v_exact_count = 1 then
    raise notice 'Verified exact enabled AFTER INSERT FOR EACH ROW (INSERT-only) trigger on auth.users calling public.handle_new_user().';
    return;
  elsif v_exact_count > 1 then
    raise exception 'Found % duplicate triggers on auth.users calling public.handle_new_user(). Remove duplicates manually.', v_exact_count;
  end if;

  select exists (
    select 1
    from pg_catalog.pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgname = 'on_auth_user_created'
      and not tgisinternal
  ) into v_conflicting_name_exists;

  if v_conflicting_name_exists then
    raise exception 'Trigger "on_auth_user_created" already exists on auth.users calling a different function. Manual review required.';
  end if;

  create trigger on_auth_user_created
    after insert on auth.users
    for each row execute procedure public.handle_new_user();

  raise notice 'Created exact AFTER INSERT FOR EACH ROW trigger "on_auth_user_created" on auth.users.';
end $$;
