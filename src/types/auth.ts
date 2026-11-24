export type UserRole = 'admin' | 'sensei';

export interface AuthState {
  isAuthenticated: boolean;
  role: UserRole | null;
  userName: string;
}

export interface PinConfig {
  adminPin: string;
  senseiPin: string;
  appName: string;
  lpkSubname: string;
  logoUrl: string;
}

export const DEFAULT_PIN_CONFIG: PinConfig = {
  adminPin: '9999',
  senseiPin: '1234',
  appName: 'SISPENSI LPK MITSUGAKUEN',
  lpkSubname: 'LPK Mitsu Gakuen Banyuputih',
  logoUrl: '/src/assets/images/logo_lpk_redwhite_1793519485640.jpg',
};
