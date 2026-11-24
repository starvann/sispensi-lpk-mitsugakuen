import React, { useState } from 'react';
import { SiswaLPK } from '../types/student';
import {
  Users,
  TrendingUp,
  Award,
  Briefcase,
  Calendar,
  Layers,
  ChevronRight,
  Filter,
} from 'lucide-react';

interface AnalyticsChartsProps {
  students: SiswaLPK[];
  onOpenDrilldown: (title: string, subtitle: string, filteredStudents: SiswaLPK[]) => void;
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({
  students,
  onOpenDrilldown,
}) => {
  const [jobCategoryView, setJobCategoryView] = useState<'kelamin' | 'pekerjaan' | 'so'>('pekerjaan');
  const [selectedYear, setSelectedYear] = useState<string>('2026');

  // 1. Data Pendaftaran per Bulan & per Tahun
  const monthlyData: Record<string, SiswaLPK[]> = {};
  const yearlyData: Record<string, SiswaLPK[]> = {};

  students.forEach((s) => {
    const date = new Date(s.tanggalDaftar || '2026-01-01');
    const year = isNaN(date.getFullYear()) ? '2026' : date.getFullYear().toString();
    const monthYear = date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });

    if (!yearlyData[year]) yearlyData[year] = [];
    yearlyData[year].push(s);

    if (year === selectedYear) {
      if (!monthlyData[monthYear]) monthlyData[monthYear] = [];
      monthlyData[monthYear].push(s);
    }
  });

  // Urutan bulan standar
  const monthsOrder = [
    `Jan ${selectedYear}`,
    `Feb ${selectedYear}`,
    `Mar ${selectedYear}`,
    `Apr ${selectedYear}`,
    `Mei ${selectedYear}`,
    `Jun ${selectedYear}`,
    `Jul ${selectedYear}`,
    `Agu ${selectedYear}`,
    `Sep ${selectedYear}`,
    `Okt ${selectedYear}`,
    `Nov ${selectedYear}`,
    `Des ${selectedYear}`,
  ];

  // 2. Data Lolos Job (Filter Siswa Lolos Job)
  const lolosJobStudents = students.filter(
    (s) => s.status === 'Lolos Job' || s.job.status === 'Lolos Job'
  );

  // Group by Kelamin
  const jobByGender: Record<string, SiswaLPK[]> = {
    'Laki-laki': lolosJobStudents.filter((s) => s.kelamin === 'Laki-laki'),
    'Perempuan': lolosJobStudents.filter((s) => s.kelamin === 'Perempuan'),
  };

  // Group by Jenis Pekerjaan
  const jobByPekerjaan: Record<string, SiswaLPK[]> = {};
  lolosJobStudents.forEach((s) => {
    const job = s.job.jenisPekerjaan || 'Lainnya';
    if (!jobByPekerjaan[job]) jobByPekerjaan[job] = [];
    jobByPekerjaan[job].push(s);
  });

  // Group by SO
  const jobBySO: Record<string, SiswaLPK[]> = {};
  lolosJobStudents.forEach((s) => {
    const so = s.job.so || 'Tanpa SO';
    if (!jobBySO[so]) jobBySO[so] = [];
    jobBySO[so].push(s);
  });

  // 3. Data Lolos JFT
  const jftBelowA1 = students.filter((s) => s.jft.poin < 145);
  const jftA1 = students.filter((s) => s.jft.poin >= 145 && s.jft.poin <= 174);
  const jftA21 = students.filter((s) => s.jft.poin >= 175 && s.jft.poin <= 199);
  const jftA2Lolos = students.filter((s) => s.jft.poin >= 200);

  // 4. Status Siswa: Aktif, Non Aktif, Keluar, Lolos Job
  const statusAktif = students.filter((s) => s.status === 'Aktif');
  const statusNonAktif = students.filter((s) => s.status === 'Non Aktif');
  const statusKeluar = students.filter((s) => s.status === 'Keluar');
  const statusLolos = students.filter((s) => s.status === 'Lolos Job');

  // 5. Keseluruhan Siswa per Kelas
  const studentsByClass: Record<string, SiswaLPK[]> = {};
  students.forEach((s) => {
    const cls = s.kelas || 'Belum Terdaftar';
    if (!studentsByClass[cls]) studentsByClass[cls] = [];
    studentsByClass[cls].push(s);
  });

  const maxMonthlyCount = Math.max(1, ...Object.values(monthlyData).map((arr) => arr.length));
  const maxJobCount = Math.max(
    1,
    ...Object.values(
      jobCategoryView === 'kelamin' ? jobByGender : jobCategoryView === 'pekerjaan' ? jobByPekerjaan : jobBySO
    ).map((arr) => arr.length)
  );

  return (
    <div className="space-y-6">
      {/* Banner Notifikasi Interaktivitas */}
      <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-blue-900">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-blue-600" />
          <span className="font-semibold">Grafik Interaktif Aktif:</span>
          <span className="text-blue-800">
            Klik pada setiap batang diagram, kartu statistik, atau label kategori untuk membuka daftar nama siswa & kelas secara mendalam.
          </span>
        </div>
        <div className="text-blue-700 font-mono text-[11px] whitespace-nowrap">
          Total: {students.length} Siswa Terdaftar
        </div>
      </div>

      {/* KPI Cards Ringkasan yang dapat diklik */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div
          onClick={() =>
            onOpenDrilldown(
              'Daftar Siswa Aktif LPK',
              'Siswa yang sedang aktif mengikuti pelatihan harian',
              statusAktif
            )
          }
          className="p-4 bg-white rounded-xl border border-slate-200 hover:border-blue-400 hover:shadow-sm cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Siswa Aktif</span>
            <Users className="w-4 h-4 text-blue-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900">{statusAktif.length}</div>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
            <span>Pelatihan Aktif</span>
            <span className="text-blue-600 font-medium group-hover:underline">Buka Data →</span>
          </p>
        </div>

        <div
          onClick={() =>
            onOpenDrilldown(
              'Daftar Siswa Lolos Job',
              'Siswa yang telah lolos wawancara kerja & kontrak SO Jepang',
              statusLolos
            )
          }
          className="p-4 bg-white rounded-xl border border-slate-200 hover:border-emerald-400 hover:shadow-sm cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Lolos Job Jepang</span>
            <Briefcase className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-700">{statusLolos.length}</div>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
            <span>Kontrak Terbit</span>
            <span className="text-emerald-600 font-medium group-hover:underline">Buka Data →</span>
          </p>
        </div>

        <div
          onClick={() =>
            onOpenDrilldown(
              'Daftar Siswa Lolos JFT (A2)',
              'Siswa dengan nilai JFT 200 - 250 (Standar Kerja Jepang)',
              jftA2Lolos
            )
          }
          className="p-4 bg-white rounded-xl border border-slate-200 hover:border-blue-500 hover:shadow-sm cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Lolos JFT A2 (Biru)</span>
            <Award className="w-4 h-4 text-blue-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-bold font-mono text-blue-700">{jftA2Lolos.length}</div>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
            <span>Skor ≥ 200 Poin</span>
            <span className="text-blue-600 font-medium group-hover:underline">Buka Data →</span>
          </p>
        </div>

        <div
          onClick={() =>
            onOpenDrilldown(
              'Daftar Seluruh Siswa LPK',
              'Semua data peserta pelatihan yang terdata di sistem',
              students
            )
          }
          className="p-4 bg-white rounded-xl border border-slate-200 hover:border-indigo-400 hover:shadow-sm cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Keseluruhan Siswa</span>
            <Layers className="w-4 h-4 text-indigo-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900">{students.length}</div>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
            <span>Total Semua Angkatan</span>
            <span className="text-indigo-600 font-medium group-hover:underline">Buka Data →</span>
          </p>
        </div>
      </div>

      {/* Grid Grafik 1: Pendaftaran Siswa Baru (Bulan & Tahun) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              Grafik Pendaftaran Siswa Baru per Bulan & per Tahun
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik pada tiap kolom bulan/tahun untuk melihat detail nama siswa dan kelas
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Tahun:</span>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              {['2025', '2026', '2027'].map((yr) => (
                <button
                  key={yr}
                  onClick={() => setSelectedYear(yr)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    selectedYear === yr
                      ? 'bg-white text-blue-700 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Visualisasi Bar Chart Pendaftaran Bulanan */}
        <div className="mt-6">
          <div className="grid grid-cols-6 md:grid-cols-12 gap-2 items-end h-52 pt-6 pb-2 px-2 border-b border-slate-200 bg-slate-50/50 rounded-xl">
            {monthsOrder.map((mLabel) => {
              const studentsInMonth = monthlyData[mLabel] || [];
              const count = studentsInMonth.length;
              const heightPercent = maxMonthlyCount > 0 ? (count / maxMonthlyCount) * 100 : 0;

              return (
                <div
                  key={mLabel}
                  onClick={() => {
                    if (count > 0) {
                      onOpenDrilldown(
                        `Pendaftaran Siswa Baru - ${mLabel}`,
                        `Daftar siswa baru yang mendaftar pada ${mLabel}`,
                        studentsInMonth
                      );
                    }
                  }}
                  className={`flex flex-col items-center justify-end h-full group ${
                    count > 0 ? 'cursor-pointer' : 'cursor-default opacity-60'
                  }`}
                  title={`${mLabel}: ${count} Siswa`}
                >
                  <span className="text-[10px] font-mono font-semibold text-slate-700 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {count}
                  </span>
                  <div className="w-full max-w-[28px] bg-slate-200 rounded-t-md relative flex items-end overflow-hidden h-36">
                    <div
                      style={{ height: `${Math.max(count > 0 ? 12 : 2, heightPercent)}%` }}
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        count > 0
                          ? 'bg-blue-600 group-hover:bg-blue-700 group-hover:shadow-md'
                          : 'bg-slate-300'
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-600 mt-2 whitespace-nowrap">
                    {mLabel.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Rekap Per Tahun (Klik untuk drilldown per tahun) */}
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-slate-700">Akumulasi per Tahun:</span>
            {Object.keys(yearlyData).map((yr) => {
              const count = yearlyData[yr].length;
              return (
                <button
                  key={yr}
                  onClick={() =>
                    onOpenDrilldown(
                      `Pendaftaran Siswa Tahun ${yr}`,
                      `Total ${count} siswa terdaftar di tahun ${yr}`,
                      yearlyData[yr]
                    )
                  }
                  className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:text-blue-700 text-slate-700 font-medium transition-colors flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Tahun {yr}:</span>
                  <span className="font-mono font-bold text-slate-900">{count} Siswa</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Grid Grafik 2: Siswa Lolos Job dalam Setahun (Kelamin, Pekerjaan, SO) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">
                Grafik Siswa Lolos Job ({lolosJobStudents.length} Siswa)
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Analisis siswa diterima kerja di Jepang berdasarkan Jenis Kelamin, Jenis Pekerjaan, dan SO (Sending Organization)
            </p>
          </div>

          {/* Sub-Tabs View */}
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
            <button
              onClick={() => setJobCategoryView('pekerjaan')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                jobCategoryView === 'pekerjaan'
                  ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Jenis Pekerjaan
            </button>
            <button
              onClick={() => setJobCategoryView('kelamin')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                jobCategoryView === 'kelamin'
                  ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Jenis Kelamin
            </button>
            <button
              onClick={() => setJobCategoryView('so')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                jobCategoryView === 'so'
                  ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lembaga SO
            </button>
          </div>
        </div>

        {/* Konten Berdasarkan Pilihan Sub-Tab */}
        <div className="mt-6 space-y-3">
          {jobCategoryView === 'pekerjaan' && (
            <div className="space-y-3">
              {Object.keys(jobByPekerjaan).map((pek) => {
                const list = jobByPekerjaan[pek];
                const pct = lolosJobStudents.length > 0 ? (list.length / lolosJobStudents.length) * 100 : 0;
                return (
                  <div
                    key={pek}
                    onClick={() =>
                      onOpenDrilldown(
                        `Siswa Lolos Job - Bidang: ${pek}`,
                        `Daftar siswa lolos seleksi kerja pada bidang ${pek}`,
                        list
                      )
                    }
                    className="p-3 rounded-xl border border-slate-100 hover:border-emerald-300 hover:bg-emerald-50/20 cursor-pointer transition-all group"
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-800 group-hover:text-emerald-700">
                        {pek}
                      </span>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold text-slate-900">{list.length} Siswa</span>
                        <span className="text-slate-400">({Math.round(pct)}%)</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600" />
                      </div>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${Math.max(8, pct)}%` }}
                        className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {jobCategoryView === 'kelamin' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.keys(jobByGender).map((gen) => {
                const list = jobByGender[gen];
                const pct = lolosJobStudents.length > 0 ? (list.length / lolosJobStudents.length) * 100 : 0;
                return (
                  <div
                    key={gen}
                    onClick={() =>
                      onOpenDrilldown(
                        `Siswa Lolos Job - Jenis Kelamin: ${gen}`,
                        `Daftar siswa lolos job berjenis kelamin ${gen}`,
                        list
                      )
                    }
                    className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/20 cursor-pointer transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`font-bold text-sm ${gen === 'Laki-laki' ? 'text-blue-700' : 'text-rose-700'}`}>
                        {gen} ({gen === 'Laki-laki' ? 'Biru' : 'Merah'})
                      </span>
                      <span className={`text-xl font-bold font-mono ${gen === 'Laki-laki' ? 'text-blue-700' : 'text-rose-700'}`}>
                        {list.length} Siswa
                      </span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden mb-2">
                      <div
                        style={{ width: `${Math.max(5, pct)}%` }}
                        className={`h-full rounded-full ${
                          gen === 'Laki-laki' ? 'bg-blue-600' : 'bg-rose-600'
                        }`}
                      />
                    </div>
                    <div className="flex justify-between items-center text-xs text-slate-500">
                      <span>{Math.round(pct)}% dari total lolos job</span>
                      <span className="text-blue-600 group-hover:underline">Klik untuk lihat siswa →</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {jobCategoryView === 'so' && (
            <div className="space-y-3">
              {Object.keys(jobBySO).map((soName) => {
                const list = jobBySO[soName];
                const pct = lolosJobStudents.length > 0 ? (list.length / lolosJobStudents.length) * 100 : 0;
                return (
                  <div
                    key={soName}
                    onClick={() =>
                      onOpenDrilldown(
                        `Siswa Lolos Job - Melalui SO: ${soName}`,
                        `Daftar siswa yang diproses oleh ${soName}`,
                        list
                      )
                    }
                    className="p-3 rounded-xl border border-slate-100 hover:border-emerald-300 hover:bg-emerald-50/20 cursor-pointer transition-all group"
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-800 group-hover:text-emerald-700">
                        {soName}
                      </span>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold text-slate-900">{list.length} Siswa</span>
                        <span className="text-slate-400">({Math.round(pct)}%)</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600" />
                      </div>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${Math.max(8, pct)}%` }}
                        className="h-full bg-teal-600 rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Grid Grafik 3: Grafik Siswa Lolos JFT (Dengan Kategori Warna Sesuai Permintaan) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">
              Grafik Distribusi & Kelulusan Ujian JFT-Basic A2
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Kategori warna sesuai ketentuan: Di bawah A1 (0-144) <span className="text-rose-600 font-semibold">Merah</span>, A1 & A2.1 (145-199) <span className="text-slate-900 font-semibold">Hitam</span>, A2 (200-250) <span className="text-blue-600 font-semibold">Biru / Lolos Standar Kerja Jepang</span>
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Di bawah A1: Warna Merah */}
          <div
            onClick={() =>
              onOpenDrilldown(
                'Siswa JFT: Di Bawah A1 (Poin 0 - 144)',
                'Kategori nilai merah (perlu bimbingan intensif remidial)',
                jftBelowA1
              )
            }
            className="p-4 rounded-xl border border-rose-200 bg-rose-50/40 hover:bg-rose-50/70 hover:shadow-xs cursor-pointer transition-all group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-rose-700">Di Bawah A1</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800">
                0 - 144 Poin
              </span>
            </div>
            <div className="text-2xl font-bold font-mono text-rose-600 my-2">
              {jftBelowA1.length} <span className="text-xs font-normal text-rose-700">Siswa</span>
            </div>
            <p className="text-[11px] text-rose-700 flex items-center justify-between">
              <span>Warna Merah</span>
              <span className="group-hover:underline font-semibold">Buka Siswa →</span>
            </p>
          </div>

          {/* A1: Warna Hitam */}
          <div
            onClick={() =>
              onOpenDrilldown(
                'Siswa JFT: Level A1 (Poin 145 - 174)',
                'Tingkat dasar bahasa Jepang pemula',
                jftA1
              )
            }
            className="p-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-all group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-900">Level A1</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200 text-slate-800">
                145 - 174 Poin
              </span>
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 my-2">
              {jftA1.length} <span className="text-xs font-normal text-slate-600">Siswa</span>
            </div>
            <p className="text-[11px] text-slate-600 flex items-center justify-between">
              <span>Warna Hitam</span>
              <span className="group-hover:underline font-semibold">Buka Siswa →</span>
            </p>
          </div>

          {/* A2.1: Warna Hitam */}
          <div
            onClick={() =>
              onOpenDrilldown(
                'Siswa JFT: Level A2.1 (Poin 175 - 199)',
                'Tingkat menengah pra-standar kelulusan Tokutei Ginou',
                jftA21
              )
            }
            className="p-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-all group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-900">Level A2.1</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200 text-slate-800">
                175 - 199 Poin
              </span>
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 my-2">
              {jftA21.length} <span className="text-xs font-normal text-slate-600">Siswa</span>
            </div>
            <p className="text-[11px] text-slate-600 flex items-center justify-between">
              <span>Warna Hitam</span>
              <span className="group-hover:underline font-semibold">Buka Siswa →</span>
            </p>
          </div>

          {/* A2: Warna Biru (Lolos Standar) */}
          <div
            onClick={() =>
              onOpenDrilldown(
                'Siswa JFT: Level A2 - Lolos Standar Jepang (Poin 200 - 250)',
                'Telah memenuhi syarat kemampuan bahasa kerja Jepang (Tokutei Ginou)',
                jftA2Lolos
              )
            }
            className="p-4 rounded-xl border border-blue-300 bg-blue-50/40 hover:bg-blue-50/80 hover:shadow-xs cursor-pointer transition-all group"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-blue-700">Level A2 (Lolos)</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                200 - 250 Poin
              </span>
            </div>
            <div className="text-2xl font-bold font-mono text-blue-600 my-2">
              {jftA2Lolos.length} <span className="text-xs font-normal text-blue-700">Siswa</span>
            </div>
            <p className="text-[11px] text-blue-700 flex items-center justify-between">
              <span>Warna Biru</span>
              <span className="group-hover:underline font-semibold">Buka Siswa →</span>
            </p>
          </div>
        </div>
      </div>

      {/* Grid Grafik 4: Status Siswa (Aktif, Non Aktif, Lolos Job, Keluar) & Keseluruhan per Kelas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Siswa */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Grafik Status Siswa (Aktif, Non Aktif, Keluar, Lolos Job)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik pada bar status untuk melihat daftar nama siswa
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {[
              { label: 'Aktif', list: statusAktif, color: 'bg-blue-600', textCol: 'text-blue-700' },
              { label: 'Lolos Job', list: statusLolos, color: 'bg-emerald-600', textCol: 'text-emerald-700' },
              { label: 'Non Aktif', list: statusNonAktif, color: 'bg-amber-500', textCol: 'text-amber-700' },
              { label: 'Keluar', list: statusKeluar, color: 'bg-rose-500', textCol: 'text-rose-700' },
            ].map((st) => {
              const pct = students.length > 0 ? (st.list.length / students.length) * 100 : 0;
              return (
                <div
                  key={st.label}
                  onClick={() =>
                    onOpenDrilldown(
                      `Siswa dengan Status: ${st.label}`,
                      `Total ${st.list.length} siswa dengan status ${st.label}`,
                      st.list
                    )
                  }
                  className="p-3 rounded-xl border border-slate-100 hover:border-slate-300 hover:bg-slate-50 cursor-pointer transition-all group"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className={`font-bold ${st.textCol}`}>{st.label}</span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-slate-900">{st.list.length} Siswa</span>
                      <span className="text-slate-400">({Math.round(pct)}%)</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-800" />
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(5, pct)}%` }}
                      className={`h-full ${st.color} rounded-full transition-all duration-300`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Keseluruhan Siswa per Kelas */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Grafik Keseluruhan Siswa per Kelas
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribusi kelas dinamakan sesuai bulan & tahun (contoh: April 2026)
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {Object.keys(studentsByClass).map((kelasName) => {
              const list = studentsByClass[kelasName];
              const pct = students.length > 0 ? (list.length / students.length) * 100 : 0;
              return (
                <div
                  key={kelasName}
                  onClick={() =>
                    onOpenDrilldown(
                      `Daftar Siswa Kelas: ${kelasName}`,
                      `Rincian seluruh siswa yang terdaftar di kelas ${kelasName}`,
                      list
                    )
                  }
                  className="p-3 rounded-xl border border-slate-100 hover:border-indigo-300 hover:bg-indigo-50/20 cursor-pointer transition-all group"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-800 group-hover:text-indigo-700">
                      Kelas {kelasName}
                    </span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-slate-900">{list.length} Siswa</span>
                      <span className="text-slate-400">({Math.round(pct)}%)</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600" />
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(6, pct)}%` }}
                      className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
