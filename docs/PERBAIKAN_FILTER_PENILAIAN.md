# Perbaikan filter kelompok Penilaian

## Perubahan
- Filter Penilaian sekarang menggunakan `public.siswa.kelompok_impor`, kolom metadata bulan-tahun masuk LPK yang juga tersedia pada rancangan schema.
- Contoh opsi: Juni 2026, Agustus 2026, dan seterusnya, mengikuti nilai yang benar-benar ada pada siswa aktif.
- Query siswa membatasi `status=eq.Aktif`; daftar opsi dan tabel juga difilter dari siswa aktif.
- Pengurutan opsi menggunakan urutan tahun lalu bulan (Januari–Desember).
- Kolom Catatan pada tabel Ujikom dihilangkan.
- Tidak ada perubahan fitur Fisik Lari, SQL, maupun schema database.

## Catatan penting
`kelompok_impor` adalah kelompok bulan-tahun berdasarkan `tanggal_masuk`, bukan kelas resmi pada tabel `kelas`. Karena pilihan yang diminta adalah bulan masuk seperti Juni dan Agustus, filter ini sengaja menggunakan `kelompok_impor` dan bukan `kelas.nama`.

## Pengujian
- `npm run lint` (`tsc --noEmit`): lulus.
- `npm run build`: belum berhasil diverifikasi pada lingkungan ini karena optional native binding Rolldown untuk Linux tidak tersedia pada `node_modules` yang disertakan ZIP. Pada komputer pengembang, jalankan `npm install` lalu `npm run build`.
