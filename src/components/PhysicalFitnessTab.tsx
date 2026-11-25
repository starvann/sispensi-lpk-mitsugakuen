import React, { useEffect, useState } from 'react';
import { SesiFisikLari, SiswaLPK } from '../types/student';
import { Activity, Gauge, Timer, Search, Edit3, HeartPulse, UserCheck, Archive, X } from 'lucide-react';
import { getKelaminStyle, isSiswaAktifPenilaian } from '../utils/gradeHelpers';

import { UserRole } from '../types/auth';

interface PhysicalFitnessTabProps {
  students: SiswaLPK[];
  userRole: UserRole;
  onUpdateRunningData: (studentId: string, fisikLari: SesiFisikLari[]) => void;
  onSelectStudent: (student: SiswaLPK) => void;
}

export const PhysicalFitnessTab: React.FC<PhysicalFitnessTabProps> = ({
  students,
  userRole,
  onUpdateRunningData,
  onSelectStudent,
}) => {
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [kolomView, setKolomView] = useState<'aktif' | 'non-aktif'>('aktif');
  const [editingStudent, setEditingStudent] = useState<SiswaLPK | null>(null);
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`);

  // Escape selalu menutup modal ketika layar kecil membuat tombol keluar sulit dijangkau.
  useEffect(() => {
    if (!editingStudent) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setEditingStudent(null); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingStudent]);

  // 4 Weeks form state
  const [sessions, setSessions] = useState<SesiFisikLari[]>([
    { minggu: 1, tanggal: '', jarakKm: 3.0, waktuMenit: 18.0, kecepatanKmh: 10.0, catatan: '' },
    { minggu: 2, tanggal: '', jarakKm: 3.5, waktuMenit: 20.0, kecepatanKmh: 10.5, catatan: '' },
    { minggu: 3, tanggal: '', jarakKm: 4.0, waktuMenit: 22.0, kecepatanKmh: 10.9, catatan: '' },
    { minggu: 4, tanggal: '', jarakKm: 5.0, waktuMenit: 25.0, kecepatanKmh: 12.0, catatan: '' },
  ]);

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
    const currentSessions = [1, 2, 3, 4].map((m) => {
      const found = siswa.fisikLari.find((f) => f.minggu === m && f.tanggal?.startsWith(selectedMonth));
      if (found) return { ...found };
      return {
        minggu: m,
        tanggal: `${selectedMonth}-01`,
        jarakKm: 3.0,
        waktuMenit: 20.0,
        kecepatanKmh: 9.0,
        catatan: '',
      };
    });
    setSessions(currentSessions);
  };

  const handleSessionChange = (
    index: number,
    field: 'jarakKm' | 'waktuMenit' | 'kecepatanKmh' | 'catatan' | 'tanggal',
    value: any
  ) => {
    const updated = [...sessions];
    updated[index] = { ...updated[index], [field]: value };

    if (field === 'jarakKm' || field === 'waktuMenit') {
      const dist = field === 'jarakKm' ? Number(value) : updated[index].jarakKm;
      const timeMin = field === 'waktuMenit' ? Number(value) : updated[index].waktuMenit;
      if (dist > 0 && timeMin > 0) {
        const speed = Math.round((dist / (timeMin / 60)) * 10) / 10;
        updated[index].kecepatanKmh = speed;
      }
    }

    setSessions(updated);
  };

  const handleSaveRunning = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    if (sessions.some((session) => !session.tanggal || !session.tanggal.startsWith(selectedMonth))) {
      window.alert('Tanggal setiap tes harus berada pada bulan yang sedang dipilih.');
      return;
    }
    const historical = editingStudent.fisikLari.filter((session) => !session.tanggal?.startsWith(selectedMonth));
    onUpdateRunningData(editingStudent.id, [...historical, ...sessions]);
    setEditingStudent(null);
  };

  return (
    <div className="space-y-4">
      {/* Kolom Switcher */}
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
            <span>Kolom Siswa Aktif Tes Fisik Lari ({activeStudents.length} Siswa)</span>
          </div>
          <span className="text-[11px] font-normal opacity-90">Tes 4x Sebulan Rutin</span>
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
          <span className="text-[11px] font-normal opacity-90">Keluar dari Tes Lari Rutin</span>
        </button>
      </div>

      {/* Header Info */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-emerald-600" />
            {kolomView === 'aktif'
              ? 'Penilaian Fisik Lari Siswa Aktif LPK (4 Kali Sebulan)'
              : 'Arsip Data Fisik Siswa Non-Aktif / Lolos Job'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pencatatan berkala setiap minggu dengan kolom: Kecepatan (km/jam), Waktu (menit), dan Jarak Tempuh (km)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="font-semibold text-slate-700">Bulan penilaian <input type="month" value={selectedMonth} onChange={e=>setSelectedMonth(e.target.value)} className="ml-2 border rounded-lg p-1.5"/></label>
          <span className="font-semibold text-slate-700">Target Fisik:</span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-mono font-bold border border-emerald-200">
            ≥ 10 km/jam (Kecepatan Prima)
          </span>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari siswa..."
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
          Menampilkan {filteredStudents.length} siswa · Kelamin: <span className="text-blue-600 font-bold">Laki-laki (Biru)</span> / <span className="text-rose-600 font-bold">Perempuan (Merah)</span>
        </span>
      </div>

      {/* Table Fisik Lari */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Siswa & Kelas</th>
                <th className="py-3 px-3 text-center">Kelamin</th>
                <th className="py-3 px-3 text-center border-l border-slate-200">Minggu 1 (Km / Waktu / Kecepatan)</th>
                <th className="py-3 px-3 text-center border-l border-slate-200">Minggu 2 (Km / Waktu / Kecepatan)</th>
                <th className="py-3 px-3 text-center border-l border-slate-200">Minggu 3 (Km / Waktu / Kecepatan)</th>
                <th className="py-3 px-3 text-center border-l border-slate-200">Minggu 4 (Km / Waktu / Kecepatan)</th>
                <th className="py-3 px-3 text-center bg-emerald-50/40 border-l border-slate-200">Rata-rata Kecepatan</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400 font-sans">
                    {kolomView === 'aktif'
                      ? 'Tidak ada siswa aktif ditemukan.'
                      : 'Tidak ada data siswa non-aktif / lolos job pada filter ini.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((siswa) => {
                  const monthlySessions = siswa.fisikLari.filter((f) => f.tanggal?.startsWith(selectedMonth));
                  const m1 = monthlySessions.find((f) => f.minggu === 1);
                  const m2 = monthlySessions.find((f) => f.minggu === 2);
                  const m3 = monthlySessions.find((f) => f.minggu === 3);
                  const m4 = monthlySessions.find((f) => f.minggu === 4);
                  const kelStyle = getKelaminStyle(siswa.kelamin);

                  const validSpeeds = monthlySessions
                    .filter((f) => f.kecepatanKmh > 0)
                    .map((f) => f.kecepatanKmh);

                  const avgSpeed =
                    validSpeeds.length > 0
                      ? Math.round(
                          (validSpeeds.reduce((a, b) => a + b, 0) / validSpeeds.length) * 10
                        ) / 10
                      : null;

                  return (
                    <tr key={siswa.id} className="hover:bg-slate-50/60 transition-colors">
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

                      {/* Kelamin: Laki-laki Biru, Perempuan Merah */}
                      <td className="py-3 px-3 text-center whitespace-nowrap font-sans">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] ${kelStyle.badgeClass}`}>
                          {siswa.kelamin}
                        </span>
                      </td>

                      {/* Minggu 1 */}
                      <td className="py-3 px-3 text-center border-l border-slate-100">
                        <RenderRunningCell session={m1} />
                      </td>

                      {/* Minggu 2 */}
                      <td className="py-3 px-3 text-center border-l border-slate-100">
                        <RenderRunningCell session={m2} />
                      </td>

                      {/* Minggu 3 */}
                      <td className="py-3 px-3 text-center border-l border-slate-100">
                        <RenderRunningCell session={m3} />
                      </td>

                      {/* Minggu 4 */}
                      <td className="py-3 px-3 text-center border-l border-slate-100">
                        <RenderRunningCell session={m4} />
                      </td>

                      {/* Rata-rata Kecepatan */}
                      <td className="py-3 px-3 text-center bg-emerald-50/20 border-l border-slate-100 font-bold">
                        {avgSpeed !== null ? (
                          <div>
                            <span
                              className={`text-sm ${
                                avgSpeed >= 11
                                  ? 'text-emerald-700'
                                  : avgSpeed >= 9
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {avgSpeed} km/j
                            </span>
                            <div className="text-[10px] font-sans font-normal text-slate-400">
                              {avgSpeed >= 10 ? 'Sangat Bugar' : 'Cukup'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="py-3 px-4 text-right font-sans whitespace-nowrap">
                        {userRole === 'admin' ? (
                          <button
                            onClick={() => handleOpenEdit(siswa)}
                            className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Input Tes Lari</span>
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

      {/* Modal Input Tes Fisik Lari */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-3 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingStudent(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="running-modal-title"
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[96dvh] flex flex-col overflow-hidden"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100 bg-emerald-50/50 flex items-start justify-between gap-3">
              <div>
                <h3 id="running-modal-title" className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600" />
                  {'Input Penilaian Fisik Lari · ' + selectedMonth + ' (4 Sesi Sebulan)'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Siswa: <strong>{editingStudent.nama}</strong> ({editingStudent.nim}) · Kelamin: <span className={getKelaminStyle(editingStudent.kelamin).textColor}>{editingStudent.kelamin}</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup input tes fisik lari"
                onClick={() => setEditingStudent(null)}
                className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-emerald-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRunning} className="min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-6 space-y-4 text-xs">
              <div className="space-y-3">
                {sessions.map((sess, idx) => (
                  <div
                    key={sess.minggu}
                    className="p-2.5 sm:p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                          {sess.minggu}
                        </span>
                        Tes Lari Minggu ke-{sess.minggu}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-700 font-bold">
                        Kecepatan: {sess.kecepatanKmh || 0} km/jam
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 font-mono">
                      <div>
                        <span className="text-[11px] text-slate-500 font-sans block mb-1">
                          Jarak (KM) *
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={sess.jarakKm}
                          onChange={(e) => handleSessionChange(idx, 'jarakKm', e.target.value)}
                          placeholder="Misal 3.5"
                          className="w-full p-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-emerald-500 bg-white font-bold"
                        />
                      </div>

                      <div>
                        <span className="text-[11px] text-slate-500 font-sans block mb-1">
                          Waktu (Menit) *
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={sess.waktuMenit}
                          onChange={(e) => handleSessionChange(idx, 'waktuMenit', e.target.value)}
                          placeholder="Misal 20.5"
                          className="w-full p-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-emerald-500 bg-white font-bold"
                        />
                      </div>

                      <div>
                        <span className="text-[11px] text-slate-500 font-sans block mb-1">
                          Kecepatan (km/j)
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={sess.kecepatanKmh}
                          onChange={(e) => handleSessionChange(idx, 'kecepatanKmh', Number(e.target.value))}
                          placeholder="Auto hitung"
                          className="w-full p-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-emerald-500 bg-white font-bold text-emerald-700"
                        />
                      </div>

                      <div className="sm:col-span-1">
                        <span className="text-[11px] text-slate-500 font-sans block mb-1">
                          Tanggal Tes
                        </span>
                        <input
                          type="date"
                          value={sess.tanggal}
                          onChange={(e) => handleSessionChange(idx, 'tanggal', e.target.value)}
                          className="w-full p-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-emerald-500 bg-white font-sans text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <input
                        type="text"
                        value={sess.catatan || ''}
                        onChange={(e) => handleSessionChange(idx, 'catatan', e.target.value)}
                        placeholder="Catatan kondisi fisik / stamina pelatih (opsional)..."
                        className="w-full p-1.5 text-[11px] font-sans rounded-lg border border-slate-200 focus:outline-hidden focus:border-emerald-500 bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="sticky bottom-0 pt-3 pb-1 border-t border-slate-100 bg-white flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs"
                >
                  Simpan Catatan Tes Fisik
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

function RenderRunningCell({ session }: { session?: SesiFisikLari }) {
  if (!session || (!session.jarakKm && !session.kecepatanKmh)) {
    return <span className="text-slate-300">-</span>;
  }
  return (
    <div className="py-0.5">
      <div className="flex items-center justify-center gap-1 text-[11px]">
        <span className="font-semibold text-slate-800">{session.jarakKm} km</span>
        <span className="text-slate-300">/</span>
        <span className="text-slate-600">{session.waktuMenit} mnt</span>
        <span className="text-slate-300">/</span>
        <span className="text-emerald-700 font-bold">{session.kecepatanKmh} km/j</span>
      </div>
      {session.catatan && (
        <div className="text-[10px] font-sans text-slate-400 truncate max-w-[120px] mx-auto mt-0.5" title={session.catatan}>
          {session.catatan}
        </div>
      )}
    </div>
  );
}
