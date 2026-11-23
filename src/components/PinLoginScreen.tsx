import React, { useState, useEffect } from 'react';
import { PinConfig, UserRole } from '../types/auth';
import {
  GraduationCap,
  ShieldCheck,
  User,
  KeyRound,
  Delete,
  Lock,
  Sparkles,
  Info,
} from 'lucide-react';

interface PinLoginScreenProps {
  pinConfig: PinConfig;
  onLoginSuccess: (role: UserRole) => void;
}

export const PinLoginScreen: React.FC<PinLoginScreenProps> = ({
  pinConfig,
  onLoginSuccess,
}) => {
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedRoleHint, setSelectedRoleHint] = useState<UserRole | null>(null);

  // Handle keyboard typing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        if (pin.length < 6) {
          handleDigitPress(e.key);
        }
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter') {
        handleSubmitPin(pin);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, pinConfig]);

  const handleDigitPress = (digit: string) => {
    if (pin.length >= 6) return;
    const newPin = pin + digit;
    setPin(newPin);
    setErrorMsg('');

    // Check automatically when PIN length reaches 4
    if (newPin.length === 4) {
      handleSubmitPin(newPin);
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  const handleClear = () => {
    setPin('');
    setErrorMsg('');
  };

  const handleSubmitPin = (inputPin: string) => {
    if (inputPin === pinConfig.adminPin) {
      onLoginSuccess('admin');
    } else if (inputPin === pinConfig.senseiPin) {
      onLoginSuccess('sensei');
    } else {
      setErrorMsg('PIN salah. Silakan coba kembali.');
      setTimeout(() => {
        setPin('');
      }, 500);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 sm:p-6 text-slate-100 relative">
      {/* Background subtle radial effect */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(37,99,235,0.18),transparent_50%)] pointer-events-none" />

      {/* Login Card */}
      <div className="relative w-full max-w-sm bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md flex flex-col items-center">
        {/* Brand Icon */}
        <div className="relative mb-3 flex items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/20 ring-4 ring-blue-500/20">
            <GraduationCap className="w-8 h-8 text-white" />
          </div>
        </div>

        <h1 className="text-xl font-black tracking-tight text-white text-center">
          {pinConfig.appName || 'SISPENSI LPK MITSUGAKUEN'}
        </h1>
        <p className="text-xs text-amber-400 font-semibold tracking-wide mt-0.5 text-center">
          {pinConfig.lpkSubname || 'LPK Mitsu Gakuen Banyuputih'}
        </p>
        <p className="text-[11px] text-slate-400 mt-1 text-center">
          Masukkan PIN Akses untuk Membuka Sistem Penilaian
        </p>

        {/* Info Hak Akses Peran */}
        <div className="grid grid-cols-2 gap-2.5 w-full mt-5">
          <button
            type="button"
            onClick={() => {
              setSelectedRoleHint('sensei');
              setPin(pinConfig.senseiPin);
              handleSubmitPin(pinConfig.senseiPin);
            }}
            className="p-3 rounded-2xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-left transition-all group"
          >
            <div className="flex items-center gap-1.5 text-blue-400 text-xs font-bold mb-0.5">
              <User className="w-3.5 h-3.5" />
              <span>Sensei (Instruktur)</span>
            </div>
            <div className="text-[11px] text-slate-300">
              Khusus Bagian Kedisiplinan & Presensi
            </div>
            <div className="text-[10px] text-blue-300/80 font-mono mt-1">
              PIN Bawaan: <strong>{pinConfig.senseiPin}</strong>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRoleHint('admin');
              setPin(pinConfig.adminPin);
              handleSubmitPin(pinConfig.adminPin);
            }}
            className="p-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-left transition-all group"
          >
            <div className="flex items-center gap-1.5 text-amber-400 text-xs font-bold mb-0.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin / Pimpinan</span>
            </div>
            <div className="text-[11px] text-slate-300">
              Akses Penuh Edit Semua Data
            </div>
            <div className="text-[10px] text-amber-300/80 font-mono mt-1">
              PIN Bawaan: <strong>{pinConfig.adminPin}</strong>
            </div>
          </button>
        </div>

        {/* PIN Indicators */}
        <div className="my-6 flex items-center justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full transition-all duration-200 ${
                pin.length > idx
                  ? 'bg-blue-500 scale-110 shadow-md shadow-blue-500/50'
                  : 'bg-slate-700 border border-slate-600'
              }`}
            />
          ))}
        </div>

        {/* Error message */}
        <div className="h-5 text-center">
          {errorMsg && (
            <span className="text-xs font-semibold text-rose-400 animate-pulse">
              {errorMsg}
            </span>
          )}
        </div>

        {/* Interactive Keypad */}
        <div className="grid grid-cols-3 gap-3 w-full max-w-xs mt-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigitPress(digit)}
              className="h-13 rounded-2xl bg-slate-750 hover:bg-slate-700 active:scale-95 text-white font-mono text-xl font-bold border border-slate-700/60 transition-all flex items-center justify-center shadow-xs"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="h-13 rounded-2xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white text-xs font-bold transition-all flex items-center justify-center active:scale-95"
          >
            HAPUS
          </button>
          <button
            type="button"
            onClick={() => handleDigitPress('0')}
            className="h-13 rounded-2xl bg-slate-750 hover:bg-slate-700 active:scale-95 text-white font-mono text-xl font-bold border border-slate-700/60 transition-all flex items-center justify-center shadow-xs"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="h-13 rounded-2xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white transition-all flex items-center justify-center active:scale-95"
            title="Backspace"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Helper */}
        <div className="mt-6 pt-4 border-t border-slate-700/60 w-full flex items-center justify-between text-slate-400 text-[11px]">
          <div className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-slate-500" />
            <span>Ketik angka via tombol atau keyboard</span>
          </div>
          <span className="text-slate-500">100% Gratis & Aman</span>
        </div>
      </div>
    </div>
  );
};
