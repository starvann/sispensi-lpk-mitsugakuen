import React from 'react';
import { SiswaLPK } from '../types/student';
import { X, ExternalLink, User, Phone, BookOpen, Award, Briefcase } from 'lucide-react';
import { getKategoriJFT, getStatusKelulusan, hitungRataRataUjian } from '../utils/gradeHelpers';

interface StudentDrilldownModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  students: SiswaLPK[];
  onSelectStudent: (student: SiswaLPK) => void;
}

export const StudentDrilldownModal: React.FC<StudentDrilldownModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  students,
  onSelectStudent,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div>
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-bold text-slate-900">{title}</h3>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
                {students.length} Siswa
              </span>
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
            title="Tutup Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto p-6 space-y-3">
          {students.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <User className="w-12 h-12 mx-auto text-slate-300 mb-3" />
              <p className="text-sm font-medium">Tidak ada data siswa untuk kategori ini.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {students.map((siswa) => {
                const avgUjian = hitungRataRataUjian(siswa.ujianMingguan);
                const kelulusan = getStatusKelulusan(avgUjian);
                const jft = getKategoriJFT(siswa.jft.poin);

                return (
                  <div
                    key={siswa.id}
                    className="p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all bg-white flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-sm shrink-0 border border-slate-200">
                            {siswa.nama.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <h4 className="font-semibold text-slate-900 text-sm">{siswa.nama}</h4>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono text-slate-600">{siswa.nim}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-blue-700">{siswa.kelas}</span>
                              <span aria-hidden="true">·</span>
                              <span className={`text-[11px] font-bold ${siswa.kelamin === 'Laki-laki' ? 'text-blue-600' : 'text-rose-600'}`}>
                                {siswa.kelamin}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                          siswa.status === 'Lolos Job' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          siswa.status === 'Aktif' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                          siswa.status === 'Non Aktif' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                          'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}>
                          {siswa.status}
                        </span>
                      </div>

                      {/* Detail Metrics */}
                      <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>Rata2 Ujian:</span>
                          <span className={`font-mono font-semibold ${kelulusan.textColor}`}>
                            {avgUjian !== null ? avgUjian : '-'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-slate-600">
                          <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>JFT:</span>
                          <span className={`font-mono ${jft.textColor}`}>
                            {siswa.jft.poin} ({jft.level})
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-slate-600 col-span-2">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>Job / SO:</span>
                          <span className="text-slate-800 font-medium truncate">
                            {siswa.job.jenisPekerjaan} ({siswa.job.so})
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-slate-500 col-span-2">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>WA: {siswa.nomorTelepon}</span>
                          <span className="mx-1">·</span>
                          <span>{siswa.sekolahAsal}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2 flex items-center justify-end">
                      <button
                        onClick={() => {
                          onSelectStudent(siswa);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        Buka Detail / Rapor
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>Klik salah satu kartu siswa untuk langsung membuka rapor lengkap.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 font-medium text-slate-700 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
