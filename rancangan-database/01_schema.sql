-- =============================================================================
-- SISPENSI LPK Mitsu Gakuen — Skema database (Supabase / PostgreSQL)
-- Jalankan SELURUH file ini di Supabase > SQL Editor. Aman dijalankan ulang.
-- STATUS: v5 (keputusan struktural + K8/K10d/K10e/K10f/K14/K15/K16/K18 sudah diputuskan; sisanya MASIH TERBUKA).
-- Parameter yang belum diputuskan (skala nilai, ambang lulus, rumus rata-rata) sengaja NULL.
-- Baris bertanda [USULAN Un] / [BELUM DIPUTUSKAN Kn] mengacu ke RANCANGAN_DATABASE.md.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Fungsi umum
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- -----------------------------------------------------------------------------
-- 1. profiles — satu baris per akun Supabase Auth; menyimpan ROLE.
--    Role NULL = akun sudah ada tetapi BELUM diberi akses (tidak bisa baca apa pun).
--    Role hanya bisa diubah lewat Supabase Dashboard / SQL Editor (service role),
--    TIDAK ada policy UPDATE/INSERT/DELETE untuk pengguna aplikasi.
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nama        text,
  role        text check (role in ('admin', 'sensei')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- Setiap akun baru otomatis punya profil TANPA role.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nama)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nama', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper role. SECURITY DEFINER agar bisa membaca profiles tanpa rekursi RLS.
create or replace function public.current_app_role()
returns text language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid())
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role from public.profiles where id = (select auth.uid())) = 'admin', false)
$$;

create or replace function public.is_staff()   -- admin ATAU sensei
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role from public.profiles where id = (select auth.uid())) in ('admin', 'sensei'), false)
$$;

revoke all on function public.current_app_role(), public.is_admin(), public.is_staff() from public, anon;
grant execute on function public.current_app_role(), public.is_admin(), public.is_staff() to authenticated;

-- -----------------------------------------------------------------------------
-- 2. kelas
-- -----------------------------------------------------------------------------
-- Tabel kelas SENGAJA KOSONG saat awal. Kelas sebenarnya dibuat/ditetapkan admin.
-- Pengelompokan hasil impor (siswa.kelompok_impor) BUKAN kelas dan tidak mengisi tabel ini.
create table if not exists public.kelas (
  id             uuid primary key default gen_random_uuid(),
  nama           text not null unique check (length(btrim(nama)) > 0),
  tanggal_mulai  date,
  keterangan     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
drop trigger if exists trg_kelas_updated on public.kelas;
create trigger trg_kelas_updated before update on public.kelas
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. siswa — semua kolom spreadsheet "Data Siswa"
-- -----------------------------------------------------------------------------
create table if not exists public.siswa (
  id                 uuid primary key default gen_random_uuid(),
  nis                text not null unique check (length(btrim(nis)) > 0),       -- MGB-2021-001
  kode_lpk           text,                                                       -- kolom LPK
  angkatan           text,                                                       -- kolom THUN
  no_urut            text,                                                       -- kolom NO URUT
  nama               text not null check (length(btrim(nama)) > 0),
  jenis_kelamin      text not null check (jenis_kelamin in ('Laki-laki', 'Perempuan')),
  ttl                text,
  alamat             text,
  sekolah_asal       text,
  nomor_telepon      text,
  kelas_id           uuid references public.kelas (id) on update cascade on delete restrict,  -- NULL = kelas belum ditetapkan admin
  kelompok_impor     text,   -- HASIL IMPOR, BELUM DIVERIFIKASI: bulan-tahun dari Tanggal Masuk LPK. Hanya referensi.
  tanggal_masuk      date,
  tanggal_lulus_job  date,
  status             text not null default 'Aktif'
                       check (status in ('Aktif', 'Non Aktif', 'Keluar', 'Lolos Job')),
  status_keberadaan  text
                       check (status_keberadaan in ('Masih di Indonesia', 'Masih di Jepang', 'Sudah di Indonesia')),
  -- tautan berkas (Google Drive)
  dok_pas_foto       text,
  dok_ktp            text,
  dok_akta           text,
  dok_ijazah         text,
  dok_surat_izin_ortu text,
  dok_mcu1           text,
  catatan            text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create unique index if not exists uq_siswa_nis_ci on public.siswa (upper(btrim(nis)));
alter table public.siswa drop constraint if exists siswa_dok_url_chk; -- legacy Drive URLs and private Storage paths may coexist during migration
create unique index if not exists uq_kelas_nama_ci on public.kelas (lower(btrim(nama)));   -- 'Kelas A' = 'kelas a'
create index if not exists idx_siswa_kelas  on public.siswa (kelas_id);
create index if not exists idx_siswa_kelompok on public.siswa (kelompok_impor);
create index if not exists idx_siswa_status on public.siswa (status);
create index if not exists idx_siswa_nama   on public.siswa (lower(nama));
-- [DITETAPKAN K10e] kelompok_impor SELALU dihitung dari tanggal_masuk, hanya sebagai metadata (bukan kelas resmi).
-- Klien tidak bisa mengisinya sendiri. Tanggal masuk kosong = kelompok impor kosong.
create or replace function public.hitung_kelompok_impor(d date)
returns text language sql immutable set search_path = '' as $$
  select case when d is null then null else
    (array['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'])[extract(month from d)::int]
    || ' ' || extract(year from d)::int end
$$;
create or replace function public.siswa_set_kelompok()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.kelompok_impor := public.hitung_kelompok_impor(new.tanggal_masuk);
  return new;
end $$;
drop trigger if exists trg_siswa_kelompok on public.siswa;
create trigger trg_siswa_kelompok before insert or update of tanggal_masuk on public.siswa
  for each row execute function public.siswa_set_kelompok();
drop trigger if exists trg_siswa_updated on public.siswa;
create trigger trg_siswa_updated before update on public.siswa
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Capaian JFT & JOB (1 siswa : 1 baris). Baris dibuat saat pertama diisi.
-- -----------------------------------------------------------------------------
create table if not exists public.capaian_jft (
  siswa_id         uuid primary key references public.siswa (id) on delete cascade,
  poin             int not null default 0 check (poin between 0 and 250),
  tanggal_ujian    date,
  nomor_registrasi text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
drop trigger if exists trg_jft_updated on public.capaian_jft;
create trigger trg_jft_updated before update on public.capaian_jft
  for each row execute function public.set_updated_at();

create table if not exists public.capaian_job (
  siswa_id         uuid primary key references public.siswa (id) on delete cascade,
  status           text not null default 'Belum Ikut'
                     check (status in ('Belum Ikut', 'Tahap Wawancara', 'Lolos Job', 'Menunggu COE', 'Gagal / Re-interview')),
  so               text,            -- Sending Organization
  jenis_pekerjaan  text,
  penempatan       text,
  nama_perusahaan  text,
  tanggal_interview date,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists idx_job_jenis on public.capaian_job (jenis_pekerjaan);
drop trigger if exists trg_job_updated on public.capaian_job;
create trigger trg_job_updated before update on public.capaian_job
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Kedisiplinan & fisik (data yang diinput sensei)
-- -----------------------------------------------------------------------------
create table if not exists public.presensi_bulanan (
  id          uuid primary key default gen_random_uuid(),
  siswa_id    uuid not null references public.siswa (id) on delete cascade,
  periode     date not null check (extract(day from periode) = 1),   -- tanggal 1 bulan tsb
  total_hari  int not null default 0 check (total_hari >= 0),
  hadir       int not null default 0 check (hadir >= 0),
  sakit       int not null default 0 check (sakit >= 0),
  izin        int not null default 0 check (izin >= 0),
  alpa        int not null default 0 check (alpa >= 0),
  diinput_oleh uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (siswa_id, periode),
  check (hadir + sakit + izin + alpa <= total_hari)
);
drop trigger if exists trg_presensi_updated on public.presensi_bulanan;
create trigger trg_presensi_updated before update on public.presensi_bulanan
  for each row execute function public.set_updated_at();

create table if not exists public.pelanggaran (
  id               uuid primary key default gen_random_uuid(),
  siswa_id         uuid not null references public.siswa (id) on delete cascade,
  tanggal          date not null,
  jenis_pelanggaran text not null check (length(btrim(jenis_pelanggaran)) > 0),
  poin             int not null default 0 check (poin >= 0),
  tindakan         text,
  jangka_waktu     text,
  status_tindakan  text not null default 'Sedang Berjalan'
                     check (status_tindakan in ('Sedang Berjalan', 'Selesai', 'Dibatalkan')),
  bukti_path       text,            -- path di Supabase Storage (bukan base64)
  keterangan_bukti text,
  diinput_oleh     uuid default auth.uid() references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists idx_pelanggaran_siswa on public.pelanggaran (siswa_id, tanggal desc);
drop trigger if exists trg_pelanggaran_updated on public.pelanggaran;
create trigger trg_pelanggaran_updated before update on public.pelanggaran
  for each row execute function public.set_updated_at();

create table if not exists public.sesi_lari (
  id            uuid primary key default gen_random_uuid(),
  siswa_id      uuid not null references public.siswa (id) on delete cascade,
  minggu        int not null check (minggu between 1 and 4),
  tanggal       date not null,
  jarak_km      numeric(6, 2) not null check (jarak_km > 0),
  waktu_menit   numeric(6, 2) not null check (waktu_menit > 0),
  -- diturunkan otomatis agar tidak pernah tidak konsisten dengan jarak & waktu
  kecepatan_kmh numeric(6, 2) generated always as (round(jarak_km / (waktu_menit / 60.0), 2)) stored,
  catatan       text,
  diinput_oleh  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  bulan date generated always as (date_trunc('month', tanggal)::date) stored
);
alter table public.sesi_lari drop constraint if exists sesi_lari_siswa_id_minggu_key;
alter table public.sesi_lari add column if not exists bulan date generated always as (date_trunc('month', tanggal)::date) stored;
create unique index if not exists uq_sesi_lari_siswa_bulan_minggu on public.sesi_lari (siswa_id, bulan, minggu);
drop trigger if exists trg_lari_updated on public.sesi_lari;
create trigger trg_lari_updated before update on public.sesi_lari
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Penilaian (halaman "Penilaian": Ujikom, Shiken, Kanji, Kotoba)
--
--  kategori_penilaian : 4 kategori + parameter yang BELUM diputuskan (NULL = belum ditetapkan)
--  jenis_ujian        : daftar ujian bernomor/berbab (Ujikom 1-2, Shiken per rentang bab)
--  nilai_ujian        : nilai ujian per PERIODE; percobaan 0 = nilai awal, 1-2 = remedial
--  nilai_harian       : nilai Kanji / Kotoba, satu baris per siswa per kategori per Hari (1-30)
--  Nilai harian SENGAJA dipisah dari Shiken (belum dikonfirmasi sama atau tidak).
--  Rata-rata TIDAK disimpan (turunan; rumusnya belum disepakati).
-- -----------------------------------------------------------------------------
create table if not exists public.kategori_penilaian (
  kode           text primary key
                   check (kode in ('ujikom', 'shiken', 'kanji', 'kotoba', 'mingguan_lama', 'kompetensi_lama')),
  label          text not null,
  bentuk         text not null check (bentuk in ('ujian', 'harian')),
  urutan         int  not null default 0,
  aktif          boolean not null default true,
  jumlah_final   boolean not null default false,   -- false = jumlah ujian/slot belum final
  nilai_maks     numeric(6, 2) check (nilai_maks is null or nilai_maks > 0),    -- NULL = skala belum ditetapkan
  ambang_lulus   numeric(6, 2) check (ambang_lulus is null or ambang_lulus >= 0), -- NULL = belum ditetapkan
  rumus_rata_rata text,                                                           -- NULL = belum disepakati
  catatan        text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
drop trigger if exists trg_kategori_updated on public.kategori_penilaian;
create trigger trg_kategori_updated before update on public.kategori_penilaian
  for each row execute function public.set_updated_at();

create table if not exists public.jenis_ujian (
  id                  uuid primary key default gen_random_uuid(),
  kategori            text not null references public.kategori_penilaian (kode) on update cascade,
  kode                text not null,
  label               text not null,
  urutan              int  not null default 0,
  bab_awal            int,
  bab_akhir           int,
  max_remedial        smallint not null default 0 check (max_remedial between 0 and 2),
  status_spesifikasi  text not null default 'ditetapkan_pengguna'
                        check (status_spesifikasi in ('ditetapkan_pengguna', 'perlu_konfirmasi', 'legacy')),
  aktif               boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (kategori, kode),
  check (kategori in ('ujikom', 'shiken', 'mingguan_lama', 'kompetensi_lama')),
  check (bab_awal is null or bab_akhir is null or bab_akhir >= bab_awal)
);
drop trigger if exists trg_jenis_ujian_updated on public.jenis_ujian;
create trigger trg_jenis_ujian_updated before update on public.jenis_ujian
  for each row execute function public.set_updated_at();

-- Periode penilaian: SATU daftar untuk semua siswa dan semua kategori [DITETAPKAN K7a=1].
-- Dipakai oleh nilai_harian (Kanji/Kotoba: satu rangkaian Hari 1-30 per periode) dan
-- nilai_ujian (Ujikom/Shiken dapat berulang di periode belajar berbeda) [DITETAPKAN K12=ya].
-- Periode baru TIDAK menghapus/menimpa nilai periode lama. Tidak ada kolom tanggal.
-- status 'selesai' = DIKUNCI: sensei tidak bisa menambah/mengubah nilai di periode itu,
-- admin tetap bisa [DITETAPKAN K7b=ya]. Cakupan global ini bersifat sementara: bila nanti periode
-- perlu per kelas, cukup tambah kolom kelas_id (nullable) tanpa memindahkan data.
create table if not exists public.periode_penilaian (
  id                  uuid primary key default gen_random_uuid(),
  label               text not null unique check (length(btrim(label)) > 0),   -- diisi admin
  urutan              int  not null default 0,
  status              text not null default 'berjalan' check (status in ('berjalan', 'selesai')),
  diselesaikan_pada   timestamptz,
  diselesaikan_oleh   uuid references auth.users (id) on delete set null,
  catatan             text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
drop trigger if exists trg_periode_updated on public.periode_penilaian;
create trigger trg_periode_updated before update on public.periode_penilaian
  for each row execute function public.set_updated_at();

-- Catat siapa/kapan periode ditutup; hapus catatan jika dibuka kembali.
create or replace function public.periode_catat_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'selesai' and old.status is distinct from 'selesai' then
    new.diselesaikan_pada := now();
    new.diselesaikan_oleh := auth.uid();
  elsif new.status = 'berjalan' and old.status = 'selesai' then
    new.diselesaikan_pada := null;
    new.diselesaikan_oleh := null;
  end if;
  return new;
end $$;
drop trigger if exists trg_periode_status on public.periode_penilaian;
create trigger trg_periode_status before update on public.periode_penilaian
  for each row execute function public.periode_catat_status();

-- Dipakai policy: periode masih terbuka?
create or replace function public.periode_terbuka(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select status = 'berjalan' from public.periode_penilaian where id = p), false)
$$;
revoke all on function public.periode_terbuka(uuid) from public, anon;
grant execute on function public.periode_terbuka(uuid) to authenticated;

create table if not exists public.nilai_ujian (
  id            uuid primary key default gen_random_uuid(),
  siswa_id      uuid not null references public.siswa (id) on delete cascade,
  jenis_id      uuid not null references public.jenis_ujian (id) on delete restrict,
  periode_id    uuid not null references public.periode_penilaian (id) on delete restrict,
  percobaan     smallint not null default 0 check (percobaan between 0 and 2),  -- 0 = nilai awal, 1/2 = remedial ke-1/2
  nilai         numeric(6, 2) check (nilai is null or nilai >= 0),               -- NULL = dikosongkan
  tanggal       date,        -- belum ada di spesifikasi; dipakai migrasi data lama
  keterangan    text,        -- idem
  diinput_oleh  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (siswa_id, jenis_id, periode_id, percobaan)
);
create index if not exists idx_nilai_ujian_jenis on public.nilai_ujian (periode_id, jenis_id);
drop trigger if exists trg_nilai_ujian_updated on public.nilai_ujian;
create trigger trg_nilai_ujian_updated before update on public.nilai_ujian
  for each row execute function public.set_updated_at();

create table if not exists public.nilai_harian (
  id            uuid primary key default gen_random_uuid(),
  siswa_id      uuid not null references public.siswa (id) on delete cascade,
  kategori      text not null references public.kategori_penilaian (kode) on update cascade
                  check (kategori in ('kanji', 'kotoba')),
  periode_id    uuid not null references public.periode_penilaian (id) on delete restrict,
  hari          smallint not null check (hari between 1 and 30),   -- label "Hari 1-30"; BUKAN tanggal kalender
  nilai         numeric(6, 2) check (nilai is null or nilai >= 0),  -- NULL = dikosongkan [USULAN U1]
  diinput_oleh  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (siswa_id, kategori, periode_id, hari)
);
create index if not exists idx_nilai_harian_periode on public.nilai_harian (kategori, periode_id, siswa_id);
drop trigger if exists trg_nilai_harian_updated on public.nilai_harian;
create trigger trg_nilai_harian_updated before update on public.nilai_harian
  for each row execute function public.set_updated_at();

-- Aturan di level database:
--  * remedial tidak boleh melebihi max_remedial jenis ujiannya (Ujikom 2, Shiken 0)
--  * nilai tidak boleh melebihi nilai_maks kategori HANYA JIKA nilai_maks sudah ditetapkan
create or replace function public.nilai_ujian_cek()
returns trigger language plpgsql set search_path = '' as $$
declare rem smallint; maks numeric;
begin
  if tg_op = 'UPDATE' and not public.is_admin() and (new.siswa_id is distinct from old.siswa_id or new.jenis_id is distinct from old.jenis_id or new.periode_id is distinct from old.periode_id or new.percobaan is distinct from old.percobaan) then
    raise exception 'Sensei hanya boleh mengubah nilai, bukan identitas slot ujian' using errcode = 'insufficient_privilege';
  end if;
  select j.max_remedial, k.nilai_maks into rem, maks
  from public.jenis_ujian j join public.kategori_penilaian k on k.kode = j.kategori
  where j.id = new.jenis_id;
  if new.percobaan > rem then
    raise exception 'Jenis ujian ini hanya mengizinkan % remedial', rem using errcode = 'check_violation';
  end if;
  if new.nilai is not null and maks is not null and new.nilai > maks then
    raise exception 'Nilai % melebihi nilai maksimum % kategori ini', new.nilai, maks using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists trg_nilai_ujian_cek on public.nilai_ujian;
create trigger trg_nilai_ujian_cek before insert or update on public.nilai_ujian
  for each row execute function public.nilai_ujian_cek();

create or replace function public.nilai_harian_cek()
returns trigger language plpgsql set search_path = '' as $$
declare maks numeric;
begin
  if tg_op = 'UPDATE' and not public.is_admin() and (new.siswa_id is distinct from old.siswa_id or new.kategori is distinct from old.kategori or new.periode_id is distinct from old.periode_id or new.hari is distinct from old.hari) then
    raise exception 'Sensei hanya boleh mengubah nilai, bukan identitas slot harian' using errcode = 'insufficient_privilege';
  end if;
  select nilai_maks into maks from public.kategori_penilaian where kode = new.kategori;
  if new.nilai is not null and maks is not null and new.nilai > maks then
    raise exception 'Nilai % melebihi nilai maksimum % kategori ini', new.nilai, maks using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists trg_nilai_harian_cek on public.nilai_harian;
create trigger trg_nilai_harian_cek before insert or update on public.nilai_harian
  for each row execute function public.nilai_harian_cek();

-- Isi awal. nilai_maks / ambang_lulus / rumus_rata_rata SENGAJA NULL (belum diputuskan).
insert into public.kategori_penilaian (kode, label, bentuk, urutan, aktif, jumlah_final, catatan) values
  ('ujikom', 'Ujikom', 'ujian',  1, true,  true,  'Ujikom 1 (Bab 1-25) dan Ujikom 2 (Bab 26-50); masing-masing maks. 2 remedial.'),
  ('shiken', 'Shiken', 'ujian',  2, true,  false, 'JUMLAH BELUM FINAL: disebut 10 kali, baru 5 rentang bab yang ditetapkan. Tanpa remedial.'),
  ('kanji',  'Kanji',  'harian', 3, true,  true,  'Nilai harian, slot Hari 1-30. Tanpa remedial.'),
  ('kotoba', 'Kotoba', 'harian', 4, true,  true,  'Nilai harian, slot Hari 1-30. Tanpa remedial.'),
  ('mingguan_lama',   'Ujian Mingguan (struktur lama)',   'ujian', 90, false, false, 'Hanya untuk migrasi data lama; tidak ditampilkan.'),
  ('kompetensi_lama', 'Ujian Kompetensi (struktur lama)', 'ujian', 91, false, false, 'Hanya untuk migrasi data lama; tidak ditampilkan.')
on conflict (kode) do nothing;

insert into public.jenis_ujian (kategori, kode, label, urutan, bab_awal, bab_akhir, max_remedial, status_spesifikasi, aktif) values
  ('ujikom', 'ujikom-1',  'Ujikom 1',          1,  1, 25, 2, 'ditetapkan_pengguna', true),
  ('ujikom', 'ujikom-2',  'Ujikom 2',          2, 26, 50, 2, 'ditetapkan_pengguna', true),
  ('shiken', 'bab-1-10',  'Shiken Bab 1-10',   1,  1, 10, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'bab-11-20', 'Shiken Bab 11-20',  2, 11, 20, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'bab-21-30', 'Shiken Bab 21-30',  3, 21, 30, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'bab-31-40', 'Shiken Bab 31-40',  4, 31, 40, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'bab-41-50', 'Shiken Bab 41-50',  5, 41, 50, 0, 'ditetapkan_pengguna', true),
  ('mingguan_lama',   'minggu-1',   'Ujian Minggu 1',          1, null, null, 0, 'legacy', false),
  ('mingguan_lama',   'minggu-2',   'Ujian Minggu 2',          2, null, null, 0, 'legacy', false),
  ('mingguan_lama',   'minggu-3',   'Ujian Minggu 3',          3, null, null, 0, 'legacy', false),
  ('mingguan_lama',   'minggu-4',   'Ujian Minggu 4',          4, null, null, 0, 'legacy', false),
  ('kompetensi_lama', 'kompetensi', 'Ujian Kompetensi (lama)', 1, null, null, 0, 'legacy', false)
on conflict (kategori, kode) do nothing;
-- Shiken ke-6 s.d. ke-10: SENGAJA tidak dibuat sampai rentang babnya diberikan.
-- Shiken tambahan nanti cukup ditambah sebagai baris jenis_ujian (tanpa mengubah struktur tabel):
--   insert into public.jenis_ujian (kategori, kode, label, urutan, bab_awal, bab_akhir) values (...);

-- -----------------------------------------------------------------------------
-- 6A. Pengaturan branding aplikasi (sinkron lintas perangkat; admin only write)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_app_settings_updated on public.app_settings;
create trigger trg_app_settings_updated before update on public.app_settings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. Row Level Security
--    Matriks akses:
--      tabel                           admin           sensei           tanpa role / anon
--      kelas, siswa, capaian_*         CRUD            baca saja        tidak ada akses
--      kategori_penilaian, jenis_ujian,
--      periode_penilaian               CRUD            baca saja        tidak ada akses
--      presensi, pelanggaran, sesi_lari,
--      capaian_jft, capaian_job,
--      nilai_ujian, nilai_harian *     CRUD            baca+tambah+ubah tidak ada akses
--      log_perubahan_nilai             baca            tidak ada akses  tidak ada akses
--      (* nilai: sensei hanya di periode 'berjalan'; mengosongkan hanya nilai yang ia isi sendiri)
--      profiles                        baca semua      baca milik sendiri tidak ada akses
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;

alter table public.app_settings     enable row level security;
alter table public.profiles         enable row level security;
alter table public.kelas            enable row level security;
alter table public.siswa            enable row level security;
alter table public.capaian_jft      enable row level security;
alter table public.capaian_job      enable row level security;
alter table public.presensi_bulanan enable row level security;
alter table public.pelanggaran      enable row level security;
alter table public.sesi_lari        enable row level security;
alter table public.kategori_penilaian enable row level security;
alter table public.jenis_ujian      enable row level security;
alter table public.nilai_ujian      enable row level security;
alter table public.nilai_harian     enable row level security;
alter table public.periode_penilaian enable row level security;

-- app_settings: branding dapat dibaca staff, hanya admin menulis.
grant select, insert, update, delete on public.app_settings to authenticated;
drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings for select to authenticated using ((select public.is_staff()));
drop policy if exists app_settings_admin_write on public.app_settings;
create policy app_settings_admin_write on public.app_settings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- profiles: hanya SELECT. Tidak ada INSERT/UPDATE/DELETE bagi pengguna aplikasi.
grant select on public.profiles to authenticated;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

-- Tabel yang hanya boleh DIUBAH admin, dibaca staff.
-- periode_penilaian: hanya admin yang membuat/menutup/membuka [DITETAPKAN K8c].
do $$
declare t text;
begin
  foreach t in array array['kelas', 'siswa', 'kategori_penilaian', 'jenis_ujian', 'periode_penilaian'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_ins', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_upd', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_del', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.is_staff()))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select public.is_admin()))', t || '_admin_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t || '_admin_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select public.is_admin()))', t || '_admin_del', t);
  end loop;
end $$;

-- Tabel input sensei: staff boleh baca/tambah/ubah, hanya admin boleh hapus.
-- [USULAN U1] larangan hapus bagi sensei. [BELUM DIPUTUSKAN K8] apakah sensei boleh mengisi nilai_harian.
do $$
declare t text;
begin
  foreach t in array array['presensi_bulanan', 'pelanggaran', 'sesi_lari', 'capaian_jft', 'capaian_job'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_staff_ins', t);
    execute format('drop policy if exists %I on public.%I', t || '_staff_upd', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_del', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.is_staff()))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select public.is_staff()))', t || '_staff_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t || '_staff_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select public.is_admin()))', t || '_admin_del', t);
  end loop;
end $$;

-- nilai_ujian & nilai_harian: seperti tabel input sensei, TETAPI sensei hanya boleh menulis di periode yang
-- masih 'berjalan'. Admin boleh menulis di periode terkunci [DITETAPKAN K7b=ya].
-- Hak hapus hanya admin [DITETAPKAN K15]. Sensei boleh mengisi Kanji/Kotoba [DITETAPKAN K8a].
do $$
declare t text;
begin
  foreach t in array array['nilai_ujian', 'nilai_harian'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_staff_ins', t);
    execute format('drop policy if exists %I on public.%I', t || '_staff_upd', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_del', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.is_staff()))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select public.is_admin()) or ((select public.is_staff()) and (select public.periode_terbuka(periode_id))))', t || '_staff_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select public.is_admin()) or ((select public.is_staff()) and (select public.periode_terbuka(periode_id)))) with check ((select public.is_admin()) or ((select public.is_staff()) and (select public.periode_terbuka(periode_id))))', t || '_staff_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select public.is_admin()))', t || '_admin_del', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 8. Pencatatan pengosongan nilai & aturan "kosongkan nilai sendiri" [DITETAPKAN K15]
--    * Sensei tidak boleh menghapus; sensei boleh MENGOSONGKAN (set NULL) nilai yang IA isi sendiri.
--      "Nilai yang ia isi" = pengguna yang terakhir mengisi/mengubah nilai itu (diinput_oleh).
--    * Setiap pengosongan (oleh siapa pun) dicatat: nilai lama, nilai baru, pelaku, waktu.
--    * Pencatatan SEMUA perubahan lain (mis. admin mengedit periode terkunci) = K20, BELUM diputuskan.
--    * Siapa yang boleh MEMBACA log = K21, BELUM diputuskan; sementara hanya admin.
-- -----------------------------------------------------------------------------
create table if not exists public.log_perubahan_nilai (
  id          uuid primary key default gen_random_uuid(),
  tabel       text not null check (tabel in ('nilai_ujian', 'nilai_harian')),
  baris_id    uuid not null,                       -- tanpa FK agar log tetap ada walau barisnya dihapus
  siswa_id    uuid,
  konteks     jsonb not null default '{}',         -- jenis_id/kategori, periode_id, percobaan/hari
  aksi        text not null check (aksi in ('kosongkan', 'ubah', 'isi', 'hapus')),  -- saat ini hanya 'kosongkan' yang dipakai
  nilai_lama  numeric(6, 2),
  nilai_baru  numeric(6, 2),
  oleh        uuid,
  oleh_nama   text,                                -- salinan nama saat kejadian
  pada        timestamptz not null default now()
);
create index if not exists idx_log_nilai_siswa on public.log_perubahan_nilai (siswa_id, pada desc);
alter table public.log_perubahan_nilai enable row level security;
revoke all on public.log_perubahan_nilai from anon, authenticated;
grant select on public.log_perubahan_nilai to authenticated;
drop policy if exists log_nilai_select on public.log_perubahan_nilai;
create policy log_nilai_select on public.log_perubahan_nilai for select to authenticated
  using ((select public.is_admin()));
-- Tidak ada policy INSERT/UPDATE/DELETE: log hanya ditulis oleh trigger di bawah dan tidak bisa diubah/dihapus dari aplikasi.

create or replace function public.nilai_jejak()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.diinput_oleh := auth.uid();                 -- tidak bisa dipalsukan klien
    return new;
  end if;
  if new.nilai is null and old.nilai is not null then
    if not public.is_admin() and old.diinput_oleh is distinct from auth.uid() then
      raise exception 'Nilai ini diisi pengguna lain. Hanya pengisinya atau admin yang boleh mengosongkannya.'
        using errcode = 'insufficient_privilege';
    end if;
    insert into public.log_perubahan_nilai (tabel, baris_id, siswa_id, konteks, aksi, nilai_lama, nilai_baru, oleh, oleh_nama)
    values (tg_table_name, old.id, old.siswa_id,
            to_jsonb(old) - array['id', 'siswa_id', 'nilai', 'diinput_oleh', 'created_at', 'updated_at'],
            'kosongkan', old.nilai, null, auth.uid(),
            (select nama from public.profiles where id = auth.uid()));
    new.diinput_oleh := auth.uid();
  elsif new.nilai is not null and new.nilai is distinct from old.nilai then
    new.diinput_oleh := auth.uid();                 -- pengisi terakhir nilai ini
  end if;
  return new;
end $$;
revoke all on function public.nilai_jejak() from public, anon, authenticated;

drop trigger if exists trg_nilai_ujian_jejak on public.nilai_ujian;
create trigger trg_nilai_ujian_jejak before insert or update on public.nilai_ujian
  for each row execute function public.nilai_jejak();
drop trigger if exists trg_nilai_harian_jejak on public.nilai_harian;
create trigger trg_nilai_harian_jejak before insert or update on public.nilai_harian
  for each row execute function public.nilai_jejak();

-- -----------------------------------------------------------------------------
-- 9. Impor siswa ATOMIK (satu transaksi) [DITETAPKAN K10d]
--    Kelas yang belum ada dibuat HANYA jika p_buat_kelas = true (admin sudah menyetujui di pratinjau),
--    dan dibuat dalam transaksi yang sama dengan impor siswa: gagal di tengah = semuanya dibatalkan.
--    Sel kosong tidak menimpa data lama. Kelas siswa yang SUDAH berkelas berbeda tidak diubah kecuali
--    p_timpa_kelas = true (pilihan eksplisit admin; aturan bawaan untuk Excel = K10g, BELUM diputuskan).
--    SECURITY INVOKER: RLS tetap berlaku, jadi hanya admin yang berhasil.
-- -----------------------------------------------------------------------------
create or replace function public.impor_siswa(p_rows jsonb, p_buat_kelas boolean default false, p_timpa_kelas boolean default false)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  r jsonb; v_kelas uuid; v_kn text; v_id uuid; ex public.siswa%rowtype;
  n_baru int := 0; n_ubah int := 0; n_kelas_baru int := 0; n_kelas_tanpa int := 0; n_konflik int := 0;
  v_nis text; v_jk text;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh mengimpor siswa' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'p_rows harus berupa array JSON';
  end if;

  for r in select value from jsonb_array_elements(p_rows) loop
    v_nis := upper(btrim(r ->> 'nis'));
    if v_nis is null or v_nis = '' then raise exception 'Ada baris tanpa NIS'; end if;
    v_jk := nullif(r ->> 'jenis_kelamin', '');
    v_kn := nullif(btrim(r ->> 'kelas'), '');
    v_kelas := null;

    if v_kn is not null then
      select id into v_kelas from public.kelas where lower(btrim(nama)) = lower(v_kn);
      if v_kelas is null then
        if p_buat_kelas then
          insert into public.kelas (nama) values (v_kn) returning id into v_kelas;
          n_kelas_baru := n_kelas_baru + 1;
        else
          n_kelas_tanpa := n_kelas_tanpa + 1;     -- kelas belum ada & belum disetujui: siswa tetap diimpor tanpa kelas
        end if;
      end if;
    end if;

    select * into ex from public.siswa where upper(nis) = v_nis;
    if not found then
      insert into public.siswa (nis, nama, jenis_kelamin, ttl, alamat, nomor_telepon, kelas_id, tanggal_masuk, tanggal_lulus_job,
        status, status_keberadaan, kode_lpk, angkatan, no_urut, dok_pas_foto, dok_ktp, dok_akta, dok_ijazah, dok_surat_izin_ortu, dok_mcu1, catatan)
      values (v_nis, btrim(r ->> 'nama'), v_jk, nullif(r ->> 'ttl', ''), nullif(r ->> 'alamat', ''), nullif(r ->> 'nomor_telepon', ''), v_kelas,
        nullif(r ->> 'tanggal_masuk', '')::date, nullif(r ->> 'tanggal_lulus_job', '')::date,
        coalesce(nullif(r ->> 'status', ''), 'Aktif'), nullif(r ->> 'status_keberadaan', ''),
        nullif(r ->> 'kode_lpk', ''), nullif(r ->> 'angkatan', ''), nullif(r ->> 'no_urut', ''),
        nullif(r ->> 'dok_pas_foto', ''), nullif(r ->> 'dok_ktp', ''), nullif(r ->> 'dok_akta', ''), nullif(r ->> 'dok_ijazah', ''),
        nullif(r ->> 'dok_surat_izin_ortu', ''), nullif(r ->> 'dok_mcu1', ''), nullif(r ->> 'catatan', ''))
      returning id into v_id;
      n_baru := n_baru + 1;
    else
      v_id := ex.id;
      if v_kelas is not null and ex.kelas_id is not null and ex.kelas_id <> v_kelas then n_konflik := n_konflik + 1; end if;
      update public.siswa set
        nama = coalesce(nullif(btrim(r ->> 'nama'), ''), nama),
        jenis_kelamin = coalesce(v_jk, jenis_kelamin),
        ttl = coalesce(nullif(r ->> 'ttl', ''), ttl),
        alamat = coalesce(nullif(r ->> 'alamat', ''), alamat),
        nomor_telepon = coalesce(nullif(r ->> 'nomor_telepon', ''), nomor_telepon),
        kelas_id = case when v_kelas is null then kelas_id
                        when kelas_id is null then v_kelas
                        when p_timpa_kelas then v_kelas
                        else kelas_id end,
        tanggal_masuk = coalesce(nullif(r ->> 'tanggal_masuk', '')::date, tanggal_masuk),
        tanggal_lulus_job = coalesce(nullif(r ->> 'tanggal_lulus_job', '')::date, tanggal_lulus_job),
        status = coalesce(nullif(r ->> 'status', ''), status),
        status_keberadaan = coalesce(nullif(r ->> 'status_keberadaan', ''), status_keberadaan),
        kode_lpk = coalesce(nullif(r ->> 'kode_lpk', ''), kode_lpk),
        angkatan = coalesce(nullif(r ->> 'angkatan', ''), angkatan),
        no_urut = coalesce(nullif(r ->> 'no_urut', ''), no_urut),
        dok_pas_foto = coalesce(nullif(r ->> 'dok_pas_foto', ''), dok_pas_foto),
        dok_ktp = coalesce(nullif(r ->> 'dok_ktp', ''), dok_ktp),
        dok_akta = coalesce(nullif(r ->> 'dok_akta', ''), dok_akta),
        dok_ijazah = coalesce(nullif(r ->> 'dok_ijazah', ''), dok_ijazah),
        dok_surat_izin_ortu = coalesce(nullif(r ->> 'dok_surat_izin_ortu', ''), dok_surat_izin_ortu),
        dok_mcu1 = coalesce(nullif(r ->> 'dok_mcu1', ''), dok_mcu1),
        catatan = coalesce(nullif(r ->> 'catatan', ''), catatan)
      where id = v_id;
      n_ubah := n_ubah + 1;
    end if;

    if nullif(r ->> 'job_jenis', '') is not null or nullif(r ->> 'job_status', '') is not null then
      insert into public.capaian_job (siswa_id, status, jenis_pekerjaan)
      values (v_id, coalesce(nullif(r ->> 'job_status', ''), 'Belum Ikut'), nullif(r ->> 'job_jenis', ''))
      on conflict (siswa_id) do update set
        jenis_pekerjaan = coalesce(nullif(r ->> 'job_jenis', ''), public.capaian_job.jenis_pekerjaan),
        status = coalesce(nullif(r ->> 'job_status', ''), public.capaian_job.status);
    end if;
  end loop;

  return jsonb_build_object('siswa_baru', n_baru, 'siswa_diperbarui', n_ubah, 'kelas_dibuat', n_kelas_baru,
                            'kelas_belum_ada_dilewati', n_kelas_tanpa, 'kelas_konflik', n_konflik);
end $$;
revoke all on function public.impor_siswa(jsonb, boolean, boolean) from public, anon;
grant execute on function public.impor_siswa(jsonb, boolean, boolean) to authenticated;


-- -----------------------------------------------------------------------------
-- 10. Supabase Storage: private buckets
-- Asumsi aman: dokumen identitas/MCU hanya Admin; bukti pelanggaran Admin+Sensei.
-- Storage paths: siswa/<siswa_uuid>/<jenis>/<filename>, pelanggaran/<siswa_uuid>/<filename>
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
 ('sispensi-dokumen-siswa','sispensi-dokumen-siswa',false,10485760,array['image/jpeg','image/png','application/pdf']),
 ('sispensi-bukti-pelanggaran','sispensi-bukti-pelanggaran',false,10485760,array['image/jpeg','image/png','application/pdf'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists dokumen_siswa_admin_select on storage.objects;
create policy dokumen_siswa_admin_select on storage.objects for select to authenticated
 using (bucket_id='sispensi-dokumen-siswa' and (select public.is_admin()));
drop policy if exists dokumen_siswa_admin_insert on storage.objects;
create policy dokumen_siswa_admin_insert on storage.objects for insert to authenticated
 with check (bucket_id='sispensi-dokumen-siswa' and (select public.is_admin()));
drop policy if exists dokumen_siswa_admin_update on storage.objects;
create policy dokumen_siswa_admin_update on storage.objects for update to authenticated
 using (bucket_id='sispensi-dokumen-siswa' and (select public.is_admin())) with check (bucket_id='sispensi-dokumen-siswa' and (select public.is_admin()));
drop policy if exists dokumen_siswa_admin_delete on storage.objects;
create policy dokumen_siswa_admin_delete on storage.objects for delete to authenticated
 using (bucket_id='sispensi-dokumen-siswa' and (select public.is_admin()));

drop policy if exists bukti_staff_select on storage.objects;
create policy bukti_staff_select on storage.objects for select to authenticated
 using (bucket_id='sispensi-bukti-pelanggaran' and (select public.is_staff()));
drop policy if exists bukti_staff_insert on storage.objects;
create policy bukti_staff_insert on storage.objects for insert to authenticated
 with check (bucket_id='sispensi-bukti-pelanggaran' and (select public.is_staff()));
drop policy if exists bukti_staff_update on storage.objects;
create policy bukti_staff_update on storage.objects for update to authenticated
 using (bucket_id='sispensi-bukti-pelanggaran' and (select public.is_staff())) with check (bucket_id='sispensi-bukti-pelanggaran' and (select public.is_staff()));
drop policy if exists bukti_admin_delete on storage.objects;
create policy bukti_admin_delete on storage.objects for delete to authenticated
 using (bucket_id='sispensi-bukti-pelanggaran' and (select public.is_admin()));
