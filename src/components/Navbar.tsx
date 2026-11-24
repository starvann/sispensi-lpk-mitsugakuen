import React from 'react';
import { TabAktif } from '../types/student';
import { UserRole } from '../types/auth';
import { Plus, GraduationCap, ShieldCheck, User, LogOut, KeyRound, Download } from 'lucide-react';

interface NavbarProps {
  activeTab: TabAktif;
  onTabChange: (tab: TabAktif) => void;
  onAddNewStudent: () => void;
  userRole: UserRole;
  appName?: string;
  lpkSubname?: string;
  logoUrl?: string;
  onLogout: () => void;
  onOpenPinSettings: () => void;
  onExportBackup: () => void;
  onOpenMigration: () => void;
  profileName?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  onAddNewStudent,
  userRole,
    appName = 'SISPENSI LPK MITSUGAKUEN',
    lpkSubname = 'LPK Mitsu Gakuen Banyuputih',
    logoUrl = '/src/assets/images/logo_lpk_redwhite_1793519485640.jpg',
    onLogout,
    onOpenPinSettings,
    onExportBackup,
    onOpenMigration,
    profileName,
  }) => {
    const navItems: { id: TabAktif; label: string }[] = [
      { id: 'dashboard', label: 'Grafik & Analitik' },
      { id: 'siswa', label: 'Data Siswa & Kelas' },
      { id: 'ujian', label: 'Penilaian' },
      { id: 'kedisiplinan', label: 'Kedisiplinan & Presensi' },
      { id: 'fisik', label: 'Fisik Lari' },
      { id: 'pencapaian', label: 'Capaian JFT & JOB' },
    ];

    return (
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            {/* Zone 1: Single brand header */}
            <div 
              onClick={() => onTabChange('dashboard')}
              className="flex items-center gap-3 cursor-pointer whitespace-nowrap shrink-0"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0 font-bold">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm sm:text-base font-black tracking-tight text-slate-900 leading-none">
                  {appName}
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] font-semibold text-slate-500">
                    {lpkSubname}
                  </span>
                {userRole === 'admin' ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded-md border border-amber-200">
                    <ShieldCheck className="w-2.5 h-2.5 text-amber-600" />
                    Admin
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded-md border border-blue-200">
                    <User className="w-2.5 h-2.5 text-blue-600" />
                    Sensei
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="hidden lg:flex items-center gap-1 overflow-x-auto py-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Actions & Auth controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Hanya Admin yang bisa tambah siswa baru */}
            {userRole === 'admin' && (
              <>
                <button
                  onClick={onAddNewStudent}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors shadow-xs flex items-center gap-1.5 whitespace-nowrap"
                  title="Tambah Siswa Baru"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Tambah Siswa</span>
                </button>
                <button
                  onClick={onOpenPinSettings}
                  className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200"
                  title="Pengaturan Branding"
                >
                  <KeyRound className="w-4 h-4" />
                </button>
              </>
            )}

            {userRole === 'sensei' && (
              <div className="hidden sm:flex items-center text-[11px] text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl">
                <span>Sensei{profileName ? ` · ${profileName}` : ''}</span>
              </div>
            )}

            {userRole === 'admin' && <button onClick={onOpenMigration} className="p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl border border-slate-200 text-xs font-semibold flex items-center gap-1.5" title="Migrasi data lokal ke Supabase"><span className="hidden xl:inline">Migrasi Data</span><span className="xl:hidden">Migrasi</span></button>}
            <button onClick={onExportBackup} className="p-2 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-xl border border-slate-200 text-xs font-semibold flex items-center gap-1.5" title="Ekspor Cadangan lokal"><Download className="w-4 h-4"/><span className="hidden xl:inline">Ekspor Cadangan</span></button>

            {/* Tombol Logout / Kunci */}
            <button
              onClick={onLogout}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-600 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="Keluar / Kunci Aplikasi"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Mobile Sub-Navigation Bar */}
        <div className="flex lg:hidden items-center gap-1 overflow-x-auto py-2 border-t border-slate-100 scrollbar-none">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                activeTab === item.id
                  ? 'bg-blue-600 text-white font-bold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};
