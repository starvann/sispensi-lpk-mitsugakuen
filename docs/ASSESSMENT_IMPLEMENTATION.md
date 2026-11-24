# Implementasi Penilaian per Bab

## Perubahan source code
- Menu `Penilaian` kini menampilkan empat kategori: Ujikom, Shiken, Kanji, dan Kotoba.
- Shiken, Kanji, dan Kotoba menggunakan slot Bab 1–50 dan rata-rata aritmetika dari nilai yang terisi saja. Nilai kosong tidak masuk penyebut.
- Ujikom menggunakan dua jenis ujian yang sudah ada di database (Bab 1–25 dan Bab 26–50), dengan nilai awal dan maksimal dua remedial.
- Periode dibuat, dikunci, dan dibuka oleh Admin. Sensei hanya dapat mengubah nilai pada periode berjalan.
- Nilai Shiken/Kanji/Kotoba disimpan di tabel baru `public.nilai_bab`, satu baris per siswa/kategori/periode/bab. Tabel `nilai_harian` lama tidak diubah atau dihapus.
- Data siswa dibaca dari `public.siswa`, bukan localStorage, sehingga foreign key nilai menggunakan UUID siswa Supabase.

## Migration tambahan wajib
Setelah mengganti source code, jalankan satu kali file:
`supabase/migrations/202611230002_assessment_chapters.sql`
melalui Supabase SQL Editor. File ini membuat tabel `nilai_bab`, trigger validasi, dan RLS. Tidak perlu menjalankan ulang migration awal atau seed siswa.

## Asumsi teknis
- Nilai kosong tidak dihitung dalam rata-rata Shiken/Kanji/Kotoba.
- Rata-rata ketiga kategori tersebut adalah rata-rata aritmetika nilai Bab yang sudah terisi.
- Skala/batas maksimum nilai tidak dipaksakan karena belum ditetapkan.
- Rumus rata-rata Ujikom belum ditetapkan; nilai ujian dan dua remedial ditampilkan terpisah.
- Hanya siswa berstatus `Aktif` ditampilkan dalam daftar input baru; data nilai historis tetap berada di database.
- Data `nilai_harian` lama dipertahankan apa adanya; tidak otomatis ditafsirkan sebagai nilai per Bab.

## Pengujian
- `npm run lint` (`tsc --noEmit`): lulus.
- `npm run build`: belum dapat dijalankan di lingkungan ini karena paket native Rolldown untuk Linux tidak tersedia pada `node_modules` yang berasal dari arsip lintas platform. Jalankan `npm install` di komputer pengembang, lalu `npm run build`.
- Perlu uji integrasi Supabase dengan akun Admin dan Sensei: baca siswa, simpan nilai, reload, kunci periode, dan pastikan Sensei ditolak saat periode selesai.
