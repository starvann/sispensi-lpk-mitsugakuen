# Rancangan Database & UI — SISPENSI LPK Mitsu Gakuen (v5)

**Status: v5 direvisi untuk implementasi bertahap. Keputusan D1–D28 dipertahankan; detail teknis terbuka dicatat sebagai asumsi aman di `docs/IMPLEMENTATION_NOTES.md`.**
File pendamping: `01_schema.sql`, `02_seed_siswa.sql`. SQL implementasi Supabase: `../supabase/migrations/202611230001_initial_schema.sql`.
**Asumsi teknis yang dipilih untuk melanjutkan implementasi** dijelaskan terpisah; parameter akademik yang belum final tetap NULL dan tidak dipaksakan.

## 0. Cara membaca dokumen ini

Setiap butir diberi salah satu label:

- **[DITENTUKAN]** — sudah kamu putuskan sendiri. Dipakai apa adanya.
- **[KONFIRMASI]** — belum diputuskan. Skema dibuat **tidak mengasumsikannya** (nilainya `NULL`/belum ditetapkan) dan UI menampilkan "belum ditetapkan", bukan angka tebakan.
- **[USULAN]** — keputusan teknis dariku. Boleh kamu tolak atau ubah.

Catatan sumber spesifikasi: pesan tentang perubahan halaman Ujian menjadi Penilaian tidak ada di pesan-pesan yang bisa kulihat, jadi seluruh spesifikasi penilaian di bawah **bersumber dari pesanmu terakhir**. Jika pesan aslinya memuat rincian lain (tata letak, urutan kolom, dll.), tolong kirim ulang agar kusesuaikan.

---

## 1. Ringkasan keputusan

### [DITENTUKAN]
| # | Keputusan |
|---|---|
| D1 | Role `admin` & `sensei`. Sensei hanya input/ubah nilai, presensi, pelanggaran, tes lari; tidak boleh tambah/hapus/impor siswa. Ditegakkan lewat **RLS**. |
| D2 | Akun dibuat manual di Supabase Dashboard; role tidak bisa diubah pengguna sendiri. |
| D3 | Tabel `kelas` sendiri; `siswa.kelas_id`. |
| D4 | Migrasi `localStorage`: ada backup, konflik ditampilkan (tidak digabung otomatis), pembersihan hanya setelah verifikasi. |
| D5 | Halaman "Ujian" menjadi **Penilaian** dengan kategori **Ujikom, Shiken, Kanji, Kotoba**; admin memilih kategori yang dilihat. |
| D6 | **Ujikom**: 2 kali. Ujikom 1 = Bab 1–25, Ujikom 2 = Bab 26–50. Masing-masing maks. **2 remedial**. Tabel: nama siswa, nilai Ujikom 1 & 2, nilai remedial tiap ujikom, rata-rata. |
| D7 | **Shiken**: rentang Bab 1–10, 11–20, 21–30, 31–40, 41–50. **Tanpa kolom remedial**. |
| D8 | **Kanji** dan **Kotoba**: nilai **setiap hari**, tabel dengan **30 slot (Hari 1–30)** per siswa, tanpa remedial. Admin memilih Kanji/Kotoba lalu mengisi dan mengubah nilai harian. |
| D9 | Label "Hari 1–30" saja; **tidak ada tanggal karangan**. |
| D10 | Database menyimpan **satu catatan per siswa per hari per kategori** (bukan 30 tabel/kolom). |
| D11 | Nilai harian **tidak boleh dianggap sama dengan Shiken**. |
| D12 | **(K7)** Kanji/Kotoba: Hari 1–30 adalah **satu rangkaian per siswa per kategori**. Database harus mendukung **periode berikutnya tanpa menghapus nilai periode lama**; ada identitas periode. Admin memilih periode yang sedang dinilai di UI. |
| D13 | **(K10)** Pengelompokan per bulan-tahun masuk **bukan kelas final**. Dipertahankan hanya sebagai hasil impor yang belum diverifikasi; siswa **tidak** dihubungkan ke kelas berdasarkan asumsi. Admin harus bisa mengoreksi/menghubungkan siswa ke kelas yang benar. |
| D15 | **(K7a)** Satu daftar periode untuk **semua kategori dan semua siswa**. Persetujuan **sementara**. |
| D16 | **(K7b)** Periode yang sudah selesai **dikunci**; admin tetap dapat mengedit jika diperlukan. |
| D17 | **(K12)** Ujikom dan Shiken **dapat berulang pada periode belajar yang berbeda** (memakai daftar periode yang sama, D15). |
| D18 | **(K10a)** Alat koreksi kelas: edit per siswa, penetapan massal per kelompok impor, dan impor Excel dengan kolom kelas. |
| D19 | **(K10b)** Kelompok impor dipakai sebagai filter sementara dengan label jelas "belum diverifikasi". Kelompok impor **bukan kelas resmi**. |
| D20 | **(K10c)** Belum ada daftar kelas asli; tabel `kelas` dimulai kosong dan diisi admin lewat aplikasi. |
| D21 | **(K8)** Sensei **boleh** mengisi Kanji/Kotoba dan **boleh** memilih kategori dan periode; **hanya admin** yang membuat atau menutup periode. |
| D22 | **(K14)** Admin **dan** sensei boleh mengubah capaian JFT/JOB (hapus tetap hanya admin). |
| D23 | **(K15)** Sensei tidak boleh menghapus data atau nilai, tetapi boleh **mengosongkan nilai yang ia input**. Pengosongan **tercatat**: nilai lama, nilai baru, pelaku, waktu. |
| D24 | **(K16)** Penilaian menampilkan siswa **Aktif** secara default, dengan filter kelas dan opsi melihat semua siswa. Status Aktif **mengikuti data siswa**, bukan kelas/kelompok impor. |
| D25 | **(K18)** Simpan **otomatis per sel**; tampilkan status menyimpan / berhasil / gagal; nilai yang belum berhasil disimpan **tidak boleh hilang**. |
| D26 | **(K10d)** Excel berisi nama kelas yang belum ada: tampilkan di pratinjau, **buat kelas setelah admin menyetujui impor**. |
| D27 | **(K10e)** Kelompok impor siswa baru tetap dihitung dari Tanggal Masuk, hanya sebagai **metadata**, bukan kelas resmi. |
| D28 | **(K10f)** Penetapan massal **melewati siswa yang sudah berkelas**; jumlah yang dilewati ditampilkan sebelum admin mengonfirmasi. |
| D14 | **(K1)** Shiken ke-6 s.d. ke-10 **tidak dibuat** dan rentang babnya tidak dikarang. Shiken tambahan ditambah nanti lewat konfigurasi/database tanpa mengubah struktur tabel. |

### Yang belum diputuskan
Seluruhnya dipindah ke **bagian 9 (Pertanyaan yang belum terjawab)**, lengkap dengan opsi dan dampaknya. Termasuk usulan teknis (sebelumnya diberi kode U1–U6, kini K14–K19): usulan **bukan keputusan** sampai kamu menyetujuinya, dan tidak ada yang kujalankan otomatis.

---

## 2. Relasi tabel

```mermaid
erDiagram
  auth_users ||--o| profiles : "role"
  kelas ||--o{ siswa : "kelas_id"
  siswa ||--o| capaian_jft : ""
  siswa ||--o| capaian_job : ""
  siswa ||--o{ presensi_bulanan : ""
  siswa ||--o{ pelanggaran : ""
  siswa ||--o{ sesi_lari : ""
  kategori_penilaian ||--o{ jenis_ujian : "ujikom, shiken"
  kategori_penilaian ||--o{ nilai_harian : "kanji, kotoba"
  jenis_ujian ||--o{ nilai_ujian : ""
  siswa ||--o{ nilai_ujian : ""
  siswa ||--o{ nilai_harian : ""
  periode_penilaian ||--o{ nilai_harian : "periode_id"
  periode_penilaian ||--o{ nilai_ujian : "periode_id"
```

## 3. Modul Penilaian

### 3.1 Tabel
| Tabel | Isi | Kunci pencegah duplikasi |
|---|---|---|
| `kategori_penilaian` | 4 kategori aktif + 2 kategori `legacy` tersembunyi. Menyimpan parameter yang **belum diputuskan** (`nilai_maks`, `ambang_lulus`, `rumus_rata_rata`) dan penanda `jumlah_final`. | `kode` |
| `jenis_ujian` | Ujikom 1, Ujikom 2, 5 rentang Shiken. Kolom `bab_awal/bab_akhir` dan `max_remedial` (Ujikom = 2, Shiken = 0). | `(kategori, kode)` |
| `nilai_ujian` | Nilai Ujikom & Shiken **per periode**. `percobaan`: 0 = nilai awal, 1 = remedial 1, 2 = remedial 2. | `(siswa, jenis, periode, percobaan)` |
| `periode_penilaian` | **Satu daftar periode** untuk semua kategori & siswa (label, urutan, `status` berjalan/selesai, kapan & siapa menutup, catatan). **Kosong saat awal**; admin membuat periode pertama. Tidak ada kolom tanggal. | `label` |
| `nilai_harian` | Nilai Kanji & Kotoba. Satu baris per siswa per kategori per **periode** per `hari` (1–30). Tidak ada kolom tanggal. Periode berisi nilai tidak bisa dihapus. | `(siswa, kategori, periode, hari)` |

Nilai harian dan nilai ujian **sengaja di tabel berbeda** (D11).

### 3.2 Mengapa model ini [USULAN]
- Sesuai D10 dan D12: menambah/mengubah nilai harian = `INSERT`/`UPDATE` satu baris; tidak ada 30 tabel atau 30 kolom. Periode berikutnya hanya baris baru di `periode_penilaian`; nilai periode lama tidak tersentuh (terbukti pada uji).
- Sesuai D14: Shiken tambahan = `INSERT` satu baris di `jenis_ujian` (kolom `bab_awal`/`bab_akhir` boleh diisi nanti), tanpa mengubah struktur tabel. UI admin akan memiliki form "Tambah Shiken".
- Tidak mengasumsikan K2–K3: skala dan ambang adalah **data** yang bisa diisi belakangan; jumlah Shiken juga data (D14).
- Remedial Ujikom (D6) dan "tanpa remedial" pada Shiken (D7) ditegakkan database lewat `max_remedial`; remedial ke-3 atau remedial Shiken **ditolak**.

### 3.3 Aturan di database dan yang sengaja tidak dipaksa
Dipaksa database: remedial tidak melebihi `max_remedial`; `hari` hanya 1–30; Kanji/Kotoba hanya di `nilai_harian`; satu nilai per slot; nilai ≥ 0; nilai ≤ `nilai_maks` **hanya bila** `nilai_maks` sudah ditetapkan.
Tidak dipaksa (menunggu K3/K11): urutan remedial, ambang kelulusan, "remedial hanya jika tidak lulus".

### 3.4 Rancangan UI halaman Penilaian [usulan tata letak, kecuali D5–D9 dan D12; perilaku bertanda K-nomor menunggu keputusan]

Navbar: item "Ujian" diganti **"Penilaian"**. Di atas tabel: **pemilih periode** (satu untuk semua kategori, D15) dengan penanda 🔒 pada periode terkunci, pemilih kategori **Ujikom | Shiken | Kanji | Kotoba** (D5), pencarian nama, dan filter kelompok impor (berlabel "belum diverifikasi", D19).

**Ujikom** (D6)
```
                      |        Ujikom 1 (Bab 1–25)       |        Ujikom 2 (Bab 26–50)       |
 No | Nama Siswa      | Nilai | Remedial 1 | Remedial 2  | Nilai | Remedial 1 | Remedial 2  | Rata-rata
 1  | ALVIN ALWI ...  | [70]  | [78]       | [  ]        | [60]  | [  ]       | [  ]        | belum ditetapkan (K4)
```
**Shiken** (D7)
```
 No | Nama Siswa | Bab 1–10 | Bab 11–20 | Bab 21–30 | Bab 31–40 | Bab 41–50 |
 Banner: "Jumlah Shiken belum final — 5 dari 10 rentang ditetapkan." (K1)
```
**Kanji / Kotoba** (D8, D9, D12)
```
 Kategori: [Kanji | Kotoba]     Periode: [ Periode … ▾ ] [+ Periode baru (admin)]
 No | Nama Siswa | Hari 1 | Hari 2 | ... | Hari 30 | Rata-rata (belum ditetapkan, K5)
 (kolom nama dibekukan; area Hari 1–30 bisa digulir horizontal)
 Jika belum ada periode: tampil "Belum ada periode. Buat periode pertama." (tanpa nama periode karangan)
```
Perilaku:
- Sel berupa input angka; **Tab/Enter/panah** pindah sel; simpan otomatis saat meninggalkan sel dengan indikator "menyimpan / tersimpan / gagal".
- Sel kosong = belum ada nilai. Menghapus isi sel = **mengosongkan** nilai (D23): baris tetap ada, dan pengosongan tercatat.
- Simpan otomatis per sel dengan status menyimpan / tersimpan / gagal; sel gagal tetap menampilkan nilainya dan bisa dicoba lagi (D25).
- Tidak ada pewarnaan nilai sampai K3 diputuskan.
- Pemilih periode hanya mengganti periode yang ditampilkan; nilai periode lain tidak berubah.
- Pagination 50 baris (tampilan). Default: siswa Aktif; filter kelas/kelompok impor; opsi "tampilkan semua siswa" (D24).
- Jika sensei menyimpan sesuatu yang ditolak RLS, tampil "Anda tidak punya izin", bukan pesan sukses (lihat 5.3).

### 3.5 Opsi rumus rata-rata [KONFIRMASI K4, K5]
Tidak satu pun kupilih. Kolom rata-rata menampilkan "belum ditetapkan" sampai kamu memilih.

- **Ujikom** — nilai yang dihitung per ujikom jika ada remedial: (a) nilai awal saja, (b) nilai tertinggi dari awal+remedial, (c) nilai terakhir yang terisi. Lalu rata-rata Ujikom 1 dan 2: (i) hanya jika keduanya terisi, (ii) dari yang sudah terisi.
- **Kanji / Kotoba** — (a) rata-rata dari slot yang **terisi**, (b) jumlah dibagi 30 dengan slot kosong dihitung 0, (c) tidak ada rata-rata.
Contoh dampaknya: siswa dengan 10 hari terisi nilai 80 → (a) 80, (b) 26,7. Selisihnya besar, jadi perlu keputusanmu.

---

## 4. Kelas — pengelompokan impor BUKAN kelas final [DITENTUKAN D13]

**Fakta sumber:** spreadsheet **tidak punya kolom kelas atau batch**. Kolomnya: No, Nama, Pas Foto, NIS, JK, No Telpon, KTP, Akta, Ijazah, Surat Ijin Ortu, MCU 1, TTL, Alamat, Tanggal Masuk LPK, Tanggal Lulus Job, Job, Status, LPK, THUN, NO URUT.

**Perubahan dari v2 sesuai keputusanmu:**

| | v2 (sebelumnya) | v3 (sekarang) |
|---|---|---|
| Tabel `kelas` setelah seed | berisi 19 kelas hasil turunan | **kosong** |
| `siswa.kelas_id` setelah seed | terisi sesuai kelompok | **NULL untuk semua siswa** (385 dari 385 terbukti pada uji) |
| Hasil pengelompokan | dianggap kelas | disimpan di kolom terpisah `siswa.kelompok_impor`, berstatus **referensi, belum diverifikasi** |

**Metode yang menghasilkan kelompok impor:** bulan dan tahun pada kolom "Tanggal Masuk LPK" → 19 kelompok. Angka 19 hanyalah hasil metode ini.

| Kelompok impor | Siswa | Rentang tanggal masuk |
|---|---|---|
| Agustus 2020 | 1 | 5 Agu 2020 |
| September 2020 | 5 | 3–29 Sep 2020 |
| Februari 2021 | 1 | 15 Feb 2021 |
| Maret 2021 | 108 | 14 Mar 2021 |
| Januari 2024 | 10 | 4–15 Jan 2024 |
| Maret 2024 | 8 | 4 Mar 2024 |
| Juli 2024 | 60 | 3 Jul 2024 |
| September 2024 | 15 | 2 Sep 2024 |
| Desember 2024 | 12 | 2 Des 2024 |
| Februari 2025 | 10 | 1 Feb 2025 |
| Juni 2025 | 67 | 1 Jun 2025 |
| September 2025 | 17 | 1 Sep 2025 |
| Desember 2025 | 14 | 1 Des 2025 |
| Februari 2026 | 6 | 1 Feb 2026 |
| April 2026 | 7 | 1 Apr 2026 |
| Juni 2026 | 17 | 1 Jun 2026 |
| Juli 2026 | 4 | 3 Jul 2026 |
| Agustus 2026 | 18 | 1 Agu 2026 |
| Oktober 2026 | 5 | 5 Okt 2026 |

Alasan kelompok ini patut diragukan: dua kelompok hanya 1 siswa; satu kelompok 108 siswa pada satu tanggal; bulan dengan beberapa tanggal berbeda (Januari 2024, September 2020); dan 4 siswa berangkatan (THUN) 2024 bertanggal masuk Juli 2026 (Alvin Alwi Umar Faqin, Ari Prasetyo, Retno Umnul S, Reza Ramadan) yang kemungkinan salah ketik di sumber. Pengelompokan alternatif dari data yang sama: per angkatan THUN → 4 kelompok (2021: 115, 2024: 109, 2025: 108, 2026: 53); per tanggal masuk persis → 21 kelompok.

**Cara admin mengoreksi / menghubungkan siswa ke kelas yang benar** (alat yang didukung skema; pilihan mana yang dibangun ada di pertanyaan K10a):
1. Admin membuat kelas di halaman Data Siswa & Kelas (nama, keterangan, tanggal mulai).
2. Menghubungkan siswa ke kelas: per siswa lewat form edit, dan/atau **massal**: pilih beberapa siswa atau satu kelompok impor → pilih kelas tujuan → pratinjau → terapkan.
3. Kelompok impor tetap tersimpan sebagai riwayat; mengubah `kelas_id` tidak menghapusnya.
4. Kelas yang masih punya siswa tidak bisa dihapus (dilindungi database).

**Alat koreksi yang disetujui (D18):** edit per siswa (dropdown kelas di form), penetapan massal per kelompok impor (pilih kelompok → pilih/buat kelas → pratinjau jumlah → terapkan), dan impor Excel dengan kolom **Kelas** yang mencocokkan nama kelas.

**Konsekuensi untuk UI yang sudah kamu pakai:** halaman Data Siswa & Kelas saat ini menampilkan "Kelas: Maret 2021" dan memfilter dengannya. Setelah perubahan, kolom itu akan menampilkan **"Kelas: belum ditetapkan"** dengan lencana abu-abu **"Kelompok impor: Maret 2021 (belum diverifikasi)"**. Filter sementara memakai kelompok impor dengan label "belum diverifikasi" (D19); filter kelas resmi baru terisi setelah admin membuat kelas.

## 5. Keamanan

### 5.1 Matriks akses (RLS) — pembatasan di database, bukan di tombol
Semua baris mengikuti keputusan D1, D2, D16, D21–D23.
| Tabel | admin | sensei | tanpa role / anon |
|---|---|---|---|
| `kelas`, `siswa`, `kategori_penilaian`, `jenis_ujian` | semua | baca saja | tidak ada |
| `periode_penilaian` (D21) | semua | baca saja | tidak ada |
| `presensi_bulanan`, `pelanggaran`, `sesi_lari`, `capaian_jft`, `capaian_job` (D22) | semua | baca, tambah, ubah (tidak hapus) | tidak ada |
| `nilai_ujian`, `nilai_harian` | semua | baca, tambah, ubah di periode **berjalan**; kosongkan hanya nilai yang ia isi (D23) | tidak ada |
| `log_perubahan_nilai` | baca | tidak ada | tidak ada |
| `profiles` | baca semua | baca milik sendiri | tidak ada |

### 5.2 Role [DITENTUKAN D2]
`profiles.role` hanya bisa diubah lewat Supabase Dashboard/SQL Editor. Pengguna aplikasi hanya punya hak `SELECT` pada `profiles`. Akun baru otomatis punya profil **tanpa role** = tidak bisa membaca apa pun sampai admin memberi role:
```sql
update public.profiles set role = 'admin' where id = '<UUID akun>';
```

### 5.3 Catatan untuk implementasi
Di Supabase, update/hapus yang ditolak RLS **tidak error**, hanya 0 baris terdampak (terbukti pada uji). Aplikasi wajib memeriksa jumlah baris yang berubah dan memberi pesan "tidak punya izin".

## 6. Migrasi `localStorage` (khusus admin) [DITENTUKAN D4]

Tidak ada penghapusan sebelum langkah 5; langkah 5 terkunci sampai langkah 1 dan 4 selesai.

1. **Backup**: unduh semua data lokal (v2 & v3) ke `.json` bertanggal. PIN tidak disertakan.
2. **Pindai**: cocokkan dengan database lewat **NIS**. Data contoh lama (`std-1`, `std-2`, …) ditandai dan tidak dipilih secara bawaan.
3. **Bandingkan**: *baru* / *identik* / *konflik* (ditampilkan per field berdampingan; pilihan "pakai database" atau "pakai browser", bawaan database; **tidak digabung otomatis**) / *data tambahan* (nilai, presensi, pelanggaran, tes lari, JFT/JOB) dipindahkan per catatan dengan kunci alami; pelanggaran yang mirip (siswa+tanggal+jenis+poin) ditampilkan untuk diputuskan.
4. **Terapkan + verifikasi**: hanya yang dipilih ditulis (upsert, tidak pernah menghapus), lalu dibaca ulang dan dibandingkan; hasil cocok/tidak cocok ditampilkan. Menjalankan ulang tidak menggandakan data.
5. **Bersihkan (opsional)**: aktif hanya jika backup sudah diunduh dan verifikasi lulus, dengan konfirmasi ketik. Hanya menghapus data lokal, bukan sesi login.

Data lama struktur Ujian Mingguan Minggu 1–4 dan Kompetensi (jika ada) **belum ditentukan nasibnya** (K9). Skema hanya menyediakan tempat penyimpanan `legacy` tersembunyi agar tidak ada data yang hilang; tidak dipetakan ke Ujikom/Shiken.
Selain itu, kelas pada data browser lama ikut terbawa sebagai `kelompok_impor`, bukan sebagai kelas. Untuk 385 siswa dari spreadsheet, data nilai memang belum ada; yang mungkin ada hanya input manualmu di browser.

## 7. Bagian lain (tidak berubah dari v1)
Tabel `profiles`, `kelas`, `siswa` (semua kolom spreadsheet), `capaian_jft`, `capaian_job`, `presensi_bulanan` (per siswa per bulan), `pelanggaran`, `sesi_lari` (kecepatan dihitung otomatis dari jarak dan waktu). Detail ada di `01_schema.sql`.

## 8. Konfirmasi keputusan terbaru dan kesenjangan skema

Setiap keputusan (D21–D28) sudah dicatat di atas. Tabel ini menunjukkan apakah **skema sebelumnya (v4)** sudah mendukungnya.

| Keputusan | Skema v4 | Perubahan di skema v5 | Terbukti pada uji |
|---|---|---|---|
| D21 / K8 sensei isi Kanji/Kotoba, pilih periode, tidak buat/tutup periode | **Sudah mendukung** | tidak ada | ya |
| D22 / K14 JFT/JOB admin + sensei | **Belum** (admin-only) | dipindah ke kelompok "admin & sensei menulis, admin menghapus" | ya |
| D23 / K15 sensei tidak hapus | Sudah | tidak ada | ya |
| D23 / K15 sensei boleh **mengosongkan nilai yang ia input** | **Belum** (siapa pun yang boleh mengubah bisa mengosongkan) | trigger: sensei hanya bisa mengosongkan jika dialah pengisi nilai itu (`diinput_oleh`); pengisi tidak bisa dipalsukan klien | ya |
| D23 / K15 pengosongan **tercatat** (nilai lama, baru, pelaku, waktu) | **Belum ada tabel pencatatan** | tabel `log_perubahan_nilai` (hanya ditulis trigger, tidak bisa diubah/dihapus dari aplikasi) | ya |
| D24 / K16 Aktif mengikuti data siswa | Sudah (`siswa.status`, terpisah dari kelas) | tidak ada | ya (status 108 siswa identik sebelum/sesudah penetapan kelas; dalam satu kelas bisa campur Aktif/non-aktif) |
| D25 / K18 simpan otomatis per sel | Murni perilaku UI | tidak ada | tidak bisa diuji di tingkat database |
| D26 / K10d buat kelas setelah impor disetujui | **Belum atomik** (membuat kelas lalu siswa dalam beberapa permintaan bisa menyisakan kelas yatim jika gagal di tengah) | fungsi `impor_siswa` dalam satu transaksi + nama kelas unik tanpa membedakan huruf besar/kecil | ya (baris rusak membatalkan seluruh impor termasuk pembuatan kelas) |
| D27 / K10e kelompok impor dari Tanggal Masuk | **Belum** (hanya diisi seed; siswa baru kosong) | trigger menghitung `kelompok_impor` dari `tanggal_masuk`; klien tidak bisa mengisinya | ya (385 baris seed cocok 100%) |
| D28 / K10f massal melewati yang sudah berkelas | Sudah mendukung (update dengan filter `kelas_id is null`) | tidak ada | ya (60 siswa: 55 diterapkan, 5 dilewati; jumlah bisa dihitung sebelum konfirmasi) |

**Cara kerja penting yang perlu kamu ketahui:**
- "Nilai yang ia input" kuterjemahkan sebagai **pengguna yang terakhir mengisi atau mengubah nilai itu**. Jika sensei B mengubah nilai yang semula diisi sensei A, nilai itu menjadi milik B dan A tidak bisa mengosongkannya. Jika yang kamu maksud adalah pengisi pertama, beri tahu aku.
- Yang dicatat di log hanyalah **pengosongan** (oleh sensei maupun admin). Pencatatan semua perubahan lain, termasuk edit admin pada periode terkunci, adalah K20 dan **belum diputuskan**, jadi tidak dicatat.
- Log hanya bisa **dibaca admin** untuk sementara (K21, belum diputuskan).
- K18: "nilai yang belum berhasil disimpan tidak boleh hilang" diterapkan di UI dengan antrean + draf di browser dan peringatan saat menutup halaman; di database tidak ada perubahan.
- Batasan yang diketahui: jika dua pengguna mengubah sel yang sama bersamaan, yang terakhir menyimpan menang.

## 9. Hasil uji (PostgreSQL 16 lokal)

Lingkungan Supabase **ditiru** (skema `auth`, role `anon`/`authenticated`, `auth.uid()`), jadi ini bukan uji pada Supabase sungguhan.
- Skema 2× + seed 2×: berhasil dan idempoten (385 siswa, 0 kelas, 0 siswa berkelas).
- **38 uji keputusan baru lulus, 0 gagal** (K8, K14, K15, K10d, K10e, K10f) + 2 uji K16 + **35 uji regresi lulus** (pada database bersih; urutan uji tertentu sempat membuat 1 uji lama gagal karena kondisi data, bukan karena aturan).
- Satu uji dalam putaran pertama ternyata tautologi (membandingkan nilai dengan dirinya sendiri) dan kuganti dengan uji yang benar. Putaran pertama juga gagal karena kesalahan skrip ujiku (akun uji tidak terbentuk); sudah kuperbaiki dan kujalankan ulang.

## 10. Pertanyaan yang masih terbuka

Tidak ada yang kujalankan sebagai default.

### DAPAT DITUNDA
| # | Pertanyaan | Opsi | Dampak jika belum diputuskan |
|---|---|---|---|
| K2 | Skala nilai tiap kategori | angka maksimum | Database hanya menolak nilai negatif |
| K3 | Ambang lulus / warna | angka per kategori / tanpa warna | Nilai tidak diwarnai |
| K4 / K4b | Rata-rata Ujikom (per periode) | nilai awal / tertinggi / terakhir; lalu keduanya wajib terisi / dari yang terisi | Kolom "belum ditetapkan" |
| K5 | Rata-rata Kanji/Kotoba (per periode) | slot terisi / jumlah ÷ 30 / tanpa rata-rata | idem |
| K6 | Shiken punya rata-rata? | ya (rumus?) / tidak | Kolom tidak ada |
| K11 | Aturan urutan remedial | bebas / berurutan / hanya di bawah ambang | Tidak ada validasi urutan |
| K19 | Rata-rata dihitung atau disimpan | dihitung / disimpan | Tidak berpengaruh sampai rumus ada |
| K20 | Catat **semua** perubahan nilai (termasuk edit admin di periode terkunci)? | tidak / peringatan saja / konfirmasi per sesi / log lengkap | Sekarang hanya pengosongan yang dicatat. Edit lain sebelum keputusan ini **tidak tercatat** |
| K21 | Siapa yang boleh **membaca log** pengosongan nilai | admin saja / admin dan sensei (milik sendiri) | Sementara admin saja |
| K10g | Impor Excel berisi kelas **berbeda** dari kelas siswa yang sudah tersimpan | lewati / timpa / pilih per siswa di pratinjau | Sementara pratinjau menampilkan jumlah konflik dan **tidak menimpa** kecuali admin mencentang pilihan itu |
| K9 | Nasib nilai lama (Mingguan, Kompetensi) di browser | diarsipkan / dipetakan / dibuang setelah backup | Diputuskan sebelum fitur migrasi data lama |
| K17 | Bukti pelanggaran | Supabase Storage / tetap di database | Diputuskan sebelum modul Kedisiplinan |


## 11. Catatan revisi implementasi

- Dokumen siswa dipindahkan ke dua bucket private. Asumsi privasi: dokumen identitas dan MCU hanya Admin; bukti pelanggaran dapat dibaca Admin/Sensei dan hanya Admin menghapus.
- Tes lari memiliki empat slot (minggu 1–4) **per bulan kalender**; kunci unik menggunakan siswa + bulan + slot.
- Branding disimpan pada `app_settings` dan hanya Admin yang dapat mengubahnya.
- Akun awal: satu Admin dan satu Sensei; dibuat manual melalui Supabase Auth, tanpa password default di source code.
- Rata-rata dan ambang lulus tetap tidak dihitung selama K2–K6/K19 belum ditentukan.
- Migrasi awal memindai dan mengimpor data induk siswa berdasarkan NIS. Data lokal tidak dihapus. Migrasi relasi dan pengalihan seluruh CRUD harus diselesaikan sebelum mode produksi multi-user.
