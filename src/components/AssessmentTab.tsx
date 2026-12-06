import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { rest } from "../utils/supabase";
import { UserRole } from "../types/auth";
import { kelasDariTanggal } from "../utils/siswaSheet";

type Category = "ujikom" | "shiken" | "kanji" | "kotoba";
type Period = {
  id: string;
  label: string;
  status: "berjalan" | "selesai";
  urutan: number;
};
type Student = {
  id: string;
  nis: string;
  nama: string;
  status: string;
  tanggal_masuk: string | null;
  kelas_id: string | null;
  kelas?: { nama: string } | null;
};
type ClassRow = { id: string; nama: string };
type BabGrade = {
  id: string;
  siswa_id: string;
  kategori: "shiken" | "kanji" | "kotoba";
  periode_id: string;
  bab: number;
  nilai: number | null;
};
type ExamType = {
  id: string;
  kategori: string;
  kode: string;
  label: string;
  urutan: number;
  bab_awal: number | null;
  bab_akhir: number | null;
  max_remedial: number;
  kelas_id: string | null;
};
type ExamGrade = {
  id: string;
  siswa_id: string;
  jenis_id: string;
  periode_id: string;
  percobaan: number;
  nilai: number | null;
};

const categories: { id: Category; label: string; desc: string }[] = [
  {
    id: "ujikom",
    label: "Ujikom",
    desc: "Ujikom 1 Bab 1–25 dan Ujikom 2 Bab 26–50, masing-masing maksimal dua remedial.",
  },
  {
    id: "shiken",
    label: "Shiken",
    desc: "Shiken dibuat terpisah untuk setiap kelas, dengan rentang bab yang dapat ditentukan Admin.",
  },
  { id: "kanji", label: "Kanji", desc: "Nilai per Bab 1–50. Tanpa remedial." },
  {
    id: "kotoba",
    label: "Kotoba",
    desc: "Nilai per Bab 1–50. Tanpa remedial.",
  },
];
const average = (values: (number | null | undefined)[]) => {
  const filled = values.filter(
    (v): v is number =>
      v !== null && v !== undefined && Number.isFinite(Number(v)),
  );
  return filled.length
    ? filled.reduce((sum, v) => sum + Number(v), 0) / filled.length
    : null;
};
const fmt = (value: number | null) =>
  value === null
    ? "—"
    : value.toLocaleString("id-ID", { maximumFractionDigits: 2 });

export const AssessmentTab: React.FC<{ userRole: UserRole }> = ({
  userRole,
}) => {
  const [category, setCategory] = useState<Category>("ujikom");
  const [periods, setPeriods] = useState<Period[]>([]);
  const [periodId, setPeriodId] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [babGrades, setBabGrades] = useState<BabGrade[]>([]);
  const [examTypes, setExamTypes] = useState<ExamType[]>([]);
  const [classRows, setClassRows] = useState<ClassRow[]>([]);
  const [shikenClassId, setShikenClassId] = useState("");
  const [newShikenLabel, setNewShikenLabel] = useState("");
  const [newShikenStart, setNewShikenStart] = useState("1");
  const [newShikenEnd, setNewShikenEnd] = useState("5");
  const [creatingShiken, setCreatingShiken] = useState(false);
  const [examGrades, setExamGrades] = useState<ExamGrade[]>([]);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("Semua");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newPeriod, setNewPeriod] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [p, s, jt, kr] = await Promise.all([
        rest<Period[]>(
          "periode_penilaian",
          "select=id,label,status,urutan&order=urutan.desc,label.desc",
        ),
        rest<Student[]>(
          "siswa",
          "select=id,nis,nama,status,tanggal_masuk,kelas_id,kelas:kelas(nama)&status=eq.Aktif&order=nama.asc",
        ),
        rest<ExamType[]>(
          "jenis_ujian",
          "select=id,kategori,kode,label,urutan,bab_awal,bab_akhir,max_remedial,kelas_id&aktif=eq.true&order=urutan.asc",
        ),
        rest<ClassRow[]>("kelas", "select=id,nama&order=nama.asc"),
      ]);
      setPeriods(p || []);
      setStudents(s || []);
      setExamTypes(jt || []);
      setClassRows(kr || []);
      setShikenClassId((current) =>
        current && (kr || []).some((c) => c.id === current)
          ? current
          : (kr || [])[0]?.id || "",
      );
      const nextPeriod =
        periodId && p.some((x) => x.id === periodId)
          ? periodId
          : p[0]?.id || "";
      setPeriodId(nextPeriod);
      if (nextPeriod) {
        const [bg, eg] = await Promise.all([
          rest<BabGrade[]>(
            "nilai_bab",
            `select=id,siswa_id,kategori,periode_id,bab,nilai&periode_id=eq.${nextPeriod}&order=bab.asc`,
          ),
          rest<ExamGrade[]>(
            "nilai_ujian",
            `select=id,siswa_id,jenis_id,periode_id,percobaan,nilai&periode_id=eq.${nextPeriod}`,
          ),
        ]);
        setBabGrades(bg || []);
        setExamGrades(eg || []);
      } else {
        setBabGrades([]);
        setExamGrades([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data penilaian.");
    } finally {
      setLoading(false);
    }
  }, [periodId]);

  useEffect(() => {
    void load();
  }, []); // initial load; period changes are loaded below
  useEffect(() => {
    if (!periodId) return;
    let alive = true;
    (async () => {
      try {
        const [bg, eg] = await Promise.all([
          rest<BabGrade[]>(
            "nilai_bab",
            `select=id,siswa_id,kategori,periode_id,bab,nilai&periode_id=eq.${periodId}&order=bab.asc`,
          ),
          rest<ExamGrade[]>(
            "nilai_ujian",
            `select=id,siswa_id,jenis_id,periode_id,percobaan,nilai&periode_id=eq.${periodId}`,
          ),
        ]);
        if (alive) {
          setBabGrades(bg || []);
          setExamGrades(eg || []);
        }
      } catch (e) {
        if (alive)
          setError(e instanceof Error ? e.message : "Gagal memuat nilai.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [periodId]);

  const activePeriod = periods.find((p) => p.id === periodId);
  const editable = userRole === "admin" || activePeriod?.status === "berjalan";
  // Samakan dengan Siswa & Kelas: kelompok kelas berasal dari tanggal_masuk.
  const activeStudents = useMemo(
    () => students.filter((s) => s.status === "Aktif"),
    [students],
  );
  const studentClass = (s: Student) =>
    kelasDariTanggal(s.tanggal_masuk || undefined);
  const classes = useMemo(
    () =>
      Array.from(
        new Set(
          activeStudents
            .map(studentClass)
            .filter((c) => c && c !== "Belum ditentukan"),
        ),
      ).sort((a, b) => {
        const month = [
          "Januari",
          "Februari",
          "Maret",
          "April",
          "Mei",
          "Juni",
          "Juli",
          "Agustus",
          "September",
          "Oktober",
          "November",
          "Desember",
        ];
        const parse = (v: string) => {
          const m = v.match(/^(.+) (\d{4})$/);
          return m ? { y: Number(m[2]), m: month.indexOf(m[1]) } : null;
        };
        const aa = parse(a),
          bb = parse(b);
        return aa && bb
          ? aa.y - bb.y || aa.m - bb.m
          : a.localeCompare(b, "id", { numeric: true });
      }),
    [activeStudents],
  );
  const visibleStudents = useMemo(
    () =>
      activeStudents.filter(
        (s) =>
          (classFilter === "Semua" || studentClass(s) === classFilter) &&
          `${s.nama} ${s.nis}`
            .toLocaleLowerCase("id-ID")
            .includes(search.trim().toLocaleLowerCase("id-ID")),
      ),
    [activeStudents, classFilter, search],
  );
  const babMap = useMemo(
    () =>
      new Map(
        babGrades.map((g) => [`${g.siswa_id}|${g.kategori}|${g.bab}`, g]),
      ),
    [babGrades],
  );
  const examMap = useMemo(
    () =>
      new Map(
        examGrades.map((g) => [
          `${g.siswa_id}|${g.jenis_id}|${g.percobaan}`,
          g,
        ]),
      ),
    [examGrades],
  );

  const saveBab = async (student: Student, bab: number, raw: string) => {
    if (!periodId || !editable) return;
    const key = `${student.id}|${category}|${bab}`;
    const parsed = raw.trim() === "" ? null : Number(raw);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) {
      setError("Nilai harus berupa angka nol atau lebih.");
      return;
    }
    const old = babMap.get(key);
    setSaving(key);
    setError("");
    setNotice("");
    try {
      const rows = await rest<BabGrade[]>(
        "nilai_bab",
        "on_conflict=siswa_id,kategori,periode_id,bab&select=id,siswa_id,kategori,periode_id,bab,nilai",
        {
          method: "POST",
          headers: {
            Prefer: "resolution=merge-duplicates,return=representation",
          },
          body: JSON.stringify({
            siswa_id: student.id,
            kategori: category,
            periode_id: periodId,
            bab,
            nilai: parsed,
          }),
        },
      );
      const saved = rows?.[0];
      setBabGrades((prev) => [
        ...prev.filter(
          (g) =>
            !(
              g.siswa_id === student.id &&
              g.kategori === category &&
              g.bab === bab
            ),
        ),
        ...(saved ? [saved] : []),
      ]);
      setDraftValues((prev) => ({ ...prev, [key]: raw }));
      setNotice(`Nilai ${student.nama}, ${category} Bab ${bab} tersimpan.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nilai gagal disimpan.");
    } finally {
      setSaving(null);
    }
  };

  const saveExam = async (
    student: Student,
    exam: ExamType,
    attempt: number,
    raw: string,
  ) => {
    if (!periodId || !editable) return;
    const parsed = raw.trim() === "" ? null : Number(raw);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) {
      setError("Nilai harus berupa angka nol atau lebih.");
      return;
    }
    const key = `${student.id}|${exam.id}|${attempt}`;
    setSaving(key);
    setError("");
    setNotice("");
    try {
      const rows = await rest<ExamGrade[]>(
        "nilai_ujian",
        "on_conflict=siswa_id,jenis_id,periode_id,percobaan&select=id,siswa_id,jenis_id,periode_id,percobaan,nilai",
        {
          method: "POST",
          headers: {
            Prefer: "resolution=merge-duplicates,return=representation",
          },
          body: JSON.stringify({
            siswa_id: student.id,
            jenis_id: exam.id,
            periode_id: periodId,
            percobaan: attempt,
            nilai: parsed,
          }),
        },
      );
      const saved = rows?.[0];
      setExamGrades((prev) => [
        ...prev.filter(
          (g) =>
            !(
              g.siswa_id === student.id &&
              g.jenis_id === exam.id &&
              g.percobaan === attempt
            ),
        ),
        ...(saved ? [saved] : []),
      ]);
      setDraftValues((prev) => ({ ...prev, [key]: raw }));
      setNotice(`Nilai ${student.nama}, ${exam.label} tersimpan.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nilai gagal disimpan.");
    } finally {
      setSaving(null);
    }
  };

  const createPeriod = async () => {
    const label = newPeriod.trim();
    if (!label) return;
    setError("");
    try {
      const rows = await rest<Period[]>(
        "periode_penilaian",
        "select=id,label,status,urutan",
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            label,
            status: "berjalan",
            urutan: periods.length + 1,
          }),
        },
      );
      setNewPeriod("");
      if (rows?.[0]) {
        setPeriods((p) => [rows[0], ...p]);
        setPeriodId(rows[0].id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuat periode.");
    }
  };

  const togglePeriod = async () => {
    if (!activePeriod || userRole !== "admin") return;
    const status = activePeriod.status === "berjalan" ? "selesai" : "berjalan";
    try {
      await rest("periode_penilaian", `id=eq.${activePeriod.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setPeriods((p) =>
        p.map((x) => (x.id === activePeriod.id ? { ...x, status } : x)),
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Gagal mengubah status periode.",
      );
    }
  };

  const categoryInfo = categories.find((c) => c.id === category)!;
  const ujikomTypes = examTypes.filter((x) => x.kategori === "ujikom");
  const shikenTypes = examTypes
    .filter((x) => x.kategori === "shiken" && x.kelas_id === shikenClassId)
    .sort(
      (a, b) =>
        a.urutan - b.urutan ||
        a.label.localeCompare(b.label, "id", { numeric: true }),
    );
  const shikenStudents = visibleStudents.filter(
    (student) => student.kelas_id === shikenClassId,
  );

  const createShiken = async () => {
    if (userRole !== "admin" || !shikenClassId) return;
    const start = Number(newShikenStart);
    const end = Number(newShikenEnd);
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 1 ||
      end > 50 ||
      end < start
    ) {
      setError(
        "Rentang bab harus bilangan bulat 1–50 dan bab akhir tidak boleh lebih kecil dari bab awal.",
      );
      return;
    }
    const label = newShikenLabel.trim() || `Shiken ${shikenTypes.length + 1}`;
    setCreatingShiken(true);
    setError("");
    setNotice("");
    try {
      const rows = await rest<ExamType[]>(
        "jenis_ujian",
        "select=id,kategori,kode,label,urutan,bab_awal,bab_akhir,max_remedial,kelas_id",
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            kategori: "shiken",
            kode: `shiken-${shikenClassId.slice(0, 8)}-${Date.now()}`,
            label,
            urutan: shikenTypes.length + 1,
            bab_awal: start,
            bab_akhir: end,
            max_remedial: 0,
            status_spesifikasi: "ditetapkan_pengguna",
            aktif: true,
            kelas_id: shikenClassId,
          }),
        },
      );
      if (!rows?.[0]) throw new Error("Shiken tidak berhasil dibuat.");
      setExamTypes((prev) => [...prev, rows[0]]);
      setNewShikenLabel("");
      setNewShikenStart(String(Math.min(50, end + 1)));
      setNewShikenEnd(String(Math.min(50, end + 5)));
      setNotice(
        `${label} untuk ${classRows.find((c) => c.id === shikenClassId)?.nama || "kelas"} berhasil ditambahkan.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menambahkan Shiken.");
    } finally {
      setCreatingShiken(false);
    }
  };

  const deleteShiken = async (exam: ExamType) => {
    if (userRole !== "admin") return;
    const ok = window.confirm(
      `Hapus ${exam.label} (Bab ${exam.bab_awal}–${exam.bab_akhir})? Ujian akan disembunyikan dari tabel aktif. Nilai yang sudah tersimpan tetap dipertahankan sebagai arsip.`,
    );
    if (!ok) return;
    setError("");
    setNotice("");
    try {
      await rest("jenis_ujian", `id=eq.${exam.id}`, {
        method: "PATCH",
        body: JSON.stringify({ aktif: false, status_spesifikasi: "legacy" }),
      });
      setExamTypes((prev) => prev.filter((x) => x.id !== exam.id));
      setNotice(
        `${exam.label} dihapus dari daftar aktif. Nilai historis tetap tersimpan.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus Shiken.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" /> Penilaian
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Nilai tersimpan langsung di database Supabase.
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold"
        >
          <RefreshCw className="w-4 h-4" /> Muat ulang
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategory(c.id)}
            className={`rounded-xl px-4 py-2 text-sm font-bold border ${category === c.id ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-200 text-slate-700"}`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <section className="rounded-2xl border bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-3 items-end">
          <label className="text-xs font-semibold text-slate-600">
            Periode
            <select
              className="mt-1 block rounded-lg border p-2 min-w-52"
              value={periodId}
              onChange={(e) => setPeriodId(e.target.value)}
            >
              <option value="">Pilih periode</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.status})
                </option>
              ))}
            </select>
          </label>
          {userRole === "admin" && (
            <>
              <label className="text-xs font-semibold text-slate-600">
                Periode baru
                <input
                  className="mt-1 block rounded-lg border p-2"
                  placeholder="Contoh: November 2026"
                  value={newPeriod}
                  onChange={(e) => setNewPeriod(e.target.value)}
                />
              </label>
              <button
                onClick={() => void createPeriod()}
                className="rounded-lg bg-blue-600 text-white px-3 py-2 text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Buat periode
              </button>
              {activePeriod && (
                <button
                  onClick={() => void togglePeriod()}
                  className="rounded-lg border px-3 py-2 text-xs font-bold"
                >
                  {activePeriod.status === "berjalan"
                    ? "Kunci periode"
                    : "Buka periode"}
                </button>
              )}
            </>
          )}
        </div>
        <p className="text-xs text-slate-500">
          {categoryInfo.desc}{" "}
          {activePeriod
            ? `Periode ${activePeriod.label} — ${activePeriod.status}.`
            : "Buat atau pilih periode untuk mulai."}
        </p>
        {category === "shiken" && (
          <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs font-semibold text-slate-600">
                Kelas Shiken
                <select
                  className="mt-1 block min-w-48 rounded-lg border bg-white p-2"
                  value={shikenClassId}
                  onChange={(e) => setShikenClassId(e.target.value)}
                >
                  <option value="">Pilih kelas</option>
                  {classRows.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama}
                    </option>
                  ))}
                </select>
              </label>
              {userRole === "admin" && (
                <>
                  <label className="text-xs font-semibold text-slate-600">
                    Nama ujian
                    <input
                      className="mt-1 block rounded-lg border bg-white p-2"
                      placeholder={`Shiken ${shikenTypes.length + 1}`}
                      value={newShikenLabel}
                      onChange={(e) => setNewShikenLabel(e.target.value)}
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Bab awal
                    <input
                      className="mt-1 block w-24 rounded-lg border bg-white p-2"
                      type="number"
                      min="1"
                      max="50"
                      value={newShikenStart}
                      onChange={(e) => setNewShikenStart(e.target.value)}
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Bab akhir
                    <input
                      className="mt-1 block w-24 rounded-lg border bg-white p-2"
                      type="number"
                      min="1"
                      max="50"
                      value={newShikenEnd}
                      onChange={(e) => setNewShikenEnd(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={!shikenClassId || creatingShiken}
                    onClick={() => void createShiken()}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    {creatingShiken ? "Menambahkan…" : "Tambah Shiken"}
                  </button>
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Setiap kelas memiliki daftar Shiken sendiri. Rentang bab dapat
              berbeda antar kelas, termasuk rentang rapel seperti 1–10 atau 1–6.
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-3 items-center">
          <label className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              className="pl-9 pr-3 py-2 border rounded-lg text-sm"
              placeholder="Cari nama / NIS"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Kelas / bulan masuk
            <select
              aria-label="Filter kelas atau bulan masuk"
              className="ml-2 border rounded-lg px-3 py-2 text-sm font-normal"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="Semua">Semua kelas</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <span className="text-xs text-slate-500">
            {visibleStudents.length} siswa aktif
          </span>
        </div>
      </section>
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 flex gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 flex gap-2">
          <Check className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}
      {!periodId && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Belum ada periode penilaian. Admin perlu membuat periode terlebih
          dahulu.
        </div>
      )}
      {loading ? (
        <div className="p-8 text-center text-slate-500">
          <Loader2 className="inline w-5 h-5 animate-spin" /> Memuat data…
        </div>
      ) : (
        periodId && (
          <>
            {category === "ujikom" ? (
              <div className="space-y-4">
                {ujikomTypes.map((exam) => (
                  <div
                    key={exam.id}
                    className="rounded-2xl border bg-white overflow-hidden"
                  >
                    <div className="p-3 bg-slate-50 border-b font-bold text-sm">
                      {exam.label}{" "}
                      {exam.bab_awal && exam.bab_akhir
                        ? `(Bab ${exam.bab_awal}–${exam.bab_akhir})`
                        : ""}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="p-3 text-left">Nama siswa</th>
                            <th className="p-3">Nilai ujian</th>
                            <th className="p-3">Remedial 1</th>
                            <th className="p-3">Remedial 2</th>
                            <th className="p-3">Rata-rata</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleStudents.map((student) => {
                            const values = [0, 1, 2].map(
                              (a) =>
                                examMap.get(`${student.id}|${exam.id}|${a}`)
                                  ?.nilai ?? null,
                            );
                            return (
                              <tr key={student.id} className="border-t">
                                <td className="p-3 font-semibold whitespace-nowrap">
                                  {student.nama}
                                  <div className="text-slate-400 font-normal">
                                    {student.nis}
                                  </div>
                                </td>
                                {values.map((v, i) => (
                                  <td key={i} className="p-2">
                                    <input
                                      aria-label={`${student.nama} ${exam.label} percobaan ${i}`}
                                      disabled={!editable}
                                      type="number"
                                      inputMode="decimal"
                                      min="0"
                                      step="0.01"
                                      value={
                                        draftValues[
                                          `${student.id}|${exam.id}|${i}`
                                        ] ??
                                        v ??
                                        ""
                                      }
                                      onChange={(e) =>
                                        setDraftValues((prev) => ({
                                          ...prev,
                                          [`${student.id}|${exam.id}|${i}`]:
                                            e.target.value,
                                        }))
                                      }
                                      onBlur={(e) =>
                                        void saveExam(
                                          student,
                                          exam,
                                          i,
                                          e.currentTarget.value,
                                        )
                                      }
                                      className="box-border h-9 w-20 appearance-auto rounded-md border border-slate-400 bg-white px-2 py-1 text-center text-sm font-semibold text-slate-900 shadow-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                    />
                                  </td>
                                ))}
                                <td className="p-3 text-center font-semibold bg-blue-50">
                                  {fmt(average(values))}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            ) : category === "shiken" ? (
              <div className="rounded-2xl border bg-white overflow-hidden">
                <div className="p-3 border-b bg-slate-50 text-xs text-slate-600">
                  Nilai Shiken ditampilkan khusus untuk kelas yang dipilih.
                  Setiap ujian menggunakan rentang bab yang ditetapkan Admin.
                </div>
                {!shikenClassId ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Pilih kelas untuk melihat Shiken.
                  </div>
                ) : shikenTypes.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada Shiken untuk kelas ini. Admin dapat menambahkannya
                    di atas.
                  </div>
                ) : (
                  <div className="overflow-auto max-h-[70vh]">
                    <table className="text-xs border-collapse min-w-max">
                      <thead className="sticky top-0 z-10 bg-slate-100">
                        <tr>
                          <th className="sticky left-0 z-20 bg-slate-100 p-2 text-left min-w-48">
                            Nama siswa
                          </th>
                          {shikenTypes.map((exam) => (
                            <th
                              key={exam.id}
                              className="p-2 min-w-28 text-center"
                            >
                              <div>{exam.label}</div>
                              <div className="font-normal text-slate-500">
                                Bab {exam.bab_awal}–{exam.bab_akhir}
                              </div>
                              {userRole === "admin" && (
                                <button
                                  onClick={() => void deleteShiken(exam)}
                                  className="mt-1 rounded-md border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-50"
                                >
                                  Hapus ujian
                                </button>
                              )}
                            </th>
                          ))}
                          <th className="sticky right-0 bg-blue-50 p-2 min-w-24">
                            Rata-rata
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {shikenStudents.map((student) => {
                          const values = shikenTypes.map(
                            (exam) =>
                              examMap.get(`${student.id}|${exam.id}|0`)
                                ?.nilai ?? null,
                          );
                          return (
                            <tr
                              key={student.id}
                              className="border-t hover:bg-slate-50"
                            >
                              <td className="sticky left-0 bg-white p-2 font-semibold border-r">
                                {student.nama}
                                <div className="text-slate-400 font-normal">
                                  {student.nis}
                                </div>
                              </td>
                              {shikenTypes.map((exam, index) => {
                                const key = `${student.id}|${exam.id}|0`;
                                const value = values[index];
                                return (
                                  <td key={exam.id} className="p-1">
                                    <input
                                      aria-label={`${student.nama} ${exam.label}`}
                                      disabled={!editable}
                                      type="number"
                                      inputMode="decimal"
                                      min="0"
                                      step="0.01"
                                      value={draftValues[key] ?? value ?? ""}
                                      onChange={(e) =>
                                        setDraftValues((prev) => ({
                                          ...prev,
                                          [key]: e.target.value,
                                        }))
                                      }
                                      onBlur={(e) =>
                                        void saveExam(
                                          student,
                                          exam,
                                          0,
                                          e.currentTarget.value,
                                        )
                                      }
                                      className="box-border h-9 w-20 appearance-auto rounded-md border border-slate-400 bg-white px-2 py-1 text-center text-sm font-semibold text-slate-900 shadow-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                    />
                                    {saving === key && (
                                      <Loader2 className="w-3 h-3 animate-spin mx-auto" />
                                    )}
                                  </td>
                                );
                              })}
                              <td className="sticky right-0 bg-blue-50 p-2 text-center font-bold">
                                {fmt(average(values))}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border bg-white overflow-hidden">
                <div className="p-3 border-b bg-slate-50 text-xs text-slate-600">
                  Masukkan nilai per bab. Kosongkan input untuk mengosongkan
                  nilai. Rata-rata dihitung dari bab yang sudah terisi; nilai
                  kosong tidak dihitung.
                </div>
                <div className="overflow-auto max-h-[70vh]">
                  <table className="text-xs border-collapse min-w-max">
                    <thead className="sticky top-0 z-10 bg-slate-100">
                      <tr>
                        <th className="sticky left-0 z-20 bg-slate-100 p-2 text-left min-w-48">
                          Nama siswa
                        </th>
                        {Array.from({ length: 50 }, (_, i) => (
                          <th key={i} className="p-2 min-w-16 text-center">
                            Bab {i + 1}
                          </th>
                        ))}
                        <th className="sticky right-0 bg-blue-50 p-2 min-w-24">
                          Rata-rata
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleStudents.map((student) => {
                        const values = Array.from(
                          { length: 50 },
                          (_, i) =>
                            babMap.get(`${student.id}|${category}|${i + 1}`)
                              ?.nilai ?? null,
                        );
                        return (
                          <tr
                            key={student.id}
                            className="border-t hover:bg-slate-50"
                          >
                            <td className="sticky left-0 bg-white p-2 font-semibold border-r">
                              {student.nama}
                              <div className="text-slate-400 font-normal">
                                {student.nis}
                              </div>
                            </td>
                            {values.map((v, i) => {
                              const key = `${student.id}|${category}|${i + 1}`;
                              return (
                                <td key={i} className="p-1">
                                  <input
                                    aria-label={`${student.nama} ${category} Bab ${i + 1}`}
                                    disabled={!editable}
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    value={draftValues[key] ?? v ?? ""}
                                    onChange={(e) =>
                                      setDraftValues((prev) => ({
                                        ...prev,
                                        [key]: e.target.value,
                                      }))
                                    }
                                    onBlur={(e) =>
                                      void saveBab(
                                        student,
                                        i + 1,
                                        e.currentTarget.value,
                                      )
                                    }
                                    className="box-border h-9 w-16 appearance-auto rounded-md border border-slate-400 bg-white px-1 py-1 text-center text-sm font-semibold text-slate-900 shadow-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                  />
                                  {saving === key && (
                                    <Loader2 className="w-3 h-3 animate-spin mx-auto" />
                                  )}
                                </td>
                              );
                            })}
                            <td className="sticky right-0 bg-blue-50 p-2 text-center font-bold">
                              {fmt(average(values))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
};
