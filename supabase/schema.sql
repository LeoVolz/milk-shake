-- Milk Shake: execute no SQL Editor do Supabase (script idempotente)
create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  ingredients_json jsonb not null default '[]'::jsonb,
  prep_time_minutes integer not null default 0,
  price_full numeric(10,2) not null,
  price_promo numeric(10,2),
  cost_unit numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null default 1 check (quantity > 0),
  sale_type text not null default 'full' check (sale_type in ('full','promo')),
  unit_price numeric(10,2) not null,
  unit_cost numeric(10,2) not null default 0,
  profit numeric(10,2) generated always as ((unit_price - unit_cost) * quantity) stored,
  payment_method text,
  temperature_c numeric(4,1),
  weather_condition text,
  created_at timestamptz not null default now()
);

-- Regra de pagamento (recriada para funcionar em bancos criados com versões antigas)
alter table public.sales drop constraint if exists sales_payment_method_check;
alter table public.sales add constraint sales_payment_method_check
  check (payment_method in ('dinheiro','pix','cartao'));

create index if not exists sales_created_at_idx on public.sales (created_at desc);

-- Permissões explícitas (evita "permission denied for table")
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.products, public.sales to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- RLS: sem login, anon e authenticated têm acesso total (app de uso pessoal).
-- Restrinja as policies se adicionar autenticação.
alter table public.products enable row level security;
alter table public.sales enable row level security;

drop policy if exists "anon all products" on public.products;
drop policy if exists "anon all sales" on public.sales;
create policy "anon all products" on public.products for all to anon, authenticated using (true) with check (true);
create policy "anon all sales" on public.sales for all to anon, authenticated using (true) with check (true);

-- Sincronização em tempo real entre dispositivos
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products') then
    alter publication supabase_realtime add table public.products;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sales') then
    alter publication supabase_realtime add table public.sales;
  end if;
end $$;
