-- =============================================================================
-- Migration 002: Swap / Give away / Lend Workflows, 1-Hour Expiry,
-- Dual Confirmation, Exact Constraint & Index Verification, Consistent Locking,
-- Hardened RLS, Item Integrity Guards (F1-F4), Grace Expiry (F5),
-- Single-Transaction Execution (F6), and Mandatory Supabase pg_cron Expiry
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Strict pre-flight checks (abort without modifying existing data)
-- -----------------------------------------------------------------------------
do $$
declare
  v_bad_items integer;
  v_bad_reqs integer;
  v_bad_req_types integer := 0;
  v_bad_rels integer;
  v_orphan_items integer;
  v_dup_target integer;
  v_dup_offered integer;
  v_cross_reserved integer;
  v_dup_user_req integer;
begin
  select count(*) into v_bad_items
  from public.items
  where status is null
     or status not in ('available', 'pending', 'swapped', 'given', 'borrowed', 'unavailable')
     or listing_type is null
     or listing_type not in ('Swap', 'Give away', 'Lend');

  if v_bad_items > 0 then
    raise exception 'Aborting migration 002: % row(s) in public.items have NULL or unsupported status/listing_type.', v_bad_items;
  end if;

  select count(*) into v_bad_reqs
  from public.swap_requests
  where status is null
     or status not in ('pending', 'accepted', 'borrowed', 'declined', 'completed', 'cancelled');

  if v_bad_reqs > 0 then
    raise exception 'Aborting migration 002: % row(s) in public.swap_requests have NULL or unsupported status.', v_bad_reqs;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'swap_requests'
      and column_name = 'request_type'
  ) then
    execute $q$
      select count(*)
      from public.swap_requests sr
      left join public.items t on t.id = sr.item_id
      where sr.request_type is null
         or sr.request_type not in ('Swap', 'Give away', 'Lend')
         or t.id is null
         or sr.request_type <> t.listing_type
    $q$ into v_bad_req_types;

    if v_bad_req_types > 0 then
      raise exception 'Aborting migration 002: % row(s) in public.swap_requests have NULL, invalid, or mismatched request_type.', v_bad_req_types;
    end if;
  end if;

  select count(*) into v_bad_rels
  from public.swap_requests sr
  left join public.items t on t.id = sr.item_id
  left join public.items o on o.id = sr.offered_item_id
  where t.id is null
     or sr.requester_id = t.owner_id
     or (
       t.listing_type = 'Swap'
       and sr.status in ('pending', 'accepted', 'borrowed', 'completed')
       and sr.offered_item_id is null
     )
     or (t.listing_type in ('Give away', 'Lend') and sr.offered_item_id is not null)
     or sr.offered_item_id = sr.item_id
     or (sr.offered_item_id is not null and (o.id is null or o.owner_id <> sr.requester_id))
     or (sr.status = 'pending' and (
          t.status <> 'available'
          or (o.id is not null and o.status <> 'available')
        ))
     or (sr.status = 'accepted' and (
          t.status <> 'pending'
          or (o.id is not null and o.status <> 'pending')
        ))
     or (sr.status = 'borrowed' and (
          t.listing_type <> 'Lend' or t.status <> 'borrowed'
        ));

  if v_bad_rels > 0 then
    raise exception 'Aborting migration 002: % row(s) in public.swap_requests failed availability, relationship, or reservation consistency checks.', v_bad_rels;
  end if;

  select count(*) into v_orphan_items
  from public.items i
  where (
      i.status = 'pending'
      and not exists (
        select 1 from public.swap_requests sr
        where sr.status = 'accepted'
          and (sr.item_id = i.id or sr.offered_item_id = i.id)
      )
    )
    or (
      i.status = 'borrowed'
      and not exists (
        select 1 from public.swap_requests sr
        where sr.status = 'borrowed'
          and sr.item_id = i.id
      )
    );

  if v_orphan_items > 0 then
    raise exception 'Aborting migration 002: % item(s) are in pending/borrowed status without a matching active swap_request.', v_orphan_items;
  end if;

  select count(*) into v_dup_target
  from (
    select item_id from public.swap_requests
    where status in ('accepted', 'borrowed')
    group by item_id having count(*) > 1
  ) x;

  select count(*) into v_dup_offered
  from (
    select offered_item_id from public.swap_requests
    where offered_item_id is not null and status in ('accepted', 'borrowed')
    group by offered_item_id having count(*) > 1
  ) x;

  select count(*) into v_cross_reserved
  from public.swap_requests sr1
  join public.swap_requests sr2
    on sr1.id <> sr2.id
   and sr1.item_id = sr2.offered_item_id
  where sr1.status in ('accepted', 'borrowed')
    and sr2.status in ('accepted', 'borrowed');

  select count(*) into v_dup_user_req
  from (
    select item_id, requester_id from public.swap_requests
    where status in ('pending', 'accepted', 'borrowed')
    group by item_id, requester_id having count(*) > 1
  ) x;

  if v_dup_target > 0 or v_dup_offered > 0 or v_cross_reserved > 0 or v_dup_user_req > 0 then
    raise exception 'Aborting migration 002: conflicting active requests exist (target=%, offered=%, cross=%, per_user=%).',
      v_dup_target, v_dup_offered, v_cross_reserved, v_dup_user_req;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 2. Exact status CHECK constraint verification & safe replacement
-- -----------------------------------------------------------------------------
do $$
declare
  v_rec record;
  v_norm text;
  v_inner text;
  v_vals text[];
  v_items_legacy constant text[] := array['available', 'pending', 'swapped', 'unavailable'];
  v_items_target constant text[] := array['available', 'borrowed', 'given', 'pending', 'swapped', 'unavailable'];
  v_reqs_legacy  constant text[] := array['accepted', 'cancelled', 'completed', 'declined', 'pending'];
  v_reqs_target  constant text[] := array['accepted', 'borrowed', 'cancelled', 'completed', 'declined', 'pending'];
  v_items_has_target boolean := false;
  v_reqs_has_target  boolean := false;
begin
  for v_rec in
    select c.conname, pg_catalog.pg_get_constraintdef(c.oid) as condef
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a
      on a.attrelid = c.conrelid
     and a.attnum = c.conkey[1]
    where c.conrelid = 'public.items'::regclass
      and c.contype = 'c'
      and array_length(c.conkey, 1) = 1
      and a.attname = 'status'
  loop
    v_norm := regexp_replace(v_rec.condef, '\s+', ' ', 'g');
    v_inner := substring(
      v_norm
      from '^CHECK \(\(?status = ANY \(ARRAY\[((?:''[^'']+''(?:::(?:text|character varying|varchar))?(?:, ''[^'']+''(?:::(?:text|character varying|varchar))?)*))\]\)\)?\)$'
    );

    if v_inner is null then
      raise exception 'Unrecognized status constraint "%" on public.items (%). Manual review required.',
        v_rec.conname, v_rec.condef;
    end if;

    select array_agg(m[1] order by m[1])
    into v_vals
    from regexp_matches(v_inner, '''([^'']+)''', 'g') as m;

    if v_rec.conname = 'items_status_check' and v_vals = v_items_target then
      v_items_has_target := true;
      raise notice 'Preserving exact target constraint "%" on public.items: %', v_rec.conname, v_rec.condef;
    elsif v_vals = v_items_legacy then
      raise notice 'Replacing exact legacy constraint "%" on public.items: %', v_rec.conname, v_rec.condef;
      execute format('alter table public.items drop constraint %I', v_rec.conname);
    else
      raise exception 'Status constraint "%" on public.items has unexpected allowed values (%: %). Manual review required.',
        v_rec.conname, v_vals, v_rec.condef;
    end if;
  end loop;

  alter table public.items
    alter column status set default 'available',
    alter column status set not null;

  if not v_items_has_target then
    if exists (
      select 1 from pg_catalog.pg_constraint
      where conrelid = 'public.items'::regclass
        and conname = 'items_status_check'
    ) then
      raise exception 'Constraint name "items_status_check" already exists on public.items with an unexpected definition.';
    end if;

    alter table public.items
      add constraint items_status_check
      check (status in ('available', 'pending', 'swapped', 'given', 'borrowed', 'unavailable'));
  end if;

  for v_rec in
    select c.conname, pg_catalog.pg_get_constraintdef(c.oid) as condef
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a
      on a.attrelid = c.conrelid
     and a.attnum = c.conkey[1]
    where c.conrelid = 'public.swap_requests'::regclass
      and c.contype = 'c'
      and array_length(c.conkey, 1) = 1
      and a.attname = 'status'
  loop
    v_norm := regexp_replace(v_rec.condef, '\s+', ' ', 'g');
    v_inner := substring(
      v_norm
      from '^CHECK \(\(?status = ANY \(ARRAY\[((?:''[^'']+''(?:::(?:text|character varying|varchar))?(?:, ''[^'']+''(?:::(?:text|character varying|varchar))?)*))\]\)\)?\)$'
    );

    if v_inner is null then
      raise exception 'Unrecognized status constraint "%" on public.swap_requests (%). Manual review required.',
        v_rec.conname, v_rec.condef;
    end if;

    select array_agg(m[1] order by m[1])
    into v_vals
    from regexp_matches(v_inner, '''([^'']+)''', 'g') as m;

    if v_rec.conname = 'swap_requests_status_check' and v_vals = v_reqs_target then
      v_reqs_has_target := true;
      raise notice 'Preserving exact target constraint "%" on public.swap_requests: %', v_rec.conname, v_rec.condef;
    elsif v_vals = v_reqs_legacy then
      raise notice 'Replacing exact legacy constraint "%" on public.swap_requests: %', v_rec.conname, v_rec.condef;
      execute format('alter table public.swap_requests drop constraint %I', v_rec.conname);
    else
      raise exception 'Status constraint "%" on public.swap_requests has unexpected allowed values (%: %). Manual review required.',
        v_rec.conname, v_vals, v_rec.condef;
    end if;
  end loop;

  alter table public.swap_requests
    alter column status set default 'pending',
    alter column status set not null;

  if not v_reqs_has_target then
    if exists (
      select 1 from pg_catalog.pg_constraint
      where conrelid = 'public.swap_requests'::regclass
        and conname = 'swap_requests_status_check'
    ) then
      raise exception 'Constraint name "swap_requests_status_check" already exists on public.swap_requests with an unexpected definition.';
    end if;

    alter table public.swap_requests
      add constraint swap_requests_status_check
      check (status in ('pending', 'accepted', 'borrowed', 'declined', 'completed', 'cancelled'));
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 3. Add workflow, expiry, and dual-confirmation columns + exact CHECK checks
-- -----------------------------------------------------------------------------
alter table public.swap_requests
  add column if not exists request_type text,
  add column if not exists expires_at timestamptz,
  add column if not exists owner_handover_confirmed_at timestamptz,
  add column if not exists requester_handover_confirmed_at timestamptz,
  add column if not exists owner_return_confirmed_at timestamptz,
  add column if not exists requester_return_confirmed_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists expired_at timestamptz;

update public.swap_requests sr
set request_type = i.listing_type
from public.items i
where i.id = sr.item_id
  and sr.request_type is null;

do $$
declare
  v_bad_types integer;
begin
  select count(*) into v_bad_types
  from public.swap_requests sr
  join public.items i on i.id = sr.item_id
  where sr.request_type is null
     or sr.request_type not in ('Swap', 'Give away', 'Lend')
     or sr.request_type <> i.listing_type;

  if v_bad_types > 0 then
    raise exception 'Aborting migration 002: % row(s) have NULL, invalid, or mismatched request_type.', v_bad_types;
  end if;
end $$;

-- F5: Preserve created_at + 1 hour for historical rows, and give existing
-- pre-migration active ('pending', 'accepted') rows a 1-hour grace period
-- from migration time. All new rows strictly use created_at + 1 hour.
update public.swap_requests
set expires_at = case
  when status in ('pending', 'accepted')
    then greatest(created_at + interval '1 hour', now() + interval '1 hour')
  else created_at + interval '1 hour'
end
where expires_at is null;

alter table public.swap_requests
  alter column request_type set not null,
  alter column expires_at set default (now() + interval '1 hour'),
  alter column expires_at set not null;

do $$
declare
  v_def text;
  v_norm text;
  v_inner text;
  v_vals text[];
  v_non_swap_expr constant text :=
    '\(\(?request_type = ANY \(ARRAY\[(?:''Give away''(?:::(?:text|character varying|varchar))?, ''Lend''(?:::(?:text|character varying|varchar))?|''Lend''(?:::(?:text|character varying|varchar))?, ''Give away''(?:::(?:text|character varying|varchar))?)\]\)\)? AND \(?offered_item_id IS NULL\)?\)';
  v_swap_expr constant text :=
    '\(\(?request_type = ''Swap''(?:::(?:text|character varying|varchar))?\)? AND \((?:\(?offered_item_id IS NOT NULL\)? OR \(?status = ANY \(ARRAY\[(?:''cancelled''(?:::(?:text|character varying|varchar))?, ''declined''(?:::(?:text|character varying|varchar))?|''declined''(?:::(?:text|character varying|varchar))?, ''cancelled''(?:::(?:text|character varying|varchar))?)\]\)\)?|\(?status = ANY \(ARRAY\[(?:''cancelled''(?:::(?:text|character varying|varchar))?, ''declined''(?:::(?:text|character varying|varchar))?|''declined''(?:::(?:text|character varying|varchar))?, ''cancelled''(?:::(?:text|character varying|varchar))?)\]\)\)? OR \(?offered_item_id IS NOT NULL\)?)\)\)';
  v_swap_branch_ok boolean;
  v_non_swap_branch_ok boolean;
begin
  select pg_catalog.pg_get_constraintdef(oid) into v_def
  from pg_catalog.pg_constraint
  where conrelid = 'public.swap_requests'::regclass
    and conname = 'swap_requests_request_type_check';

  if v_def is null then
    alter table public.swap_requests
      add constraint swap_requests_request_type_check
      check (request_type in ('Swap', 'Give away', 'Lend'));
  else
    v_norm := regexp_replace(v_def, '\s+', ' ', 'g');
    v_inner := substring(
      v_norm
      from '^CHECK \(\(?request_type = ANY \(ARRAY\[((?:''[^'']+''(?:::(?:text|character varying|varchar))?(?:, ''[^'']+''(?:::(?:text|character varying|varchar))?)*))\]\)\)?\)$'
    );
    if v_inner is not null then
      select array_agg(m[1] order by m[1]) into v_vals
      from regexp_matches(v_inner, '''([^'']+)''', 'g') as m;
    end if;
    if v_vals is distinct from array['Give away', 'Lend', 'Swap']::text[] then
      raise exception 'Existing constraint swap_requests_request_type_check has unexpected definition (%). Manual review required.', v_def;
    end if;
  end if;

  select pg_catalog.pg_get_constraintdef(oid) into v_def
  from pg_catalog.pg_constraint
  where conrelid = 'public.swap_requests'::regclass
    and conname = 'swap_requests_offered_item_required_for_swap_check';

  if v_def is null then
    alter table public.swap_requests
      add constraint swap_requests_offered_item_required_for_swap_check
      check (
        (request_type in ('Give away', 'Lend') and offered_item_id is null)
        or (
          request_type = 'Swap'
          and (
            offered_item_id is not null
            or status in ('cancelled', 'declined')
          )
        )
      );
  else
    v_norm := regexp_replace(v_def, '\s+', ' ', 'g');
    v_non_swap_branch_ok := (
      v_norm ~ ('^CHECK \(\(?' || v_non_swap_expr || ' OR ' || v_swap_expr || '\)?\)$')
    );
    v_swap_branch_ok := (
      v_norm ~ ('^CHECK \(\(?' || v_swap_expr || ' OR ' || v_non_swap_expr || '\)?\)$')
    );

    if not (v_swap_branch_ok or v_non_swap_branch_ok) then
      raise exception 'Existing constraint swap_requests_offered_item_required_for_swap_check has unexpected definition (%). Manual review required.', v_def;
    end if;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 4. Exact catalog + sorted-array index verification & creation
-- -----------------------------------------------------------------------------
do $$
declare
  v_idx record;
  v_pred text;
  v_inner text;
  v_pred_vals text[];
begin
  -- 4a) swap_requests_expiry_idx
  select
    tbl.oid as tbl_oid,
    ix.indisunique,
    ix.indisvalid,
    ix.indisready,
    ix.indnatts,
    ix.indnkeyatts,
    am.amname,
    (
      select array_agg(a.attname::text order by k.ord)
      from unnest(ix.indkey::smallint[]) with ordinality as k(attnum, ord)
      join pg_catalog.pg_attribute a
        on a.attrelid = ix.indrelid
       and a.attnum = k.attnum
      where k.ord <= ix.indnkeyatts
    ) as col_names,
    pg_catalog.pg_get_expr(ix.indpred, ix.indrelid) as pred_expr,
    pg_catalog.pg_get_indexdef(idx.oid) as idx_def
  into v_idx
  from pg_catalog.pg_class idx
  join pg_catalog.pg_namespace ns on ns.oid = idx.relnamespace
  join pg_catalog.pg_index ix on ix.indexrelid = idx.oid
  join pg_catalog.pg_class tbl on tbl.oid = ix.indrelid
  join pg_catalog.pg_am am on am.oid = idx.relam
  where ns.nspname = 'public'
    and idx.relname = 'swap_requests_expiry_idx'
    and idx.relkind = 'i';

  if found then
    v_pred := regexp_replace(coalesce(v_idx.pred_expr, ''), '\s+', ' ', 'g');
    v_inner := substring(
      v_pred
      from '^\(?status = ANY \(ARRAY\[((?:''[^'']+''(?:::(?:text|character varying|varchar))?(?:, ''[^'']+''(?:::(?:text|character varying|varchar))?)*))\]\)\)?$'
    );
    v_pred_vals := null;
    if v_inner is not null then
      select array_agg(m[1] order by m[1]) into v_pred_vals
      from regexp_matches(v_inner, '''([^'']+)''', 'g') as m;
    end if;

    if v_idx.tbl_oid <> 'public.swap_requests'::regclass
       or v_idx.indisunique is distinct from false
       or v_idx.indisvalid is distinct from true
       or v_idx.indisready is distinct from true
       or v_idx.indnatts <> 1
       or v_idx.indnkeyatts <> 1
       or v_idx.amname <> 'btree'
       or v_idx.col_names is distinct from array['expires_at']::text[]
       or v_pred_vals is distinct from array['accepted', 'pending']::text[] then
      raise exception 'Existing index "swap_requests_expiry_idx" does not match expected definition (%). Manual review required.', v_idx.idx_def;
    end if;
  else
    create index swap_requests_expiry_idx
      on public.swap_requests (expires_at)
      where status in ('pending', 'accepted');
  end if;

  -- 4b) swap_requests_one_reserved_target_idx
  select
    tbl.oid as tbl_oid, ix.indisunique, ix.indisvalid, ix.indisready,
    ix.indnatts, ix.indnkeyatts, am.amname,
    (
      select array_agg(a.attname::text order by k.ord)
      from unnest(ix.indkey::smallint[]) with ordinality as k(attnum, ord)
      join pg_catalog.pg_attribute a
        on a.attrelid = ix.indrelid
       and a.attnum = k.attnum
      where k.ord <= ix.indnkeyatts
    ) as col_names,
    pg_catalog.pg_get_expr(ix.indpred, ix.indrelid) as pred_expr,
    pg_catalog.pg_get_indexdef(idx.oid) as idx_def
  into v_idx
  from pg_catalog.pg_class idx
  join pg_catalog.pg_namespace ns on ns.oid = idx.relnamespace
  join pg_catalog.pg_index ix on ix.indexrelid = idx.oid
  join pg_catalog.pg_class tbl on tbl.oid = ix.indrelid
  join pg_catalog.pg_am am on am.oid = idx.relam
  where ns.nspname = 'public'
    and idx.relname = 'swap_requests_one_reserved_target_idx'
    and idx.relkind = 'i';

  if found then
    v_pred := regexp_replace(coalesce(v_idx.pred_expr, ''), '\s+', ' ', 'g');
    v_inner := substring(
      v_pred
      from '^\(?status = ANY \(ARRAY\[((?:''[^'']+''(?:::(?:text|character varying|varchar))?(?:, ''[^'']+''(?:::(?:text|character varying|varchar))?)*))\]\)\)?$'
    );
    v_pred_vals := null;
    if v_inner is not null then
      select array_agg(m[1] order by m[1]) into v_pred_vals
      from regexp_matches(v_inner, '''([^'']+)''', 'g') as m;
    end if;

    if v_idx.tbl_oid <> 'public.swap_requests'::regclass
       or v_idx.indisunique is distinct from true
       or v_idx.indisvalid is distinct from true
       or v_idx.indisready is distinct from true
       or v_idx.indnatts <> 1
       or v_idx.indnkeyatts <> 1
       or v_idx.amname <> 'btree'
       or v_idx.col_names is distinct from array['item_id']::text[]
       or v_pred_vals is distinct from array['accepted', 'borrowed']::text[] then
      raise exception 'Existing index "swap_requests_one_reserved_target_idx" does not match expected definition (%). Manual review required.', v_idx.idx_def;
    end if;
  else
    create unique index swap_requests_one_reserved_target_idx
      on public.swap_requests (item_id)
      where status in ('accepted', 'borrowed');
  end if;

  -- 4c) swap_requests_one_reserved_offered_idx
  select
    tbl.oid as tbl_oid, ix.indisunique, ix.indisvalid, ix.indisready,
    ix.indnatts, ix.indnkeyatts, am.amname,
    (
      select array_agg(a.attname::text order by k.ord)
      from unnest(ix.indkey::smallint[]) with ordinality as k(attnum, ord)
      join pg_catalog.pg_attribute a
        on a.attrelid = ix.indrelid
       and a.attnum = k.attnum
      where k.ord <= ix.indnkeyatts
    ) as col_names,
    pg_catalog.pg_get_expr(ix.indpred, ix.indrelid) as pred_expr,
    pg_catalog.pg_get_indexdef(idx.oid) as idx_def
  into v_idx
  from pg_catalog.pg_class idx
  join pg_catalog.pg_namespace ns on ns.oid = idx.relnamespace
  join pg_catalog.pg_index ix on ix.indexrelid = idx.oid
  join pg_catalog.pg_class tbl on tbl.oid = ix.indrelid
  join pg_catalog.pg_am am on am.oid = idx.relam
  where ns.nspname = 'public'
    and idx.relname = 'swap_requests_one_reserved_offered_idx'
    and idx.relkind = 'i';

  if found then
    v_pred := regexp_replace(coalesce(v_idx.pred_expr, ''), '\s+', ' ', 'g');
    v_inner := coalesce(
      substring(
        v_pred
        from '^\(?\(offered_item_id IS NOT NULL\) AND \(status = ANY \(ARRAY\[((?:''[^'']+''(?:::(?:text|character varying|varchar))?(?:, ''[^'']+''(?:::(?:text|character varying|varchar))?)*))\]\)\)\)?$'
      ),
      substring(
        v_pred
        from '^\(?\(status = ANY \(ARRAY\[((?:''[^'']+''(?:::(?:text|character varying|varchar))?(?:, ''[^'']+''(?:::(?:text|character varying|varchar))?)*))\]\)\) AND \(offered_item_id IS NOT NULL\)\)?$'
      )
    );
    v_pred_vals := null;
    if v_inner is not null then
      select array_agg(m[1] order by m[1]) into v_pred_vals
      from regexp_matches(v_inner, '''([^'']+)''', 'g') as m;
    end if;

    if v_idx.tbl_oid <> 'public.swap_requests'::regclass
       or v_idx.indisunique is distinct from true
       or v_idx.indisvalid is distinct from true
       or v_idx.indisready is distinct from true
       or v_idx.indnatts <> 1
       or v_idx.indnkeyatts <> 1
       or v_idx.amname <> 'btree'
       or v_idx.col_names is distinct from array['offered_item_id']::text[]
       or v_pred_vals is distinct from array['accepted', 'borrowed']::text[] then
      raise exception 'Existing index "swap_requests_one_reserved_offered_idx" does not match expected definition (%). Manual review required.', v_idx.idx_def;
    end if;
  else
    create unique index swap_requests_one_reserved_offered_idx
      on public.swap_requests (offered_item_id)
      where offered_item_id is not null and status in ('accepted', 'borrowed');
  end if;

  -- 4d) swap_requests_one_active_per_user_idx
  select
    tbl.oid as tbl_oid, ix.indisunique, ix.indisvalid, ix.indisready,
    ix.indnatts, ix.indnkeyatts, am.amname,
    (
      select array_agg(a.attname::text order by k.ord)
      from unnest(ix.indkey::smallint[]) with ordinality as k(attnum, ord)
      join pg_catalog.pg_attribute a
        on a.attrelid = ix.indrelid
       and a.attnum = k.attnum
      where k.ord <= ix.indnkeyatts
    ) as col_names,
    pg_catalog.pg_get_expr(ix.indpred, ix.indrelid) as pred_expr,
    pg_catalog.pg_get_indexdef(idx.oid) as idx_def
  into v_idx
  from pg_catalog.pg_class idx
  join pg_catalog.pg_namespace ns on ns.oid = idx.relnamespace
  join pg_catalog.pg_index ix on ix.indexrelid = idx.oid
  join pg_catalog.pg_class tbl on tbl.oid = ix.indrelid
  join pg_catalog.pg_am am on am.oid = idx.relam
  where ns.nspname = 'public'
    and idx.relname = 'swap_requests_one_active_per_user_idx'
    and idx.relkind = 'i';

  if found then
    v_pred := regexp_replace(coalesce(v_idx.pred_expr, ''), '\s+', ' ', 'g');
    v_inner := substring(
      v_pred
      from '^\(?status = ANY \(ARRAY\[((?:''[^'']+''(?:::(?:text|character varying|varchar))?(?:, ''[^'']+''(?:::(?:text|character varying|varchar))?)*))\]\)\)?$'
    );
    v_pred_vals := null;
    if v_inner is not null then
      select array_agg(m[1] order by m[1]) into v_pred_vals
      from regexp_matches(v_inner, '''([^'']+)''', 'g') as m;
    end if;

    if v_idx.tbl_oid <> 'public.swap_requests'::regclass
       or v_idx.indisunique is distinct from true
       or v_idx.indisvalid is distinct from true
       or v_idx.indisready is distinct from true
       or v_idx.indnatts <> 2
       or v_idx.indnkeyatts <> 2
       or v_idx.amname <> 'btree'
       or v_idx.col_names is distinct from array['item_id', 'requester_id']::text[]
       or v_pred_vals is distinct from array['accepted', 'borrowed', 'pending']::text[] then
      raise exception 'Existing index "swap_requests_one_active_per_user_idx" does not match expected definition (%). Manual review required.', v_idx.idx_def;
    end if;
  else
    create unique index swap_requests_one_active_per_user_idx
      on public.swap_requests (item_id, requester_id)
      where status in ('pending', 'accepted', 'borrowed');
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 5. Triggers & FK hardening:
--    - F1: Pin new items to 'available'; revoke direct UPDATE(status) + RPC
--    - F2: Lock items.listing_type while requests exist
--    - F3: ON DELETE RESTRICT on offered_item_id + explicit guarded nullify
--    - F4: Block deleting items in active/completed transactions
--    - Item-first FOR UPDATE locking on INSERT + immutable UPDATE lock
-- -----------------------------------------------------------------------------

-- F3: Replace offered_item_id FK with ON DELETE RESTRICT so PostgreSQL never
-- runs an implicit RI SET NULL UPDATE that fights swap_requests_before_update().
do $$
declare
  v_fk record;
begin
  select c.conname, c.confdeltype
  into v_fk
  from pg_catalog.pg_constraint c
  join pg_catalog.pg_attribute a
    on a.attrelid = c.conrelid
   and a.attnum = c.conkey[1]
  where c.conrelid = 'public.swap_requests'::regclass
    and c.contype = 'f'
    and array_length(c.conkey, 1) = 1
    and a.attname = 'offered_item_id';

  if not found then
    alter table public.swap_requests
      add constraint swap_requests_offered_item_id_fkey
      foreign key (offered_item_id) references public.items(id) on delete restrict;
  elsif v_fk.conname = 'swap_requests_offered_item_id_fkey' and v_fk.confdeltype = 'r' then
    raise notice 'Preserving exact FK "%" (ON DELETE RESTRICT) on public.swap_requests.offered_item_id.', v_fk.conname;
  elsif v_fk.confdeltype in ('n', 'a', 'r') then
    raise notice 'Replacing FK "%" (confdeltype=%) with swap_requests_offered_item_id_fkey ON DELETE RESTRICT.',
      v_fk.conname, v_fk.confdeltype;
    execute format('alter table public.swap_requests drop constraint %I', v_fk.conname);
    alter table public.swap_requests
      add constraint swap_requests_offered_item_id_fkey
      foreign key (offered_item_id) references public.items(id) on delete restrict;
  else
    raise exception 'Unexpected FK "%" (confdeltype=%) on public.swap_requests.offered_item_id. Manual review required.',
      v_fk.conname, v_fk.confdeltype;
  end if;
end $$;

-- F1a: Force every newly inserted item to start as 'available'
create or replace function public.items_before_insert_defaults()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  new.status := 'available';
  return new;
end;
$$;

revoke all on function public.items_before_insert_defaults() from public, anon, authenticated;

drop trigger if exists trg_items_before_insert_defaults on public.items;
create trigger trg_items_before_insert_defaults
  before insert on public.items
  for each row execute procedure public.items_before_insert_defaults();

-- F2: Prevent changing listing_type after requests exist (serialized on Level 1 items lock)
create or replace function public.items_before_update_guard()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.listing_type is distinct from old.listing_type then
    if exists (
      select 1 from public.swap_requests sr
      where sr.item_id = old.id
    ) then
      raise exception 'Listing type cannot be changed after requests exist for this item. Create a new listing instead.';
    end if;

    if exists (
      select 1 from public.swap_requests sr
      where sr.offered_item_id = old.id
        and sr.status in ('pending', 'accepted', 'borrowed')
    ) then
      raise exception 'Listing type cannot be changed while this item is offered in an active swap request.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.items_before_update_guard() from public, anon, authenticated;

drop trigger if exists trg_items_before_update_guard on public.items;
create trigger trg_items_before_update_guard
  before update on public.items
  for each row execute procedure public.items_before_update_guard();

-- F3 + F4: Prevent deleting items in active/completed transactions or pending offered swaps;
-- safely nullify offered_item_id on all historical cancelled/declined Swap rows referencing old.id.
create or replace function public.items_before_delete_guard()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_lock_id uuid;
begin
  if old.status in ('pending', 'borrowed') then
    raise exception 'Cannot delete an item while it is reserved or borrowed in an active transaction.';
  end if;

  if exists (
    select 1 from public.swap_requests sr
    where sr.status in ('accepted', 'borrowed', 'completed')
      and (sr.item_id = old.id or sr.offered_item_id = old.id)
  ) then
    raise exception 'Cannot delete an item with accepted, borrowed, or completed transaction history. Mark it unavailable instead.';
  end if;

  if exists (
    select 1 from public.swap_requests sr
    where sr.status = 'pending'
      and sr.offered_item_id = old.id
  ) then
    raise exception 'Cancel your pending swap request before deleting this offered item.';
  end if;

  -- Level 2: Lock all historical cancelled/declined Swap rows referencing this offered item
  for v_lock_id in
    select id
    from public.swap_requests
    where offered_item_id = old.id
      and status in ('cancelled', 'declined')
    order by id
    for update
  loop
    null;
  end loop;

  begin
    perform pg_catalog.set_config('swapmate.nullifying_deleted_item', 'on', true);
    update public.swap_requests
    set offered_item_id = null
    where offered_item_id = old.id
      and status in ('cancelled', 'declined');
    perform pg_catalog.set_config('swapmate.nullifying_deleted_item', 'off', true);
  exception when others then
    perform pg_catalog.set_config('swapmate.nullifying_deleted_item', 'off', true);
    raise;
  end;

  return old;
end;
$$;

revoke all on function public.items_before_delete_guard() from public, anon, authenticated;

drop trigger if exists trg_items_before_delete_guard on public.items;
create trigger trg_items_before_delete_guard
  before delete on public.items
  for each row execute procedure public.items_before_delete_guard();

-- F1b: Revoke table-level UPDATE first so column-level GRANT strictly excludes status/owner_id/id/created_at
revoke update on public.items from anon, authenticated;
grant update (
  title,
  description,
  category,
  condition,
  listing_type,
  looking_for,
  location,
  images
) on public.items to authenticated;

-- F1c: Narrow RPC for owners toggling available <-> unavailable only (blocks pending/accepted/borrowed)
create or replace function public.set_item_availability(
  p_item_id uuid,
  p_status text
)
returns public.items
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid;
  v_item public.items%rowtype;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if p_status not in ('available', 'unavailable') then
    raise exception 'Invalid item status. Owners may only set available or unavailable.';
  end if;

  -- Level 1 lock (consistent with Migration 002 lock order)
  select * into v_item
  from public.items
  where id = p_item_id
  for update;

  if not found then
    raise exception 'Item not found.';
  end if;

  if v_item.owner_id <> v_uid then
    raise exception 'You can only update your own listings.';
  end if;

  if v_item.status not in ('available', 'unavailable') then
    raise exception 'Cannot change item status while it is "%".', v_item.status;
  end if;

  if exists (
    select 1 from public.swap_requests sr
    where sr.status in ('pending', 'accepted', 'borrowed')
      and (sr.item_id = v_item.id or sr.offered_item_id = v_item.id)
  ) then
    raise exception 'Cannot change item status while it has pending, accepted, or borrowed requests.';
  end if;

  update public.items
  set status = p_status
  where id = v_item.id
  returning * into v_item;

  return v_item;
end;
$$;

revoke all on function public.set_item_availability(uuid, text) from public, anon;
grant execute on function public.set_item_availability(uuid, text) to authenticated;

create or replace function public.swap_requests_before_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_target public.items%rowtype;
  v_offered public.items%rowtype;
  v_lock_id uuid;
begin
  if new.offered_item_id is not null and new.offered_item_id = new.item_id then
    raise exception 'You cannot offer the same item.';
  end if;

  -- Level 1: Lock involved items in ascending UUID order before checking state
  for v_lock_id in
    select id
    from public.items
    where id in (new.item_id, new.offered_item_id)
    order by id
    for update
  loop
    null;
  end loop;

  select * into v_target
  from public.items
  where id = new.item_id;

  if not found then
    raise exception 'Requested item not found.';
  end if;

  if v_target.owner_id = new.requester_id then
    raise exception 'You cannot send a request on your own item.';
  end if;

  if v_target.status <> 'available' then
    raise exception 'This item is not currently available.';
  end if;

  if exists (
    select 1 from public.swap_requests sr
    where sr.status in ('accepted', 'borrowed')
      and (sr.item_id = v_target.id or sr.offered_item_id = v_target.id)
  ) then
    raise exception 'This item is already reserved in an active transaction.';
  end if;

  if v_target.listing_type = 'Swap' then
    if new.offered_item_id is null then
      raise exception 'A Swap request requires selecting one of your available items to offer.';
    end if;

    select * into v_offered
    from public.items
    where id = new.offered_item_id;

    if not found then
      raise exception 'Offered item not found.';
    end if;

    if v_offered.owner_id <> new.requester_id then
      raise exception 'You can only offer an item that you own.';
    end if;

    if v_offered.status <> 'available' then
      raise exception 'Your offered item is not currently available.';
    end if;

    if exists (
      select 1 from public.swap_requests sr
      where sr.status in ('accepted', 'borrowed')
        and (sr.item_id = v_offered.id or sr.offered_item_id = v_offered.id)
    ) then
      raise exception 'Your offered item is already reserved in an active transaction.';
    end if;
  else
    if new.offered_item_id is not null then
      raise exception 'An offered item can only be attached to Swap requests.';
    end if;
  end if;

  new.request_type := v_target.listing_type;
  new.created_at := now();
  new.expires_at := new.created_at + interval '1 hour';
  new.status := 'pending';
  new.owner_handover_confirmed_at := null;
  new.requester_handover_confirmed_at := null;
  new.owner_return_confirmed_at := null;
  new.requester_return_confirmed_at := null;
  new.completed_at := null;
  new.expired_at := null;

  return new;
end;
$$;

revoke all on function public.swap_requests_before_insert() from public, anon, authenticated;

drop trigger if exists trg_swap_requests_before_insert on public.swap_requests;
create trigger trg_swap_requests_before_insert
  before insert on public.swap_requests
  for each row execute procedure public.swap_requests_before_insert();

create or replace function public.swap_requests_before_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  new.id := old.id;
  new.item_id := old.item_id;
  new.requester_id := old.requester_id;

  -- F3: Allow clearing offered_item_id strictly when triggered by
  -- items_before_delete_guard() for historical cancelled/declined Swap rows.
  if new.offered_item_id is null
     and old.offered_item_id is not null
     and old.status in ('cancelled', 'declined')
     and coalesce(current_setting('swapmate.nullifying_deleted_item', true), '') = 'on' then
    new.offered_item_id := null;
  else
    new.offered_item_id := old.offered_item_id;
  end if;

  new.request_type := old.request_type;
  new.created_at := old.created_at;
  new.expires_at := old.expires_at;

  if new.status in ('accepted', 'borrowed') then
    if exists (
      select 1
      from public.swap_requests sr
      where sr.id <> new.id
        and sr.status in ('accepted', 'borrowed')
        and (
          sr.item_id = new.item_id
          or sr.offered_item_id = new.item_id
          or (
            new.offered_item_id is not null
            and (sr.item_id = new.offered_item_id or sr.offered_item_id = new.offered_item_id)
          )
        )
    ) then
      raise exception 'One or both items are already reserved by another active transaction.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.swap_requests_before_update() from public, anon, authenticated;

drop trigger if exists trg_swap_requests_before_update on public.swap_requests;
create trigger trg_swap_requests_before_update
  before update on public.swap_requests
  for each row execute procedure public.swap_requests_before_update();

-- -----------------------------------------------------------------------------
-- 6. Scheduled backend expiry function (items -> swap_requests lock order;
--    restricted strictly to postgres & service_role)
-- -----------------------------------------------------------------------------
create or replace function public.expire_overdue_swap_requests()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_candidate_item_ids uuid[];
  v_expired_ids uuid[];
  v_expired_count integer := 0;
  v_lock_id uuid;
begin
  select coalesce(array_agg(distinct item_ref), '{}'::uuid[])
  into v_candidate_item_ids
  from (
    select item_id as item_ref
    from public.swap_requests
    where status in ('pending', 'accepted')
      and expires_at <= now()
      and item_id is not null
    union
    select offered_item_id as item_ref
    from public.swap_requests
    where status in ('pending', 'accepted')
      and expires_at <= now()
      and offered_item_id is not null
  ) refs;

  if array_length(v_candidate_item_ids, 1) is null then
    return 0;
  end if;

  -- Level 1: Lock public.items in ascending UUID order
  for v_lock_id in
    select id
    from public.items
    where id = any(v_candidate_item_ids)
    order by id
    for update
  loop
    null;
  end loop;

  -- Level 2: Lock overdue public.swap_requests in ascending UUID order
  select coalesce(array_agg(id), '{}'::uuid[])
  into v_expired_ids
  from (
    select id
    from public.swap_requests
    where status in ('pending', 'accepted')
      and expires_at <= now()
      and item_id = any(v_candidate_item_ids)
      and (offered_item_id is null or offered_item_id = any(v_candidate_item_ids))
    order by id
    for update
  ) locked_reqs;

  if array_length(v_expired_ids, 1) is null then
    return 0;
  end if;

  update public.swap_requests
  set
    status = 'cancelled',
    expired_at = now()
  where id = any(v_expired_ids);

  get diagnostics v_expired_count = row_count;

  update public.items i
  set status = 'available'
  where i.id = any(v_candidate_item_ids)
    and i.status = 'pending'
    and not exists (
      select 1
      from public.swap_requests sr
      where sr.status in ('accepted', 'borrowed')
        and (sr.item_id = i.id or sr.offered_item_id = i.id)
    );

  return v_expired_count;
end;
$$;

revoke all on function public.expire_overdue_swap_requests() from public, anon, authenticated;
grant execute on function public.expire_overdue_swap_requests() to postgres, service_role;

-- -----------------------------------------------------------------------------
-- 7. Atomic RPC: expires ONLY the current request if overdue;
--    consistent item-first -> request-second lock ordering
-- -----------------------------------------------------------------------------
create or replace function public.perform_swap_action(
  p_request_id uuid,
  p_action text
)
returns public.swap_requests
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid;
  v_init_item_id uuid;
  v_init_offered_id uuid;
  v_req public.swap_requests%rowtype;
  v_target public.items%rowtype;
  v_offered public.items%rowtype;
  v_is_owner boolean;
  v_is_requester boolean;
  v_lock_id uuid;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if p_action not in ('accept', 'decline', 'cancel', 'confirm_handover', 'confirm_return') then
    raise exception 'Invalid swap action: %', p_action;
  end if;

  -- Step 1: Unlocked initial read of item IDs
  select item_id, offered_item_id
  into v_init_item_id, v_init_offered_id
  from public.swap_requests
  where id = p_request_id;

  if not found then
    raise exception 'Swap request not found.';
  end if;

  -- Step 2 (Level 1): Lock involved public.items in ascending UUID order
  for v_lock_id in
    select id
    from public.items
    where id in (v_init_item_id, v_init_offered_id)
    order by id
    for update
  loop
    null;
  end loop;

  -- Step 3 (Level 2): Lock target request (and competing pending/active rows on accept)
  for v_lock_id in
    select id
    from public.swap_requests
    where id = p_request_id
       or (
         p_action = 'accept'
         and status in ('pending', 'accepted', 'borrowed')
         and (
           item_id in (v_init_item_id, v_init_offered_id)
           or offered_item_id in (v_init_item_id, v_init_offered_id)
         )
       )
    order by id
    for update
  loop
    null;
  end loop;

  -- Step 4: Re-read locked request and items, and revalidate
  select * into v_req
  from public.swap_requests
  where id = p_request_id;

  if not found then
    raise exception 'Swap request not found.';
  end if;

  if v_req.item_id <> v_init_item_id
     or v_req.offered_item_id is distinct from v_init_offered_id then
    raise exception 'Swap request items changed concurrently; please retry.';
  end if;

  select * into v_target from public.items where id = v_req.item_id;
  if not found then
    raise exception 'Target item not found.';
  end if;

  if v_req.offered_item_id is not null then
    select * into v_offered from public.items where id = v_req.offered_item_id;
  end if;

  v_is_owner := (v_uid = v_target.owner_id);
  v_is_requester := (v_uid = v_req.requester_id);

  if not v_is_owner and not v_is_requester then
    raise exception 'You are not a participant in this request.';
  end if;

  -- Expire ONLY the current request if its 1-hour deadline has passed
  if v_req.status in ('pending', 'accepted') and v_req.expires_at <= now() then
    update public.swap_requests
    set
      status = 'cancelled',
      expired_at = now()
    where id = v_req.id
    returning * into v_req;

    update public.items i
    set status = 'available'
    where i.id in (v_req.item_id, v_req.offered_item_id)
      and i.status = 'pending'
      and not exists (
        select 1
        from public.swap_requests sr
        where sr.status in ('accepted', 'borrowed')
          and (sr.item_id = i.id or sr.offered_item_id = i.id)
      );

    return v_req;
  end if;

  if v_req.status in ('completed', 'declined', 'cancelled') then
    raise exception 'This request is already %.', v_req.status;
  end if;

  -- DECLINE (Owner only, pending & unexpired)
  if p_action = 'decline' then
    if not v_is_owner then
      raise exception 'Only the item owner can decline this request.';
    end if;
    if v_req.status <> 'pending' then
      raise exception 'Only pending requests can be declined.';
    end if;

    update public.swap_requests
    set status = 'declined'
    where id = v_req.id
    returning * into v_req;

    return v_req;
  end if;

  -- CANCEL (Requester when pending; either participant when accepted before handover)
  if p_action = 'cancel' then
    if v_req.status = 'pending' then
      if not v_is_requester then
        raise exception 'Only the requester can cancel a pending request.';
      end if;

      update public.swap_requests
      set status = 'cancelled'
      where id = v_req.id
      returning * into v_req;

      return v_req;
    elsif v_req.status = 'accepted' then
      update public.swap_requests
      set status = 'cancelled'
      where id = v_req.id
      returning * into v_req;

      update public.items i
      set status = 'available'
      where i.id in (v_req.item_id, v_req.offered_item_id)
        and i.status = 'pending'
        and not exists (
          select 1
          from public.swap_requests sr
          where sr.status in ('accepted', 'borrowed')
            and (sr.item_id = i.id or sr.offered_item_id = i.id)
        );

      return v_req;
    else
      raise exception 'Active loans cannot be cancelled after handover.';
    end if;
  end if;

  -- ACCEPT (Owner only, pending & unexpired; reserves both items on Swap)
  if p_action = 'accept' then
    if not v_is_owner then
      raise exception 'Only the item owner can accept this request.';
    end if;
    if v_req.status <> 'pending' then
      raise exception 'Only pending requests can be accepted.';
    end if;
    if v_target.status <> 'available' then
      raise exception 'Your item is no longer available.';
    end if;

    if exists (
      select 1 from public.swap_requests sr
      where sr.id <> v_req.id
        and sr.status in ('accepted', 'borrowed')
        and (sr.item_id = v_req.item_id or sr.offered_item_id = v_req.item_id)
    ) then
      raise exception 'Your item is already reserved by another active transaction.';
    end if;

    if v_req.request_type = 'Swap' then
      if v_req.offered_item_id is null or v_offered.id is null then
        raise exception 'A valid offered item is required to accept a Swap.';
      end if;
      if v_offered.owner_id <> v_req.requester_id or v_offered.status <> 'available' then
        raise exception 'The offered item is no longer available for swap.';
      end if;
      if exists (
        select 1 from public.swap_requests sr
        where sr.id <> v_req.id
          and sr.status in ('accepted', 'borrowed')
          and (sr.item_id = v_req.offered_item_id or sr.offered_item_id = v_req.offered_item_id)
      ) then
        raise exception 'The offered item is already reserved by another active transaction.';
      end if;
    end if;

    update public.swap_requests
    set status = 'declined'
    where id <> v_req.id
      and status = 'pending'
      and item_id = v_req.item_id;

    update public.swap_requests
    set status = 'cancelled'
    where id <> v_req.id
      and status = 'pending'
      and (
        offered_item_id = v_req.item_id
        or (
          v_req.offered_item_id is not null
          and (item_id = v_req.offered_item_id or offered_item_id = v_req.offered_item_id)
        )
      );

    update public.items
    set status = 'pending'
    where id in (v_req.item_id, v_req.offered_item_id);

    update public.swap_requests
    set status = 'accepted'
    where id = v_req.id
    returning * into v_req;

    return v_req;
  end if;

  -- CONFIRM HANDOVER (Both participants confirm before 1h expiry)
  if p_action = 'confirm_handover' then
    if v_req.status <> 'accepted' then
      raise exception 'Handover can only be confirmed on accepted requests.';
    end if;

    update public.swap_requests
    set
      owner_handover_confirmed_at = case
        when v_is_owner then coalesce(owner_handover_confirmed_at, now())
        else owner_handover_confirmed_at
      end,
      requester_handover_confirmed_at = case
        when v_is_requester then coalesce(requester_handover_confirmed_at, now())
        else requester_handover_confirmed_at
      end
    where id = v_req.id
    returning * into v_req;

    if v_req.owner_handover_confirmed_at is not null
       and v_req.requester_handover_confirmed_at is not null then

      if v_req.request_type = 'Swap' then
        update public.swap_requests
        set status = 'completed', completed_at = now()
        where id = v_req.id
        returning * into v_req;

        update public.items
        set status = 'swapped'
        where id in (v_req.item_id, v_req.offered_item_id);

      elsif v_req.request_type = 'Give away' then
        update public.swap_requests
        set status = 'completed', completed_at = now()
        where id = v_req.id
        returning * into v_req;

        update public.items
        set status = 'given'
        where id = v_req.item_id;

      elsif v_req.request_type = 'Lend' then
        update public.swap_requests
        set status = 'borrowed'
        where id = v_req.id
        returning * into v_req;

        update public.items
        set status = 'borrowed'
        where id = v_req.item_id;
      end if;
    end if;

    return v_req;
  end if;

  -- CONFIRM RETURN (Lend only, while 'borrowed'; immune to 1h expiry)
  if p_action = 'confirm_return' then
    if v_req.request_type <> 'Lend' then
      raise exception 'Return confirmation applies only to Lend transactions.';
    end if;
    if v_req.status <> 'borrowed' then
      raise exception 'Return can only be confirmed on an active borrowed loan.';
    end if;

    update public.swap_requests
    set
      owner_return_confirmed_at = case
        when v_is_owner then coalesce(owner_return_confirmed_at, now())
        else owner_return_confirmed_at
      end,
      requester_return_confirmed_at = case
        when v_is_requester then coalesce(requester_return_confirmed_at, now())
        else requester_return_confirmed_at
      end
    where id = v_req.id
    returning * into v_req;

    if v_req.owner_return_confirmed_at is not null
       and v_req.requester_return_confirmed_at is not null then
      update public.swap_requests
      set status = 'completed', completed_at = now()
      where id = v_req.id
      returning * into v_req;

      update public.items
      set status = 'available'
      where id = v_req.item_id;
    end if;

    return v_req;
  end if;

  return v_req;
end;
$$;

revoke all on function public.perform_swap_action(uuid, text) from public, anon;
grant execute on function public.perform_swap_action(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 8. Harden RLS & revoke direct UPDATE/DELETE on public.swap_requests
-- -----------------------------------------------------------------------------
drop policy if exists "Authenticated users can create swap requests" on public.swap_requests;
create policy "Authenticated users can create swap requests"
  on public.swap_requests for insert
  with check (
    auth.uid() = requester_id
    and exists (
      select 1 from public.items t
      where t.id = swap_requests.item_id
        and t.owner_id <> auth.uid()
        and t.status = 'available'
        and (
          (
            t.listing_type = 'Swap'
            and swap_requests.offered_item_id is not null
            and exists (
              select 1 from public.items o
              where o.id = swap_requests.offered_item_id
                and o.owner_id = auth.uid()
                and o.status = 'available'
                and o.id <> swap_requests.item_id
            )
          )
          or (
            t.listing_type in ('Give away', 'Lend')
            and swap_requests.offered_item_id is null
          )
        )
    )
  );

drop policy if exists "Participants can update swap requests" on public.swap_requests;
drop policy if exists "Requesters can delete their swap requests" on public.swap_requests;
revoke update, delete on public.swap_requests from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 9. Mandatory pg_cron verification & single-job scheduling (ABORT on failure)
-- -----------------------------------------------------------------------------
do $$
declare
  v_ext_schema text;
  v_available boolean;
  v_job_id bigint;
  v_job_count integer;
  v_job_schedule text;
  v_job_command text;
  v_job_active boolean;
begin
  select e.extnamespace::regnamespace::text
  into v_ext_schema
  from pg_catalog.pg_extension e
  where e.extname = 'pg_cron';

  if v_ext_schema is null then
    select exists (
      select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron'
    ) into v_available;

    if not v_available then
      raise exception 'Migration 002 aborted: pg_cron extension is required for automatic 1-hour expiry and is not available in pg_available_extensions.';
    end if;

    begin
      create extension if not exists pg_cron;
    exception when others then
      raise exception 'Migration 002 aborted: failed to enable required pg_cron extension (%). Enable pg_cron in Supabase Dashboard -> Database -> Extensions and re-run.', sqlerrm;
    end;

    select e.extnamespace::regnamespace::text
    into v_ext_schema
    from pg_catalog.pg_extension e
    where e.extname = 'pg_cron';
  end if;

  if v_ext_schema is null
     or pg_catalog.to_regclass('cron.job') is null
     or pg_catalog.to_regprocedure('cron.schedule(text,text,text)') is null then
    raise exception 'Migration 002 aborted: pg_cron (schema="%") or cron.job / cron.schedule(text,text,text) is inaccessible.', coalesce(v_ext_schema, '<none>');
  end if;

  for v_job_id in
    select jobid from cron.job where jobname = 'expire-swapmate-requests'
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'expire-swapmate-requests',
    '* * * * *',
    'select public.expire_overdue_swap_requests();'
  );

  select count(*) into v_job_count
  from cron.job
  where jobname = 'expire-swapmate-requests';

  if v_job_count <> 1 then
    raise exception 'Migration 002 aborted: expected exactly 1 cron.job entry for "expire-swapmate-requests", found %.', v_job_count;
  end if;

  select schedule, command, active
  into v_job_schedule, v_job_command, v_job_active
  from cron.job
  where jobname = 'expire-swapmate-requests';

  if v_job_schedule <> '* * * * *'
     or btrim(v_job_command) <> 'select public.expire_overdue_swap_requests();'
     or v_job_active is distinct from true then
    raise exception 'Migration 002 aborted: pg_cron job verification failed (schedule=%, command=%, active=%).',
      v_job_schedule, v_job_command, v_job_active;
  end if;

  raise notice 'Verified single active pg_cron job "expire-swapmate-requests" (schema="%", schedule="%", command="%").',
    v_ext_schema, v_job_schedule, v_job_command;
end $$;

commit;
