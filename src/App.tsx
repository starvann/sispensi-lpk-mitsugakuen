import React, { useState, useEffect } from "react";
import {
  CapaianJFT,
  CapaianJob,
  PelanggaranDisiplin,
  PresensiBulanan,
  SesiFisikLari,
  SiswaLPK,
  TabAktif,
} from "./types/student";
import { UserRole, PinConfig } from "./types/auth";
import {
  loadStudentsFromStorage,
  saveStudentsToStorage,
  resetStudentsToDefault,
} from "./utils/storage";
import { loadPinConfig, savePinConfig } from "./utils/authStorage";
import { Navbar } from "./components/Navbar";
import { AnalyticsCharts } from "./components/AnalyticsCharts";
import { StudentListTab } from "./components/StudentListTab";
import { AssessmentTab } from "./components/AssessmentTab";
import { DisciplineTab } from "./components/DisciplineTab";
import { PhysicalFitnessTab } from "./components/PhysicalFitnessTab";
import { AchievementJobTab } from "./components/AchievementJobTab";
import { StudentDetailModal } from "./components/StudentDetailModal";
import { StudentFormModal } from "./components/StudentFormModal";
import { StudentDrilldownModal } from "./components/StudentDrilldownModal";
import { SupabaseLoginScreen } from "./components/SupabaseLoginScreen";
import {
  getSession,
  currentProfile,
  signOut,
  supabaseConfigured,
  loadBranding,
  saveBranding,
  rest,
  rpc,
} from "./utils/supabase";
import { exportLocalBackup } from "./utils/backup";
import { LocalMigrationModal } from "./components/LocalMigrationModal";
import { PinSettingsModal } from "./components/PinSettingsModal";

export default function App() {
  const [students, setStudents] = useState<SiswaLPK[]>(() =>
    loadStudentsFromStorage(),
  );
  const [activeTab, setActiveTab] = useState<TabAktif>("dashboard");

  // Branding and Supabase Auth state
  const [pinConfig, setPinConfig] = useState<PinConfig>(() => loadPinConfig());
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [isPinSettingsOpen, setIsPinSettingsOpen] = useState(false);
  const [isMigrationOpen, setIsMigrationOpen] = useState(false);

  // Modal Detail / Rapor
  const [selectedStudent, setSelectedStudent] = useState<SiswaLPK | null>(null);

  // Modal Form Tambah / Edit
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [studentToEdit, setStudentToEdit] = useState<SiswaLPK | null>(null);

  // Drilldown Modal (Saat grafik di-klik)
  const [drilldownState, setDrilldownState] = useState<{
    isOpen: boolean;
    title: string;
    subtitle?: string;
    students: SiswaLPK[];
  }>({
    isOpen: false,
    title: "",
    subtitle: "",
    students: [],
  });

  // Restore and validate Supabase session; role is always read from profiles, never localStorage.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (supabaseConfigured && getSession()) {
          const profile = await currentProfile();
          if (active && profile?.role) {
            setUserRole(profile.role);
            setProfileName(profile.nama || "");
            const branding = await loadBranding();
            if (branding) setPinConfig((prev) => ({ ...prev, ...branding }));
          }
        }
      } catch (error) {
        console.error("Gagal memulihkan sesi Supabase:", error);
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Sinkronkan riwayat pelanggaran dari Supabase ke data siswa lokal setelah login.
  useEffect(() => {
    if (!userRole || !supabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const [dbStudents, dbViolations] = await Promise.all([
          rest<Array<{ id: string; nis: string }>>(
            "siswa",
            "select=id,nis&limit=10000",
          ),
          rest<
            Array<{
              id: string;
              siswa_id: string;
              tanggal: string;
              jenis_pelanggaran: string;
              poin: number;
              tindakan: string | null;
              jangka_waktu: string | null;
              status_tindakan: PelanggaranDisiplin["statusTindakan"];
              bukti_path: string | null;
              keterangan_bukti: string | null;
            }>
          >(
            "pelanggaran",
            "select=id,siswa_id,tanggal,jenis_pelanggaran,poin,tindakan,jangka_waktu,status_tindakan,bukti_path,keterangan_bukti&order=tanggal.desc&limit=10000",
          ),
        ]);
        if (!active) return;
        const nisByStudentId = new Map(
          dbStudents.map((row) => [row.id, row.nis.toUpperCase()]),
        );
        const byNis = new Map<string, PelanggaranDisiplin[]>();
        for (const row of dbViolations) {
          const nis = nisByStudentId.get(row.siswa_id);
          if (!nis) continue;
          const item: PelanggaranDisiplin = {
            id: row.id,
            tanggal: row.tanggal,
            jenisPelanggaran: row.jenis_pelanggaran,
            poin: row.poin,
            tindakan: row.tindakan || "",
            jangkaWaktu: row.jangka_waktu || "",
            statusTindakan: row.status_tindakan,
            buktiUrl: row.bukti_path || undefined,
            keteranganBukti: row.keterangan_bukti || undefined,
          };
          byNis.set(nis, [...(byNis.get(nis) || []), item]);
        }
        setStudents((prev) =>
          prev.map((student) => {
            const remote = byNis.get(student.nim.toUpperCase());
            if (!remote) return student;
            const merged = new Map<string, PelanggaranDisiplin>();
            for (const item of student.pelanggaran || [])
              merged.set(item.id, item);
            for (const item of remote) merged.set(item.id, item);
            return {
              ...student,
              pelanggaran: [...merged.values()].sort((x, y) =>
                y.tanggal.localeCompare(x.tanggal),
              ),
            };
          }),
        );
      } catch (error) {
        console.error("Gagal memuat riwayat pelanggaran Supabase:", error);
      }
    })();
    return () => {
      active = false;
    };
  }, [userRole]);

  // Sync students to localStorage
  useEffect(() => {
    saveStudentsToStorage(students);
  }, [students]);

  // Auth Handlers
  const handleLoginSuccess = async () => {
    const profile = await currentProfile();
    if (!profile?.role) {
      await signOut();
      setUserRole(null);
      window.alert(
        "Akun belum diberi role. Hubungi Admin untuk mengaktifkan akses.",
      );
      return;
    }
    setUserRole(profile.role);
    setProfileName(profile.nama || "");
  };

  const handleLogout = async () => {
    await signOut();
    setUserRole(null);
    setProfileName("");
  };

  const handleSavePinConfig = (newConfig: PinConfig) => {
    setPinConfig(newConfig);
    savePinConfig(newConfig);
    if (userRole === "admin" && supabaseConfigured)
      void saveBranding({
        appName: newConfig.appName,
        lpkSubname: newConfig.lpkSubname,
        logoUrl: newConfig.logoUrl,
      }).catch((error) =>
        console.error("Gagal menyinkronkan branding:", error),
      );
  };

  // Handler: Tambah / Edit Siswa
  const handleSaveStudent = async (savedStudent: SiswaLPK): Promise<void> => {
    if (!supabaseConfigured || !getSession()) {
      throw new Error(
        "Sesi Supabase tidak ditemukan. Silakan masuk kembali sebelum menyimpan data siswa.",
      );
    }

    // Simpan melalui RPC resmi agar validasi NIS, aturan RLS, dan trigger database tetap berlaku.
    await rpc<{ siswa_baru: number; siswa_diperbarui: number }>("impor_siswa", {
      p_rows: [
        {
          nis: savedStudent.nim,
          nama: savedStudent.nama,
          jenis_kelamin: savedStudent.kelamin,
          ttl: savedStudent.ttl || null,
          alamat: savedStudent.alamat || null,
          sekolah_asal:
            savedStudent.sekolahAsal && savedStudent.sekolahAsal !== "-"
              ? savedStudent.sekolahAsal
              : null,
          nomor_telepon: savedStudent.nomorTelepon || null,
          tanggal_masuk: savedStudent.tanggalDaftar || null,
          tanggal_lulus_job: savedStudent.tanggalLulusJob || null,
          status: savedStudent.status,
          status_keberadaan: savedStudent.statusKeberadaan || null,
          kode_lpk: savedStudent.kodeLpk || null,
          angkatan: savedStudent.angkatan || null,
          no_urut: savedStudent.noUrut || null,
          dok_pas_foto:
            savedStudent.dokumen?.pasFoto || savedStudent.fotoUrl || null,
          dok_ktp: savedStudent.dokumen?.ktp || null,
          dok_akta: savedStudent.dokumen?.akta || null,
          dok_ijazah: savedStudent.dokumen?.ijazah || null,
          dok_surat_izin_ortu: savedStudent.dokumen?.suratIzinOrtu || null,
          dok_mcu1: savedStudent.dokumen?.mcu1 || null,
          catatan: savedStudent.catatan || null,
          job_jenis: savedStudent.job?.jenisPekerjaan || null,
          job_status: savedStudent.job?.status || null,
        },
      ],
      p_buat_kelas: false,
      p_timpa_kelas: false,
    });

    // RPC lama belum menulis sekolah_asal; simpan kolom tersebut melalui REST setelah induk terverifikasi.
    const rows = await rest<Array<{ id: string }>>(
      "siswa",
      `select=id&nis=eq.${encodeURIComponent(savedStudent.nim)}&limit=1`,
    );
    if (!rows[0]?.id)
      throw new Error(
        "Data belum ditemukan setelah disimpan ke Supabase. Coba periksa NIS dan ulangi.",
      );
    await rest("siswa", `id=eq.${encodeURIComponent(rows[0].id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        sekolah_asal:
          savedStudent.sekolahAsal && savedStudent.sekolahAsal !== "-"
            ? savedStudent.sekolahAsal
            : null,
      }),
    });

    const persistedStudent = { ...savedStudent, id: rows[0].id };
    setStudents((prev) => {
      const idx = prev.findIndex(
        (s) =>
          s.id === savedStudent.id ||
          s.nim.toUpperCase() === savedStudent.nim.toUpperCase(),
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = persistedStudent;
        return updated;
      }
      return [...prev, persistedStudent];
    });
    if (
      selectedStudent &&
      (selectedStudent.id === savedStudent.id ||
        selectedStudent.nim.toUpperCase() === savedStudent.nim.toUpperCase())
    ) {
      setSelectedStudent(persistedStudent);
    }
  };

  // Handler: Impor Excel (tambah siswa baru + perbarui siswa yang NIS-nya sudah ada)
  const handleImportStudents = (tambah: SiswaLPK[], perbarui: SiswaLPK[]) => {
    setStudents((prev) => {
      const updates = new Map(perbarui.map((s) => [s.id, s]));
      const merged = prev.map((s) => updates.get(s.id) ?? s);
      return [...merged, ...tambah];
    });
  };

  // Handler: Hapus Siswa
  const handleDeleteStudent = (studentId: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    if (selectedStudent?.id === studentId) {
      setSelectedStudent(null);
    }
  };

  // Handler: Reset Data ke default
  const handleResetData = () => {
    const defaults = resetStudentsToDefault();
    setStudents(defaults);
    setSelectedStudent(null);
  };

  // Handler: Update Nilai Ujian (Mingguan 4x & Kompetensi 6 Bulan)
  const handleUpdateExamGrades = (
    studentId: string,
    mingguan: {
      minggu1: number | null;
      minggu2: number | null;
      minggu3: number | null;
      minggu4: number | null;
    },
    kompetensi: { nilai: number | null; periode: string; keterangan?: string },
  ) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        return {
          ...s,
          ujianMingguan: mingguan,
          ujianKompetensi: {
            ...s.ujianKompetensi,
            ...kompetensi,
          },
        };
      }),
    );
  };

  // Handler: Tambah Pelanggaran Disiplin (Bisa dilakukan Sensei & Admin)
  const handleAddViolation = async (
    studentId: string,
    violationData: Omit<PelanggaranDisiplin, "id">,
  ) => {
    if (!supabaseConfigured || !getSession())
      throw new Error("Sesi Supabase tidak ditemukan. Silakan masuk kembali.");
    const student = students.find((s) => s.id === studentId);
    if (!student) throw new Error("Data siswa tidak ditemukan.");
    const dbStudents = await rest<Array<{ id: string }>>(
      "siswa",
      `select=id&nis=eq.${encodeURIComponent(student.nim)}&limit=1`,
    );
    const dbStudent = dbStudents[0];
    if (!dbStudent)
      throw new Error(
        `Siswa ${student.nim} belum terdaftar di database Supabase. Jalankan migrasi data siswa terlebih dahulu.`,
      );
    const inserted = await rest<Array<{ id: string }>>(
      "pelanggaran",
      "select=id",
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          siswa_id: dbStudent.id,
          tanggal: violationData.tanggal,
          jenis_pelanggaran: violationData.jenisPelanggaran,
          poin: violationData.poin,
          tindakan: violationData.tindakan,
          jangka_waktu: violationData.jangkaWaktu,
          status_tindakan: violationData.statusTindakan,
          bukti_path: violationData.buktiUrl || null,
          keterangan_bukti: violationData.keteranganBukti || null,
        }),
      },
    );
    if (!inserted?.[0]?.id)
      throw new Error("Supabase tidak mengembalikan ID catatan pelanggaran.");
    const newViolation: PelanggaranDisiplin = {
      ...violationData,
      id: inserted[0].id,
    };
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? {
              ...s,
              pelanggaran: [
                newViolation,
                ...s.pelanggaran.filter((p) => p.id !== newViolation.id),
              ],
            }
          : s,
      ),
    );
  };

  // Handler: Hapus Pelanggaran Disiplin (Admin only, ditegakkan kembali oleh RLS)
  const handleDeleteViolation = async (
    studentId: string,
    violationId: string,
  ) => {
    if (!supabaseConfigured || !getSession())
      throw new Error("Sesi Supabase tidak ditemukan.");
    if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(violationId)) {
      await rest("pelanggaran", `id=eq.${violationId}`, { method: "DELETE" });
    }
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? {
              ...s,
              pelanggaran: s.pelanggaran.filter((p) => p.id !== violationId),
            }
          : s,
      ),
    );
  };

  // Handler: Update Presensi Bulanan (Bisa dilakukan Sensei & Admin)
  const handleUpdateAttendance = (
    studentId: string,
    attendance: PresensiBulanan,
  ) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        return {
          ...s,
          presensi: attendance,
        };
      }),
    );
  };

  // Handler: Update Tes Fisik Lari (4x sebulan)
  const handleUpdateRunningData = (
    studentId: string,
    fisikLari: SesiFisikLari[],
  ) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        return {
          ...s,
          fisikLari,
        };
      }),
    );
  };

  // Handler: Update Capaian JFT & JOB
  const handleUpdateAchievement = (
    studentId: string,
    jft: CapaianJFT,
    job: CapaianJob,
  ) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        return {
          ...s,
          jft,
          job,
        };
      }),
    );
  };

  // Trigger Drilldown saat grafik di-klik
  const handleOpenDrilldown = (
    title: string,
    subtitle: string,
    filteredStudents: SiswaLPK[],
  ) => {
    setDrilldownState({
      isOpen: true,
      title,
      subtitle,
      students: filteredStudents,
    });
  };

  // Login Supabase wajib; tidak ada lagi role yang dipercaya dari localStorage/PIN.
  if (!authReady)
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Memeriksa sesi…
      </div>
    );
  if (!userRole)
    return (
      <SupabaseLoginScreen
        appName={pinConfig.appName}
        subtitle={pinConfig.lpkSubname}
        onLogin={handleLoginSuccess}
      />
    );

  return (
    <div className="min-h-screen bg-slate-100/60 text-slate-800 flex flex-col font-sans">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        onAddNewStudent={() => {
          setStudentToEdit(null);
          setIsFormModalOpen(true);
        }}
        userRole={userRole}
        appName={pinConfig.appName}
        lpkSubname={pinConfig.lpkSubname}
        logoUrl={pinConfig.logoUrl}
        onLogout={handleLogout}
        onOpenPinSettings={() => setIsPinSettingsOpen(true)}
        onExportBackup={exportLocalBackup}
        profileName={profileName}
        onOpenMigration={() => setIsMigrationOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === "dashboard" && (
          <AnalyticsCharts
            students={students}
            onOpenDrilldown={handleOpenDrilldown}
          />
        )}

        {activeTab === "siswa" && (
          <StudentListTab
            students={students}
            userRole={userRole}
            onSelectStudent={(s) => setSelectedStudent(s)}
            onEditStudent={(s) => {
              setStudentToEdit(s);
              setIsFormModalOpen(true);
            }}
            onDeleteStudent={handleDeleteStudent}
            onAddNewStudent={() => {
              setStudentToEdit(null);
              setIsFormModalOpen(true);
            }}
            onResetData={handleResetData}
            onImportStudents={handleImportStudents}
          />
        )}

        {activeTab === "ujian" && <AssessmentTab userRole={userRole} />}

        {activeTab === "kedisiplinan" && (
          <DisciplineTab
            students={students}
            userRole={userRole}
            onAddViolation={handleAddViolation}
            onDeleteViolation={handleDeleteViolation}
            onUpdateAttendance={handleUpdateAttendance}
            onSelectStudent={(s) => setSelectedStudent(s)}
          />
        )}

        {activeTab === "fisik" && (
          <PhysicalFitnessTab
            students={students}
            userRole={userRole}
            onUpdateRunningData={handleUpdateRunningData}
            onSelectStudent={(s) => setSelectedStudent(s)}
          />
        )}

        {activeTab === "pencapaian" && (
          <AchievementJobTab
            students={students}
            userRole={userRole}
            onUpdateAchievement={handleUpdateAchievement}
            onSelectStudent={(s) => setSelectedStudent(s)}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500 no-print">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>{pinConfig.appName} · Sistem Penilaian & Monitoring Siswa</span>
          <span className="font-mono text-[11px] text-slate-400">
            Akses: {userRole === "admin" ? "Administrator" : "Sensei"}
            {profileName ? ` · ${profileName}` : ""} · Versi 3.0
          </span>
        </div>
      </footer>

      {/* Modal Detail / Kartu Rapor Siswa */}
      <StudentDetailModal
        student={selectedStudent}
        userRole={userRole}
        appName={pinConfig.appName}
        logoUrl={pinConfig.logoUrl}
        onClose={() => setSelectedStudent(null)}
        onEdit={(s) => {
          setStudentToEdit(s);
          setIsFormModalOpen(true);
        }}
      />

      {/* Modal Tambah / Edit Siswa (Khusus Admin) */}
      {userRole === "admin" && (
        <StudentFormModal
          isOpen={isFormModalOpen}
          onClose={() => {
            setIsFormModalOpen(false);
            setStudentToEdit(null);
          }}
          onSave={handleSaveStudent}
          studentToEdit={studentToEdit}
          allStudents={students}
        />
      )}

      {/* Modal Interaktif Drilldown Grafik */}
      <StudentDrilldownModal
        isOpen={drilldownState.isOpen}
        onClose={() =>
          setDrilldownState((prev) => ({ ...prev, isOpen: false }))
        }
        title={drilldownState.title}
        subtitle={drilldownState.subtitle}
        students={drilldownState.students}
        onSelectStudent={(s) => {
          setDrilldownState((prev) => ({ ...prev, isOpen: false }));
          setSelectedStudent(s);
        }}
      />

      {/* Cadangan dan migrasi localStorage (khusus Admin) */}
      {userRole === "admin" && (
        <LocalMigrationModal
          isOpen={isMigrationOpen}
          onClose={() => setIsMigrationOpen(false)}
          students={students}
        />
      )}

      {/* Pengaturan Branding (Khusus Admin) */}
      {userRole === "admin" && (
        <PinSettingsModal
          isOpen={isPinSettingsOpen}
          onClose={() => setIsPinSettingsOpen(false)}
          currentConfig={pinConfig}
          onSaveConfig={handleSavePinConfig}
        />
      )}
    </div>
  );
}
