import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  UserPlus,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { SiswaLPK } from '../types/student';
import {
  ImportMode,
  ImportPlan,
  ParseResult,
  buatRencanaImpor,
  parseSheetMatrix,
  SheetMatrix,
} from '../utils/siswaSheet';
import { downloadTemplateXLSX } from '../utils/storage';

interface ImportSiswaModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingStudents: SiswaLPK[];
  /** Dipanggil saat admin menekan "Impor". Menerima siswa baru & siswa yang diperbarui. */
  onApply: (tambah: SiswaLPK[], perbarui: SiswaLPK[]) => void;
}

type Step = 'pilih' | 'preview' | 'selesai';

export const ImportSiswaModal: React.FC<ImportSiswaModalProps> = ({
  isOpen,
  onClose,
  existingStudents,
  onApply,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('pilih');
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fatal, setFatal] = useState('');
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [mode, setMode] = useState<ImportMode>('tambah-dan-perbarui');
  const [hasil, setHasil] = useState<{ tambah: number; perbarui: number } | null>(null);

  if (!isOpen) return null;

  const reset = () => {
    setStep('pilih');
    setLoading(false);
    setFileName('');
    setFatal('');
    setParsed(null);
    setMode('tambah-dan-perbarui');
    setHasil(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const plan: ImportPlan | null = parsed ? buatRencanaImpor(existingStudents, parsed.records, mode) : null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFatal('');
    setLoading(true);
    setFileName(file.name);
    try {
      if (!/\.xlsx$/i.test(file.name)) {
        throw new Error('Format file harus .xlsx (Excel). Simpan file Anda sebagai "Excel Workbook (.xlsx)".');
      }
      const { readSheet } = await import('read-excel-file/browser');
      const matrix = (await readSheet(file)) as SheetMatrix;
      const result = parseSheetMatrix(matrix);
      const errorUmum = result.issues.find((i) => i.level === 'error' && i.row <= result.barisHeader);
      if (result.records.length === 0 && errorUmum) throw new Error(errorUmum.message);
      if (result.records.length === 0) throw new Error('Tidak ada baris siswa yang valid pada file ini.');
      setParsed(result);
      setStep('preview');
    } catch (err) {
      setFatal(err instanceof Error ? err.message : 'File tidak bisa dibaca.');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!plan) return;
    onApply(plan.tambah, plan.perbarui.map((u) => u.after));
    setHasil({ tambah: plan.tambah.length, perbarui: plan.perbarui.length });
    setStep('selesai');
  };

  const errors = parsed?.issues.filter((i) => i.level === 'error') ?? [];
  const warnings = parsed?.issues.filter((i) => i.level === 'warning') ?? [];
  const adaPerubahan = !!plan && plan.tambah.length + plan.perbarui.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Impor Data Siswa dari Excel
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tambah siswa baru atau perbarui data siswa yang sudah ada dengan satu file .xlsx
            </p>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {step === 'pilih' && (
            <>
              <label
                className="block border-2 border-dashed border-slate-300 hover:border-blue-400 hover:bg-blue-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFile(e.dataTransfer.files?.[0]);
                }}
              >
                {loading ? (
                  <Loader2 className="w-8 h-8 mx-auto text-blue-600 animate-spin" />
                ) : (
                  <Upload className="w-8 h-8 mx-auto text-slate-400" />
                )}
                <div className="mt-2 font-bold text-slate-800 text-sm">
                  {loading ? `Membaca ${fileName}...` : 'Klik untuk memilih file, atau seret file ke sini'}
                </div>
                <div className="text-slate-500 mt-1">Format .xlsx · kolom sama dengan spreadsheet Data Siswa</div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </label>

              {fatal && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{fatal}</span>
                </div>
              )}

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-slate-600">
                <div className="font-bold text-slate-800">Cara kerja</div>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    Siswa dikenali lewat <strong>NIS</strong>. NIS yang belum ada akan <strong>ditambahkan</strong>, NIS
                    yang sudah ada akan <strong>diperbarui</strong>.
                  </li>
                  <li>Sel yang dikosongkan di Excel tidak menghapus data yang sudah tersimpan.</li>
                  <li>Nilai ujian, presensi, pelanggaran, dan tes lari siswa tidak tersentuh oleh impor ini.</li>
                  <li>Anda akan melihat ringkasan dulu sebelum data benar-benar disimpan.</li>
                </ul>
                <button
                  type="button"
                  onClick={() => downloadTemplateXLSX()}
                  className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  Unduh template Excel
                </button>
              </div>
            </>
          )}

          {step === 'preview' && parsed && plan && (
            <>
              <div className="flex items-center gap-2 text-slate-600">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span className="font-semibold text-slate-800">{fileName}</span>
                <span>· {parsed.totalBaris} baris siswa terbaca</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-2xl font-extrabold font-mono text-emerald-700">{plan.tambah.length}</div>
                  <div className="text-emerald-800 font-semibold">Siswa baru</div>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <div className="text-2xl font-extrabold font-mono text-blue-700">{plan.perbarui.length}</div>
                  <div className="text-blue-800 font-semibold">Diperbarui</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-2xl font-extrabold font-mono text-slate-700">
                    {plan.tanpaPerubahan + plan.dilewati}
                  </div>
                  <div className="text-slate-600 font-semibold">Tidak berubah</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                  <div className="text-2xl font-extrabold font-mono text-rose-700">{errors.length}</div>
                  <div className="text-rose-800 font-semibold">Dilewati (error)</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-bold text-slate-800">Jika NIS sudah ada di aplikasi:</div>
                <label className="flex items-start gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === 'tambah-dan-perbarui'}
                    onChange={() => setMode('tambah-dan-perbarui')}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-semibold text-slate-800 flex items-center gap-1">
                      <RefreshCw className="w-3 h-3" /> Perbarui datanya
                    </span>
                    <span className="text-slate-500">Hanya kolom yang terisi di Excel yang mengubah data lama.</span>
                  </span>
                </label>
                <label className="flex items-start gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === 'hanya-tambah'}
                    onChange={() => setMode('hanya-tambah')}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-semibold text-slate-800 flex items-center gap-1">
                      <UserPlus className="w-3 h-3" /> Biarkan apa adanya
                    </span>
                    <span className="text-slate-500">Hanya menambahkan siswa dengan NIS yang belum ada.</span>
                  </span>
                </label>
              </div>

              {plan.tambah.length > 0 && (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-3 py-2 bg-slate-50 font-bold text-slate-700 border-b border-slate-200">
                    Siswa yang akan ditambahkan
                  </div>
                  <ul className="divide-y divide-slate-100 max-h-32 overflow-y-auto">
                    {plan.tambah.slice(0, 50).map((s) => (
                      <li key={s.nim} className="px-3 py-1.5 flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">{s.nama}</span>
                        <span className="font-mono text-slate-500">
                          {s.nim} · {s.kelas}
                        </span>
                      </li>
                    ))}
                    {plan.tambah.length > 50 && (
                      <li className="px-3 py-1.5 text-slate-500">…dan {plan.tambah.length - 50} siswa lainnya</li>
                    )}
                  </ul>
                </div>
              )}

              {(errors.length > 0 || warnings.length > 0) && (
                <div className="rounded-xl border border-amber-200 overflow-hidden">
                  <div className="px-3 py-2 bg-amber-50 font-bold text-amber-900 border-b border-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Catatan pada file ({errors.length} error, {warnings.length} peringatan)
                  </div>
                  <ul className="divide-y divide-amber-100 max-h-40 overflow-y-auto">
                    {[...errors, ...warnings].slice(0, 100).map((i, idx) => (
                      <li key={idx} className="px-3 py-1.5 flex gap-2">
                        <span
                          className={`shrink-0 font-bold ${i.level === 'error' ? 'text-rose-700' : 'text-amber-700'}`}
                        >
                          Baris {i.row}
                        </span>
                        <span className="text-slate-700">
                          {i.nama && <strong>{i.nama}: </strong>}
                          {i.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {parsed.kolomTidakDikenali.length > 0 && (
                <div className="text-slate-500">
                  Kolom yang tidak dikenali dan diabaikan: {parsed.kolomTidakDikenali.join(', ')}
                </div>
              )}
            </>
          )}

          {step === 'selesai' && hasil && (
            <div className="py-6 text-center space-y-2">
              <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" />
              <div className="text-base font-extrabold text-slate-900">Impor selesai</div>
              <div className="text-slate-600">
                {hasil.tambah} siswa ditambahkan · {hasil.perbarui} siswa diperbarui
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            {step === 'preview' && (
              <>
                <button
                  onClick={reset}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Pilih file lain
                </button>
                <button
                  onClick={handleApply}
                  disabled={!adaPerubahan}
                  className="px-6 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors shadow-xs"
                >
                  {adaPerubahan
                    ? `Impor ${plan!.tambah.length + plan!.perbarui.length} siswa`
                    : 'Tidak ada perubahan'}
                </button>
              </>
            )}
            {step === 'pilih' && (
              <button
                onClick={handleClose}
                className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Batal
              </button>
            )}
            {step === 'selesai' && (
              <button
                onClick={handleClose}
                className="px-6 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors"
              >
                Selesai
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
