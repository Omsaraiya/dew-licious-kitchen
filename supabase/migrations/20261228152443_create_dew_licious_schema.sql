create type public.order_status as enum ('RECEIVED', 'PREPARING', 'DISPATCHED', 'DELIVERED', 'CANCELLED');
create type public.payment_status as enum ('PENDING', 'PAID', 'FAILED');

create table public.categories (
  id text primary key default gen_random_uuid()::text,
  name text not null unique,
  slug text not null unique,
  image_url text,
  created_at timestamptz not null default now()
);

create table public.products (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  description text not null,
  price_cents integer not null check (price_cents >= 0),
  image_url text not null,
  is_vegetarian boolean not null default true,
  is_available boolean not null default true,
  category_id text not null references public.categories(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id text primary key default gen_random_uuid()::text,
  customer_name text not null,
  phone text not null,
  address text not null,
  notes text,
  subtotal_cents integer not null check (subtotal_cents >= 0),
  status public.order_status not null default 'RECEIVED',
  payment_status public.payment_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id text primary key default gen_random_uuid()::text,
  order_id text not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  product_name text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity between 1 and 99),
  unique (order_id, product_id)
);

create index products_category_id_idx on public.products(category_id);
create index orders_status_created_at_idx on public.orders(status, created_at);
create index order_items_product_id_idx on public.order_items(product_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_set_updated_at before update on public.products
for each row execute function public.set_updated_at();

create trigger orders_set_updated_at before update on public.orders
for each row execute function public.set_updated_at();

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "categories are publicly readable"
on public.categories for select to anon, authenticated using (true);

create policy "products are publicly readable"
on public.products for select to anon, authenticated using (true);

create policy "admins can manage categories"
on public.categories for all to authenticated
using ((auth.jwt()->'app_metadata'->>'is_admin')::boolean = true)
with check ((auth.jwt()->'app_metadata'->>'is_admin')::boolean = true);

create policy "admins can manage products"
on public.products for all to authenticated
using ((auth.jwt()->'app_metadata'->>'is_admin')::boolean = true)
with check ((auth.jwt()->'app_metadata'->>'is_admin')::boolean = true);

create policy "admins can read orders"
on public.orders for select to authenticated
using ((auth.jwt()->'app_metadata'->>'is_admin')::boolean = true);

create policy "admins can update orders"
on public.orders for update to authenticated
using ((auth.jwt()->'app_metadata'->>'is_admin')::boolean = true)
with check ((auth.jwt()->'app_metadata'->>'is_admin')::boolean = true);

create policy "admins can read order items"
on public.order_items for select to authenticated
using ((auth.jwt()->'app_metadata'->>'is_admin')::boolean = true);

grant select on public.categories, public.products to anon, authenticated;
grant select, insert, update, delete on public.categories, public.products, public.orders, public.order_items to authenticated;
grant usage on type public.order_status, public.payment_status to anon, authenticated;

insert into storage.buckets (id, name, public)
values ('cafe-images', 'cafe-images', true)
on conflict (id) do update set public = excluded.public;

create policy "cafe images are publicly readable"
on storage.objects for select to anon, authenticated
using (bucket_id = 'cafe-images');

create policy "admins can manage cafe images"
on storage.objects for all to authenticated
using (bucket_id = 'cafe-images' and (auth.jwt()->'app_metadata'->>'is_admin')::boolean = true)
with check (bucket_id = 'cafe-images' and (auth.jwt()->'app_metadata'->>'is_admin')::boolean = true);

alter publication supabase_realtime add table public.products, public.orders;