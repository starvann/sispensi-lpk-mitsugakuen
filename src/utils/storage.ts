import { INITIAL_STUDENTS } from '../data/siswaMitsu';
import { SiswaLPK } from '../types/student';
import { SHEET_HEADERS, siswaKeBaris } from './siswaSheet';

// v3: data awal kini berasal dari spreadsheet Data_Siswa_Mitsu.xlsx (385 siswa).
const STORAGE_KEY = 'lpk_penilaian_siswa_data_v3';
const LEGACY_KEY_V2 = 'lpk_penilaian_siswa_data_v2';

/**
 * Bawa siswa yang sebelumnya ditambahkan manual lewat form (id "std-<timestamp>")
 * dari penyimpanan lama (v2). Data contoh bawaan lama (std-1, std-2, ...) tidak dibawa.
 */
function ambilSiswaManualDariV2(): SiswaLPK[] {
  try {
    const raw = localStorage.getItem(LEGACY_KEY_V2);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s: SiswaLPK) => /^std-\d{12,}$/.test(String(s?.id)));
  } catch {
    return [];
  }
}

export function loadStudentsFromStorage(): SiswaLPK[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = [...ambilSiswaManualDariV2(), ...INITIAL_STUDENTS];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return INITIAL_STUDENTS;
  } catch (err) {
    console.error('Error loading students from localStorage:', err);
    return INITIAL_STUDENTS;
  }
}

export function saveStudentsToStorage(students: SiswaLPK[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
  } catch (err) {
    console.error('Error saving students to localStorage:', err);
  }
}

/** Kembalikan ke data awal dari spreadsheet. */
export function resetStudentsToDefault(): SiswaLPK[] {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_STUDENTS));
  return INITIAL_STUDENTS;
}

/**
 * Export data siswa ke file CSV yang kompatibel dengan Excel
 */
export function exportToCSV(students: SiswaLPK[]): void {
  const headers = [
    'NIM',
    'Nama Lengkap',
    'Jenis Kelamin',
    'Kelas',
    'Status Siswa',
    'Sekolah Asal',
    'Nomor Telepon',
    'Alamat',
    'TTL',
    'Tanggal Daftar',
    'Ujian M1',
    'Ujian M2',
    'Ujian M3',
    'Ujian M4',
    'Uji Kompetensi 6 Bulan',
    'Poin Pelanggaran',
    'Poin JFT',
    'Status JFT',
    'Status Job',
    'SO',
    'Jenis Pekerjaan',
    'Penempatan',
    'Status Keberadaan',
    'Tanggal Lulus Job',
    'Angkatan (THUN)',
    'KTP',
    'Akta',
    'Ijazah Terakhir',
    'Surat Ijin Orang Tua',
    'MCU 1',
    'Pas Foto',
  ];

  const rows = students.map((s) => {
    const totalPoin = s.pelanggaran.reduce((a, b) => a + b.poin, 0);
    const jftStatus = s.jft.poin >= 200 ? 'A2 (Lolos)' : s.jft.poin >= 175 ? 'A2.1' : s.jft.poin >= 145 ? 'A1' : 'Di bawah A1';
    return [
      `"${s.nim}"`,
      `"${s.nama}"`,
      `"${s.kelamin}"`,
      `"${s.kelas}"`,
      `"${s.status}"`,
      `"${s.sekolahAsal}"`,
      `"${s.nomorTelepon}"`,
      `"${(s.alamat || '').replace(/"/g, '""')}"`,
      `"${s.ttl}"`,
      `"${s.tanggalDaftar}"`,
      s.ujianMingguan.minggu1 ?? '-',
      s.ujianMingguan.minggu2 ?? '-',
      s.ujianMingguan.minggu3 ?? '-',
      s.ujianMingguan.minggu4 ?? '-',
      s.ujianKompetensi.nilai ?? '-',
      totalPoin,
      s.jft.poin,
      `"${jftStatus}"`,
      `"${s.job.status}"`,
      `"${s.job.so}"`,
      `"${s.job.jenisPekerjaan}"`,
      `"${s.job.penempatan}"`,
      `"${s.statusKeberadaan ?? ''}"`,
      `"${s.tanggalLulusJob ?? ''}"`,
      `"${s.angkatan ?? ''}"`,
      `"${s.dokumen?.ktp ?? ''}"`,
      `"${s.dokumen?.akta ?? ''}"`,
      `"${s.dokumen?.ijazah ?? ''}"`,
      `"${s.dokumen?.suratIzinOrtu ?? ''}"`,
      `"${s.dokumen?.mcu1 ?? ''}"`,
      `"${s.dokumen?.pasFoto ?? ''}"`,
    ].join(',');
  });

  // Blob (bukan data-URI) agar aman untuk data ratusan baris & karakter '#'
  const blob = new Blob(['\uFEFF' + [headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.setAttribute('href', URL.createObjectURL(blob));
  link.setAttribute('download', `rekap_penilaian_lpk_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

const KOLOM_LEBAR = [6, 30, 28, 16, 14, 16, 28, 28, 28, 28, 28, 34, 40, 16, 16, 24, 20, 8, 8, 9];

const tanggalFmt = 'dd/mm/yyyy';

function sel(value: unknown, extra: Record<string, unknown> = {}) {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return { value, format: tanggalFmt, ...extra };
  return { value, ...extra };
}

/**
 * Export seluruh data siswa ke .xlsx dengan kolom & urutan yang SAMA dengan
 * spreadsheet asli, sehingga file hasil export bisa langsung diimpor kembali.
 */
export async function exportToXLSX(students: SiswaLPK[]): Promise<void> {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const header = SHEET_HEADERS.map((h) => ({ value: h, fontWeight: 'bold', backgroundColor: '#E2E8F0' }));
  const body = students.map((s, i) => siswaKeBaris(s, i + 1).map((c) => sel(c)));
  await writeExcelFile([header, ...body] as never, {
    sheet: 'Sheet1',
    columns: KOLOM_LEBAR.map((width) => ({ width })),
    stickyRowsCount: 1,
    stickyColumnsCount: 2,
  } as never).toFile(`data_siswa_mitsu_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/** Template kosong (judul kolom + petunjuk) untuk menambah banyak siswa sekaligus. */
export async function downloadTemplateXLSX(): Promise<void> {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const header = SHEET_HEADERS.map((h) => ({ value: h, fontWeight: 'bold', backgroundColor: '#DBEAFE' }));
  const petunjuk = [
    [{ value: 'PETUNJUK PENGISIAN TEMPLATE DATA SISWA', fontWeight: 'bold' }],
    ['1. Isi data pada sheet "Data Siswa" mulai baris ke-2. Jangan mengubah judul kolom di baris 1.'],
    ['2. Kolom wajib: Nama Lengkap, Jenis Kelamin (LAKI-LAKI / PEREMPUAN), serta NIS atau gabungan LPK + THUN + NO URUT.'],
    ['3. NIS dibentuk dari LPK + THUN + NO URUT. Contoh: LPK "MGB-", THUN "2026-", NO URUT "386" -> NIS MGB-2026-386.'],
    ['4. NIS yang sudah ada di aplikasi akan DIPERBARUI (sel kosong tidak menimpa data lama). NIS baru akan DITAMBAHKAN.'],
    ['5. Tanggal Masuk LPK menentukan Kelas (bulan & tahun). Format tanggal: 2026-11-20 atau tanggal Excel biasa.'],
    ['6. Kolom Pas Foto, KTP, Akta, Ijazah Terakhir, Surat Ijin Orang Tua, MCU 1: isi dengan tautan Google Drive.'],
    ['7. Status: "Masih di Indonesia", "Masih di Jepang", atau "Sudah di Indonesia".'],
    ['8. Nomor telepon: tulis sebagai teks, contoh 081234567890.'],
  ];
  await writeExcelFile(
    [
      { sheet: 'Data Siswa', data: [header], columns: KOLOM_LEBAR.map((width) => ({ width })), stickyRowsCount: 1 },
      { sheet: 'Petunjuk', data: petunjuk, columns: [{ width: 120 }] },
    ] as never,
  ).toFile('template_data_siswa_mitsu.xlsx');
}
