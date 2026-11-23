# SISPENSI LPK Mitsu Gakuen

Aplikasi React + TypeScript + Vite yang melanjutkan source code lama.

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local
# isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
npm run dev
```

## Supabase

Ikuti `docs/IMPLEMENTATION_NOTES.md` untuk membuat project, menjalankan SQL, membuat satu akun Admin dan satu akun Sensei, serta menetapkan role.

- SQL: `supabase/migrations/202611230001_initial_schema.sql`
- Backup lokal: menu **Ekspor Cadangan** (tidak menyertakan PIN/sesi)
- Migrasi awal siswa: menu **Migrasi Data** (pencocokan NIS; data lokal tidak dihapus)
- Storage: bucket private untuk dokumen siswa dan bukti pelanggaran

**Penting:** tahap ini menyiapkan fondasi Supabase dan migrasi data induk siswa. Integrasi CRUD seluruh modul ke PostgreSQL dan migrasi seluruh data relasi masih merupakan tahap lanjutan. Jangan menghapus localStorage atau menggunakan sistem sebagai multi-user produksi sebelum tahap itu dan pengujian RLS selesai.

## Data awal

Seed siswa 385 baris tersedia di `rancangan-database/02_seed_siswa.sql`. Jalankan setelah schema pada project baru.

## Penilaian per Bab (perubahan terbaru)

Setelah source code terbaru dipasang, jalankan migration tambahan `supabase/migrations/202611230002_assessment_chapters.sql` melalui Supabase SQL Editor. Migration ini menambahkan `public.nilai_bab` untuk nilai Shiken, Kanji, dan Kotoba Bab 1–50 dengan RLS; tabel `nilai_harian` lama tidak dihapus atau diubah. Tidak perlu menjalankan ulang schema awal maupun seed siswa.

Menu Penilaian membaca siswa dan periode dari Supabase. Admin membuat periode terlebih dahulu. Shiken, Kanji, dan Kotoba menampilkan Bab 1–50 serta rata-rata dari nilai yang terisi. Ujikom menampilkan dua ujian dan dua slot remedial per ujian; rumus rata-rata Ujikom belum ditetapkan.
