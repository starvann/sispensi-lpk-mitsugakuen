# Catatan Implementasi SISPENSI

## Keputusan yang dipertahankan dari rancangan v5

- Role `admin` dan `sensei`; akun dibuat manual melalui Supabase Auth, role ditetapkan di `public.profiles` oleh operator tepercaya.
- Kelas resmi terpisah dari `kelompok_impor`; kelas baru hanya dibuat setelah persetujuan Admin.
- Penilaian: Ujikom 2 ujian + maksimal 2 remedial per ujian; Shiken hanya 5 rentang Bab yang ditentukan; Kanji/Kotoba 30 slot per periode.
- Satu daftar periode global; Sensei hanya mengisi periode berjalan; Admin dapat mengelola periode.
- Migrasi berdasarkan NIS, konflik tidak digabung otomatis, tidak ada penghapusan otomatis, dan data lama tetap di browser.
- Pengosongan nilai Sensei hanya untuk nilai yang terakhir diinput/diubah olehnya dan tercatat di log.

## Asumsi teknis aman yang dipakai untuk hal yang belum diputuskan

1. Skala dan ambang kelulusan tetap `NULL`/belum ditentukan. UI tidak boleh menampilkan status lulus/gagal baru sampai parameter ditetapkan.
2. Rata-rata Ujikom/Shiken/Kanji/Kotoba tidak dihitung sampai rumus final disepakati; nilai mentah tetap tersimpan.
3. Urutan remedial tidak dipaksakan di database; remedial Shiken tetap ditolak oleh `max_remedial=0`.
4. Dokumen identitas dan MCU memakai bucket private khusus Admin. Ini pilihan paling konservatif untuk privasi; Sensei tidak diberi akses dokumen siswa sampai kebijakan disepakati.
5. Bukti pelanggaran memakai bucket private yang dapat dibaca Admin/Sensei; penghapusan hanya Admin.
6. Tes lari dibatasi empat slot (minggu 1–4) per siswa per bulan kalender. Kunci unik memakai siswa + bulan + slot, sehingga bulan berikutnya dapat dimasukkan tanpa bentrok.
7. Akun awal terdiri dari satu Admin dan satu Sensei. Karena email dan password belum tersedia di source, akun dibuat manual melalui Supabase Auth; role ditetapkan setelah UUID akun tersedia. Tidak ada password default yang ditanam di source/SQL.
8. Branding dapat diubah Admin. Nilai lokal lama tetap dibaca sebagai fallback; tabel `app_settings` disediakan untuk sinkronisasi lintas perangkat.
9. Backup mengecualikan PIN, password, access token, dan refresh token.

## Menyiapkan Supabase

1. Buat project Supabase.
2. Salin `.env.example` menjadi `.env.local`, isi Project URL dan publishable/anon key.
3. Jalankan `supabase/migrations/202611230001_initial_schema.sql` di SQL Editor pada project kosong.
4. Buat dua akun melalui Authentication > Users: satu akun Admin dan satu akun Sensei. Gunakan email milik organisasi dan password kuat yang disampaikan melalui kanal aman.
5. Ambil UUID masing-masing user, lalu jalankan (ganti UUID):

```sql
update public.profiles set role = 'admin', nama = 'Admin LPK' where id = '<UUID_ADMIN>';
update public.profiles set role = 'sensei', nama = 'Sensei LPK' where id = '<UUID_SENSEI>';
```

Jangan gunakan service-role key di browser. RLS adalah pengaman; menyembunyikan tombol pada React bukan kontrol keamanan.

## Tahapan migrasi

- Unduh Ekspor Cadangan sebelum migrasi.
- Gunakan menu Migrasi Data untuk memindai siswa berdasarkan NIS.
- Data baru dapat diimpor; data identik dilewati; konflik secara default mempertahankan database dan harus dipilih eksplisit.
- RPC `impor_siswa` bersifat transaksional dan idempoten berdasarkan NIS. Hasil diverifikasi dengan membaca ulang data.
- Jangan bersihkan localStorage sampai seluruh tabel/relasi yang relevan sudah dimigrasikan dan diverifikasi. Implementasi awal saat ini hanya mengimpor data induk siswa; migrasi data relasi (presensi, pelanggaran, sesi lari, JFT/JOB, dan nilai legacy) harus diselesaikan sebelum pembersihan lokal diaktifkan.

## Batas tahap implementasi ini

Auth Supabase, pemuatan profil/role, backup JSON, pemindaian dan migrasi data induk siswa, SQL v5 + Storage private, dan dokumentasi setup telah disiapkan. Komponen operasional yang lama masih menyimpan perubahan lokal; pengalihan penuh seluruh operasi CRUD ke PostgreSQL dan migrasi relasi belum selesai. Jangan gunakan aplikasi sebagai sistem multi-user produksi sebelum tahap sinkronisasi repository/CRUD dan uji RLS end-to-end selesai.
10. Sensei tidak dapat memindahkan baris nilai ke siswa/jenis/periode/hari/percobaan lain melalui update API; trigger PostgreSQL menolak perubahan identitas slot. Ini melengkapi RLS yang membatasi role dan periode.
11. Kunci NIS dibuat case-insensitive (`upper(btrim(nis))`) agar `mgb-...` dan `MGB-...` tidak dapat menjadi dua siswa berbeda.
12. Modul Tes Lari menampilkan dan mengedit satu bulan yang dipilih; empat slot mingguan per bulan disimpan terpisah dan riwayat bulan sebelumnya dipertahankan.

## Revisi UI Penilaian dan Tes Fisik (24 November 2026)
- Modal input tes fisik lari dapat ditutup melalui tombol X, tombol Batal, klik backdrop, atau tombol Escape. Konten modal dibatasi tinggi layar dan dapat di-scroll pada layar kecil.
- Input nilai Ujikom, Shiken, Kanji, dan Kotoba kini memakai draft state lokal agar input terkontrol tetap dapat diketik; penyimpanan tetap dilakukan saat input kehilangan fokus melalui PostgREST Supabase.
- Filter kelas Penilaian tetap menggunakan nama kelas dari relasi `siswa.kelas`, dengan urutan kronologis bulan Indonesia (Januari–Desember) dan tahun, bukan urutan alfabet.
- Tidak ada perubahan schema database atau SQL Supabase pada revisi ini.
- Tes TypeScript: `npm run lint` lulus.
- Build Vite belum dapat diverifikasi di lingkungan Linux ini karena ZIP membawa `node_modules` dari platform berbeda dan binding native Rolldown Linux tidak tersedia. Jalankan `npm install` pada komputer pengembang sebelum `npm run build`.
