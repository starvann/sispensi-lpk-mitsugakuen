/** Minimal Supabase HTTP client. Uses the official Auth, PostgREST and Storage HTTP APIs.
 * No service-role key is ever shipped to the browser. */
export type SupabaseSession = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string; email?: string } };
const URL = (import.meta as any).env?.VITE_SUPABASE_URL as string | undefined;
const KEY = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string | undefined;
const SESSION_KEY = 'sispensi_supabase_session_v1';
export const supabaseConfigured = Boolean(URL && KEY);
export const supabaseConfig = { url: URL?.replace(/\/$/, ''), key: KEY };
export function getSession(): SupabaseSession | null {
  try { const raw = localStorage.getItem(SESSION_KEY); return raw ? JSON.parse(raw) as SupabaseSession : null; } catch { return null; }
}
function saveSession(s: SupabaseSession | null) { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); }
async function refreshAccessToken(): Promise<string | undefined> {
  const current = getSession(); if (!current?.refresh_token || !URL || !KEY) return undefined;
  const response = await fetch(`${URL.replace(/\/$/, '')}/auth/v1/token?grant_type=refresh_token`, { method:'POST', headers:{ apikey:KEY, 'Content-Type':'application/json' }, body:JSON.stringify({ refresh_token:current.refresh_token }) });
  if (!response.ok) { saveSession(null); return undefined; }
  const next = await response.json() as SupabaseSession & { expires_in?:number };
  next.expires_at = Math.floor(Date.now()/1000) + (next.expires_in || 3600); saveSession(next); return next.access_token;
}
async function request(path: string, init: RequestInit = {}, token?: string) {
  if (!URL || !KEY) throw new Error('Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.');
  const current = getSession();
  let activeToken = token;
  if (current && token === current.access_token && current.expires_at && current.expires_at < Math.floor(Date.now()/1000) + 60) activeToken = await refreshAccessToken() || token;
  let response = await fetch(`${URL.replace(/\/$/, '')}${path}`, { ...init, headers: { apikey: KEY, 'Content-Type': 'application/json', ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}), ...init.headers } });
  if (response.status === 401 && current && activeToken) {
    const refreshed = await refreshAccessToken();
    if (refreshed) response = await fetch(`${URL.replace(/\/$/, '')}${path}`, { ...init, headers: { apikey: KEY, 'Content-Type': 'application/json', Authorization: `Bearer ${refreshed}`, ...init.headers } });
  }
  const body = await response.text();
  const data = body ? (() => { try { return JSON.parse(body); } catch { return body; } })() : null;
  if (!response.ok) throw new Error((data as any)?.msg || (data as any)?.message || (data as any)?.error_description || (data as any)?.error || `Supabase request gagal (${response.status})`);
  return data;
}
export async function signIn(email: string, password: string): Promise<SupabaseSession> {
  const s = await request('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) }) as SupabaseSession & { expires_in?: number };
  s.expires_at = Math.floor(Date.now() / 1000) + (s.expires_in || 3600); saveSession(s); return s;
}
export async function signOut() { const s = getSession(); if (s) { try { await request('/auth/v1/logout', { method: 'POST' }, s.access_token); } finally { saveSession(null); } } }
export async function currentProfile() {
  const s = getSession(); if (!s) return null;
  const rows = await request(`/rest/v1/profiles?select=id,nama,role&id=eq.${encodeURIComponent(s.user.id)}&limit=1`, {}, s.access_token) as Array<{id:string; nama:string; role:'admin'|'sensei'|null}>;
  return rows?.[0] ?? null;
}
export async function rest<T>(table: string, query = 'select=*', init: RequestInit = {}): Promise<T> {
  const s = getSession(); if (!s) throw new Error('Sesi Supabase tidak ditemukan. Silakan masuk kembali.');
  return await request(`/rest/v1/${table}?${query}`, init, s.access_token) as T;
}
export async function storageSignedUrl(bucket: string, path: string, expiresIn = 120): Promise<string> {
  const s = getSession(); if (!s) throw new Error('Sesi Supabase tidak ditemukan.');
  const data = await request(`/storage/v1/object/sign/${encodeURIComponent(bucket)}/${path.split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', body: JSON.stringify({ expiresIn }) }, s.access_token) as { signedURL: string };
  return data.signedURL.startsWith('http') ? data.signedURL : `${URL}${data.signedURL}`;
}
export async function uploadStorageFile(bucket: string, path: string, file: File): Promise<void> {
  const s = getSession(); if (!s) throw new Error('Sesi Supabase tidak ditemukan.');
  await request(`/storage/v1/object/${encodeURIComponent(bucket)}/${path.split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }, body: file }, s.access_token);
}

export async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  return await rest<T>(`rpc/${name}`, '', { method: 'POST', body: JSON.stringify(args) });
}

export async function loadBranding(): Promise<{appName?:string;lpkSubname?:string;logoUrl?:string}|null> {
  const rows = await rest<Array<{value:{appName?:string;lpkSubname?:string;logoUrl?:string}}>>('app_settings','select=value&key=eq.branding&limit=1');
  return rows[0]?.value ?? null;
}
export async function saveBranding(value:{appName:string;lpkSubname:string;logoUrl?:string}) {
  await rest('app_settings','on_conflict=key',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({key:'branding',value,updated_by:getSession()?.user.id})});
}
