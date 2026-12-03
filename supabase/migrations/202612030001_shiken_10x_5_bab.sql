-- Shiken ditetapkan menjadi 10 ujian, masing-masing mencakup 5 bab.
-- Data nilai lama pada 5 jenis Shiken sebelumnya dipertahankan (jenis lama dinonaktifkan),
-- sehingga tidak ada nilai historis yang dihapus atau diam-diam diartikan ulang.

begin;

update public.jenis_ujian
set aktif = false,
    status_spesifikasi = 'legacy'
where kategori = 'shiken'
  and kode in ('bab-1-10', 'bab-11-20', 'bab-21-30', 'bab-31-40', 'bab-41-50');

insert into public.jenis_ujian
  (kategori, kode, label, urutan, bab_awal, bab_akhir, max_remedial, status_spesifikasi, aktif)
values
  ('shiken', 'shiken-1',  'Shiken 1',  1,  1,  5, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-2',  'Shiken 2',  2,  6, 10, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-3',  'Shiken 3',  3, 11, 15, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-4',  'Shiken 4',  4, 16, 20, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-5',  'Shiken 5',  5, 21, 25, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-6',  'Shiken 6',  6, 26, 30, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-7',  'Shiken 7',  7, 31, 35, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-8',  'Shiken 8',  8, 36, 40, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-9',  'Shiken 9',  9, 41, 45, 0, 'ditetapkan_pengguna', true),
  ('shiken', 'shiken-10', 'Shiken 10', 10, 46, 50, 0, 'ditetapkan_pengguna', true)
on conflict (kategori, kode) do update set
  label = excluded.label,
  urutan = excluded.urutan,
  bab_awal = excluded.bab_awal,
  bab_akhir = excluded.bab_akhir,
  max_remedial = 0,
  status_spesifikasi = 'ditetapkan_pengguna',
  aktif = true;

commit;
