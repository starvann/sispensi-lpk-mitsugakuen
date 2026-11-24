/**
 * Logika pembacaan, pembersihan, dan penulisan ulang spreadsheet "Data Siswa".
 *
 * Satu jalur yang sama dipakai untuk:
 *  - data awal aplikasi (src/data/siswaMitsu.ts)
 *  - impor file Excel di kemudian hari (tombol "Impor Excel")
 *
 * Kolom spreadsheet (urutan bebas, dikenali lewat judul kolom):
 * No | Nama Lengkap | Pas Foto | NIS | Jenis Kelamin | No Telpon | KTP | Akta |
 * Ijazah Terakhir | Surat Ijin Orang Tua | MCU 1 | Tempat Tangal Lahir | Alamat |
 * Tanggal Masuk LPK | Tanggal Lulus Job | Job | Status | LPK | THUN | NO URUT
 */
import {
  DokumenSiswa,
  JenisKelamin,
  SiswaLPK,
  StatusKeberadaan,
  StatusSiswa,
} from '../types/student';

export type Cell = string | number | boolean | Date | null | undefined;
export type SheetMatrix = Cell[][];

/** Judul kolom persis seperti pada spreadsheet asli (dipakai juga saat export & template). */
export const SHEET_HEADERS = [
  'No',
  'Nama Lengkap',
  'Pas Foto',
  'NIS',
  'Jenis Kelamin',
  'No Telpon',
  'KTP',
  'Akta',
  'Ijazah Terakhir',
  'Surat Ijin Orang Tua',
  'MCU 1',
  'Tempat Tangal Lahir',
  'Alamat',
  'Tanggal Masuk LPK',
  'Tanggal Lulus Job',
  'Job',
  'Status',
  'LPK',
  'THUN',
  'NO URUT',
] as const;

type FieldKey =
  | 'no'
  | 'nama'
  | 'pasFoto'
  | 'nis'
  | 'jk'
  | 'telp'
  | 'ktp'
  | 'akta'
  | 'ijazah'
  | 'suratIzin'
  | 'mcu1'
  | 'ttl'
  | 'alamat'
  | 'tglMasuk'
  | 'tglLulus'
  | 'job'
  | 'status'
  | 'lpk'
  | 'thun'
  | 'noUrut';

const HEADER_ALIASES: Record<FieldKey, string[]> = {
  no: ['no', 'nomor'],
  nama: ['nama lengkap', 'nama', 'nama siswa'],
  pasFoto: ['pas foto', 'foto'],
  nis: ['nis', 'nim', 'nomor induk siswa'],
  jk: ['jenis kelamin', 'jk', 'kelamin'],
  telp: ['no telpon', 'no telepon', 'no telp', 'no hp', 'no wa', 'telepon', 'nomor telepon'],
  ktp: ['ktp'],
  akta: ['akta', 'akte', 'akta kelahiran'],
  ijazah: ['ijazah terakhir', 'ijazah'],
  suratIzin: ['surat ijin orang tua', 'surat izin orang tua', 'surat ijin ortu', 'surat izin ortu'],
  mcu1: ['mcu 1', 'mcu1', 'mcu'],
  ttl: ['tempat tangal lahir', 'tempat tanggal lahir', 'ttl'],
  alamat: ['alamat'],
  tglMasuk: ['tanggal masuk lpk', 'tanggal masuk', 'tgl masuk lpk', 'tgl masuk'],
  tglLulus: ['tanggal lulus job', 'tgl lulus job', 'tanggal lulus'],
  job: ['job', 'pekerjaan', 'jenis pekerjaan'],
  status: ['status', 'status keberadaan'],
  lpk: ['lpk', 'kode lpk'],
  thun: ['thun', 'tahun', 'angkatan'],
  noUrut: ['no urut', 'nomor urut'],
};

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const KELAS_KOSONG = 'Belum Ada Kelas';

export const DOKUMEN_FIELDS: { key: keyof DokumenSiswa; label: string }[] = [
  { key: 'pasFoto', label: 'Pas Foto' },
  { key: 'ktp', label: 'KTP' },
  { key: 'akta', label: 'Akta' },
  { key: 'ijazah', label: 'Ijazah Terakhir' },
  { key: 'suratIzinOrtu', label: 'Surat Ijin Orang Tua' },
  { key: 'mcu1', label: 'MCU 1' },
];

// ---------------------------------------------------------------------------
// Normalisasi nilai
// ---------------------------------------------------------------------------

const normHeader = (v: Cell): string =>
  String(v ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const text = (v: Cell): string => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return '';
  return String(v).replace(/\s+/g, ' ').trim();
};

const pad2 = (n: number) => String(n).padStart(2, '0');

const isValidYmd = (y: number, m: number, d: number) => {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

/** Ubah sel tanggal (Date / serial Excel / teks) menjadi YYYY-MM-DD. */
export function toIsoDate(v: Cell): { iso?: string; ambiguous?: boolean; invalid?: boolean } {
  if (v === null || v === undefined || v === '') return {};
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return { invalid: true };
    return { iso: `${v.getUTCFullYear()}-${pad2(v.getUTCMonth() + 1)}-${pad2(v.getUTCDate())}` };
  }
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) {
      const dt = new Date(Math.round((v - 25569) * 86400000));
      return { iso: `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}` };
    }
    return { invalid: true };
  }
  const s = String(v).trim();
  if (!s || s === '-') return {};

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m && isValidYmd(+m[1], +m[2], +m[3])) return { iso: `${m[1]}-${pad2(+m[2])}-${pad2(+m[3])}` };

  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) {
    const a = +m[1];
    const b = +m[2];
    const y = +m[3];
    // a > 12 pasti hari (D/M/Y); b > 12 pasti hari (M/D/Y); selain itu ambigu -> M/D/Y seperti pada sheet asli
    if (a > 12 && isValidYmd(y, b, a)) return { iso: `${y}-${pad2(b)}-${pad2(a)}` };
    if (b > 12 && isValidYmd(y, a, b)) return { iso: `${y}-${pad2(a)}-${pad2(b)}` };
    if (isValidYmd(y, a, b)) return { iso: `${y}-${pad2(a)}-${pad2(b)}`, ambiguous: a !== b };
    return { invalid: true };
  }

  m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (m) {
    const idx = BULAN.findIndex((b) => b.toLowerCase() === m![2].toLowerCase());
    if (idx >= 0 && isValidYmd(+m[3], idx + 1, +m[1])) {
      return { iso: `${m[3]}-${pad2(idx + 1)}-${pad2(+m[1])}` };
    }
  }
  return { invalid: true };
}

export function kelasDariTanggal(iso?: string): string {
  if (!iso) return KELAS_KOSONG;
  const [y, m] = iso.split('-').map(Number);
  if (!y || !m) return KELAS_KOSONG;
  return `${BULAN[m - 1]} ${y}`;
}

/** 85640605624 -> 085640605624 ; +62 / 62 -> 0 */
export function normalisasiTelepon(v: Cell): { value: string; isLink?: boolean; suspicious?: boolean } {
  if (v === null || v === undefined || v === '') return { value: '' };
  const raw = typeof v === 'number' ? String(Math.round(v)) : String(v).trim();
  if (!raw) return { value: '' };
  if (/^https?:\/\//i.test(raw)) return { value: '', isLink: true };
  let digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return { value: '' };
  if (digits.startsWith('62')) digits = '0' + digits.slice(2);
  else if (digits.startsWith('8')) digits = '0' + digits;
  return { value: digits, suspicious: digits.length < 9 || digits.length > 14 };
}

/** Nomor siap dipakai untuk tautan wa.me (kode negara 62). */
export function nomorUntukWA(telp: string): string {
  const d = (telp || '').replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('0')) return '62' + d.slice(1);
  if (d.startsWith('62')) return d;
  return d;
}

export function normalisasiTtl(v: Cell): string {
  return text(v)
    .replace(/^[\s,]+/, '')
    .replace(/\s*,\s*/g, ', ')
    .replace(/,\s*$/, '');
}

const JOB_ALIAS: Record<string, string> = {
  '-': '',
  tobi: 'Tobi',
  toso: 'Toso',
  kussaku: 'Kusakku',
  kusakku: 'Kusakku',
  katawakku: 'Katawaku',
  katawaku: 'Katawaku',
  konstruks: 'Konstruksi',
  'perawat lansia': 'Perawat Lansia / Caregiver',
  'perternakan ayam': 'Peternakan Ayam',
};

export function normalisasiJob(v: Cell): string {
  const s = text(v);
  if (!s) return '';
  const key = s.toLowerCase();
  return key in JOB_ALIAS ? JOB_ALIAS[key] : s;
}

export function normalisasiKeberadaan(v: Cell): StatusKeberadaan | undefined {
  const s = text(v).toLowerCase();
  if (!s) return undefined;
  if (s.includes('jepang')) return 'Masih di Jepang';
  if (s.includes('indonesia')) return s.includes('sudah') ? 'Sudah di Indonesia' : 'Masih di Indonesia';
  return undefined;
}

/**
 * Status siswa di sistem penilaian:
 *  - Masih di Indonesia & belum lulus job -> Aktif (ikut penilaian rutin)
 *  - lainnya (di Jepang / sudah kembali / sudah lulus job) -> Lolos Job
 */
export function statusSiswaDari(keberadaan: StatusKeberadaan, tanggalLulusJob?: string): StatusSiswa {
  if (keberadaan === 'Masih di Indonesia' && !tanggalLulusJob) return 'Aktif';
  return 'Lolos Job';
}

const linkOnly = (v: Cell): string | undefined => {
  const s = text(v);
  return /^https?:\/\//i.test(s) ? s : undefined;
};

const pad3 = (s: string) => (/^\d+$/.test(s) ? s.padStart(3, '0') : s);

export function buatNis(kode: string, angkatan: string, noUrut: string): string {
  return `${kode}-${angkatan}-${noUrut}`;
}

/** "MGB-2021-001" -> {kode:'MGB', angkatan:'2021', noUrut:'001'} */
export function uraiNis(nis: string): { kode: string; angkatan: string; noUrut: string } | null {
  const m = nis.trim().match(/^([A-Za-z]+)-?(\d{4})-?(\d+)$/);
  if (!m) return null;
  return { kode: m[1].toUpperCase(), angkatan: m[2], noUrut: pad3(m[3]) };
}

// ---------------------------------------------------------------------------
// Pembentukan objek siswa
// ---------------------------------------------------------------------------

/** Data hasil baca satu baris spreadsheet. Field yang kosong di sheet = undefined (tidak menimpa data lama). */
export interface SheetFields {
  nim: string;
  nama: string;
  kelamin: JenisKelamin;
  nomorTelepon?: string;
  ttl?: string;
  alamat?: string;
  tanggalDaftar?: string;
  tanggalLulusJob?: string;
  jenisPekerjaan?: string;
  statusKeberadaan?: StatusKeberadaan;
  kodeLpk?: string;
  angkatan?: string;
  noUrut?: string;
  dokumen: DokumenSiswa;
  catatan?: string;
}

/** Siswa kosong dengan nilai netral (tanpa data nilai/presensi/lari palsu). */
export function buatSiswaKosong(nim: string, nama: string, kelamin: JenisKelamin): SiswaLPK {
  return {
    id: `siswa-${nim}`,
    nim,
    nama,
    kelamin,
    alamat: '',
    ttl: '',
    sekolahAsal: '-',
    nomorTelepon: '',
    tanggalDaftar: '',
    kelas: KELAS_KOSONG,
    status: 'Aktif',
    presensi: { bulan: '-', totalHari: 0, hadir: 0, sakit: 0, izin: 0, alpa: 0 },
    pelanggaran: [],
    ujianMingguan: { minggu1: null, minggu2: null, minggu3: null, minggu4: null },
    ujianKompetensi: { nilai: null, periode: 'Ujian Kompetensi Semester 1 (Bulan ke-6)' },
    fisikLari: [],
    jft: { poin: 0 },
    job: { status: 'Belum Ikut', so: '', jenisPekerjaan: '', penempatan: '' },
  };
}

/** Terapkan field dari spreadsheet ke siswa (baru maupun yang sudah ada). Sel kosong tidak menimpa. */
export function terapkanFields(base: SiswaLPK, f: SheetFields): SiswaLPK {
  const next: SiswaLPK = {
    ...base,
    nim: f.nim,
    nama: f.nama,
    kelamin: f.kelamin,
    dokumen: { ...(base.dokumen || {}), ...f.dokumen },
  };
  if (f.nomorTelepon) next.nomorTelepon = f.nomorTelepon;
  if (f.ttl) next.ttl = f.ttl;
  if (f.alamat) next.alamat = f.alamat;
  if (f.kodeLpk) next.kodeLpk = f.kodeLpk;
  if (f.angkatan) next.angkatan = f.angkatan;
  if (f.noUrut) next.noUrut = f.noUrut;
  if (f.catatan) next.catatan = f.catatan;
  if (f.tanggalDaftar) {
    next.tanggalDaftar = f.tanggalDaftar;
    next.kelas = kelasDariTanggal(f.tanggalDaftar);
  }
  if (f.tanggalLulusJob) {
    next.tanggalLulusJob = f.tanggalLulusJob;
    next.job = { ...next.job, status: 'Lolos Job' };
  }
  if (f.jenisPekerjaan) next.job = { ...next.job, jenisPekerjaan: f.jenisPekerjaan };
  if (f.statusKeberadaan) {
    next.statusKeberadaan = f.statusKeberadaan;
    next.status = statusSiswaDari(f.statusKeberadaan, next.tanggalLulusJob);
  }
  return next;
}

// ---------------------------------------------------------------------------
// Parsing matrix spreadsheet
// ---------------------------------------------------------------------------

export interface ParseIssue {
  row: number; // nomor baris di Excel
  nama?: string;
  level: 'error' | 'warning';
  message: string;
}

export interface ImportRecord {
  rowNumber: number;
  fields: SheetFields;
}

export interface ParseResult {
  records: ImportRecord[];
  issues: ParseIssue[];
  totalBaris: number;
  barisHeader: number;
  kolomTidakDikenali: string[];
}

export function parseSheetMatrix(matrix: SheetMatrix): ParseResult {
  const issues: ParseIssue[] = [];
  const result: ParseResult = { records: [], issues, totalBaris: 0, barisHeader: 0, kolomTidakDikenali: [] };

  // 1. cari baris judul kolom (baris yang memuat "Nama Lengkap")
  let headerIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    if ((matrix[i] || []).some((c) => HEADER_ALIASES.nama.includes(normHeader(c)))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) {
    issues.push({
      row: 0,
      level: 'error',
      message: 'Judul kolom "Nama Lengkap" tidak ditemukan. Pastikan baris judul sama dengan template.',
    });
    return result;
  }
  result.barisHeader = headerIdx + 1;

  // 2. petakan kolom
  const col: Partial<Record<FieldKey, number>> = {};
  const headerRow = matrix[headerIdx] || [];
  headerRow.forEach((c, idx) => {
    const h = normHeader(c);
    if (!h) return;
    const key = (Object.keys(HEADER_ALIASES) as FieldKey[]).find((k) => HEADER_ALIASES[k].includes(h));
    if (key && col[key] === undefined) col[key] = idx;
    else if (!key) result.kolomTidakDikenali.push(text(c));
  });

  const hasNisSource = col.nis !== undefined || (col.lpk !== undefined && col.thun !== undefined && col.noUrut !== undefined);
  if (!hasNisSource) {
    issues.push({
      row: result.barisHeader,
      level: 'error',
      message: 'Kolom NIS (atau gabungan LPK + THUN + NO URUT) tidak ditemukan.',
    });
    return result;
  }

  const get = (row: Cell[], k: FieldKey): Cell => (col[k] === undefined ? undefined : row[col[k]!]);

  const seenNim = new Map<string, number>();

  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const row = matrix[i] || [];
    const excelRow = i + 1;
    const nama = text(get(row, 'nama'));
    if (!nama) continue; // baris kosong
    result.totalBaris++;

    const warn = (message: string) => issues.push({ row: excelRow, nama, level: 'warning', message });
    const fail = (message: string) => issues.push({ row: excelRow, nama, level: 'error', message });

    // Jenis kelamin
    const jkRaw = text(get(row, 'jk')).toUpperCase();
    let kelamin: JenisKelamin | null = null;
    if (/^(L|LAKI)/.test(jkRaw)) kelamin = 'Laki-laki';
    else if (/^(P|PEREMPUAN|WANITA)/.test(jkRaw)) kelamin = 'Perempuan';
    if (!kelamin) {
      fail(`Jenis kelamin "${jkRaw || 'kosong'}" tidak dikenali (gunakan LAKI-LAKI / PEREMPUAN). Baris dilewati.`);
      continue;
    }

    // NIS = LPK + THUN + NO URUT
    const lpkRaw = text(get(row, 'lpk')).replace(/-+$/, '').toUpperCase();
    const thunRaw = text(get(row, 'thun')).replace(/-+$/, '');
    const urutRaw = text(get(row, 'noUrut'));
    const nisRaw = text(get(row, 'nis'));
    let kodeLpk = lpkRaw;
    let angkatan = thunRaw;
    let noUrut = urutRaw ? pad3(urutRaw) : '';
    let nim = '';
    if (kodeLpk && angkatan && noUrut) {
      nim = buatNis(kodeLpk, angkatan, noUrut);
    } else if (nisRaw && !nisRaw.startsWith('=')) {
      nim = nisRaw.toUpperCase();
      const p = uraiNis(nim);
      if (p) {
        kodeLpk = kodeLpk || p.kode;
        angkatan = angkatan || p.angkatan;
        noUrut = noUrut || p.noUrut;
      }
    }
    if (!nim) {
      fail('NIS tidak bisa dibentuk (isi kolom NIS, atau LPK + THUN + NO URUT). Baris dilewati.');
      continue;
    }
    if (seenNim.has(nim)) {
      fail(`NIS ${nim} ganda dalam file (juga di baris ${seenNim.get(nim)}). Baris dilewati.`);
      continue;
    }
    seenNim.set(nim, excelRow);

    // Telepon
    const tel = normalisasiTelepon(get(row, 'telp'));
    let catatan: string | undefined;
    if (tel.isLink) {
      warn('Kolom "No Telpon" berisi tautan, bukan nomor. Nomor telepon dikosongkan.');
      catatan = `Kolom No Telpon pada file sumber berisi tautan: ${text(get(row, 'telp'))}`;
    } else if (tel.suspicious) {
      warn(`Nomor telepon ${tel.value} panjangnya tidak lazim, mohon dicek.`);
    }

    // Tanggal
    const masuk = toIsoDate(get(row, 'tglMasuk'));
    if (masuk.invalid) warn(`Tanggal Masuk LPK "${text(get(row, 'tglMasuk'))}" tidak bisa dibaca.`);
    if (masuk.ambiguous) warn(`Tanggal Masuk LPK "${text(get(row, 'tglMasuk'))}" ambigu, dibaca sebagai bulan/hari/tahun.`);
    const lulus = toIsoDate(get(row, 'tglLulus'));
    if (lulus.invalid) warn(`Tanggal Lulus Job "${text(get(row, 'tglLulus'))}" tidak bisa dibaca.`);
    if (lulus.ambiguous) warn(`Tanggal Lulus Job "${text(get(row, 'tglLulus'))}" ambigu, dibaca sebagai bulan/hari/tahun.`);

    // Status
    const statusRaw = text(get(row, 'status'));
    const keberadaan = normalisasiKeberadaan(statusRaw);
    if (statusRaw && !keberadaan) warn(`Status "${statusRaw}" tidak dikenali, status siswa tidak diubah.`);

    const fields: SheetFields = {
      nim,
      nama,
      kelamin,
      nomorTelepon: tel.value || undefined,
      ttl: normalisasiTtl(get(row, 'ttl')) || undefined,
      alamat: text(get(row, 'alamat')) || undefined,
      tanggalDaftar: masuk.iso,
      tanggalLulusJob: lulus.iso,
      jenisPekerjaan: normalisasiJob(get(row, 'job')) || undefined,
      statusKeberadaan: keberadaan,
      kodeLpk: kodeLpk || undefined,
      angkatan: angkatan || undefined,
      noUrut: noUrut || undefined,
      catatan,
      dokumen: {},
    };
    const dok: [keyof DokumenSiswa, FieldKey][] = [
      ['pasFoto', 'pasFoto'],
      ['ktp', 'ktp'],
      ['akta', 'akta'],
      ['ijazah', 'ijazah'],
      ['suratIzinOrtu', 'suratIzin'],
      ['mcu1', 'mcu1'],
    ];
    for (const [target, src] of dok) {
      const raw = text(get(row, src));
      const url = linkOnly(raw);
      if (url) fields.dokumen[target] = url;
      else if (raw && raw !== '-') warn(`Kolom ${DOKUMEN_FIELDS.find((d) => d.key === target)!.label} bukan tautan, diabaikan.`);
    }

    result.records.push({ rowNumber: excelRow, fields });
  }

  return result;
}

/** Bangun daftar siswa dari matrix (dipakai untuk data awal aplikasi). */
export function buildStudentsFromMatrix(matrix: SheetMatrix): SiswaLPK[] {
  const { records } = parseSheetMatrix(matrix);
  return records.map((r) => terapkanFields(buatSiswaKosong(r.fields.nim, r.fields.nama, r.fields.kelamin), r.fields));
}

// ---------------------------------------------------------------------------
// Rencana impor (tambah baru / perbarui yang sudah ada)
// ---------------------------------------------------------------------------

export type ImportMode = 'tambah-dan-perbarui' | 'hanya-tambah';

export interface ImportPlan {
  tambah: SiswaLPK[];
  perbarui: { before: SiswaLPK; after: SiswaLPK }[];
  tanpaPerubahan: number;
  dilewati: number; // sudah ada tapi mode hanya-tambah
}

const comparable = (s: SiswaLPK) =>
  JSON.stringify([
    s.nim, s.nama, s.kelamin, s.nomorTelepon, s.ttl, s.alamat, s.tanggalDaftar, s.kelas, s.status,
    s.statusKeberadaan, s.tanggalLulusJob, s.job.jenisPekerjaan, s.job.status, s.kodeLpk, s.angkatan,
    s.noUrut, s.dokumen || {}, s.catatan || '',
  ]);

export function buatRencanaImpor(existing: SiswaLPK[], records: ImportRecord[], mode: ImportMode): ImportPlan {
  const byNim = new Map(existing.map((s) => [s.nim.toUpperCase(), s]));
  const plan: ImportPlan = { tambah: [], perbarui: [], tanpaPerubahan: 0, dilewati: 0 };

  for (const r of records) {
    const found = byNim.get(r.fields.nim.toUpperCase());
    if (!found) {
      plan.tambah.push(terapkanFields(buatSiswaKosong(r.fields.nim, r.fields.nama, r.fields.kelamin), r.fields));
      continue;
    }
    if (mode === 'hanya-tambah') {
      plan.dilewati++;
      continue;
    }
    const after = terapkanFields(found, r.fields);
    if (comparable(after) === comparable(found)) plan.tanpaPerubahan++;
    else plan.perbarui.push({ before: found, after });
  }
  return plan;
}

// ---------------------------------------------------------------------------
// Export ke format spreadsheet yang sama
// ---------------------------------------------------------------------------

const isoToDate = (iso?: string): Date | null => {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
};

/** Satu siswa -> satu baris dengan urutan kolom SHEET_HEADERS. */
export function siswaKeBaris(s: SiswaLPK, nomor: number): Cell[] {
  const parsed = uraiNis(s.nim);
  const kode = s.kodeLpk || parsed?.kode || '';
  const angkatan = s.angkatan || parsed?.angkatan || '';
  const urut = s.noUrut || parsed?.noUrut || '';
  const keberadaan = s.statusKeberadaan || (s.status === 'Aktif' ? 'Masih di Indonesia' : '');
  const d = s.dokumen || {};
  return [
    nomor,
    s.nama,
    d.pasFoto ?? null,
    s.nim,
    s.kelamin === 'Laki-laki' ? 'LAKI-LAKI' : 'PEREMPUAN',
    s.nomorTelepon || null,
    d.ktp ?? null,
    d.akta ?? null,
    d.ijazah ?? null,
    d.suratIzinOrtu ?? null,
    d.mcu1 ?? null,
    s.ttl || null,
    s.alamat || null,
    isoToDate(s.tanggalDaftar),
    isoToDate(s.tanggalLulusJob),
    s.job?.jenisPekerjaan || null,
    keberadaan || null,
    kode ? `${kode}-` : null,
    angkatan ? `${angkatan}-` : null,
    urut || null,
  ];
}

/** Link Google Drive -> URL thumbnail untuk foto. */
export function driveThumbnail(url?: string, size = 96): string | undefined {
  if (!url) return undefined;
  const m = url.match(/\/d\/([\w-]+)/) || url.match(/[?&]id=([\w-]+)/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w${size}` : undefined;
}

/** Hitung berapa dari 6 dokumen yang sudah ada tautannya. */
export function hitungDokumen(s: SiswaLPK): { ada: number; total: number; kurang: string[] } {
  const d = s.dokumen || {};
  const kurang = DOKUMEN_FIELDS.filter((f) => !d[f.key]).map((f) => f.label);
  return { ada: DOKUMEN_FIELDS.length - kurang.length, total: DOKUMEN_FIELDS.length, kurang };
}
