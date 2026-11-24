import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, BookOpen, Check, Loader2, Plus, RefreshCw, Search } from 'lucide-react';
import { rest } from '../utils/supabase';
import { UserRole } from '../types/auth';

type Category = 'ujikom' | 'shiken' | 'kanji' | 'kotoba';
type Period = { id: string; label: string; status: 'berjalan' | 'selesai'; urutan: number };
type Student = { id: string; nis: string; nama: string; status: string; kelas_id: string | null; kelas?: { nama: string } | null };
type BabGrade = { id: string; siswa_id: string; kategori: 'shiken' | 'kanji' | 'kotoba'; periode_id: string; bab: number; nilai: number | null };
type ExamType = { id: string; kategori: string; kode: string; label: string; urutan: number; bab_awal: number | null; bab_akhir: number | null; max_remedial: number };
type ExamGrade = { id: string; siswa_id: string; jenis_id: string; periode_id: string; percobaan: number; nilai: number | null };

const categories: { id: Category; label: string; desc: string }[] = [
  { id: 'ujikom', label: 'Ujikom', desc: 'Ujikom 1 Bab 1–25 dan Ujikom 2 Bab 26–50, masing-masing maksimal dua remedial.' },
  { id: 'shiken', label: 'Shiken', desc: 'Nilai per Bab 1–50. Tanpa remedial.' },
  { id: 'kanji', label: 'Kanji', desc: 'Nilai per Bab 1–50. Tanpa remedial.' },
  { id: 'kotoba', label: 'Kotoba', desc: 'Nilai per Bab 1–50. Tanpa remedial.' },
];
const average = (values: (number | null | undefined)[]) => {
  const filled = values.filter((v): v is number => v !== null && v !== undefined && Number.isFinite(Number(v)));
  return filled.length ? filled.reduce((sum, v) => sum + Number(v), 0) / filled.length : null;
};
const fmt = (value: number | null) => value === null ? '—' : value.toLocaleString('id-ID', { maximumFractionDigits: 2 });

export const AssessmentTab: React.FC<{ userRole: UserRole }> = ({ userRole }) => {
  const [category, setCategory] = useState<Category>('ujikom');
  const [periods, setPeriods] = useState<Period[]>([]);
  const [periodId, setPeriodId] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [babGrades, setBabGrades] = useState<BabGrade[]>([]);
  const [examTypes, setExamTypes] = useState<ExamType[]>([]);
  const [examGrades, setExamGrades] = useState<ExamGrade[]>([]);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('Semua');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  // Draft lokal membuat input controlled tetap dapat diketik sebelum disimpan saat blur.
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [newPeriod, setNewPeriod] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [p, s, jt] = await Promise.all([
        rest<Period[]>('periode_penilaian', 'select=id,label,status,urutan&order=urutan.desc,label.desc'),
        rest<Student[]>('siswa', 'select=id,nis,nama,status,kelas_id,kelas:kelas(nama)&order=nama.asc'),
        rest<ExamType[]>('jenis_ujian', 'select=id,kategori,kode,label,urutan,bab_awal,bab_akhir,max_remedial&aktif=eq.true&order=urutan.asc'),
      ]);
      setPeriods(p || []); setStudents(s || []); setExamTypes(jt || []);
      const nextPeriod = periodId && p.some(x => x.id === periodId) ? periodId : p[0]?.id || '';
      setPeriodId(nextPeriod);
      if (nextPeriod) {
        const [bg, eg] = await Promise.all([
          rest<BabGrade[]>('nilai_bab', `select=id,siswa_id,kategori,periode_id,bab,nilai&periode_id=eq.${nextPeriod}&order=bab.asc`),
          rest<ExamGrade[]>('nilai_ujian', `select=id,siswa_id,jenis_id,periode_id,percobaan,nilai&periode_id=eq.${nextPeriod}`),
        ]);
        setBabGrades(bg || []); setExamGrades(eg || []);
      } else { setBabGrades([]); setExamGrades([]); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal memuat data penilaian.'); }
    finally { setLoading(false); }
  }, [periodId]);

  useEffect(() => { void load(); }, []); // initial load; period changes are loaded below
  useEffect(() => {
    if (!periodId) return;
    let alive = true;
    (async () => {
      try {
        const [bg, eg] = await Promise.all([
          rest<BabGrade[]>('nilai_bab', `select=id,siswa_id,kategori,periode_id,bab,nilai&periode_id=eq.${periodId}&order=bab.asc`),
          rest<ExamGrade[]>('nilai_ujian', `select=id,siswa_id,jenis_id,periode_id,percobaan,nilai&periode_id=eq.${periodId}`),
        ]);
        if (alive) { setBabGrades(bg || []); setExamGrades(eg || []); }
      } catch (e) { if (alive) setError(e instanceof Error ? e.message : 'Gagal memuat nilai.'); }
    })();
    return () => { alive = false; };
  }, [periodId]);

  const activePeriod = periods.find(p => p.id === periodId);
  const editable = userRole === 'admin' || activePeriod?.status === 'berjalan';
  const classes = useMemo(() => {
    const monthOrder = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
    const monthIndex = (label: string) => monthOrder.findIndex(month => label.toLocaleLowerCase('id-ID').includes(month));
    const yearOf = (label: string) => Number(label.match(/\b(20\d{2})\b/)?.[1] || 0);
    return Array.from(new Set(students.map(s => s.kelas?.nama).filter((x): x is string => Boolean(x))))
      .sort((a, b) => {
        const yearDiff = yearOf(a) - yearOf(b);
        if (yearDiff) return yearDiff;
        const aMonth = monthIndex(a); const bMonth = monthIndex(b);
        if (aMonth !== bMonth && aMonth >= 0 && bMonth >= 0) return aMonth - bMonth;
        if (aMonth >= 0 && bMonth < 0) return -1;
        if (bMonth >= 0 && aMonth < 0) return 1;
        return a.localeCompare(b, 'id');
      });
  }, [students]);
  const visibleStudents = useMemo(() => students.filter(s =>
    (s.status === 'Aktif') && (classFilter === 'Semua' || s.kelas?.nama === classFilter) &&
    (`${s.nama} ${s.nis}`.toLowerCase().includes(search.toLowerCase()))
  ), [students, classFilter, search]);
  const babMap = useMemo(() => new Map(babGrades.map(g => [`${g.siswa_id}|${g.kategori}|${g.bab}`, g])), [babGrades]);
  const examMap = useMemo(() => new Map(examGrades.map(g => [`${g.siswa_id}|${g.jenis_id}|${g.percobaan}`, g])), [examGrades]);

  const saveBab = async (student: Student, bab: number, raw: string) => {
    if (!periodId || !editable) return;
    const key = `${student.id}|${category}|${bab}`; const parsed = raw.trim() === '' ? null : Number(raw);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) { setError('Nilai harus berupa angka nol atau lebih.'); return; }
    const old = babMap.get(key);
    setSaving(key); setError(''); setNotice('');
    try {
      const rows = await rest<BabGrade[]>('nilai_bab', 'on_conflict=siswa_id,kategori,periode_id,bab&select=id,siswa_id,kategori,periode_id,bab,nilai', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({ siswa_id: student.id, kategori: category, periode_id: periodId, bab, nilai: parsed }),
      });
      const saved = rows?.[0];
      setBabGrades(prev => [...prev.filter(g => !(g.siswa_id === student.id && g.kategori === category && g.bab === bab)), ...(saved ? [saved] : [])]);
      setDraftValues(prev => ({ ...prev, [key]: raw }));
      setNotice(`Nilai ${student.nama}, ${category} Bab ${bab} tersimpan.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Nilai gagal disimpan.'); }
    finally { setSaving(null); }
  };

  const saveExam = async (student: Student, exam: ExamType, attempt: number, raw: string) => {
    if (!periodId || !editable) return;
    const parsed = raw.trim() === '' ? null : Number(raw);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) { setError('Nilai harus berupa angka nol atau lebih.'); return; }
    const key = `${student.id}|${exam.id}|${attempt}`; setSaving(key); setError(''); setNotice('');
    try {
      const rows = await rest<ExamGrade[]>('nilai_ujian', 'on_conflict=siswa_id,jenis_id,periode_id,percobaan&select=id,siswa_id,jenis_id,periode_id,percobaan,nilai', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({ siswa_id: student.id, jenis_id: exam.id, periode_id: periodId, percobaan: attempt, nilai: parsed }),
      });
      const saved = rows?.[0];
      setExamGrades(prev => [...prev.filter(g => !(g.siswa_id === student.id && g.jenis_id === exam.id && g.percobaan === attempt)), ...(saved ? [saved] : [])]);
      setDraftValues(prev => ({ ...prev, [key]: raw }));
      setNotice(`Nilai ${student.nama}, ${exam.label} tersimpan.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Nilai gagal disimpan.'); }
    finally { setSaving(null); }
  };

  const createPeriod = async () => {
    const label = newPeriod.trim(); if (!label) return;
    setError('');
    try {
      const rows = await rest<Period[]>('periode_penilaian', 'select=id,label,status,urutan', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ label, status: 'berjalan', urutan: periods.length + 1 }) });
      setNewPeriod(''); if (rows?.[0]) { setPeriods(p => [rows[0], ...p]); setPeriodId(rows[0].id); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal membuat periode.'); }
  };

  const togglePeriod = async () => {
    if (!activePeriod || userRole !== 'admin') return;
    const status = activePeriod.status === 'berjalan' ? 'selesai' : 'berjalan';
    try {
      await rest('periode_penilaian', `id=eq.${activePeriod.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setPeriods(p => p.map(x => x.id === activePeriod.id ? { ...x, status } : x));
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal mengubah status periode.'); }
  };

  const categoryInfo = categories.find(c => c.id === category)!;
  const ujikomTypes = examTypes.filter(x => x.kategori === 'ujikom');

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-black text-slate-900 flex items-center gap-2"><BookOpen className="w-5 h-5 text-blue-600"/> Penilaian</h2><p className="text-xs text-slate-500 mt-1">Nilai tersimpan langsung di database Supabase.</p></div>
      <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold"><RefreshCw className="w-4 h-4"/> Muat ulang</button>
    </div>
    <div className="flex flex-wrap gap-2">{categories.map(c => <button key={c.id} onClick={() => setCategory(c.id)} className={`rounded-xl px-4 py-2 text-sm font-bold border ${category === c.id ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-700'}`}>{c.label}</button>)}</div>
    <section className="rounded-2xl border bg-white p-4 space-y-3">
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-xs font-semibold text-slate-600">Periode<select className="mt-1 block rounded-lg border p-2 min-w-52" value={periodId} onChange={e => setPeriodId(e.target.value)}><option value="">Pilih periode</option>{periods.map(p => <option key={p.id} value={p.id}>{p.label} ({p.status})</option>)}</select></label>
        {userRole === 'admin' && <><label className="text-xs font-semibold text-slate-600">Periode baru<input className="mt-1 block rounded-lg border p-2" placeholder="Contoh: November 2026" value={newPeriod} onChange={e => setNewPeriod(e.target.value)}/></label><button onClick={() => void createPeriod()} className="rounded-lg bg-blue-600 text-white px-3 py-2 text-xs font-bold inline-flex items-center gap-1"><Plus className="w-4 h-4"/> Buat periode</button>{activePeriod && <button onClick={() => void togglePeriod()} className="rounded-lg border px-3 py-2 text-xs font-bold">{activePeriod.status === 'berjalan' ? 'Kunci periode' : 'Buka periode'}</button>}</>}
      </div>
      <p className="text-xs text-slate-500">{categoryInfo.desc} {activePeriod ? `Periode ${activePeriod.label} — ${activePeriod.status}.` : 'Buat atau pilih periode untuk mulai.'}</p>
      <div className="flex flex-wrap gap-3 items-center"><label className="relative"><Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400"/><input className="pl-9 pr-3 py-2 border rounded-lg text-sm" placeholder="Cari nama / NIS" value={search} onChange={e => setSearch(e.target.value)}/></label><select className="border rounded-lg px-3 py-2 text-sm" value={classFilter} onChange={e => setClassFilter(e.target.value)}><option>Semua</option>{classes.map(c => <option key={c}>{c}</option>)}</select><span className="text-xs text-slate-500">{visibleStudents.length} siswa aktif</span></div>
    </section>
    {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0"/>{error}</div>}
    {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 flex gap-2"><Check className="w-4 h-4 shrink-0"/>{notice}</div>}
    {!periodId && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Belum ada periode penilaian. Admin perlu membuat periode terlebih dahulu.</div>}
    {!loading && periodId && !editable && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Periode ini sudah dikunci. Hanya Admin yang dapat mengubah nilai.</div>}
    {loading ? <div className="p-8 text-center text-slate-500"><Loader2 className="inline w-5 h-5 animate-spin"/> Memuat data…</div> : periodId && <>
      {category === 'ujikom' ? <div className="space-y-4">{ujikomTypes.length === 0 && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Jenis Ujikom belum tersedia di tabel jenis_ujian. Periksa seed/configuration database.</div>}{ujikomTypes.map(exam => <div key={exam.id} className="rounded-2xl border bg-white overflow-hidden"><div className="p-3 bg-slate-50 border-b font-bold text-sm">{exam.label} {exam.bab_awal && exam.bab_akhir ? `(Bab ${exam.bab_awal}–${exam.bab_akhir})` : ''}</div><div className="overflow-x-auto"><table className="min-w-full text-xs"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3 text-left">Nama siswa</th><th className="p-3">Nilai ujian</th><th className="p-3">Remedial 1</th><th className="p-3">Remedial 2</th><th className="p-3">Catatan</th></tr></thead><tbody>{visibleStudents.map(student => { const values = [0,1,2].map(a => examMap.get(`${student.id}|${exam.id}|${a}`)?.nilai ?? null); return <tr key={student.id} className="border-t"><td className="p-3 font-semibold whitespace-nowrap">{student.nama}<div className="text-slate-400 font-normal">{student.nis}</div></td>{values.map((v,i) => <td key={i} className="p-2"><input aria-label={`${student.nama} ${exam.label} percobaan ${i}`} disabled={!editable || saving === `${student.id}|${exam.id}|${i}`} type="number" min="0" step="0.01" value={draftValues[`${student.id}|${exam.id}|${i}`] ?? (v ?? '')} onChange={e => setDraftValues(prev => ({ ...prev, [`${student.id}|${exam.id}|${i}`]: e.target.value }))} onBlur={e => void saveExam(student,exam,i,e.currentTarget.value)} className="w-20 rounded border px-2 py-1 text-center disabled:bg-slate-100"/></td>)}<td className="p-3 text-center text-slate-400">Rumus menunggu ketetapan</td></tr>; })}</tbody></table></div></div>)}</div> : <div className="rounded-2xl border bg-white overflow-hidden"><div className="p-3 border-b bg-slate-50 text-xs text-slate-600">Masukkan nilai per bab. Kosongkan input untuk mengosongkan nilai. Rata-rata dihitung dari bab yang sudah terisi; nilai kosong tidak dihitung.</div><div className="overflow-auto max-h-[70vh]"><table className="text-xs border-collapse min-w-max"><thead className="sticky top-0 z-10 bg-slate-100"><tr><th className="sticky left-0 z-20 bg-slate-100 p-2 text-left min-w-48">Nama siswa</th>{Array.from({length:50},(_,i)=><th key={i} className="p-2 min-w-16 text-center">Bab {i+1}</th>)}<th className="sticky right-0 bg-blue-50 p-2 min-w-24">Rata-rata</th></tr></thead><tbody>{visibleStudents.map(student => { const values = Array.from({length:50},(_,i)=>babMap.get(`${student.id}|${category}|${i+1}`)?.nilai ?? null); return <tr key={student.id} className="border-t hover:bg-slate-50"><td className="sticky left-0 bg-white p-2 font-semibold border-r">{student.nama}<div className="text-slate-400 font-normal">{student.nis}</div></td>{values.map((v,i)=>{const key=`${student.id}|${category}|${i+1}`;return <td key={i} className="p-1"><input aria-label={`${student.nama} ${category} Bab ${i+1}`} disabled={!editable || saving===key} type="number" min="0" step="0.01" value={draftValues[key] ?? (v ?? '')} onChange={e=>setDraftValues(prev=>({...prev,[key]:e.target.value}))} onBlur={e=>void saveBab(student,i+1,e.currentTarget.value)} className="w-14 rounded border px-1 py-1 text-center disabled:bg-slate-100"/>{saving===key&&<Loader2 className="w-3 h-3 animate-spin mx-auto"/>}</td>;})}<td className="sticky right-0 bg-blue-50 p-2 text-center font-bold">{fmt(average(values))}</td></tr>;})}</tbody></table></div></div>}
    </>}
    <p className="text-[11px] text-slate-500">Rumus rata-rata Ujikom dan skala nilai belum ditetapkan. Tidak ada batas maksimum nilai yang dipaksakan selama skala belum ditentukan.</p>
  </div>;
};
