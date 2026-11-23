import { DEFAULT_PIN_CONFIG, PinConfig, UserRole } from '../types/auth';

const PIN_STORAGE_KEY = 'lpk_auth_pins_v2';
const SESSION_STORAGE_KEY = 'lpk_current_session_v1';

export function loadPinConfig(): PinConfig {
  try {
    const raw = localStorage.getItem(PIN_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.adminPin && parsed.senseiPin) {
        let logo = parsed.logoUrl || DEFAULT_PIN_CONFIG.logoUrl;
        if (!logo || logo.includes('logo_lpk_mitsugakuen_1793518908289')) {
          logo = DEFAULT_PIN_CONFIG.logoUrl;
        }
        return {
          adminPin: parsed.adminPin,
          senseiPin: parsed.senseiPin,
          appName: parsed.appName || DEFAULT_PIN_CONFIG.appName,
          lpkSubname: parsed.lpkSubname || DEFAULT_PIN_CONFIG.lpkSubname,
          logoUrl: logo,
        };
      }
    }
  } catch (e) {
    console.error('Error loading PIN config:', e);
  }
  return DEFAULT_PIN_CONFIG;
}

export function savePinConfig(config: PinConfig): void {
  try {
    localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(config));
  } catch (e) {
    console.error('Error saving PIN config:', e);
  }
}

export function loadSavedRole(): UserRole | null {
  try {
    const role = localStorage.getItem(SESSION_STORAGE_KEY);
    if (role === 'admin' || role === 'sensei') {
      return role;
    }
  } catch (e) {
    console.error('Error loading session:', e);
  }
  return null;
}

export function saveCurrentRole(role: UserRole | null): void {
  try {
    if (role) {
      localStorage.setItem(SESSION_STORAGE_KEY, role);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch (e) {
    console.error('Error saving session:', e);
  }
}
