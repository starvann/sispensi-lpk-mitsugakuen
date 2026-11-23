import { loadStudentsFromStorage } from './storage';
const LEGACY_KEYS = ['lpk_penilaian_siswa_data_v2','lpk_penilaian_siswa_data_v3'];
/** Export data-bearing localStorage keys. Credentials, PINs and Supabase sessions are intentionally excluded. */
export function exportLocalBackup(): void {
  const localData: Record<string, unknown> = {};
  for (const key of LEGACY_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) { try { localData[key] = JSON.parse(value); } catch { localData[key] = value; } }
  }
  const activeStudents = loadStudentsFromStorage();
  const backup = { format: 'sispensi-local-backup', version: 1, exportedAt: new Date().toISOString(), note: 'Backup ini tidak berisi PIN, password, atau sesi autentikasi.', studentCount: activeStudents.length, localStorage: localData, activeStudents };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = `sispensi-backup-${new Date().toISOString().replace(/[:.]/g,'-')}.json`; a.click(); URL.revokeObjectURL(url);
}
