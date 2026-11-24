/**
 * Definisi Tipe Data Aplikasi Penilaian Siswa LPK
 */

export type JenisKelamin = 'Laki-laki' | 'Perempuan';

export type StatusSiswa = 'Aktif' | 'Non Aktif' | 'Keluar' | 'Lolos Job';

/** Posisi siswa saat ini, sesuai kolom "Status" pada spreadsheet data siswa */
export type StatusKeberadaan = 'Masih di Indonesia' | 'Masih di Jepang' | 'Sudah di Indonesia';

/** Tautan berkas (Google Drive) milik siswa, sesuai kolom dokumen pada spreadsheet */
export interface DokumenSiswa {
  pasFoto?: string;
  ktp?: string;
  akta?: string;
  ijazah?: string;
  suratIzinOrtu?: string;
  mcu1?: string;
}

export type StatusJob = 'Belum Ikut' | 'Tahap Wawancara' | 'Lolos Job' | 'Menunggu COE' | 'Gagal / Re-interview';

export type StatusTindakan = 'Sedang Berjalan' | 'Selesai' | 'Dibatalkan';

export interface PelanggaranDisiplin {
  id: string;
  tanggal: string; // YYYY-MM-DD
  jenisPelanggaran: string;
  poin: number;
  tindakan: string;
  jangkaWaktu: string; // contoh: "3 Hari", "1 Minggu", "14 Hari"
  statusTindakan: StatusTindakan;
  buktiUrl?: string; // base64 atau data URI
  keteranganBukti?: string;
}

export interface PresensiBulanan {
  bulan: string; // contoh: "Oktober 2026"
  totalHari: number;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
}

export interface UjianMingguan {
  minggu1: number | null;
  minggu2: number | null;
  minggu3: number | null;
  minggu4: number | null;
}

export interface UjianKompetensi {
  nilai: number | null; // 0 - 100 (< 80 warna merah)
  periode: string; // contoh: "Uji Kompetensi Semester 1 (Bulan ke-6)"
  tanggalUjian?: string;
  keterangan?: string;
}

export interface SesiFisikLari {
  minggu: number; // 1, 2, 3, 4
  tanggal: string;
  jarakKm: number; // dalam KM
  waktuMenit: number; // durasi dalam menit (misal 20.5)
  kecepatanKmh: number; // km/jam (jarak / (waktu/60))
  catatan?: string;
}

export interface CapaianJFT {
  poin: number; // 0 - 250
  // Kategori:
  // < A1 (0 - 144) => Warna MERAH
  // A1 (145 - 174) => Warna HITAM
  // A2.1 (175 - 199) => Warna HITAM
  // A2 (200 - 250) => Warna BIRU
  tanggalUjian?: string;
  nomorRegistrasi?: string;
}

export interface CapaianJob {
  status: StatusJob;
  so: string; // Sending Organization (contoh: "PT. Minori", "LPK Mirai Nusantara")
  jenisPekerjaan: string; // contoh: "Kaigo / Caregiver", "Pengolahan Makanan", "Konstruksi"
  penempatan: string; // contoh: "Tokyo", "Aichi", "Osaka", "Shizuoka"
  namaPerusahaan?: string; // Kumiai / Kaisha Jepang
  tanggalInterview?: string;
}

export interface SiswaLPK {
  id: string;
  nim: string;
  nama: string;
  kelamin: JenisKelamin;
  alamat: string;
  ttl: string; // Tempat, Tanggal Lahir (contoh: "Kebumen, 12 Mei 2004")
  sekolahAsal: string; // contoh: "SMKN 2 Kebumen"
  nomorTelepon: string;
  tanggalDaftar: string; // YYYY-MM-DD
  kelas: string; // contoh: "April 2026", "Mei 2026"
  status: StatusSiswa;
  fotoUrl?: string;

  // Data tambahan dari spreadsheet data siswa (semuanya opsional)
  kodeLpk?: string; // kolom "LPK", contoh: "MGB"
  angkatan?: string; // kolom "THUN", contoh: "2021"
  noUrut?: string; // kolom "NO URUT", contoh: "001"
  tanggalLulusJob?: string; // YYYY-MM-DD
  statusKeberadaan?: StatusKeberadaan;
  dokumen?: DokumenSiswa;
  catatan?: string; // catatan hasil impor / admin

  // Kedisiplinan
  presensi: PresensiBulanan;
  pelanggaran: PelanggaranDisiplin[];

  // Nilai Akademik
  ujianMingguan: UjianMingguan;
  ujianKompetensi: UjianKompetensi;

  // Tes Fisik
  fisikLari: SesiFisikLari[];

  // Pencapaian
  jft: CapaianJFT;
  job: CapaianJob;
}

export type TabAktif = 
  | 'dashboard' 
  | 'siswa' 
  | 'ujian' 
  | 'kedisiplinan' 
  | 'fisik' 
  | 'pencapaian' 
  | 'laporan';
