-- Shared serverless rate-limit buckets (no third-party paid Redis required).
-- Atomic consume via SECURITY DEFINER RPC prevents concurrent-request bypasses
-- across independent application instances.

create table if not exists public.rate_limit_buckets (
  bucket_key text primary key,
  count integer not null default 0,
  reset_at timestamptz not null,
  updated_at timestamptz not null default now(),
  constraint rate_limit_buckets_count_nonnegative check (count >= 0)
);

create index if not exists rate_limit_buckets_reset_at_idx
  on public.rate_limit_buckets (reset_at);

alter table public.rate_limit_buckets enable row level security;

-- Service role only — no anon/authenticated policies on purpose.
revoke all on public.rate_limit_buckets from anon, authenticated;
grant select, insert, update, delete on public.rate_limit_buckets to service_role;

create or replace function public.consume_rate_limit_bucket(
  p_bucket_key text,
  p_limit integer,
  p_window_ms bigint
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.rate_limit_buckets%rowtype;
  v_reset timestamptz;
begin
  if p_bucket_key is null or length(trim(p_bucket_key)) = 0 then
    raise exception 'invalid bucket_key';
  end if;
  if p_limit is null or p_limit < 1 then
    raise exception 'invalid limit';
  end if;
  if p_window_ms is null or p_window_ms < 1 then
    raise exception 'invalid window';
  end if;

  v_reset := v_now + make_interval(secs => (p_window_ms::numeric / 1000.0));

  loop
    select *
      into v_row
      from public.rate_limit_buckets
     where bucket_key = p_bucket_key
     for update;

    if not found then
      begin
        insert into public.rate_limit_buckets (bucket_key, count, reset_at, updated_at)
        values (p_bucket_key, 1, v_reset, v_now)
        returning * into v_row;
        return jsonb_build_object(
          'allowed', true,
          'count', v_row.count,
          'reset_at', v_row.reset_at
        );
      exception
        when unique_violation then
          -- Concurrent first insert — retry with row lock.
          continue;
      end;
    end if;

    if v_row.reset_at < v_now then
      update public.rate_limit_buckets
         set count = 1,
             reset_at = v_reset,
             updated_at = v_now
       where bucket_key = p_bucket_key
      returning * into v_row;
      return jsonb_build_object(
        'allowed', true,
        'count', v_row.count,
        'reset_at', v_row.reset_at
      );
    end if;

    if v_row.count >= p_limit then
      return jsonb_build_object(
        'allowed', false,
        'count', v_row.count,
        'reset_at', v_row.reset_at
      );
    end if;

    update public.rate_limit_buckets
       set count = count + 1,
           updated_at = v_now
     where bucket_key = p_bucket_key
    returning * into v_row;

    return jsonb_build_object(
      'allowed', true,
      'count', v_row.count,
      'reset_at', v_row.reset_at
    );
  end loop;
end;
$$;

revoke all on function public.consume_rate_limit_bucket(text, integer, bigint)
  from public, anon, authenticated;
grant execute on function public.consume_rate_limit_bucket(text, integer, bigint)
  to service_role;

comment on table public.rate_limit_buckets is
  'Durable shared rate-limit counters for serverless instances. Service-role only.';
comment on function public.consume_rate_limit_bucket(text, integer, bigint) is
  'Atomically consume one slot from a rate-limit bucket. Returns {allowed,count,reset_at}.';
