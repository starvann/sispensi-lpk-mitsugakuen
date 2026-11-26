import React, { useEffect, useMemo, useState } from 'react';
import { DokumenSiswa, JenisKelamin, SiswaLPK, StatusKeberadaan, StatusSiswa } from '../types/student';
import { User, X, AlertCircle } from 'lucide-react';
import {
  DOKUMEN_FIELDS,
  buatNis,
  buatSiswaKosong,
  kelasDariTanggal,
  normalisasiTelepon,
  statusSiswaDari,
  uraiNis,
} from '../utils/siswaSheet';

interface StudentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (student: SiswaLPK) => void | Promise<void>;
  studentToEdit?: SiswaLPK | null;
  /** Seluruh siswa: dipakai untuk saran No Urut berikutnya, daftar kelas/job, dan cek NIS ganda. */
  allStudents?: SiswaLPK[];
}

const KEBERADAAN: StatusKeberadaan[] = ['Masih di Indonesia', 'Masih di Jepang', 'Sudah di Indonesia'];

const pad3 = (n: number) => String(n).padStart(3, '0');

const inputCls =
  'w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 bg-white';
const labelCls = 'block font-bold text-slate-800 mb-1';

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  studentToEdit,
  allStudents = [],
}) => {
  const [nim, setNim] = useState('');
  const [nama, setNama] = useState('');
  const [kelamin, setKelamin] = useState<JenisKelamin>('Laki-laki');
  const [kelas, setKelas] = useState('');
  const [status, setStatus] = useState<StatusSiswa>('Aktif');
  const [statusKeberadaan, setStatusKeberadaan] = useState<StatusKeberadaan>('Masih di Indonesia');
  const [alamat, setAlamat] = useState('');
  const [ttl, setTtl] = useState('');
  const [sekolahAsal, setSekolahAsal] = useState('');
  const [nomorTelepon, setNomorTelepon] = useState('');
  const [tanggalDaftar, setTanggalDaftar] = useState('');
  const [tanggalLulusJob, setTanggalLulusJob] = useState('');
  const [jenisPekerjaan, setJenisPekerjaan] = useState('');
  const [kodeLpk, setKodeLpk] = useState('MGB');
  const [angkatan, setAngkatan] = useState('');
  const [noUrut, setNoUrut] = useState('');
  const [dokumen, setDokumen] = useState<DokumenSiswa>({});
  const [catatan, setCatatan] = useState('');
  const [kelasManual, setKelasManual] = useState(false);
  const [statusManual, setStatusManual] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const kelasOptions = useMemo(
    () => Array.from(new Set(allStudents.map((s) => s.kelas).filter(Boolean))),
    [allStudents]
  );
  const jobOptions = useMemo(
    () => Array.from(new Set(allStudents.map((s) => s.job?.jenisPekerjaan).filter(Boolean) as string[])).sort(),
    [allStudents]
  );

  useEffect(() => {
    if (!isOpen) return;
    setSaveError('');
    setSaving(false);
    if (studentToEdit) {
      const parsed = uraiNis(studentToEdit.nim);
      setNim(studentToEdit.nim);
      setNama(studentToEdit.nama);
      setKelamin(studentToEdit.kelamin);
      setKelas(studentToEdit.kelas);
      setStatus(studentToEdit.status);
      setStatusKeberadaan(
        studentToEdit.statusKeberadaan || (studentToEdit.status === 'Aktif' ? 'Masih di Indonesia' : 'Masih di Jepang')
      );
      setAlamat(studentToEdit.alamat || '');
      setTtl(studentToEdit.ttl || '');
      setSekolahAsal(studentToEdit.sekolahAsal === '-' ? '' : studentToEdit.sekolahAsal || '');
      setNomorTelepon(studentToEdit.nomorTelepon || '');
      setTanggalDaftar(studentToEdit.tanggalDaftar || '');
      setTanggalLulusJob(studentToEdit.tanggalLulusJob || '');
      setJenisPekerjaan(studentToEdit.job?.jenisPekerjaan || '');
      setKodeLpk(studentToEdit.kodeLpk || parsed?.kode || '');
      setAngkatan(studentToEdit.angkatan || parsed?.angkatan || '');
      setNoUrut(studentToEdit.noUrut || parsed?.noUrut || '');
      setDokumen({ ...(studentToEdit.dokumen || {}) });
      setCatatan(studentToEdit.catatan || '');
      setKelasManual(studentToEdit.kelas !== kelasDariTanggal(studentToEdit.tanggalDaftar));
      setStatusManual(true);
    } else {
      // Siswa baru: No Urut = nomor terbesar yang ada + 1, NIS dibentuk otomatis seperti di spreadsheet
      const maxUrut = allStudents.reduce((m, s) => {
        const n = parseInt(s.noUrut || '', 10);
        return Number.isFinite(n) && n > m ? n : m;
      }, 0);
      const kode = allStudents.find((s) => s.kodeLpk)?.kodeLpk || 'MGB';
      const tahun = String(new Date().getFullYear());
      const hari = new Date().toISOString().slice(0, 10);
      const urut = pad3(maxUrut + 1);
      setNim(buatNis(kode, tahun, urut));
      setNama('');
      setKelamin('Laki-laki');
      setKelas(kelasDariTanggal(hari));
      setStatus('Aktif');
      setStatusKeberadaan('Masih di Indonesia');
      setAlamat('');
      setTtl('');
      setSekolahAsal('');
      setNomorTelepon('');
      setTanggalDaftar(hari);
      setTanggalLulusJob('');
      setJenisPekerjaan('');
      setKodeLpk(kode);
      setAngkatan(tahun);
      setNoUrut(urut);
      setDokumen({});
      setCatatan('');
      setKelasManual(false);
      setStatusManual(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentToEdit, isOpen]);

  if (!isOpen) return null;

  const nimBentrok = allStudents.some(
    (s) => s.nim.trim().toUpperCase() === nim.trim().toUpperCase() && s.id !== studentToEdit?.id
  );

  // --- handler yang saling terkait ---
  const ubahBagianNis = (k: string, a: string, u: string) => {
    if (k && a && u) setNim(buatNis(k.toUpperCase(), a, u));
  };

  const ubahTanggalMasuk = (v: string) => {
    setTanggalDaftar(v);
    if (!kelasManual && v) setKelas(kelasDariTanggal(v));
  };

  const ubahKeberadaan = (v: StatusKeberadaan, lulus = tanggalLulusJob) => {
    setStatusKeberadaan(v);
    if (!statusManual) setStatus(statusSiswaDari(v, lulus || undefined));
  };

  const ubahTanggalLulus = (v: string) => {
    setTanggalLulusJob(v);
    if (!statusManual) setStatus(statusSiswaDari(statusKeberadaan, v || undefined));
  };

  const ubahDokumen = (key: keyof DokumenSiswa, v: string) => setDokumen((d) => ({ ...d, [key]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim() || !nim.trim() || !kelas.trim() || nimBentrok || saving) return;
    setSaving(true);
    setSaveError('');

    const nimBersih = nim.trim().toUpperCase();
    const parsed = uraiNis(nimBersih);
    const dokBersih: DokumenSiswa = {};
    (Object.keys(dokumen) as (keyof DokumenSiswa)[]).forEach((k) => {
      const v = (dokumen[k] || '').trim();
      if (v) dokBersih[k] = v;
    });
    const tel = normalisasiTelepon(nomorTelepon).value;

    const base = studentToEdit ?? buatSiswaKosong(nimBersih, nama.trim(), kelamin);
    const saved: SiswaLPK = {
      ...base,
      nim: nimBersih,
      nama: nama.trim(),
      kelamin,
      kelas: kelas.trim(),
      status,
      statusKeberadaan,
      alamat: alamat.trim(),
      ttl: ttl.trim(),
      sekolahAsal: sekolahAsal.trim() || '-',
      nomorTelepon: tel,
      tanggalDaftar,
      tanggalLulusJob: tanggalLulusJob || undefined,
      kodeLpk: kodeLpk.trim().toUpperCase() || parsed?.kode,
      angkatan: angkatan.trim() || parsed?.angkatan,
      noUrut: noUrut.trim() || parsed?.noUrut,
      dokumen: dokBersih,
      catatan: catatan.trim() || undefined,
      job: {
        ...base.job,
        jenisPekerjaan: jenisPekerjaan.trim(),
        status: tanggalLulusJob && base.job.status === 'Belum Ikut' ? 'Lolos Job' : base.job.status,
      },
    };
    try {
      await onSave(saved);
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Gagal menyimpan data siswa ke database.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <User className="w-4 h-4 text-blue-600" />
              {studentToEdit ? 'Edit Data Siswa LPK' : 'Tambah Siswa Baru LPK'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Semua kolom sama dengan spreadsheet Data Siswa. Untuk menambah banyak siswa sekaligus, gunakan “Impor
              Excel”.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs max-h-[78vh] overflow-y-auto">
          {/* 1. Identitas */}
          <section className="space-y-3">
            <h4 className="font-extrabold text-slate-900 text-[13px] border-b border-slate-100 pb-1">1. Identitas</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: MUHAMMAD ILHAM"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Jenis Kelamin *</label>
                <select
                  value={kelamin}
                  onChange={(e) => setKelamin(e.target.value as JenisKelamin)}
                  className={inputCls}
                >
                  <option value="Laki-laki">Laki-laki (Biru)</option>
                  <option value="Perempuan">Perempuan (Merah)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Tempat, Tanggal Lahir</label>
                <input
                  type="text"
                  value={ttl}
                  onChange={(e) => setTtl(e.target.value)}
                  placeholder="Contoh: BATANG, 12 MEI 2004"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>No Telpon / WhatsApp</label>
                <input
                  type="tel"
                  value={nomorTelepon}
                  onChange={(e) => setNomorTelepon(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Alamat</label>
              <textarea
                rows={2}
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Contoh: DESA KUMESU REBAN BATANG"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Sekolah Asal (opsional)</label>
              <input
                type="text"
                value={sekolahAsal}
                onChange={(e) => setSekolahAsal(e.target.value)}
                placeholder="Contoh: SMKN 1 Batang"
                className={inputCls}
              />
            </div>
          </section>

          {/* 2. NIS */}
          <section className="space-y-3">
            <h4 className="font-extrabold text-slate-900 text-[13px] border-b border-slate-100 pb-1">
              2. NIS (LPK + THUN + No Urut)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>LPK</label>
                <input
                  type="text"
                  value={kodeLpk}
                  onChange={(e) => {
                    setKodeLpk(e.target.value);
                    ubahBagianNis(e.target.value, angkatan, noUrut);
                  }}
                  placeholder="MGB"
                  className={`${inputCls} font-mono uppercase`}
                />
              </div>
              <div>
                <label className={labelCls}>THUN (Angkatan)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={angkatan}
                  onChange={(e) => {
                    setAngkatan(e.target.value);
                    ubahBagianNis(kodeLpk, e.target.value, noUrut);
                  }}
                  placeholder="2026"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>No Urut</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={noUrut}
                  onChange={(e) => {
                    setNoUrut(e.target.value);
                    ubahBagianNis(kodeLpk, angkatan, e.target.value);
                  }}
                  placeholder="386"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>NIS *</label>
                <input
                  type="text"
                  required
                  value={nim}
                  onChange={(e) => setNim(e.target.value)}
                  className={`${inputCls} font-mono font-semibold ${nimBentrok ? 'border-rose-400' : ''}`}
                />
              </div>
            </div>
            {nimBentrok && (
              <div className="flex items-center gap-1.5 text-rose-700 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" />
                NIS {nim} sudah dipakai siswa lain. Ubah No Urut atau NIS.
              </div>
            )}
          </section>

          {/* 3. Kelas, status, job */}
          <section className="space-y-3">
            <h4 className="font-extrabold text-slate-900 text-[13px] border-b border-slate-100 pb-1">
              3. Kelas, Status & Job
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Tanggal Masuk LPK</label>
                <input
                  type="date"
                  value={tanggalDaftar}
                  onChange={(e) => ubahTanggalMasuk(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Kelas (bulan & tahun) *</label>
                <input
                  type="text"
                  required
                  value={kelas}
                  onChange={(e) => {
                    setKelas(e.target.value);
                    setKelasManual(true);
                  }}
                  list="kelas-presets"
                  placeholder="Contoh: Juni 2026"
                  className={`${inputCls} font-semibold`}
                />
                <datalist id="kelas-presets">
                  {kelasOptions.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
                <p className="text-[11px] text-slate-400 mt-1">Otomatis dari Tanggal Masuk LPK.</p>
              </div>
              <div>
                <label className={labelCls}>Tanggal Lulus Job</label>
                <input
                  type="date"
                  value={tanggalLulusJob}
                  onChange={(e) => ubahTanggalLulus(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Job</label>
                <input
                  type="text"
                  value={jenisPekerjaan}
                  onChange={(e) => setJenisPekerjaan(e.target.value)}
                  list="job-presets"
                  placeholder="Contoh: Pengolahan Makanan"
                  className={inputCls}
                />
                <datalist id="job-presets">
                  {jobOptions.map((j) => (
                    <option key={j} value={j} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={labelCls}>Status (keberadaan)</label>
                <select
                  value={statusKeberadaan}
                  onChange={(e) => ubahKeberadaan(e.target.value as StatusKeberadaan)}
                  className={inputCls}
                >
                  {KEBERADAAN.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Status Penilaian *</label>
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as StatusSiswa);
                    setStatusManual(true);
                  }}
                  className={`${inputCls} font-bold`}
                >
                  <option value="Aktif">Aktif (ikut penilaian)</option>
                  <option value="Lolos Job">Lolos Job</option>
                  <option value="Non Aktif">Non Aktif</option>
                  <option value="Keluar">Keluar</option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">Aktif = tampil di ujian, presensi & tes lari.</p>
              </div>
            </div>
          </section>

          {/* 4. Dokumen */}
          <section className="space-y-3">
            <h4 className="font-extrabold text-slate-900 text-[13px] border-b border-slate-100 pb-1">
              4. Berkas (tautan Google Drive)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {DOKUMEN_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className={labelCls}>{f.label}</label>
                  <input
                    type="url"
                    value={dokumen[f.key] || ''}
                    onChange={(e) => ubahDokumen(f.key, e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className={`${inputCls} font-mono`}
                  />
                </div>
              ))}
            </div>
          </section>

          <section>
            <label className={labelCls}>Catatan (opsional)</label>
            <textarea rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputCls} />
          </section>

          {saveError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50 rounded-xl transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={nimBentrok || saving}
              className="px-6 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors shadow-xs"
            >
              {saving ? 'Menyimpan...' : studentToEdit ? 'Simpan Perubahan' : 'Tambah Siswa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
