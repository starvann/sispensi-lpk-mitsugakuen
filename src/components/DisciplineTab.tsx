import React, { useEffect, useState } from "react";
import {
  PelanggaranDisiplin,
  PresensiBulanan,
  SiswaLPK,
  StatusTindakan,
} from "../types/student";
import {
  ShieldAlert,
  Calendar,
  AlertCircle,
  Plus,
  Paperclip,
  CheckCircle2,
  Clock,
  Search,
  Eye,
  Trash2,
  UserCheck,
  Archive,
  Pencil,
  Save,
  X,
} from "lucide-react";
import { rest } from "../utils/supabase";
import {
  getStatusDisiplin,
  hitungPersentaseKehadiran,
  hitungTotalPoinPelanggaran,
  formatTanggalIndo,
  getKelaminStyle,
  isSiswaAktifPenilaian,
} from "../utils/gradeHelpers";

type MasterPelanggaran = {
  id: string;
  nama: string;
  poin: number;
  aktif: boolean;
};

interface DisciplineTabProps {
  students: SiswaLPK[];
  userRole: "admin" | "sensei" | null;
  onAddViolation: (
    studentId: string,
    violation: Omit<PelanggaranDisiplin, "id">,
  ) => Promise<void> | void;
  onDeleteViolation: (
    studentId: string,
    violationId: string,
  ) => Promise<void> | void;
  onUpdateAttendance: (studentId: string, attendance: PresensiBulanan) => void;
  onSelectStudent: (student: SiswaLPK) => void;
}

export const DisciplineTab: React.FC<DisciplineTabProps> = ({
  students,
  userRole,
  onAddViolation,
  onDeleteViolation,
  onUpdateAttendance,
  onSelectStudent,
}) => {
  const [filterKelas, setFilterKelas] = useState("Semua");
  const [searchTerm, setSearchTerm] = useState("");
  const [kolomView, setKolomView] = useState<"aktif" | "non-aktif">("aktif");
  const [selectedStudentForViolation, setSelectedStudentForViolation] =
    useState<SiswaLPK | null>(null);
  const [selectedStudentForAttendance, setSelectedStudentForAttendance] =
    useState<SiswaLPK | null>(null);
  const [viewingProof, setViewingProof] = useState<{
    title: string;
    desc?: string;
    url?: string;
  } | null>(null);
  const [masterPelanggaran, setMasterPelanggaran] = useState<
    MasterPelanggaran[]
  >([]);
  const [masterLoading, setMasterLoading] = useState(false);
  const [masterError, setMasterError] = useState("");
  const [masterNotice, setMasterNotice] = useState("");
  const [showMaster, setShowMaster] = useState(false);
  const [editingMasterId, setEditingMasterId] = useState<string | null>(null);
  const [masterNama, setMasterNama] = useState("");
  const [masterPoin, setMasterPoin] = useState("");
  const [savingViolation, setSavingViolation] = useState(false);

  // Form New Violation State
  const [vJenis, setVJenis] = useState("");
  const [vMasterId, setVMasterId] = useState("");
  const [vPoin, setVPoin] = useState("");
  const [vTindakan, setVTindakan] = useState("");
  const [vJangkaWaktu, setVJangkaWaktu] = useState("3 Hari");
  const [vStatusTindakan, setVStatusTindakan] =
    useState<StatusTindakan>("Sedang Berjalan");
  const [vBuktiUrl, setVBuktiUrl] = useState("");
  const [vKetBukti, setVKetBukti] = useState("");

  // Form Attendance State
  const [attBulan, setAttBulan] = useState("Oktober 2026");
  const [attTotal, setAttTotal] = useState(24);
  const [attHadir, setAttHadir] = useState(24);
  const [attSakit, setAttSakit] = useState(0);
  const [attIzin, setAttIzin] = useState(0);
  const [attAlpa, setAttAlpa] = useState(0);

  const loadMasterPelanggaran = async () => {
    setMasterLoading(true);
    setMasterError("");
    try {
      const rows = await rest<MasterPelanggaran[]>(
        "master_pelanggaran",
        "select=id,nama,poin,aktif&order=nama.asc",
      );
      setMasterPelanggaran(rows || []);
    } catch (error) {
      setMasterError(
        error instanceof Error
          ? error.message
          : "Gagal memuat master pelanggaran.",
      );
    } finally {
      setMasterLoading(false);
    }
  };

  useEffect(() => {
    void loadMasterPelanggaran();
  }, []);

  const simpanMasterPelanggaran = async (event: React.FormEvent) => {
    event.preventDefault();
    const nama = masterNama.trim();
    const poin = Number(masterPoin);
    if (!nama || !Number.isInteger(poin) || poin < 0 || poin > 1000) {
      setMasterError("Nama wajib diisi dan poin harus bilangan bulat 0–1000.");
      return;
    }
    setMasterLoading(true);
    setMasterError("");
    setMasterNotice("");
    try {
      if (editingMasterId) {
        await rest("master_pelanggaran", `id=eq.${editingMasterId}`, {
          method: "PATCH",
          body: JSON.stringify({ nama, poin }),
        });
        setMasterNotice(
          "Jenis pelanggaran berhasil diperbarui. Catatan lama tetap memakai poin saat dicatat.",
        );
      } else {
        await rest("master_pelanggaran", "select=id", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({ nama, poin, aktif: true }),
        });
        setMasterNotice("Jenis pelanggaran berhasil ditambahkan.");
      }
      setMasterNama("");
      setMasterPoin("");
      setEditingMasterId(null);
      await loadMasterPelanggaran();
    } catch (error) {
      setMasterError(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan master pelanggaran.",
      );
    } finally {
      setMasterLoading(false);
    }
  };

  const mulaiEditMaster = (item: MasterPelanggaran) => {
    setEditingMasterId(item.id);
    setMasterNama(item.nama);
    setMasterPoin(String(item.poin));
    setMasterNotice("");
    setMasterError("");
  };

  const ubahStatusMaster = async (item: MasterPelanggaran) => {
    const aksi = item.aktif ? "menonaktifkan" : "mengaktifkan";
    if (
      !window.confirm(
        `Yakin ${aksi} "${item.nama}"? Catatan pelanggaran lama tidak akan berubah.`,
      )
    )
      return;
    setMasterLoading(true);
    setMasterError("");
    setMasterNotice("");
    try {
      await rest("master_pelanggaran", `id=eq.${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ aktif: !item.aktif }),
      });
      setMasterNotice(
        `${item.nama} berhasil ${item.aktif ? "dinonaktifkan" : "diaktifkan"}.`,
      );
      await loadMasterPelanggaran();
    } catch (error) {
      setMasterError(
        error instanceof Error ? error.message : "Gagal mengubah status.",
      );
    } finally {
      setMasterLoading(false);
    }
  };

  const uniqueClasses = Array.from(
    new Set(students.map((s) => s.kelas)),
  ).filter(Boolean);

  // Pisahkan: Siswa Aktif vs Non-Aktif/Lolos Job/Keluar
  const activeStudents = students.filter((s) => isSiswaAktifPenilaian(s));
  const nonActiveStudents = students.filter((s) => !isSiswaAktifPenilaian(s));

  const targetList = kolomView === "aktif" ? activeStudents : nonActiveStudents;

  const filteredStudents = targetList.filter((s) => {
    const matchKelas = filterKelas === "Semua" || s.kelas === filterKelas;
    const matchSearch =
      s.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.nim.toLowerCase().includes(searchTerm.toLowerCase());
    return matchKelas && matchSearch;
  });

  // Handle open violation modal
  const handleOpenViolationModal = (siswa: SiswaLPK) => {
    setSelectedStudentForViolation(siswa);
    setVJenis("");
    setVMasterId("");
    setVPoin("");
    setVTindakan("");
    setVJangkaWaktu("3 Hari");
    setVStatusTindakan("Sedang Berjalan");
    setVBuktiUrl("");
    setVKetBukti("");
  };

  const handleSubmitViolation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !selectedStudentForViolation ||
      !vJenis ||
      !vTindakan ||
      !vPoin ||
      savingViolation
    )
      return;
    setSavingViolation(true);
    try {
      await onAddViolation(selectedStudentForViolation.id, {
        tanggal: new Date().toISOString().slice(0, 10),
        jenisPelanggaran: vJenis,
        poin: Number(vPoin),
        tindakan: vTindakan,
        jangkaWaktu: vJangkaWaktu,
        statusTindakan: vStatusTindakan,
        buktiUrl: vBuktiUrl || undefined,
        keteranganBukti: vKetBukti || undefined,
      });
      setSelectedStudentForViolation(null);
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "Gagal menyimpan pelanggaran.",
      );
    } finally {
      setSavingViolation(false);
    }
  };

  // Handle open attendance modal
  const handleOpenAttendanceModal = (siswa: SiswaLPK) => {
    setSelectedStudentForAttendance(siswa);
    setAttBulan(siswa.presensi.bulan || "Oktober 2026");
    setAttTotal(siswa.presensi.totalHari || 24);
    setAttHadir(siswa.presensi.hadir ?? 24);
    setAttSakit(siswa.presensi.sakit ?? 0);
    setAttIzin(siswa.presensi.izin ?? 0);
    setAttAlpa(siswa.presensi.alpa ?? 0);
  };

  const handleSubmitAttendance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForAttendance) return;

    onUpdateAttendance(selectedStudentForAttendance.id, {
      bulan: attBulan,
      totalHari: Number(attTotal) || 24,
      hadir: Number(attHadir) || 0,
      sakit: Number(attSakit) || 0,
      izin: Number(attIzin) || 0,
      alpa: Number(attAlpa) || 0,
    });

    setSelectedStudentForAttendance(null);
  };

  const sampleProofImages = [
    {
      label: "Foto Absensi Apel",
      url: "https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=500&q=80",
    },
    {
      label: "Foto Laporan Patroli",
      url: "https://images.unsplash.com/photo-1450133064473-71024230f91b?w=500&q=80",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Kolom Switcher */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <button
          onClick={() => setKolomView("aktif")}
          className={`flex-1 py-3 px-4 rounded-xl border font-bold text-xs flex items-center justify-between transition-all ${
            kolomView === "aktif"
              ? "bg-blue-600 text-white border-blue-600 shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4" />
            <span>
              Kolom Siswa Aktif Penilaian Disiplin ({activeStudents.length}{" "}
              Siswa)
            </span>
          </div>
          <span className="text-[11px] font-normal opacity-90">
            Evaluasi Berjalan
          </span>
        </button>

        <button
          onClick={() => setKolomView("non-aktif")}
          className={`flex-1 py-3 px-4 rounded-xl border font-bold text-xs flex items-center justify-between transition-all ${
            kolomView === "non-aktif"
              ? "bg-slate-900 text-white border-slate-900 shadow-xs"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4" />
            <span>
              Kolom Siswa Non Aktif & Lolos Job ({nonActiveStudents.length}{" "}
              Siswa)
            </span>
          </div>
          <span className="text-[11px] font-normal opacity-90">
            Keluar dari Penilaian
          </span>
        </button>
      </div>

      {/* Header Info */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            {kolomView === "aktif"
              ? "Manajemen Kedisiplinan & Presensi Siswa Aktif"
              : "Arsip Presensi Siswa Non-Aktif / Lolos Job"}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pencatatan kehadiran 1 bulan, akumulasi poin pelanggaran, sanksi
            tindakan, jangka waktu, & bukti pelanggaran
          </p>
        </div>

        {/* Legend Poin Disiplin */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Ambang Batas:</span>
          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
            0 Poin = Tertib
          </span>
          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-semibold border border-amber-200">
            &lt;25 = Teguran
          </span>
          <span className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 font-semibold border border-orange-200">
            25-49 = SP1
          </span>
          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 font-bold border border-rose-200">
            ≥50 = SP2 / SP3
          </span>
        </div>
      </div>

      {/* Master Poin Pelanggaran */}
      <section className="rounded-2xl border border-rose-200 bg-white overflow-hidden">
        <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-rose-50/50">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Master Poin Pelanggaran
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih jenis pelanggaran saat input; poin otomatis mengikuti
              master.
            </p>
          </div>
          <div className="flex gap-2">
            {userRole === "admin" && (
              <button
                onClick={() => setShowMaster((v) => !v)}
                className="rounded-lg bg-rose-600 text-white px-3 py-2 text-xs font-semibold"
              >
                {showMaster ? "Tutup Pengaturan" : "Kelola Master"}
              </button>
            )}
            <button
              onClick={() => void loadMasterPelanggaran()}
              className="rounded-lg border bg-white px-3 py-2 text-xs"
            >
              Muat ulang
            </button>
          </div>
        </div>
        {masterError && (
          <p className="px-4 pt-3 text-xs text-rose-700">{masterError}</p>
        )}
        {masterNotice && (
          <p className="px-4 pt-3 text-xs text-emerald-700">{masterNotice}</p>
        )}
        {showMaster && userRole === "admin" && (
          <div className="p-4 border-t space-y-3">
            <form
              onSubmit={simpanMasterPelanggaran}
              className="grid grid-cols-1 sm:grid-cols-[1fr_140px_auto_auto] gap-2 items-end"
            >
              <label className="text-xs font-semibold text-slate-700">
                Nama pelanggaran
                <input
                  value={masterNama}
                  onChange={(e) => setMasterNama(e.target.value)}
                  maxLength={120}
                  required
                  placeholder="Contoh: Terlambat masuk kelas"
                  className="mt-1 w-full rounded-lg border p-2 text-sm font-normal"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Poin
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="1"
                  value={masterPoin}
                  onChange={(e) => setMasterPoin(e.target.value)}
                  required
                  placeholder="Mis. 5"
                  className="mt-1 w-full rounded-lg border p-2 text-sm font-normal"
                />
              </label>
              <button
                disabled={masterLoading}
                className="rounded-lg bg-blue-600 text-white px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="inline w-3.5 h-3.5 mr-1" />
                {editingMasterId ? "Simpan Perubahan" : "Tambah"}
              </button>
              {editingMasterId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMasterId(null);
                    setMasterNama("");
                    setMasterPoin("");
                  }}
                  className="rounded-lg border px-3 py-2 text-xs"
                >
                  Batal
                </button>
              )}
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b text-slate-500">
                    <th className="py-2">Jenis pelanggaran</th>
                    <th className="py-2">Poin</th>
                    <th className="py-2">Status</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {masterPelanggaran.map((item) => (
                    <tr key={item.id} className="border-b last:border-0">
                      <td className="py-2 font-semibold">{item.nama}</td>
                      <td className="py-2 tabular-nums">{item.poin}</td>
                      <td className="py-2">
                        {item.aktif ? "Aktif" : "Nonaktif"}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <button
                          onClick={() => mulaiEditMaster(item)}
                          className="rounded-md border px-2 py-1 mr-1"
                        >
                          <Pencil className="inline w-3 h-3 mr-1" />
                          Edit
                        </button>
                        <button
                          onClick={() => void ubahStatusMaster(item)}
                          className="rounded-md border px-2 py-1"
                        >
                          {item.aktif ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">
              Master nonaktif tidak muncul pada input baru. Catatan lama tetap
              menyimpan nama dan poin saat pelanggaran dicatat.
            </p>
          </div>
        )}
        {!showMaster && (
          <div className="px-4 py-3 text-xs text-slate-600">
            {masterLoading
              ? "Memuat master…"
              : `${masterPelanggaran.filter((x) => x.aktif).length} jenis pelanggaran aktif tersedia.`}
            {userRole !== "admin" &&
              " Hubungi Admin jika jenis pelanggaran belum tersedia."}
          </div>
        )}
      </section>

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
            <span className="text-xs text-slate-500 whitespace-nowrap">
              Kelas:
            </span>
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
          Menampilkan {filteredStudents.length} siswa · Kelamin:{" "}
          <span className="text-blue-600 font-bold">L (Biru)</span> /{" "}
          <span className="text-rose-600 font-bold">P (Merah)</span>
        </span>
      </div>

      {/* Table Presensi & Poin Disiplin */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Siswa & Kelas</th>
                <th className="py-3 px-3 text-center">Kelamin</th>
                <th className="py-3 px-3 text-center bg-blue-50/30">
                  Presensi (1 Bln)
                </th>
                <th className="py-3 px-3 text-center bg-blue-50/30">
                  H / S / I / A
                </th>
                <th className="py-3 px-3 text-center bg-blue-50/30">
                  % Kehadiran
                </th>
                <th className="py-3 px-3 text-center bg-rose-50/30">
                  Total Poin
                </th>
                <th className="py-3 px-3 text-center bg-rose-50/30">
                  Status Disiplin
                </th>
                <th className="py-3 px-4">Riwayat Pelanggaran & Tindakan</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    {kolomView === "aktif"
                      ? "Tidak ada siswa aktif ditemukan."
                      : "Tidak ada data siswa non-aktif / lolos job pada filter ini."}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((siswa) => {
                  const totalPoin = hitungTotalPoinPelanggaran(siswa);
                  const statusDis = getStatusDisiplin(totalPoin);
                  const pctKehadiran = hitungPersentaseKehadiran(
                    siswa.presensi.hadir,
                    siswa.presensi.totalHari,
                  );
                  const kelStyle = getKelaminStyle(siswa.kelamin);

                  return (
                    <tr
                      key={siswa.id}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      {/* Siswa */}
                      <td className="py-3 px-4">
                        <div
                          onClick={() => onSelectStudent(siswa)}
                          className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer"
                        >
                          {siswa.nama}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2">
                          <span>{siswa.nim}</span>
                          <span className="text-blue-700 font-medium">
                            Kelas {siswa.kelas}
                          </span>
                          {siswa.status !== "Aktif" && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                              {siswa.status}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Kelamin: Laki-laki Biru, Perempuan Merah */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] ${kelStyle.badgeClass}`}
                        >
                          {siswa.kelamin}
                        </span>
                      </td>

                      {/* Bulan Presensi */}
                      <td className="py-3 px-3 text-center whitespace-nowrap bg-blue-50/20">
                        <span className="font-medium text-slate-700">
                          {siswa.presensi.bulan}
                        </span>
                        <div className="text-[10px] text-slate-400">
                          {siswa.presensi.totalHari} Hari Kerja
                        </div>
                      </td>

                      {/* Rincian Presensi H/S/I/A */}
                      <td className="py-3 px-3 text-center font-mono whitespace-nowrap bg-blue-50/20">
                        <span
                          className="text-emerald-700 font-bold"
                          title="Hadir"
                        >
                          {siswa.presensi.hadir}H
                        </span>
                        <span className="mx-1 text-slate-300">/</span>
                        <span
                          className="text-amber-600 font-medium"
                          title="Sakit"
                        >
                          {siswa.presensi.sakit}S
                        </span>
                        <span className="mx-1 text-slate-300">/</span>
                        <span
                          className="text-blue-600 font-medium"
                          title="Izin"
                        >
                          {siswa.presensi.izin}I
                        </span>
                        <span className="mx-1 text-slate-300">/</span>
                        <span className="text-rose-600 font-bold" title="Alpa">
                          {siswa.presensi.alpa}A
                        </span>
                      </td>

                      {/* % Kehadiran */}
                      <td className="py-3 px-3 text-center bg-blue-50/20">
                        <span
                          className={`font-mono font-bold ${
                            pctKehadiran >= 90
                              ? "text-emerald-700"
                              : pctKehadiran >= 80
                                ? "text-amber-700"
                                : "text-rose-600"
                          }`}
                        >
                          {pctKehadiran}%
                        </span>
                      </td>

                      {/* Total Poin Pelanggaran */}
                      <td className="py-3 px-3 text-center bg-rose-50/20 font-mono">
                        <span
                          className={`text-sm font-bold ${
                            totalPoin === 0
                              ? "text-emerald-600"
                              : totalPoin < 25
                                ? "text-amber-600"
                                : "text-rose-600"
                          }`}
                        >
                          {totalPoin} Poin
                        </span>
                      </td>

                      {/* Status Disiplin */}
                      <td className="py-3 px-3 text-center bg-rose-50/20 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${statusDis.textColor}`}
                        >
                          {statusDis.status}
                        </span>
                      </td>

                      {/* Riwayat Pelanggaran & Tindakan */}
                      <td className="py-3 px-4 max-w-sm">
                        {siswa.pelanggaran.length === 0 ? (
                          <div className="flex items-center gap-1.5 text-emerald-700 text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Tidak ada catatan pelanggaran</span>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {siswa.pelanggaran.map((p) => (
                              <div
                                key={p.id}
                                className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] space-y-1"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold text-rose-700">
                                    {p.jenisPelanggaran} (+{p.poin} Poin)
                                  </span>
                                  {userRole === "admin" && (
                                    <button
                                      onClick={() => {
                                        if (
                                          window.confirm(
                                            "Hapus catatan pelanggaran ini?",
                                          )
                                        )
                                          void onDeleteViolation(
                                            siswa.id,
                                            p.id,
                                          );
                                      }}
                                      className="text-slate-400 hover:text-rose-600 p-0.5"
                                      title="Hapus Catatan"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                                <div className="text-slate-600">
                                  <strong>Tindakan:</strong> {p.tindakan} (
                                  {p.jangkaWaktu})
                                </div>
                                <div className="flex items-center justify-between text-slate-400 text-[10px]">
                                  <span>{formatTanggalIndo(p.tanggal)}</span>
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`px-1.5 py-0.2 rounded-sm font-medium ${
                                        p.statusTindakan === "Selesai"
                                          ? "bg-emerald-100 text-emerald-800"
                                          : "bg-amber-100 text-amber-800"
                                      }`}
                                    >
                                      {p.statusTindakan}
                                    </span>
                                    {(p.buktiUrl || p.keteranganBukti) && (
                                      <button
                                        onClick={() =>
                                          setViewingProof({
                                            title: `Bukti Pelanggaran: ${p.jenisPelanggaran} (${siswa.nama})`,
                                            desc: p.keteranganBukti,
                                            url: p.buktiUrl,
                                          })
                                        }
                                        className="inline-flex items-center gap-0.5 text-blue-600 hover:underline font-semibold"
                                      >
                                        <Paperclip className="w-3 h-3" />
                                        <span>Bukti</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1.5">
                          <button
                            onClick={() => handleOpenViolationModal(siswa)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 border border-rose-200 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            <span>+ Input Pelanggaran</span>
                          </button>
                          <button
                            onClick={() => handleOpenAttendanceModal(siswa)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1 transition-colors"
                          >
                            <Calendar className="w-3 h-3 text-slate-500" />
                            <span>Edit Presensi</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Input Pelanggaran */}
      {selectedStudentForViolation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-rose-50/40 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  Catat Pelanggaran Disiplin
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Siswa: <strong>{selectedStudentForViolation.nama}</strong> (
                  {selectedStudentForViolation.nim}) · Kelamin:{" "}
                  <span
                    className={
                      getKelaminStyle(selectedStudentForViolation.kelamin)
                        .textColor
                    }
                  >
                    {selectedStudentForViolation.kelamin}
                  </span>
                </p>
              </div>
              <button
                onClick={() => setSelectedStudentForViolation(null)}
                className="text-slate-400 hover:text-slate-700 text-lg leading-none p-1"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSubmitViolation}
              className="p-6 space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Jenis Pelanggaran *
                </label>
                <select
                  required
                  value={vMasterId}
                  onChange={(e) => {
                    const selected = masterPelanggaran.find(
                      (item) => item.id === e.target.value,
                    );
                    setVMasterId(selected?.id || "");
                    setVJenis(selected?.nama || "");
                    setVPoin(selected ? String(selected.poin) : "");
                  }}
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-rose-500"
                >
                  <option value="">Pilih jenis pelanggaran</option>
                  {masterPelanggaran
                    .filter((item) => item.aktif)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nama} — {item.poin} poin
                      </option>
                    ))}
                </select>
                {masterPelanggaran.filter((item) => item.aktif).length ===
                  0 && (
                  <p className="mt-1 text-[11px] text-rose-600">
                    Belum ada jenis pelanggaran aktif. Minta Admin mengisi
                    Master Poin Pelanggaran terlebih dahulu.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Bobot Poin *
                  </label>
                  <input
                    type="number"
                    value={vPoin}
                    readOnly
                    placeholder="Otomatis"
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-100 font-mono font-bold text-slate-700"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Jangka Waktu Tindakan *
                  </label>
                  <input
                    type="text"
                    required
                    value={vJangkaWaktu}
                    onChange={(e) => setVJangkaWaktu(e.target.value)}
                    placeholder="Contoh: 3 Hari / 1 Minggu / 14 Hari"
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Tindakan / Sanksi Disiplin *
                </label>
                <input
                  type="text"
                  required
                  value={vTindakan}
                  onChange={(e) => setVTindakan(e.target.value)}
                  placeholder="Contoh: Surat Peringatan 1 (SP1), piket asrama tambahan, lari 10 putaran"
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Status Tindakan
                </label>
                <select
                  value={vStatusTindakan}
                  onChange={(e) =>
                    setVStatusTindakan(e.target.value as StatusTindakan)
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-rose-500"
                >
                  <option value="Sedang Berjalan">Sedang Berjalan</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Dibatalkan">Dibatalkan</option>
                </select>
              </div>

              {/* Opsional Bukti Pelanggaran */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="block font-bold text-slate-800">
                  Bukti Pelanggaran (Opsional)
                </label>
                <div>
                  <span className="text-[11px] text-slate-500 block mb-1">
                    Catatan Keterangan / Referensi Bukti (Opsional)
                  </span>
                  <input
                    type="text"
                    value={vKetBukti}
                    onChange={(e) => setVKetBukti(e.target.value)}
                    placeholder="Contoh: Buku presensi apel jam 07:35 WIB / Laporan saksi asrama"
                    className="w-full p-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <span className="text-[11px] text-slate-500 block mb-1">
                    URL Foto Bukti / Lampiran Gambar (Opsional)
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={vBuktiUrl}
                      onChange={(e) => setVBuktiUrl(e.target.value)}
                      placeholder="https://... atau paste link bukti"
                      className="flex-1 p-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setVBuktiUrl(sampleProofImages[0].url)}
                      className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 whitespace-nowrap"
                    >
                      Gunakan Sampel
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedStudentForViolation(null)}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    savingViolation ||
                    !vJenis ||
                    !vPoin ||
                    masterPelanggaran.filter((item) => item.aktif).length === 0
                  }
                  className="px-5 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingViolation ? "Menyimpan…" : "Simpan Pelanggaran"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Presensi Bulanan */}
      {selectedStudentForAttendance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Update Presensi Bulanan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedStudentForAttendance.nama} (
                  {selectedStudentForAttendance.nim})
                </p>
              </div>
              <button
                onClick={() => setSelectedStudentForAttendance(null)}
                className="text-slate-400 hover:text-slate-700 text-lg leading-none p-1"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSubmitAttendance}
              className="p-6 space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Bulan Presensi
                </label>
                <input
                  type="text"
                  required
                  value={attBulan}
                  onChange={(e) => setAttBulan(e.target.value)}
                  placeholder="Contoh: Oktober 2026"
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Total Hari Efektif Belajar
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={attTotal}
                  onChange={(e) => setAttTotal(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <span className="text-emerald-700 font-bold block mb-1">
                    Hadir (H)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={attTotal}
                    value={attHadir}
                    onChange={(e) => setAttHadir(Number(e.target.value))}
                    className="w-full p-2 rounded-lg border border-slate-200 text-center font-mono font-bold"
                  />
                </div>
                <div>
                  <span className="text-amber-700 font-bold block mb-1">
                    Sakit (S)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={attTotal}
                    value={attSakit}
                    onChange={(e) => setAttSakit(Number(e.target.value))}
                    className="w-full p-2 rounded-lg border border-slate-200 text-center font-mono font-bold"
                  />
                </div>
                <div>
                  <span className="text-blue-700 font-bold block mb-1">
                    Izin (I)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={attTotal}
                    value={attIzin}
                    onChange={(e) => setAttIzin(Number(e.target.value))}
                    className="w-full p-2 rounded-lg border border-slate-200 text-center font-mono font-bold"
                  />
                </div>
                <div>
                  <span className="text-rose-700 font-bold block mb-1">
                    Alpa (A)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={attTotal}
                    value={attAlpa}
                    onChange={(e) => setAttAlpa(Number(e.target.value))}
                    className="w-full p-2 rounded-lg border border-slate-200 text-center font-mono font-bold"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedStudentForAttendance(null)}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs"
                >
                  Simpan Presensi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal View Proof */}
      {viewingProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {viewingProof.title}
              </h3>
              <button
                onClick={() => setViewingProof(null)}
                className="text-slate-400 hover:text-slate-700 text-lg leading-none"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-3">
              {viewingProof.desc && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700">
                  <span className="font-semibold block mb-0.5">
                    Keterangan Bukti:
                  </span>
                  {viewingProof.desc}
                </div>
              )}
              {viewingProof.url ? (
                <div>
                  <span className="text-xs font-semibold text-slate-700 block mb-1">
                    Foto Bukti:
                  </span>
                  <img
                    src={viewingProof.url}
                    alt="Bukti Pelanggaran"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-64 object-cover rounded-xl border border-slate-200 shadow-xs"
                  />
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  Tidak ada foto lampiran, hanya keterangan tertulis.
                </p>
              )}
            </div>
            <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 text-right">
              <button
                onClick={() => setViewingProof(null)}
                className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-slate-200 hover:bg-slate-300 rounded-lg"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
