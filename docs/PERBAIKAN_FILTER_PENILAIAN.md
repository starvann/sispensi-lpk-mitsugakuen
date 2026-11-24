# Perbaikan Filter Penilaian

Tanggal: 25 November 2026

## Perubahan
- Halaman Penilaian mengambil siswa dengan status `Aktif` dari `public.siswa`.
- Daftar pilihan kelas dibentuk hanya dari siswa aktif yang memiliki relasi kelas (`kelas.nama`).
- Filter kelas membatasi tabel Penilaian ke siswa aktif pada kelas yang dipilih; opsi `Semua kelas` menampilkan seluruh siswa aktif.
- Daftar kelas diurutkan secara natural (mendukung nama kelas dengan angka).
- Kolom `Catatan` pada tabel Ujikom dihapus.
- Tidak ada perubahan pada fitur Fisik Lari, skema database, maupun SQL Supabase.

## Pengujian
- `npm run lint` (`tsc --noEmit`): lulus.
- `npm run build`: belum dapat diverifikasi pada lingkungan ini karena paket native optional Rolldown untuk Linux tidak tersedia pada `node_modules` yang dibawa ZIP. Jalankan `npm install` pada komputer lokal, lalu `npm run build`.

## Catatan data
- Filter menggunakan `siswa.status = 'Aktif'` sesuai constraint status pada schema SQL proyek.
- Siswa tanpa `kelas_id` tetap termasuk dalam jumlah seluruh siswa aktif pada opsi `Semua kelas`, tetapi tidak masuk ke pilihan kelas tertentu.
