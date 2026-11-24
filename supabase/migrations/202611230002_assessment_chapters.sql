-- Penilaian per Bab 1-50 untuk Shiken, Kanji, dan Kotoba.
-- Aman dijalankan setelah migration 202611230001_initial_schema.sql.
-- Data lama pada nilai_harian tidak dihapus atau diubah.

create table if not exists public.nilai_bab (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa(id) on delete cascade,
  kategori text not null references public.kategori_penilaian(kode) on update cascade
    check (kategori in ('shiken', 'kanji', 'kotoba')),
  periode_id uuid not null references public.periode_penilaian(id) on delete restrict,
  bab smallint not null check (bab between 1 and 50),
  nilai numeric(6,2) check (nilai is null or nilai >= 0),
  diinput_oleh uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (siswa_id, kategori, periode_id, bab)
);

create index if not exists idx_nilai_bab_periode on public.nilai_bab(kategori, periode_id, siswa_id);

drop trigger if exists trg_nilai_bab_updated on public.nilai_bab;
create trigger trg_nilai_bab_updated before update on public.nilai_bab
  for each row execute function public.set_updated_at();

create or replace function public.nilai_bab_cek()
returns trigger language plpgsql set search_path = '' as $$
declare maks numeric;
begin
  if tg_op = 'UPDATE' and not public.is_admin() and (
    new.siswa_id is distinct from old.siswa_id or
    new.kategori is distinct from old.kategori or
    new.periode_id is distinct from old.periode_id or
    new.bab is distinct from old.bab
  ) then
    raise exception 'Sensei hanya boleh mengubah nilai, bukan identitas slot bab' using errcode = 'insufficient_privilege';
  end if;
  select nilai_maks into maks from public.kategori_penilaian where kode = new.kategori;
  if new.nilai is not null and maks is not null and new.nilai > maks then
    raise exception 'Nilai % melebihi nilai maksimum % kategori ini', new.nilai, maks using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists trg_nilai_bab_cek on public.nilai_bab;
create trigger trg_nilai_bab_cek before insert or update on public.nilai_bab
  for each row execute function public.nilai_bab_cek();

alter table public.nilai_bab enable row level security;
revoke all on public.nilai_bab from anon;
revoke all on public.nilai_bab from authenticated;
grant select, insert, update, delete on public.nilai_bab to authenticated;

drop policy if exists nilai_bab_select on public.nilai_bab;
create policy nilai_bab_select on public.nilai_bab for select to authenticated
  using ((select public.is_staff()));
drop policy if exists nilai_bab_staff_ins on public.nilai_bab;
create policy nilai_bab_staff_ins on public.nilai_bab for insert to authenticated
  with check ((select public.is_admin()) or ((select public.is_staff()) and (select public.periode_terbuka(periode_id))));
drop policy if exists nilai_bab_staff_upd on public.nilai_bab;
create policy nilai_bab_staff_upd on public.nilai_bab for update to authenticated
  using ((select public.is_admin()) or ((select public.is_staff()) and (select public.periode_terbuka(periode_id))))
  with check ((select public.is_admin()) or ((select public.is_staff()) and (select public.periode_terbuka(periode_id))));
drop policy if exists nilai_bab_admin_del on public.nilai_bab;
create policy nilai_bab_admin_del on public.nilai_bab for delete to authenticated
  using ((select public.is_admin()));

comment on table public.nilai_bab is 'Nilai Shiken, Kanji, dan Kotoba per Bab 1-50 per siswa dan periode. Rata-rata dihitung di aplikasi dari nilai terisi; tidak disimpan.';
