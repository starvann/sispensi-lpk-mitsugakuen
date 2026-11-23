import React, { useState } from 'react';
import { SiswaLPK } from '../types/student';
import {
  hitungRataRataUjian,
  getStatusKelulusan,
  getKategoriNilai,
  getStyleUjianKompetensi,
  getKelaminStyle,
  isSiswaAktifPenilaian,
} from '../utils/gradeHelpers';
import { BookOpen, Edit3, CheckCircle, AlertTriangle, Search, Archive, UserCheck } from 'lucide-react';

import { UserRole } from '../types/auth';

interface ExamGradesTabProps {
  students: SiswaLPK[];
  userRole: UserRole;
  onUpdateExamGrades: (
    studentId: string,
    mingguan: { minggu1: number | null; minggu2: number | null; minggu3: number | null; minggu4: number | null },
    kompetensi: { nilai: number | null; periode: string; keterangan?: string }
  ) => void;
  onSelectStudent: (student: SiswaLPK) => void;
}

export const ExamGradesTab: React.FC<ExamGradesTabProps> = ({
  students,
  userRole,
  onUpdateExamGrades,
  onSelectStudent,
}) => {
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [kolomView, setKolomView] = useState<'aktif' | 'non-aktif'>('aktif');
  const [editingStudent, setEditingStudent] = useState<SiswaLPK | null>(null);

  // Form edit state
  const [m1, setM1] = useState<string>('');
  const [m2, setM2] = useState<string>('');
  const [m3, setM3] = useState<string>('');
  const [m4, setM4] = useState<string>('');
  const [nilaiKomp, setNilaiKomp] = useState<string>('');
  const [periodeKomp, setPeriodeKomp] = useState<string>('');
  const [ketKomp, setKetKomp] = useState<string>('');

  const uniqueClasses = Array.from(new Set(students.map((s) => s.kelas))).filter(Boolean);

  // Pisahkan: Siswa Aktif vs Non-Aktif/Lolos Job/Keluar
  const activeStudents = students.filter((s) => isSiswaAktifPenilaian(s));
  const nonActiveStudents = students.filter((s) => !isSiswaAktifPenilaian(s));

  const targetList = kolomView === 'aktif' ? activeStudents : nonActiveStudents;

  const filteredStudents = targetList.filter((s) => {
    const matchKelas = filterKelas === 'Semua' || s.kelas === filterKelas;
    const matchSearch =
      s.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.nim.toLowerCase().includes(searchTerm.toLowerCase());
    return matchKelas && matchSearch;
  });

  const handleOpenEdit = (siswa: SiswaLPK) => {
    setEditingStudent(siswa);
    setM1(siswa.ujianMingguan.minggu1 !== null ? String(siswa.ujianMingguan.minggu1) : '');
    setM2(siswa.ujianMingguan.minggu2 !== null ? String(siswa.ujianMingguan.minggu2) : '');
    setM3(siswa.ujianMingguan.minggu3 !== null ? String(siswa.ujianMingguan.minggu3) : '');
    setM4(siswa.ujianMingguan.minggu4 !== null ? String(siswa.ujianMingguan.minggu4) : '');
    setNilaiKomp(
      siswa.ujianKompetensi.nilai !== null ? String(siswa.ujianKompetensi.nilai) : ''
    );
    setPeriodeKomp(siswa.ujianKompetensi.periode || 'Ujian Kompetensi Semester 1 (Bulan ke-6)');
    setKetKomp(siswa.ujianKompetensi.keterangan || '');
  };

  const handleSaveGrades = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;

    const parseNum = (val: string) => {
      const trimmed = val.trim();
      if (trimmed === '') return null;
      const n = Number(trimmed);
      return isNaN(n) ? null : Math.min(100, Math.max(0, n));
    };

    onUpdateExamGrades(
      editingStudent.id,
      {
        minggu1: parseNum(m1),
        minggu2: parseNum(m2),
        minggu3: parseNum(m3),
        minggu4: parseNum(m4),
      },
      {
        nilai: parseNum(nilaiKomp),
        periode: periodeKomp || 'Ujian Kompetensi Semester 1 (Bulan ke-6)',
        keterangan: ketKomp,
      }
    );

    setEditingStudent(null);
  };

  return (
    <div className="space-y-4">
      {/* Kolom Switcher: Siswa Aktif Penilaian vs Kolom Siswa Non-Aktif / Lolos Job */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <button
          onClick={() => setKolomView('aktif')}
          className={`flex-1 py-3 px-4 rounded-xl border font-bold text-xs flex items-center justify-between transition-all ${
            kolomView === 'aktif'
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4" />
            <span>Kolom Siswa Aktif Penilaian ({activeStudents.length} Siswa)</span>
          </div>
          <span className="text-[11px] font-normal opacity-90">Masuk Sistem Penilaian Ujian</span>
        </button>

        <button
          onClick={() => setKolomView('non-aktif')}
          className={`flex-1 py-3 px-4 rounded-xl border font-bold text-xs flex items-center justify-between transition-all ${
            kolomView === 'non-aktif'
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4" />
            <span>Kolom Siswa Non Aktif & Lolos Job ({nonActiveStudents.length} Siswa)</span>
          </div>
          <span className="text-[11px] font-normal opacity-90">Otomatis Keluar dari Penilaian</span>
        </button>
      </div>

      {/* Legend & Policy Banner */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600" />
            {kolomView === 'aktif'
              ? 'Standar Penilaian Akademik Siswa Aktif LPK'
              : 'Arsip Nilai Siswa Non-Aktif / Lolos Job / Keluar'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {kolomView === 'aktif'
              ? 'Siswa lolos job, keluar dan non-aktif otomatis keluar dari sistem penilaian aktif ini.'
              : 'Data nilai historis sebelum siswa lolos job atau non-aktif.'}
          </p>
        </div>

        {/* Legend Nilai Kategori & Kelamin */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Kategori Nilai:</span>
          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 font-bold border border-blue-200">
            &gt;90 = A
          </span>
          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold border border-blue-100">
            80-89 = B
          </span>
          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-medium border border-amber-200">
            70-79 (&lt;80) = C
          </span>
          <span className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 font-medium border border-orange-200">
            60-69 (&lt;80-60) = D
          </span>
          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 font-bold border border-rose-200">
            &lt;50 = E
          </span>
        </div>
      </div>

      {/* Rules Notice */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-xl flex items-start gap-2.5">
          <CheckCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-blue-900">Ujian Mingguan (4x):</span>
            <span className="text-blue-800 ml-1">
              Nilai &lt; 75 otomatis <span className="font-bold text-rose-600">MERAH (Remidial)</span>, ≥ 75 <span className="font-bold text-blue-700">BIRU (Lolos)</span>.
            </span>
          </div>
        </div>

        <div className="p-3 bg-rose-50/60 border border-rose-200 rounded-xl flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-rose-900">Uji Kompetensi 6 Bulan:</span>
            <span className="text-rose-800 ml-1">
              Nilai di bawah 80 warna <span className="font-bold text-rose-600">MERAH</span>, ≥ 80 <span className="font-bold text-blue-700">BIRU</span>.
            </span>
          </div>
        </div>

        <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl flex items-start gap-2.5">
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
          </div>
          <div>
            <span className="font-bold text-slate-800">Warna Kelamin:</span>
            <span className="text-slate-600 ml-1">
              <span className="text-blue-600 font-bold">Laki-laki (Biru)</span> dan <span className="text-rose-600 font-bold">Perempuan (Merah)</span>.
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama atau NIM..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 bg-slate-50/50"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 whitespace-nowrap">Kelas:</span>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="py-2 px-3 text-xs rounded-xl border border-slate-200 bg-white font-medium text-slate-700 focus:outline-hidden focus:border-blue-500"
            >
              <option value="Semua">Semua Kelas</option>
              {uniqueClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Kelas {cls}
                </option>
              ))}
            </select>
          </div>
        </div>

        <span className="text-xs text-slate-500">
          Menampilkan {filteredStudents.length} siswa di {kolomView === 'aktif' ? 'Kolom Siswa Aktif' : 'Kolom Non-Aktif / Lolos'}
        </span>
      </div>

      {/* Main Table Ujian */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Siswa & Kelas</th>
                <th className="py-3 px-3 text-center">Kelamin</th>
                <th className="py-3 px-3 text-center">Minggu 1</th>
                <th className="py-3 px-3 text-center">Minggu 2</th>
                <th className="py-3 px-3 text-center">Minggu 3</th>
                <th className="py-3 px-3 text-center">Minggu 4</th>
                <th className="py-3 px-3 text-center bg-blue-50/50">Rata-rata</th>
                <th className="py-3 px-3 text-center">Kategori</th>
                <th className="py-3 px-3 text-center">Status Mingguan</th>
                <th className="py-3 px-4 text-center bg-amber-50/30">Uji Kompetensi (6 Bulan)</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-400 font-sans">
                    {kolomView === 'aktif'
                      ? 'Tidak ada siswa aktif yang dinilai.'
                      : 'Tidak ada data siswa non-aktif / lolos job pada filter ini.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((siswa) => {
                  const avg = hitungRataRataUjian(siswa.ujianMingguan);
                  const statusAvg = getStatusKelulusan(avg);
                  const gradeCat = getKategoriNilai(avg);
                  const kompStyle = getStyleUjianKompetensi(siswa.ujianKompetensi.nilai);
                  const kelStyle = getKelaminStyle(siswa.kelamin);

                  return (
                    <tr key={siswa.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Nama & Kelas */}
                      <td className="py-3 px-4 font-sans">
                        <div
                          onClick={() => onSelectStudent(siswa)}
                          className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer"
                        >
                          {siswa.nama}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2">
                          <span>{siswa.nim}</span>
                          <span className="text-blue-700 font-medium font-sans">Kelas {siswa.kelas}</span>
                          {siswa.status !== 'Aktif' && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                              {siswa.status}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Kelamin Siswa (Laki-laki: Biru, Perempuan: Merah) */}
                      <td className="py-3 px-3 text-center font-sans whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] ${kelStyle.badgeClass}`}>
                          {siswa.kelamin}
                        </span>
                      </td>

                      {/* Minggu 1 */}
                      <td className="py-3 px-3 text-center">
                        <RenderExamScore score={siswa.ujianMingguan.minggu1} />
                      </td>

                      {/* Minggu 2 */}
                      <td className="py-3 px-3 text-center">
                        <RenderExamScore score={siswa.ujianMingguan.minggu2} />
                      </td>

                      {/* Minggu 3 */}
                      <td className="py-3 px-3 text-center">
                        <RenderExamScore score={siswa.ujianMingguan.minggu3} />
                      </td>

                      {/* Minggu 4 */}
                      <td className="py-3 px-3 text-center">
                        <RenderExamScore score={siswa.ujianMingguan.minggu4} />
                      </td>

                      {/* Rata-rata Otomatis */}
                      <td className="py-3 px-3 text-center bg-blue-50/30">
                        {avg !== null ? (
                          <span className={`font-bold text-sm ${statusAvg.textColor}`}>
                            {avg}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>

                      {/* Kategori Nilai */}
                      <td className="py-3 px-3 text-center font-sans">
                        {avg !== null ? (
                          <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                            gradeCat.grade === 'A' ? 'bg-blue-100 text-blue-800' :
                            gradeCat.grade === 'B' ? 'bg-blue-50 text-blue-700' :
                            gradeCat.grade === 'C' ? 'bg-amber-100 text-amber-800' :
                            gradeCat.grade === 'D' ? 'bg-orange-100 text-orange-800' :
                            'bg-rose-100 text-rose-800'
                          }`}>
                            Grade {gradeCat.grade}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Status Mingguan (Merah Remidial / Biru Lolos) */}
                      <td className="py-3 px-3 text-center font-sans">
                        {statusAvg.status === 'Lolos' ? (
                          <span className="text-blue-600 font-bold flex items-center justify-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-blue-600" />
                            Lolos
                          </span>
                        ) : statusAvg.status === 'Remidial' ? (
                          <span className="text-rose-600 font-bold flex items-center justify-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-rose-600" />
                            Remidial
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Ujian Kompetensi 6 Bulan (Nilai < 80 Warna Merah) */}
                      <td className="py-3 px-4 text-center bg-amber-50/20 font-sans">
                        {siswa.ujianKompetensi.nilai !== null ? (
                          <div>
                            <span className={`text-sm font-mono ${kompStyle.textColor}`}>
                              {siswa.ujianKompetensi.nilai}
                            </span>
                            <div className="text-[10px] text-slate-500 truncate max-w-[140px] mx-auto">
                              {siswa.ujianKompetensi.keterangan || 'Uji Kompetensi'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-mono">Belum Diuji</span>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="py-3 px-4 text-right font-sans whitespace-nowrap">
                        {userRole === 'admin' ? (
                          <button
                            onClick={() => handleOpenEdit(siswa)}
                            className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Input Nilai</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            Hanya Baca
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Input Nilai */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Input Nilai Ujian: {editingStudent.nama}
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono mt-0.5">
                  <span>NIM: {editingStudent.nim}</span>
                  <span>·</span>
                  <span className="text-blue-700 font-sans">Kelas {editingStudent.kelas}</span>
                  <span>·</span>
                  <span className={getKelaminStyle(editingStudent.kelamin).textColor}>
                    {editingStudent.kelamin}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="text-slate-400 hover:text-slate-700 text-lg leading-none p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveGrades} className="p-6 space-y-4">
              {/* Ujian Mingguan (4 Kali) */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-2">
                  Nilai 4 Kali Ujian Mingguan (Skala 0 - 100)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <span className="text-[11px] text-slate-500 block mb-1">Minggu 1</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={m1}
                      onChange={(e) => setM1(e.target.value)}
                      placeholder="0-100"
                      className="w-full p-2 text-xs font-mono rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500 text-center font-bold"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block mb-1">Minggu 2</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={m2}
                      onChange={(e) => setM2(e.target.value)}
                      placeholder="0-100"
                      className="w-full p-2 text-xs font-mono rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500 text-center font-bold"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block mb-1">Minggu 3</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={m3}
                      onChange={(e) => setM3(e.target.value)}
                      placeholder="0-100"
                      className="w-full p-2 text-xs font-mono rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500 text-center font-bold"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block mb-1">Minggu 4</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={m4}
                      onChange={(e) => setM4(e.target.value)}
                      placeholder="0-100"
                      className="w-full p-2 text-xs font-mono rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500 text-center font-bold"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  *Nilai &lt; 75 otomatis berstatus Remidial (Merah), ≥ 75 Lolos (Biru).
                </p>
              </div>

              {/* Ujian Kompetensi per 6 Bulan */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-800">
                    Nilai Ujian Kompetensi (Per Enam Bulan)
                  </label>
                  <span className="text-[11px] text-rose-600 font-semibold">
                    *Nilai &lt; 80 Warna Merah
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <span className="text-[11px] text-slate-500 block mb-1">Nilai (0-100)</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={nilaiKomp}
                      onChange={(e) => setNilaiKomp(e.target.value)}
                      placeholder="Contoh: 85"
                      className="w-full p-2 text-xs font-mono rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500 font-bold"
                    />
                  </div>

                  <div className="col-span-2">
                    <span className="text-[11px] text-slate-500 block mb-1">Periode Uji</span>
                    <input
                      type="text"
                      value={periodeKomp}
                      onChange={(e) => setPeriodeKomp(e.target.value)}
                      placeholder="Contoh: Semester 1 (Bulan ke-6)"
                      className="w-full p-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-slate-500 block mb-1">Keterangan / Catatan Evaluasi</span>
                  <input
                    type="text"
                    value={ketKomp}
                    onChange={(e) => setKetKomp(e.target.value)}
                    placeholder="Contoh: Lolos Uji Keterampilan Kaigo SSW / Remidial Tata Bahasa"
                    className="w-full p-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs"
                >
                  Simpan Nilai
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

function RenderExamScore({ score }: { score: number | null }) {
  if (score === null || score === undefined) {
    return <span className="text-slate-300">-</span>;
  }
  const isRemidial = score < 75;
  return (
    <span
      className={`font-semibold ${
        isRemidial ? 'text-rose-600 font-bold' : 'text-blue-600'
      }`}
    >
      {score}
    </span>
  );
}
