import React, { useEffect, useMemo, useState } from 'react';
import { SiswaLPK } from '../types/student';
import {
  Search,
  Plus,
  FileSpreadsheet,
  RotateCcw,
  User,
  Phone,
  Eye,
  Edit2,
  Trash2,
  CheckCircle,
  Archive,
  Upload,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Rows3,
  Columns3,
  FileDown,
} from 'lucide-react';
import { exportToCSV, exportToXLSX } from '../utils/storage';
import { getKelaminStyle, isSiswaAktifPenilaian, formatTanggalIndo } from '../utils/gradeHelpers';
import { KELAS_KOSONG, driveThumbnail, hitungDokumen, nomorUntukWA } from '../utils/siswaSheet';
import { ImportSiswaModal } from './ImportSiswaModal';

import { UserRole } from '../types/auth';

interface StudentListTabProps {
  students: SiswaLPK[];
  userRole: UserRole;
  onSelectStudent: (student: SiswaLPK) => void;
  onEditStudent: (student: SiswaLPK) => void;
  onDeleteStudent: (studentId: string) => void;
  onAddNewStudent: () => void;
  onResetData: () => void;
  onImportStudents: (tambah: SiswaLPK[], perbarui: SiswaLPK[]) => void;
}

const ALL = 'Semua';
const PAGE_SIZES = [25, 50, 100, 200];
const KEBERADAAN_OPTIONS = ['Masih di Indonesia', 'Masih di Jepang', 'Sudah di Indonesia'];

const urutNumerik = (s: SiswaLPK) => {
  const n = parseInt(s.noUrut || '', 10);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
};

const Avatar: React.FC<{ siswa: SiswaLPK }> = ({ siswa }) => {
  const [gagal, setGagal] = useState(false);
  const thumb = driveThumbnail(siswa.dokumen?.pasFoto, 96);
  const warna =
    siswa.kelamin === 'Laki-laki'
      ? 'bg-blue-50 text-blue-700 border-blue-200'
      : 'bg-rose-50 text-rose-700 border-rose-200';
  if (thumb && !gagal) {
    return (
      <img
        src={thumb}
        alt={siswa.nama}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setGagal(true)}
        className={`w-8 h-8 rounded-lg object-cover shrink-0 border ${warna}`}
      />
    );
  }
  return (
    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 border ${warna}`}>
      {siswa.nama.slice(0, 2).toUpperCase()}
    </div>
  );
};

const DocLink: React.FC<{ url?: string }> = ({ url }) =>
  url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
    >
      Lihat <ExternalLink className="w-3 h-3" />
    </a>
  ) : (
    <span className="text-slate-300">—</span>
  );

const StatusBadge: React.FC<{ siswa: SiswaLPK }> = ({ siswa }) => (
  <span
    className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
      siswa.status === 'Lolos Job'
        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
        : siswa.status === 'Aktif'
        ? 'bg-blue-100 text-blue-800 border border-blue-200'
        : siswa.status === 'Non Aktif'
        ? 'bg-amber-100 text-amber-800 border border-amber-200'
        : 'bg-rose-100 text-rose-800 border border-rose-200'
    }`}
  >
    {siswa.status}
  </span>
);

const keberadaanClass = (k?: string) =>
  k === 'Masih di Jepang'
    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
    : k === 'Sudah di Indonesia'
    ? 'bg-slate-100 text-slate-700 border-slate-200'
    : 'bg-sky-50 text-sky-700 border-sky-200';

export const StudentListTab: React.FC<StudentListTabProps> = ({
  students,
  userRole,
  onSelectStudent,
  onEditStudent,
  onDeleteStudent,
  onAddNewStudent,
  onResetData,
  onImportStudents,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterKelas, setFilterKelas] = useState(ALL);
  const [filterAngkatan, setFilterAngkatan] = useState(ALL);
  const [filterJob, setFilterJob] = useState(ALL);
  const [filterKeberadaan, setFilterKeberadaan] = useState(ALL);
  const [urutan, setUrutan] = useState<'no-asc' | 'no-desc' | 'nama'>('no-asc');
  const [kolomView, setKolomView] = useState<'aktif' | 'non-aktif'>('aktif');
  const [tampilan, setTampilan] = useState<'ringkas' | 'lengkap'>('ringkas');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Pisahkan siswa aktif vs siswa non-aktif / lolos job / keluar
  const activeStudents = useMemo(() => students.filter((s) => isSiswaAktifPenilaian(s)), [students]);
  const nonActiveStudents = useMemo(() => students.filter((s) => !isSiswaAktifPenilaian(s)), [students]);
  const currentList = kolomView === 'aktif' ? activeStudents : nonActiveStudents;

  // Opsi filter (diambil dari seluruh data supaya pilihan tidak "hilang" saat pindah kolom)
  const kelasOptions = useMemo(() => {
    const info = new Map<string, { count: number; first: string }>();
    students.forEach((s) => {
      if (!s.kelas) return;
      const cur = info.get(s.kelas) || { count: 0, first: s.tanggalDaftar || '9999' };
      cur.count++;
      if (s.tanggalDaftar && s.tanggalDaftar < cur.first) cur.first = s.tanggalDaftar;
      info.set(s.kelas, cur);
    });
    return [...info.entries()]
      .sort((a, b) => {
        if (a[0] === KELAS_KOSONG) return 1;
        if (b[0] === KELAS_KOSONG) return -1;
        return a[1].first.localeCompare(b[1].first);
      })
      .map(([nama, v]) => ({ nama, count: v.count }));
  }, [students]);

  const angkatanOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.angkatan).filter(Boolean) as string[])).sort(),
    [students]
  );
  const jobOptions = useMemo(
    () =>
      Array.from(new Set(students.map((s) => s.job?.jenisPekerjaan).filter(Boolean) as string[])).sort((a, b) =>
        a.localeCompare(b)
      ),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = currentList.filter((s) => {
      const matchSearch =
        !q ||
        s.nama.toLowerCase().includes(q) ||
        s.nim.toLowerCase().includes(q) ||
        (s.sekolahAsal || '').toLowerCase().includes(q) ||
        (s.nomorTelepon || '').includes(q) ||
        (s.ttl || '').toLowerCase().includes(q) ||
        (s.alamat || '').toLowerCase().includes(q) ||
        (s.job.jenisPekerjaan || '').toLowerCase().includes(q) ||
        (s.job.so || '').toLowerCase().includes(q);
      return (
        matchSearch &&
        (filterKelas === ALL || s.kelas === filterKelas) &&
        (filterAngkatan === ALL || s.angkatan === filterAngkatan) &&
        (filterJob === ALL || s.job.jenisPekerjaan === filterJob) &&
        (filterKeberadaan === ALL || s.statusKeberadaan === filterKeberadaan)
      );
    });
    return [...list].sort((a, b) => {
      if (urutan === 'nama') return a.nama.localeCompare(b.nama);
      const d = urutNumerik(a) - urutNumerik(b);
      const r = d !== 0 ? d : a.nim.localeCompare(b.nim);
      return urutan === 'no-desc' ? -r : r;
    });
  }, [currentList, searchTerm, filterKelas, filterAngkatan, filterJob, filterKeberadaan, urutan]);

  // Kembali ke halaman 1 saat filter berubah
  useEffect(() => {
    setPage(1);
  }, [searchTerm, filterKelas, filterAngkatan, filterJob, filterKeberadaan, urutan, kolomView, pageSize]);

  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const startIdx = (currentPage - 1) * pageSize;
  const pageRows = filteredStudents.slice(startIdx, startIdx + pageSize);

  const filterAktif =
    searchTerm || filterKelas !== ALL || filterAngkatan !== ALL || filterJob !== ALL || filterKeberadaan !== ALL;

  const resetFilter = () => {
    setSearchTerm('');
    setFilterKelas(ALL);
    setFilterAngkatan(ALL);
    setFilterJob(ALL);
    setFilterKeberadaan(ALL);
  };

  const selectCls =
    'py-2 px-3 text-xs rounded-xl border border-slate-200 bg-white font-medium text-slate-700 focus:outline-hidden focus:border-blue-500 max-w-[11rem]';

  const renderPhone = (siswa: SiswaLPK) =>
    siswa.nomorTelepon ? (
      <a
        href={`https://wa.me/${nomorUntukWA(siswa.nomorTelepon)}`}
        target="_blank"
        rel="noreferrer"
        className="hover:text-emerald-600 inline-flex items-center gap-1 font-mono"
      >
        <Phone className="w-3 h-3 text-emerald-600" />
        {siswa.nomorTelepon}
      </a>
    ) : (
      <span className="text-slate-300">—</span>
    );

  const renderAksi = (siswa: SiswaLPK) => (
    <div className="flex items-center justify-end gap-1">
      <button
        onClick={() => onSelectStudent(siswa)}
        className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
        title="Lihat Detail Rapor Siswa"
      >
        <Eye className="w-4 h-4" />
      </button>
      {userRole === 'admin' && (
        <>
          <button
            onClick={() => onEditStudent(siswa)}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
            title="Edit Siswa"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (confirm(`Yakin ingin menghapus data siswa ${siswa.nama} (${siswa.nim})?`)) {
                onDeleteStudent(siswa.id);
              }
            }}
            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
            title="Hapus Siswa"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </>
      )}
    </div>
  );

  const renderJk = (siswa: SiswaLPK) => (
    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] ${getKelaminStyle(siswa.kelamin).badgeClass}`}>
      {siswa.kelamin}
    </span>
  );

  const nama = (siswa: SiswaLPK) => (
    <span
      className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer"
      onClick={() => onSelectStudent(siswa)}
    >
      {siswa.nama}
    </span>
  );

  return (
    <div className="space-y-4">
      {/* Kolom Switcher: Siswa Aktif vs Kolom Siswa Non Aktif / Lolos Job / Keluar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          onClick={() => setKolomView('aktif')}
          className={`p-4 rounded-2xl border text-left transition-all flex items-center justify-between ${
            kolomView === 'aktif'
              ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-500/20'
              : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                kolomView === 'aktif' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-600'
              }`}
            >
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-sm">Kolom Siswa Aktif Penilaian</div>
              <div className={`text-xs ${kolomView === 'aktif' ? 'text-blue-100' : 'text-slate-500'}`}>
                Peserta yang sedang aktif dievaluasi (Ujian, Disiplin, & Fisik)
              </div>
            </div>
          </div>
          <span
            className={`text-xl font-mono font-bold px-3 py-1 rounded-xl ${
              kolomView === 'aktif' ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-800'
            }`}
          >
            {activeStudents.length}
          </span>
        </button>

        <button
          onClick={() => setKolomView('non-aktif')}
          className={`p-4 rounded-2xl border text-left transition-all flex items-center justify-between ${
            kolomView === 'non-aktif'
              ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-slate-800/20'
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                kolomView === 'non-aktif' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-600'
              }`}
            >
              <Archive className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-sm">Kolom Siswa Non Aktif, Lolos Job & Keluar</div>
              <div className={`text-xs ${kolomView === 'non-aktif' ? 'text-slate-300' : 'text-slate-500'}`}>
                Otomatis keluar dari sistem penilaian rutin LPK
              </div>
            </div>
          </div>
          <span
            className={`text-xl font-mono font-bold px-3 py-1 rounded-xl ${
              kolomView === 'non-aktif' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
            }`}
          >
            {nonActiveStudents.length}
          </span>
        </button>
      </div>

      {/* Notice Penjelasan Pemisahan Sistem Penilaian */}
      <div
        className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
          kolomView === 'aktif'
            ? 'bg-blue-50/70 border-blue-200 text-blue-900'
            : 'bg-amber-50/70 border-amber-200 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="font-bold">
            {kolomView === 'aktif' ? '● Sistem Penilaian Aktif:' : '● Kolom Terpisah (Non-Aktif / Lolos / Keluar):'}
          </span>
          <span>
            {kolomView === 'aktif'
              ? 'Siswa yang masih di Indonesia dan belum lulus job masuk ke lembar ujian mingguan, presensi, dan tes lari rutin.'
              : 'Siswa yang sudah Lolos Job (masih di Jepang / sudah kembali), Keluar, dan Non-Aktif otomatis dipindahkan ke kolom ini.'}
          </span>
        </div>
        <div className="font-semibold text-[11px] whitespace-nowrap">
          Kelamin: <span className="text-blue-600 font-bold">Laki-laki (Biru)</span> ·{' '}
          <span className="text-rose-600 font-bold">Perempuan (Merah)</span>
        </div>
      </div>

      {/* Filter & Aksi */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama, NIS, TTL, alamat, no. telepon, job..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 bg-slate-50/50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end lg:self-auto">
            <button
              onClick={() => exportToXLSX(students)}
              className="px-3 py-2 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="Export seluruh data ke Excel (format sama dengan spreadsheet asli)"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span className="hidden sm:inline">Export Excel</span>
            </button>
            <button
              onClick={() => exportToCSV(students)}
              className="px-3 py-2 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="Export rekap CSV"
            >
              <FileDown className="w-4 h-4 text-slate-500" />
              <span className="hidden sm:inline">CSV</span>
            </button>

            {userRole === 'admin' && (
              <>
                <button
                  onClick={() => setIsImportOpen(true)}
                  className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Tambah / perbarui banyak siswa dari file Excel"
                >
                  <Upload className="w-4 h-4" />
                  <span>Impor Excel</span>
                </button>
                <button
                  onClick={() => {
                    if (
                      confirm(
                        'Kembalikan seluruh data siswa ke data awal dari spreadsheet?\n\nSemua perubahan, siswa tambahan, dan nilai yang sudah diinput akan hilang.'
                      )
                    ) {
                      onResetData();
                    }
                  }}
                  className="p-2 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-slate-500 hover:text-slate-800 text-xs transition-colors"
                  title="Reset ke data awal spreadsheet"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={onAddNewStudent}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Siswa</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)} className={selectCls} title="Kelas (bulan & tahun masuk LPK)">
            <option value={ALL}>Semua Kelas</option>
            {kelasOptions.map((k) => (
              <option key={k.nama} value={k.nama}>
                {k.nama} ({k.count})
              </option>
            ))}
          </select>
          <select value={filterAngkatan} onChange={(e) => setFilterAngkatan(e.target.value)} className={selectCls} title="Angkatan (THUN)">
            <option value={ALL}>Semua Angkatan</option>
            {angkatanOptions.map((a) => (
              <option key={a} value={a}>
                Angkatan {a}
              </option>
            ))}
          </select>
          <select value={filterJob} onChange={(e) => setFilterJob(e.target.value)} className={selectCls} title="Job">
            <option value={ALL}>Semua Job</option>
            {jobOptions.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
          <select value={filterKeberadaan} onChange={(e) => setFilterKeberadaan(e.target.value)} className={selectCls} title="Status keberadaan">
            <option value={ALL}>Semua Status</option>
            {KEBERADAAN_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <select value={urutan} onChange={(e) => setUrutan(e.target.value as typeof urutan)} className={selectCls} title="Urutan">
            <option value="no-asc">Urut: No ↑ (lama dulu)</option>
            <option value="no-desc">Urut: No ↓ (terbaru dulu)</option>
            <option value="nama">Urut: Nama A–Z</option>
          </select>
          {filterAktif && (
            <button onClick={resetFilter} className="px-2.5 py-2 text-blue-600 hover:text-blue-800 font-semibold">
              Hapus filter
            </button>
          )}

          <div className="ml-auto inline-flex rounded-xl border border-slate-200 overflow-hidden">
            <button
              onClick={() => setTampilan('ringkas')}
              className={`px-3 py-2 flex items-center gap-1.5 font-semibold ${
                tampilan === 'ringkas' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
              title="Tampilan ringkas"
            >
              <Rows3 className="w-3.5 h-3.5" /> Ringkas
            </button>
            <button
              onClick={() => setTampilan('lengkap')}
              className={`px-3 py-2 flex items-center gap-1.5 font-semibold ${
                tampilan === 'lengkap' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
              title="Tampilkan semua kolom spreadsheet"
            >
              <Columns3 className="w-3.5 h-3.5" /> Semua Kolom
            </button>
          </div>
        </div>
      </div>

      {/* Tabel Siswa */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          {tampilan === 'ringkas' ? (
            <table className="w-full text-left text-xs text-slate-700 border-collapse">
              <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Identitas Siswa (NIS / Nama)</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4 text-center">Jenis Kelamin</th>
                  <th className="py-3 px-4">TTL & Alamat</th>
                  <th className="py-3 px-4">No. Telepon / WA</th>
                  <th className="py-3 px-4">Job</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Berkas</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      <User className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-medium">
                        {filterAktif
                          ? 'Tidak ada siswa yang cocok dengan pencarian / filter.'
                          : kolomView === 'aktif'
                          ? 'Tidak ada siswa aktif.'
                          : 'Tidak ada data siswa pada kolom non-aktif / lolos job.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((siswa) => {
                    const dok = hitungDokumen(siswa);
                    return (
                      <tr key={siswa.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar siswa={siswa} />
                            <div>
                              {nama(siswa)}
                              <div className="font-mono text-[11px] text-slate-500">{siswa.nim}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-semibold text-slate-800">{siswa.kelas}</span>
                          {siswa.angkatan && (
                            <div className="text-[11px] text-slate-500">Angkatan {siswa.angkatan}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">{renderJk(siswa)}</td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="font-medium text-slate-800">{siswa.ttl || '—'}</div>
                          <div className="text-[11px] text-slate-500 truncate" title={siswa.alamat}>
                            {siswa.alamat}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">{renderPhone(siswa)}</td>
                        <td className="py-3 px-4">
                          {siswa.job.jenisPekerjaan ? (
                            <>
                              <div className="font-semibold text-slate-800">{siswa.job.jenisPekerjaan}</div>
                              {siswa.tanggalLulusJob && (
                                <div className="text-[11px] text-slate-500">
                                  Lulus {formatTanggalIndo(siswa.tanggalLulusJob)}
                                </div>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <StatusBadge siswa={siswa} />
                          {siswa.statusKeberadaan && (
                            <div>
                              <span
                                className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${keberadaanClass(
                                  siswa.statusKeberadaan
                                )}`}
                              >
                                {siswa.statusKeberadaan}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span
                            title={dok.kurang.length ? `Belum ada: ${dok.kurang.join(', ')}` : 'Berkas lengkap'}
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold font-mono border ${
                              dok.ada === dok.total
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : dok.ada === 0
                                ? 'bg-slate-50 text-slate-400 border-slate-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {dok.ada}/{dok.total}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">{renderAksi(siswa)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs text-slate-700 border-collapse">
              <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200 whitespace-nowrap">
                <tr>
                  <th className="py-3 px-3">No</th>
                  <th className="py-3 px-3 sticky left-0 bg-slate-50 z-10">Nama Lengkap</th>
                  <th className="py-3 px-3">Pas Foto</th>
                  <th className="py-3 px-3">NIS</th>
                  <th className="py-3 px-3">Jenis Kelamin</th>
                  <th className="py-3 px-3">No Telpon</th>
                  <th className="py-3 px-3">KTP</th>
                  <th className="py-3 px-3">Akta</th>
                  <th className="py-3 px-3">Ijazah Terakhir</th>
                  <th className="py-3 px-3">Surat Ijin Orang Tua</th>
                  <th className="py-3 px-3">MCU 1</th>
                  <th className="py-3 px-3">Tempat Tanggal Lahir</th>
                  <th className="py-3 px-3">Alamat</th>
                  <th className="py-3 px-3">Tanggal Masuk LPK</th>
                  <th className="py-3 px-3">Tanggal Lulus Job</th>
                  <th className="py-3 px-3">Job</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">LPK</th>
                  <th className="py-3 px-3">THUN</th>
                  <th className="py-3 px-3">No Urut</th>
                  <th className="py-3 px-3">Kelas</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={22} className="py-12 text-center text-slate-400">
                      <User className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-medium">Tidak ada siswa yang cocok dengan pencarian / filter.</p>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((siswa) => (
                    <tr key={siswa.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-slate-500">{parseInt(siswa.noUrut || '', 10) || '—'}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap sticky left-0 bg-white z-10">{nama(siswa)}</td>
                      <td className="py-2.5 px-3"><DocLink url={siswa.dokumen?.pasFoto} /></td>
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">{siswa.nim}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{renderJk(siswa)}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{renderPhone(siswa)}</td>
                      <td className="py-2.5 px-3"><DocLink url={siswa.dokumen?.ktp} /></td>
                      <td className="py-2.5 px-3"><DocLink url={siswa.dokumen?.akta} /></td>
                      <td className="py-2.5 px-3"><DocLink url={siswa.dokumen?.ijazah} /></td>
                      <td className="py-2.5 px-3"><DocLink url={siswa.dokumen?.suratIzinOrtu} /></td>
                      <td className="py-2.5 px-3"><DocLink url={siswa.dokumen?.mcu1} /></td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{siswa.ttl || '—'}</td>
                      <td className="py-2.5 px-3 min-w-[14rem]">{siswa.alamat || '—'}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{formatTanggalIndo(siswa.tanggalDaftar)}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{formatTanggalIndo(siswa.tanggalLulusJob)}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{siswa.job.jenisPekerjaan || '—'}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {siswa.statusKeberadaan ? (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${keberadaanClass(
                              siswa.statusKeberadaan
                            )}`}
                          >
                            {siswa.statusKeberadaan}
                          </span>
                        ) : (
                          <StatusBadge siswa={siswa} />
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono">{siswa.kodeLpk ? `${siswa.kodeLpk}-` : '—'}</td>
                      <td className="py-2.5 px-3 font-mono">{siswa.angkatan ? `${siswa.angkatan}-` : '—'}</td>
                      <td className="py-2.5 px-3 font-mono">{siswa.noUrut || '—'}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-semibold">{siswa.kelas}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">{renderAksi(siswa)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer: info + pagination */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            {filteredStudents.length === 0
              ? 'Tidak ada data'
              : `Menampilkan ${startIdx + 1}–${startIdx + pageRows.length} dari ${filteredStudents.length} siswa`}{' '}
            di {kolomView === 'aktif' ? 'Kolom Siswa Aktif' : 'Kolom Non-Aktif / Lolos Job'}
            <span className="font-mono text-slate-400"> · Total keseluruhan: {students.length} siswa</span>
          </span>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5">
              Baris/hal
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="py-1 px-2 rounded-lg border border-slate-200 bg-white text-slate-700"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => setPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-slate-700 min-w-[4.5rem] text-center">
              {currentPage} / {pageCount}
            </span>
            <button
              onClick={() => setPage(currentPage + 1)}
              disabled={currentPage >= pageCount}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {userRole === 'admin' && (
        <ImportSiswaModal
          isOpen={isImportOpen}
          onClose={() => setIsImportOpen(false)}
          existingStudents={students}
          onApply={onImportStudents}
        />
      )}
    </div>
  );
};
