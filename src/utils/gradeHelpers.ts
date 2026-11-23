import { CapaianJFT, SiswaLPK, UjianMingguan } from '../types/student';

/**
 * Menghitung rata-rata nilai ujian mingguan dalam 1 bulan
 */
export function hitungRataRataUjian(ujian: UjianMingguan): number | null {
  const nilaiValid: number[] = [];
  if (ujian.minggu1 !== null && ujian.minggu1 !== undefined) nilaiValid.push(ujian.minggu1);
  if (ujian.minggu2 !== null && ujian.minggu2 !== undefined) nilaiValid.push(ujian.minggu2);
  if (ujian.minggu3 !== null && ujian.minggu3 !== undefined) nilaiValid.push(ujian.minggu3);
  if (ujian.minggu4 !== null && ujian.minggu4 !== undefined) nilaiValid.push(ujian.minggu4);

  if (nilaiValid.length === 0) return null;
  const total = nilaiValid.reduce((acc, curr) => acc + curr, 0);
  return Math.round((total / nilaiValid.length) * 10) / 10;
}

/**
 * Status Kelulusan Ujian:
 * - Biru: Lolos (>= 75)
 * - Merah: Remidial (< 75)
 */
export function getStatusKelulusan(nilai: number | null): {
  status: 'Lolos' | 'Remidial' | '-';
  textColor: string;
  badgeClass: string;
} {
  if (nilai === null || nilai === undefined) {
    return { status: '-', textColor: 'text-slate-400', badgeClass: 'text-slate-500' };
  }
  if (nilai >= 75) {
    return {
      status: 'Lolos',
      textColor: 'text-blue-600',
      badgeClass: 'text-blue-700 font-semibold',
    };
  }
  return {
    status: 'Remidial',
    textColor: 'text-rose-600',
    badgeClass: 'text-rose-700 font-semibold',
  };
}

/**
 * Kategori Nilai sesuai permintaan user:
 * > 90 = A
 * 80 - 89 = B
 * 70 - 79 (< 80) = C
 * 60 - 69 (< 80-60) = D
 * < 50 = E
 */
export function getKategoriNilai(nilai: number | null): {
  grade: 'A' | 'B' | 'C' | 'D' | 'E' | '-';
  label: string;
  colorClass: string;
} {
  if (nilai === null || nilai === undefined) {
    return { grade: '-', label: 'Belum Ada', colorClass: 'text-slate-400' };
  }

  if (nilai >= 90) {
    return { grade: 'A', label: 'Sangat Memuaskan (>90)', colorClass: 'text-blue-700 font-bold' };
  } else if (nilai >= 80) {
    return { grade: 'B', label: 'Baik (80-89)', colorClass: 'text-blue-600 font-semibold' };
  } else if (nilai >= 70) {
    return { grade: 'C', label: 'Cukup (<80)', colorClass: 'text-amber-600 font-medium' };
  } else if (nilai >= 50) {
    return { grade: 'D', label: 'Kurang (<80-60)', colorClass: 'text-orange-600 font-medium' };
  } else {
    return { grade: 'E', label: 'Sangat Kurang (<50)', colorClass: 'text-rose-600 font-bold' };
  }
}

/**
 * Ujian Kompetensi per 6 bulan:
 * Nilai di bawah 80 warna MERAH, 80 ke atas warna BIRU
 */
export function getStyleUjianKompetensi(nilai: number | null): {
  status: string;
  textColor: string;
  isRemidial: boolean;
} {
  if (nilai === null || nilai === undefined) {
    return { status: 'Belum Diuji', textColor: 'text-slate-400', isRemidial: false };
  }
  if (nilai < 80) {
    return {
      status: 'Di Bawah Standar (< 80)',
      textColor: 'text-rose-600 font-bold',
      isRemidial: true,
    };
  }
  return {
    status: 'Kompeten (≥ 80)',
    textColor: 'text-blue-600 font-bold',
    isRemidial: false,
  };
}

/**
 * Pencapaian JFT (Japan Foundation Test Basic A2):
 * - Di bawah A1 (0 - 144) => Warna MERAH
 * - A1 (145 - 174) => Warna HITAM
 * - A2.1 (175 - 199) => Warna HITAM
 * - A2 (200 - 250) => Warna BIRU
 */
export function getKategoriJFT(poin: number): {
  level: string;
  keterangan: string;
  textColor: string;
  badgeClass: string;
  isLolos: boolean;
} {
  if (poin < 145) {
    return {
      level: 'Di bawah A1',
      keterangan: `${poin} poin (0-144) - Belum Memenuhi`,
      textColor: 'text-rose-600 font-bold',
      badgeClass: 'text-rose-700 font-semibold',
      isLolos: false,
    };
  } else if (poin <= 174) {
    return {
      level: 'A1',
      keterangan: `${poin} poin (145-174) - Tingkat Dasar`,
      textColor: 'text-slate-900 font-medium',
      badgeClass: 'text-slate-800 font-medium',
      isLolos: false,
    };
  } else if (poin <= 199) {
    return {
      level: 'A2.1',
      keterangan: `${poin} poin (175-199) - Pra-Standar`,
      textColor: 'text-slate-900 font-medium',
      badgeClass: 'text-slate-800 font-medium',
      isLolos: false,
    };
  } else {
    return {
      level: 'A2 (Lolos)',
      keterangan: `${poin} poin (200-250) - Lolos Standar Kerja Jepang`,
      textColor: 'text-blue-600 font-bold',
      badgeClass: 'text-blue-700 font-bold',
      isLolos: true,
    };
  }
}

/**
 * Menghitung Total Poin Pelanggaran Siswa
 */
export function hitungTotalPoinPelanggaran(siswa: SiswaLPK): number {
  return siswa.pelanggaran.reduce((total, p) => total + p.poin, 0);
}

/**
 * Tingkat Risiko Disiplin Siswa Berdasarkan Total Poin
 */
export function getStatusDisiplin(totalPoin: number): {
  status: string;
  textColor: string;
} {
  if (totalPoin === 0) {
    return { status: 'Tertib & Disiplin', textColor: 'text-emerald-700' };
  } else if (totalPoin < 25) {
    return { status: 'Teguran Lisan', textColor: 'text-amber-700' };
  } else if (totalPoin < 50) {
    return { status: 'Peringatan 1 (SP1)', textColor: 'text-orange-700' };
  } else if (totalPoin < 75) {
    return { status: 'Peringatan 2 (SP2)', textColor: 'text-rose-600 font-semibold' };
  } else {
    return { status: 'Peringatan Keras (SP3 / Evaluasi)', textColor: 'text-rose-700 font-bold' };
  }
}

/**
 * Menghitung persentase kehadiran
 */
export function hitungPersentaseKehadiran(hadir: number, totalHari: number): number {
  if (!totalHari || totalHari <= 0) return 100;
  return Math.round((hadir / totalHari) * 100);
}

/**
 * Tampilan Jenis Kelamin Siswa:
 * - Laki-laki: BIRU
 * - Perempuan: MERAH
 */
export function getKelaminStyle(kelamin: 'Laki-laki' | 'Perempuan'): {
  textColor: string;
  badgeClass: string;
} {
  if (kelamin === 'Laki-laki') {
    return {
      textColor: 'text-blue-600 font-bold',
      badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200 font-semibold',
    };
  }
  return {
    textColor: 'text-rose-600 font-bold',
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200 font-semibold',
  };
}

/**
 * Memeriksa apakah siswa aktif dalam sistem penilaian.
 * Siswa lolos job, keluar, dan non aktif otomatis keluar dari sistem penilaian.
 */
export function isSiswaAktifPenilaian(siswa: SiswaLPK): boolean {
  return siswa.status === 'Aktif';
}

/**
 * Format tanggal Indonesia: "12 Mei 2026"
 */
export function formatTanggalIndo(dateStr?: string): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

