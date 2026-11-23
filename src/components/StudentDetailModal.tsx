import React from 'react';
import { SiswaLPK } from '../types/student';
import {
  X,
  Printer,
  User,
  Phone,
  MapPin,
  Calendar,
  GraduationCap,
  ShieldAlert,
  Award,
  Briefcase,
  HeartPulse,
  BookOpen,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  formatTanggalIndo,
  getKategoriJFT,
  getKategoriNilai,
  getKelaminStyle,
  getStatusDisiplin,
  getStatusKelulusan,
  getStyleUjianKompetensi,
  hitungPersentaseKehadiran,
  hitungRataRataUjian,
  hitungTotalPoinPelanggaran,
} from '../utils/gradeHelpers';

import { UserRole } from '../types/auth';

interface StudentDetailModalProps {
  student: SiswaLPK | null;
  userRole?: UserRole;
  appName?: string;
  logoUrl?: string;
  onClose: () => void;
  onEdit: (student: SiswaLPK) => void;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({
  student,
  userRole = 'admin',
  appName = 'SISPENSI LPK MITSUGAKUEN',
  logoUrl = '/src/assets/images/logo_lpk_redwhite_1793519485640.jpg',
  onClose,
  onEdit,
}) => {
  if (!student) return null;

  const avgUjian = hitungRataRataUjian(student.ujianMingguan);
  const statusUjian = getStatusKelulusan(avgUjian);
  const gradeCat = getKategoriNilai(avgUjian);
  const styleKomp = getStyleUjianKompetensi(student.ujianKompetensi.nilai);
  const jft = getKategoriJFT(student.jft.poin);
  const totalPoinDisiplin = hitungTotalPoinPelanggaran(student);
  const statusDis = getStatusDisiplin(totalPoinDisiplin);
  const pctKehadiran = hitungPersentaseKehadiran(student.presensi.hadir, student.presensi.totalHari);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 no-print">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-base">
              {student.nama.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{student.nama}</h2>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-medium text-slate-700">{student.nim}</span>
                <span>·</span>
                <span className="font-semibold text-blue-700">Kelas {student.kelas}</span>
                <span>·</span>
                <span className={`font-semibold ${
                  student.status === 'Lolos Job' ? 'text-emerald-700' :
                  student.status === 'Aktif' ? 'text-blue-700' : 'text-slate-600'
                }`}>{student.status}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5 text-blue-600" />
              <span>Cetak Rapor LPK</span>
            </button>
            {userRole === 'admin' && (
              <button
                onClick={() => {
                  onClose();
                  onEdit(student);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-2xs"
              >
                Edit Data
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Official Document Sheet */}
        <div className="overflow-y-auto p-6 space-y-6 printable-document">
          {/* Header Surat / Kop LPK saat cetak */}
          <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between gap-4">
            <div className="flex-1">
              <div className="text-xs uppercase tracking-widest font-extrabold text-blue-900">
                {appName}
              </div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                KARTU PENILAIAN & EVALUASI SISWA LPK
              </h1>
              <p className="text-xs text-slate-600 font-medium">
                LPK Mitsu Gakuen Banyuputih · Standar Pemagangan & Tokutei Ginou (SSW) Jepang
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-xs text-slate-400 block">Status Siswa:</span>
              <span className="text-sm font-bold font-mono px-3 py-1 rounded-md bg-slate-100 text-slate-900 inline-block border border-slate-200">
                {student.status.toUpperCase()}
              </span>
            </div>
          </div>

          {/* 1. Identitas Lengkap Siswa */}
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5 mb-3 text-blue-800">
              <User className="w-3.5 h-3.5" />
              1. Identitas Lengkap Siswa
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-2.5 gap-x-4 text-xs">
              <div>
                <span className="text-slate-500 block">Nomor Induk Siswa (NIM):</span>
                <span className="font-mono font-bold text-slate-900">{student.nim}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Nama Lengkap:</span>
                <span className="font-bold text-slate-900">{student.nama}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Jenis Kelamin:</span>
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs ${getKelaminStyle(student.kelamin).badgeClass}`}>
                  {student.kelamin}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Tempat, Tanggal Lahir:</span>
                <span className="font-medium text-slate-800">{student.ttl}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Kelas Angkatan:</span>
                <span className="font-bold text-blue-700">Kelas {student.kelas}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Sekolah Asal:</span>
                <span className="font-medium text-slate-800">{student.sekolahAsal}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Nomor Telepon / WhatsApp:</span>
                <span className="font-mono font-medium text-slate-800">{student.nomorTelepon}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Tanggal Terdaftar:</span>
                <span className="font-medium text-slate-800">{formatTanggalIndo(student.tanggalDaftar)}</span>
              </div>
              <div className="sm:col-span-2 md:col-span-1">
                <span className="text-slate-500 block">Alamat Domisili:</span>
                <span className="text-slate-800 font-medium">{student.alamat}</span>
              </div>
            </div>
          </div>

          {/* 2. Nilai Ujian Mingguan (4 Kali) & Uji Kompetensi 6 Bulan */}
          <div className="p-4 rounded-xl bg-white border border-slate-200">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5 mb-3 text-blue-800">
              <BookOpen className="w-3.5 h-3.5" />
              2. Penilaian Akademik (Ujian Mingguan 1 Bulan & Kompetensi 6 Bulan)
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-center mb-4">
              <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <span className="text-[11px] font-sans text-slate-500 block mb-1">Ujian Minggu 1</span>
                <span className={`text-base font-bold ${
                  student.ujianMingguan.minggu1 !== null && student.ujianMingguan.minggu1 < 75 ? 'text-rose-600' : 'text-blue-600'
                }`}>
                  {student.ujianMingguan.minggu1 ?? '-'}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <span className="text-[11px] font-sans text-slate-500 block mb-1">Ujian Minggu 2</span>
                <span className={`text-base font-bold ${
                  student.ujianMingguan.minggu2 !== null && student.ujianMingguan.minggu2 < 75 ? 'text-rose-600' : 'text-blue-600'
                }`}>
                  {student.ujianMingguan.minggu2 ?? '-'}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <span className="text-[11px] font-sans text-slate-500 block mb-1">Ujian Minggu 3</span>
                <span className={`text-base font-bold ${
                  student.ujianMingguan.minggu3 !== null && student.ujianMingguan.minggu3 < 75 ? 'text-rose-600' : 'text-blue-600'
                }`}>
                  {student.ujianMingguan.minggu3 ?? '-'}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <span className="text-[11px] font-sans text-slate-500 block mb-1">Ujian Minggu 4</span>
                <span className={`text-base font-bold ${
                  student.ujianMingguan.minggu4 !== null && student.ujianMingguan.minggu4 < 75 ? 'text-rose-600' : 'text-blue-600'
                }`}>
                  {student.ujianMingguan.minggu4 ?? '-'}
                </span>
              </div>
            </div>

            {/* Rekap Nilai Bulanan & Kompetensi */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-blue-50/40 border border-blue-100 text-xs">
              <div>
                <span className="text-slate-600 block">Rata-rata Ujian Bulanan:</span>
                <span className={`text-base font-mono font-bold ${statusUjian.textColor}`}>
                  {avgUjian ?? '-'}
                </span>
                <span className="ml-2 font-semibold">({statusUjian.status})</span>
              </div>

              <div>
                <span className="text-slate-600 block">Kategori Nilai:</span>
                <span className={`font-bold ${gradeCat.colorClass}`}>
                  Grade {gradeCat.grade} — {gradeCat.label}
                </span>
              </div>

              <div>
                <span className="text-slate-600 block">Uji Kompetensi (Per 6 Bulan):</span>
                <span className={`font-mono font-bold text-sm ${styleKomp.textColor}`}>
                  {student.ujianKompetensi.nilai !== null ? `${student.ujianKompetensi.nilai} (${styleKomp.status})` : 'Belum Diuji'}
                </span>
                {student.ujianKompetensi.keterangan && (
                  <p className="text-[11px] text-slate-500 mt-0.5">{student.ujianKompetensi.keterangan}</p>
                )}
              </div>
            </div>
          </div>

          {/* 3. Kedisiplinan & Presensi Bulanan */}
          <div className="p-4 rounded-xl bg-white border border-slate-200">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5 mb-3 text-rose-800">
              <ShieldAlert className="w-3.5 h-3.5" />
              3. Kedisiplinan & Presensi Siswa (1 Bulan)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mb-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                <div className="font-semibold text-slate-700">Rekap Presensi ({student.presensi.bulan}):</div>
                <div className="flex items-center gap-3 font-mono">
                  <span>Hadir: <strong>{student.presensi.hadir}</strong></span>
                  <span>Sakit: <strong>{student.presensi.sakit}</strong></span>
                  <span>Izin: <strong>{student.presensi.izin}</strong></span>
                  <span>Alpa: <strong className="text-rose-600">{student.presensi.alpa}</strong></span>
                </div>
                <div className="text-slate-500 text-[11px]">
                  Tingkat Kehadiran: <strong className="text-emerald-700">{pctKehadiran}%</strong> dari {student.presensi.totalHari} Hari
                </div>
              </div>

              <div className="p-3 rounded-lg bg-rose-50/30 border border-rose-100 space-y-1">
                <div className="font-semibold text-slate-700">Status Kedisiplinan:</div>
                <div className="text-sm font-bold text-rose-700 font-mono">
                  Total Poin Pelanggaran: {totalPoinDisiplin} Poin
                </div>
                <div className="text-xs font-semibold text-slate-700">
                  Tingkat: <span className={statusDis.textColor}>{statusDis.status}</span>
                </div>
              </div>
            </div>

            {/* Riwayat Pelanggaran & Tindakan */}
            {student.pelanggaran.length > 0 ? (
              <div className="space-y-2 mt-2">
                <div className="text-xs font-semibold text-slate-700">Rincian Tindakan & Sanksi:</div>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-2">Tanggal</th>
                        <th className="p-2">Jenis Pelanggaran</th>
                        <th className="p-2 text-center">Poin</th>
                        <th className="p-2">Tindakan / Sanksi</th>
                        <th className="p-2">Jangka Waktu</th>
                        <th className="p-2">Bukti</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {student.pelanggaran.map((p) => (
                        <tr key={p.id}>
                          <td className="p-2 font-mono whitespace-nowrap">{formatTanggalIndo(p.tanggal)}</td>
                          <td className="p-2 font-medium text-rose-700">{p.jenisPelanggaran}</td>
                          <td className="p-2 font-mono font-bold text-center text-rose-600">+{p.poin}</td>
                          <td className="p-2">{p.tindakan}</td>
                          <td className="p-2 whitespace-nowrap">{p.jangkaWaktu}</td>
                          <td className="p-2 text-slate-500 text-[11px]">
                            {p.keteranganBukti || (p.buktiUrl ? 'Ada Bukti Foto' : '-')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Siswa sangat tertib dan belum memiliki catatan pelanggaran.
              </p>
            )}
          </div>

          {/* 4. Penilaian Fisik Lari (4 Kali Sebulan) */}
          <div className="p-4 rounded-xl bg-white border border-slate-200">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5 mb-3 text-emerald-800">
              <HeartPulse className="w-3.5 h-3.5" />
              4. Penilaian Fisik Lari (4 Kali dalam 1 Bulan)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              {[1, 2, 3, 4].map((m) => {
                const s = student.fisikLari.find((f) => f.minggu === m);
                return (
                  <div key={m} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-center">
                    <span className="font-sans text-slate-500 font-bold block mb-1">Minggu ke-{m}</span>
                    {s && s.jarakKm > 0 ? (
                      <>
                        <div className="text-slate-900 font-semibold">{s.jarakKm} km / {s.waktuMenit} mnt</div>
                        <div className="text-emerald-700 font-bold text-sm mt-0.5">{s.kecepatanKmh} km/j</div>
                        {s.catatan && <div className="text-[10px] font-sans text-slate-400 mt-1 truncate">{s.catatan}</div>}
                      </>
                    ) : (
                      <span className="text-slate-400 font-sans">Belum ada tes</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5. Pencapaian JFT & JOB Jepang */}
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5 mb-3 text-blue-900">
              <Award className="w-3.5 h-3.5 text-blue-600" />
              5. Pencapaian Bahasa (JFT-Basic A2) & Penyaluran Kerja (JOB)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-800">Ujian Kemampuan JFT-Basic A2:</div>
                <div className="text-base font-mono font-bold flex items-center gap-2">
                  <span>Skor:</span>
                  <span className={jft.textColor}>{student.jft.poin} Poin</span>
                  <span className={`text-xs px-2 py-0.5 rounded-md font-sans ${jft.badgeClass}`}>
                    ({jft.level})
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Keterangan: {jft.keterangan}
                </div>
                {student.jft.nomorRegistrasi && (
                  <div className="text-[11px] font-mono text-slate-600">
                    No. Registrasi: {student.jft.nomorRegistrasi}
                  </div>
                )}
              </div>

              <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-800">Status & Detail Pekerjaan (JOB):</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Status:</span>
                  <span className="font-bold text-slate-900">{student.job.status}</span>
                </div>
                <div className="text-slate-700">
                  <strong>SO (Lembaga Pengirim):</strong> {student.job.so || '-'}
                </div>
                <div className="text-slate-700">
                  <strong>Jenis Pekerjaan:</strong> {student.job.jenisPekerjaan || '-'}
                </div>
                <div className="text-slate-700">
                  <strong>Penempatan:</strong> {student.job.penempatan || '-'}
                </div>
                {student.job.namaPerusahaan && (
                  <div className="text-[11px] text-slate-500">
                    Perusahaan Penerima: {student.job.namaPerusahaan}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Kolom Pengesahan Tanda Tangan Cetak (Resmi: Sensei Pengampu, Bidang Kurikulum, Direktur LPK) */}
          <div className="pt-6 border-t-2 border-slate-300">
            <div className="text-right text-xs text-slate-600 mb-4 font-medium">
              Banyuputih, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
            <div className="grid grid-cols-3 gap-6 text-center text-xs text-slate-800">
              {/* 1. Sensei Pengampu */}
              <div className="flex flex-col justify-between">
                <div>
                  <p className="font-semibold text-slate-700">Sensei Pengampu,</p>
                  <p className="text-[11px] text-slate-500">Instruktur Pembimbing Kelas</p>
                </div>
                <div className="mt-16">
                  <p className="font-bold underline tracking-wide">( ............................................ )</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Sensei Pengampu</p>
                </div>
              </div>

              {/* 2. Bidang Kurikulum */}
              <div className="flex flex-col justify-between">
                <div>
                  <p className="font-semibold text-slate-700">Bidang Kurikulum,</p>
                  <p className="text-[11px] text-slate-500">Koordinator Kurikulum & Evaluasi</p>
                </div>
                <div className="mt-16">
                  <p className="font-bold underline tracking-wide">( ............................................ )</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Bidang Kurikulum</p>
                </div>
              </div>

              {/* 3. Direktur LPK */}
              <div className="flex flex-col justify-between">
                <div>
                  <p className="font-semibold text-slate-700">Mengetahui,</p>
                  <p className="font-bold text-slate-900">Direktur LPK,</p>
                </div>
                <div className="mt-16">
                  <p className="font-bold underline tracking-wide">( ............................................ )</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Pimpinan Lembaga</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer (No Print) */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between no-print text-xs text-slate-500">
          <span>Format siap cetak resmi A4 kartu penilaian siswa LPK.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 font-medium text-slate-700 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
