import React, { useState } from 'react';
import { CapaianJFT, CapaianJob, SiswaLPK, StatusJob } from '../types/student';
import { getKategoriJFT, formatTanggalIndo, getKelaminStyle } from '../utils/gradeHelpers';
import { Award, Briefcase, Search, Edit3, Globe, Building2, CheckCircle2 } from 'lucide-react';

import { UserRole } from '../types/auth';

interface AchievementJobTabProps {
  students: SiswaLPK[];
  userRole: UserRole;
  onUpdateAchievement: (studentId: string, jft: CapaianJFT, job: CapaianJob) => void;
  onSelectStudent: (student: SiswaLPK) => void;
}

export const AchievementJobTab: React.FC<AchievementJobTabProps> = ({
  students,
  userRole,
  onUpdateAchievement,
  onSelectStudent,
}) => {
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [filterStatusJob, setFilterStatusJob] = useState('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingStudent, setEditingStudent] = useState<SiswaLPK | null>(null);

  // Form State
  const [jftPoin, setJftPoin] = useState('200');
  const [jftTgl, setJftTgl] = useState('');
  const [jftReg, setJftReg] = useState('');

  const [jobStatus, setJobStatus] = useState<StatusJob>('Lolos Job');
  const [jobSO, setJobSO] = useState('');
  const [jobPekerjaan, setJobPekerjaan] = useState('');
  const [jobPenempatan, setJobPenempatan] = useState('');
  const [jobPerusahaan, setJobPerusahaan] = useState('');
  const [jobTglInterview, setJobTglInterview] = useState('');

  const uniqueClasses = Array.from(new Set(students.map((s) => s.kelas))).filter(Boolean);

  const filteredStudents = students.filter((s) => {
    const matchKelas = filterKelas === 'Semua' || s.kelas === filterKelas;
    const matchStatusJob = filterStatusJob === 'Semua' || s.job.status === filterStatusJob;
    const matchSearch =
      s.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.nim.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.job.so.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.job.jenisPekerjaan.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.job.penempatan.toLowerCase().includes(searchTerm.toLowerCase());
    return matchKelas && matchStatusJob && matchSearch;
  });

  const handleOpenEdit = (siswa: SiswaLPK) => {
    setEditingStudent(siswa);
    setJftPoin(String(siswa.jft.poin || 0));
    setJftTgl(siswa.jft.tanggalUjian || '');
    setJftReg(siswa.jft.nomorRegistrasi || '');

    setJobStatus(siswa.job.status || 'Belum Ikut');
    setJobSO(siswa.job.so || '');
    setJobPekerjaan(siswa.job.jenisPekerjaan || '');
    setJobPenempatan(siswa.job.penempatan || '');
    setJobPerusahaan(siswa.job.namaPerusahaan || '');
    setJobTglInterview(siswa.job.tanggalInterview || '');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;

    onUpdateAchievement(
      editingStudent.id,
      {
        poin: Math.min(250, Math.max(0, Number(jftPoin) || 0)),
        tanggalUjian: jftTgl || undefined,
        nomorRegistrasi: jftReg || undefined,
      },
      {
        status: jobStatus,
        so: jobSO,
        jenisPekerjaan: jobPekerjaan,
        penempatan: jobPenempatan,
        namaPerusahaan: jobPerusahaan || undefined,
        tanggalInterview: jobTglInterview || undefined,
      }
    );

    setEditingStudent(null);
  };

  return (
    <div className="space-y-4">
      {/* Header Info & Rules */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-blue-600" />
            Pencapaian JFT-Basic A2 & Program Kerja (JOB Jepang)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pencatatan skor JFT dengan kode warna resmi + data status interview, SO pengirim, profesi, dan penempatan
          </p>
        </div>

        {/* Legend Warna JFT */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Warna JFT:</span>
          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-bold border border-rose-200">
            &lt; A1 (0-144) = Merah
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-900 font-semibold border border-slate-300">
            A1 (145-174) = Hitam
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-900 font-semibold border border-slate-300">
            A2.1 (175-199) = Hitam
          </span>
          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold border border-blue-200">
            A2 (200-250) = Biru (Lolos)
          </span>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div className="flex-1 flex flex-col sm:flex-row items-center gap-3 w-full">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari siswa, SO, pekerjaan, penempatan..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 bg-slate-50/50"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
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

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <span className="text-xs text-slate-500 whitespace-nowrap">Status Job:</span>
            <select
              value={filterStatusJob}
              onChange={(e) => setFilterStatusJob(e.target.value)}
              className="py-2 px-3 text-xs rounded-xl border border-slate-200 bg-white font-medium text-slate-700 focus:outline-hidden focus:border-blue-500"
            >
              <option value="Semua">Semua Status Job</option>
              <option value="Lolos Job">Lolos Job</option>
              <option value="Tahap Wawancara">Tahap Wawancara</option>
              <option value="Belum Ikut">Belum Ikut</option>
              <option value="Menunggu COE">Menunggu COE</option>
              <option value="Gagal / Re-interview">Gagal / Re-interview</option>
            </select>
          </div>
        </div>

        <span className="text-xs text-slate-500 whitespace-nowrap">
          {filteredStudents.length} Siswa Terfilter
        </span>
      </div>

      {/* Main Table Pencapaian JFT & JOB */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Siswa & Kelas</th>
                <th className="py-3 px-3 text-center bg-blue-50/30">Skor JFT (0-250)</th>
                <th className="py-3 px-3 text-center bg-blue-50/30">Level JFT & Warna</th>
                <th className="py-3 px-3 text-center bg-emerald-50/30">Status Job</th>
                <th className="py-3 px-3 bg-emerald-50/30">SO (Sending Organization)</th>
                <th className="py-3 px-3 bg-emerald-50/30">Jenis Pekerjaan</th>
                <th className="py-3 px-3 bg-emerald-50/30">Penempatan (Prefektur)</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Tidak ada siswa ditemukan.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((siswa) => {
                  const jft = getKategoriJFT(siswa.jft.poin);

                  return (
                    <tr key={siswa.id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Siswa & Kelas */}
                      <td className="py-3 px-4">
                        <div
                          onClick={() => onSelectStudent(siswa)}
                          className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer"
                        >
                          {siswa.nama}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2">
                          <span>{siswa.nim}</span>
                          <span className="text-blue-700 font-medium font-sans">Kelas {siswa.kelas}</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${getKelaminStyle(siswa.kelamin).badgeClass}`}>
                            {siswa.kelamin}
                          </span>
                        </div>
                      </td>

                      {/* Skor JFT */}
                      <td className="py-3 px-3 text-center font-mono bg-blue-50/15">
                        <span className={`text-sm font-bold ${jft.textColor}`}>
                          {siswa.jft.poin}
                        </span>
                        <div className="text-[10px] text-slate-400 font-sans">/ 250</div>
                      </td>

                      {/* Level JFT & Warna Sesuai Permintaan */}
                      <td className="py-3 px-3 text-center bg-blue-50/15 whitespace-nowrap">
                        <span className={`text-xs ${jft.textColor}`}>
                          {jft.level}
                        </span>
                        <div className="text-[10px] text-slate-400">
                          {siswa.jft.poin < 145 ? 'Warna Merah' : siswa.jft.poin >= 200 ? 'Warna Biru (Lolos)' : 'Warna Hitam'}
                        </div>
                      </td>

                      {/* Status Job */}
                      <td className="py-3 px-3 text-center bg-emerald-50/15 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            siswa.job.status === 'Lolos Job'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : siswa.job.status === 'Tahap Wawancara'
                              ? 'bg-blue-100 text-blue-800 border border-blue-200'
                              : siswa.job.status === 'Menunggu COE'
                              ? 'bg-purple-100 text-purple-800 border border-purple-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {siswa.job.status}
                        </span>
                      </td>

                      {/* SO (Sending Organization) */}
                      <td className="py-3 px-3 bg-emerald-50/15 whitespace-nowrap font-medium text-slate-800">
                        {siswa.job.so || '-'}
                      </td>

                      {/* Jenis Pekerjaan */}
                      <td className="py-3 px-3 bg-emerald-50/15 text-slate-800 whitespace-nowrap">
                        <span className="font-semibold text-slate-900">{siswa.job.jenisPekerjaan || '-'}</span>
                        {siswa.job.namaPerusahaan && (
                          <div className="text-[10px] text-slate-500 truncate max-w-[140px]">
                            {siswa.job.namaPerusahaan}
                          </div>
                        )}
                      </td>

                      {/* Penempatan */}
                      <td className="py-3 px-3 bg-emerald-50/15 text-slate-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Globe className="w-3 h-3 text-slate-400" />
                          {siswa.job.penempatan || '-'}
                        </span>
                      </td>

                      {/* Aksi */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {userRole === 'admin' ? (
                          <button
                            onClick={() => handleOpenEdit(siswa)}
                            className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Update Capaian</span>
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

      {/* Modal Update JFT & JOB */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-blue-50/40 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Award className="w-4 h-4 text-blue-600" />
                  Update Pencapaian JFT & JOB Siswa
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Siswa: <strong>{editingStudent.nama}</strong> ({editingStudent.nim}) · Kelas: {editingStudent.kelas}
                </p>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="text-slate-400 hover:text-slate-700 text-lg leading-none p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              {/* Seksi JFT */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-blue-600" />
                    Hasil Ujian JFT-Basic A2
                  </span>
                  <span className="text-[11px] font-mono text-blue-700 font-semibold">
                    Skala: 0 - 250 Poin
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Poin JFT (0-250) *
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="250"
                      required
                      value={jftPoin}
                      onChange={(e) => setJftPoin(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white font-mono font-bold text-base focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Tanggal Ujian
                    </span>
                    <input
                      type="date"
                      value={jftTgl}
                      onChange={(e) => setJftTgl(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Nomor Sertifikat / Registrasi JFT
                  </span>
                  <input
                    type="text"
                    value={jftReg}
                    onChange={(e) => setJftReg(e.target.value)}
                    placeholder="Contoh: JFT-2026-ID-0982"
                    className="w-full p-2 rounded-lg border border-slate-200 bg-white font-mono focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Seksi JOB */}
              <div className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-3">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-emerald-600" />
                  Data JOB & Penyaluran Kerja ke Jepang
                </span>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Status JOB *
                    </span>
                    <select
                      value={jobStatus}
                      onChange={(e) => setJobStatus(e.target.value as StatusJob)}
                      className="w-full p-2 rounded-lg border border-slate-200 bg-white font-semibold focus:outline-hidden focus:border-emerald-500"
                    >
                      <option value="Belum Ikut">Belum Ikut</option>
                      <option value="Tahap Wawancara">Tahap Wawancara</option>
                      <option value="Lolos Job">Lolos Job</option>
                      <option value="Menunggu COE">Menunggu COE</option>
                      <option value="Gagal / Re-interview">Gagal / Re-interview</option>
                    </select>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Lembaga SO (Sending Organization) *
                    </span>
                    <input
                      type="text"
                      required
                      value={jobSO}
                      onChange={(e) => setJobSO(e.target.value)}
                      placeholder="Contoh: PT. Minori / PT. OS Selnajaya"
                      className="w-full p-2 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Jenis Pekerjaan *
                    </span>
                    <input
                      type="text"
                      required
                      value={jobPekerjaan}
                      onChange={(e) => setJobPekerjaan(e.target.value)}
                      placeholder="Contoh: Kaigo / Caregiver, Otomotif, Pengolahan Makanan"
                      className="w-full p-2 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Penempatan (Prefektur) *
                    </span>
                    <input
                      type="text"
                      required
                      value={jobPenempatan}
                      onChange={(e) => setJobPenempatan(e.target.value)}
                      placeholder="Contoh: Tokyo, Aichi, Osaka, Kanagawa"
                      className="w-full p-2 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Nama Perusahaan / Kumiai Jepang (Opsional)
                  </span>
                  <input
                    type="text"
                    value={jobPerusahaan}
                    onChange={(e) => setJobPerusahaan(e.target.value)}
                    placeholder="Contoh: Toyota Tsusho Corp / Shinyukai Medical"
                    className="w-full p-2 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs"
                >
                  Simpan Capaian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
