-- Master jenis pelanggaran dan bobot poin yang dikelola Admin.
-- Nilai pada public.pelanggaran tetap menjadi snapshot; edit master tidak mengubah riwayat lama.
create table if not exists public.master_pelanggaran (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (length(btrim(nama)) between 1 and 120),
  poin integer not null check (poin between 0 and 1000),
  aktif boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_master_pelanggaran_nama_lower
  on public.master_pelanggaran (lower(btrim(nama)));
create index if not exists idx_master_pelanggaran_aktif_nama
  on public.master_pelanggaran (aktif, nama);

drop trigger if exists trg_master_pelanggaran_updated on public.master_pelanggaran;
create trigger trg_master_pelanggaran_updated
  before update on public.master_pelanggaran
  for each row execute function public.set_updated_at();

alter table public.master_pelanggaran enable row level security;
revoke all on public.master_pelanggaran from anon;
revoke all on public.master_pelanggaran from authenticated;
grant select, insert, update on public.master_pelanggaran to authenticated;

drop policy if exists master_pelanggaran_select_staff on public.master_pelanggaran;
create policy master_pelanggaran_select_staff
  on public.master_pelanggaran for select to authenticated
  using ((select public.is_staff()));

drop policy if exists master_pelanggaran_insert_admin on public.master_pelanggaran;
create policy master_pelanggaran_insert_admin
  on public.master_pelanggaran for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists master_pelanggaran_update_admin on public.master_pelanggaran;
create policy master_pelanggaran_update_admin
  on public.master_pelanggaran for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

comment on table public.master_pelanggaran is
  'Daftar jenis pelanggaran dan poin standar. Riwayat menyimpan nama/poin sebagai snapshot di public.pelanggaran.';
