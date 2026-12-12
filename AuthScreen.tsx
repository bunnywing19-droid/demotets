import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Gamepad2,
  Joystick,
  KeyRound,
  Loader2,
  Shield,
  Swords,
  UserPlus,
} from 'lucide-react';
import {
  FIXED_ADMIN_USERNAME,
  SessionInfo,
  evaluatePasswordStrength,
  registerAccount,
  resetPasswordForUser,
  signInWithPassword,
  tryAutoSignInAdmin,
} from '../lib/auth';
import { DotWaveBackground } from './DotWaveBackground';
import { LoginIntroAnimation } from './LoginIntroAnimation';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthScreenProps {
  onAuthenticated: (session: SessionInfo) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [showIntro, setShowIntro] = useState(true);
  const [cardVisible, setCardVisible] = useState(false);

  const handleRevealStart = useCallback(() => {
    setCardVisible(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setCardVisible(true);
    setShowIntro(false);
  }, []);

  // Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Register state
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Reset password state
  const [resetUsername, setResetUsername] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  // Feedback state
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const passwordStrength = evaluatePasswordStrength(regPassword);
  const autoLoginDoneRef = useRef(false);

  // Immediately enter the admin dashboard once matching admin credentials are typed
  useEffect(() => {
    if (mode !== 'login' || autoLoginDoneRef.current || submitting) return;
    if (loginUsername.trim().toLowerCase() !== FIXED_ADMIN_USERNAME) return;
    if (!loginPassword) return;

    let cancelled = false;
    (async () => {
      const session = await tryAutoSignInAdmin(loginUsername, loginPassword, rememberMe);
      if (cancelled || !session || autoLoginDoneRef.current) return;
      autoLoginDoneRef.current = true;
      onAuthenticated(session);
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, loginUsername, loginPassword, rememberMe, submitting, onAuthenticated]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);
    try {
      const result = await signInWithPassword(loginUsername, loginPassword, rememberMe);
      if (!result.ok || !result.data) {
        setErrorMessage(result.error ?? 'ไม่สามารถลงชื่อเข้าใช้ได้');
        return;
      }
      onAuthenticated(result.data);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);
    try {
      const result = await registerAccount(
        regDisplayName,
        regUsername,
        regPassword,
        regConfirmPassword,
        'member'
      );
      if (!result.ok || !result.data) {
        setErrorMessage(result.error ?? 'ไม่สามารถสมัครสมาชิกได้');
        return;
      }
      onAuthenticated(result.data);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);
    try {
      const result = await resetPasswordForUser(
        resetUsername,
        resetNewPassword,
        resetConfirmPassword
      );
      if (!result.ok) {
        setErrorMessage(result.error ?? 'ไม่สามารถตั้งรหัสผ่านใหม่ได้');
        return;
      }
      setLoginUsername(result.data ?? resetUsername.trim());
      setLoginPassword('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      setMode('login');
      setSuccessMessage('อัปเดตรหัสผ่านเรียบร้อยแล้ว กรุณาลงชื่อเข้าใช้ด้วยรหัสผ่านใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 h-dvh w-screen flex flex-col justify-center items-center px-4 py-6 sm:px-6 sm:py-8 bg-[#050608] text-zinc-100 overflow-hidden">
      <DotWaveBackground />

      {showIntro && (
        <LoginIntroAnimation
          onRevealStart={handleRevealStart}
          onComplete={handleIntroComplete}
        />
      )}

      <main
        className={`relative z-10 w-full max-w-[450px] max-h-full overflow-y-auto transition-all duration-700 ease-out ${
          cardVisible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
        }`}
      >
        {/* Arcade Emblem & Heading */}
        <header className="text-center mb-6 sm:mb-7">
          <div className="inline-flex items-center justify-center w-14 h-14 mb-4 arcade-chamfer bg-zinc-950 border-2 border-blue-500 shadow-[0_0_24px_-4px_rgba(59,130,246,0.65)]">
            <Gamepad2 className="w-7 h-7 text-emerald-400" aria-hidden="true" />
          </div>

          <h1
            className="text-2xl sm:text-[28px] font-bold tracking-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            {mode === 'login' && 'เข้าสู่ระบบเกม'}
            {mode === 'register' && 'สมัครผู้เล่นใหม่'}
            {mode === 'reset' && 'รีเซ็ตรหัสผ่าน'}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400 leading-relaxed">
            {mode === 'login' && 'กรอกชื่อผู้ใช้และรหัสผ่านเพื่อเข้าสู่ตู้เกม'}
            {mode === 'register' && 'สร้างบัญชีสมาชิกทั่วไปเพื่อเริ่มเล่นมินิเกม'}
            {mode === 'reset' && 'ระบุชื่อผู้ใช้และกำหนดรหัสผ่านใหม่ของคุณ'}
          </p>
        </header>

        {/* RGB Arcade Cabinet Frame Card */}
        <section className="relative w-full arcade-frame-rgb rounded-2xl overflow-hidden backdrop-blur-sm">
          {/* Top Arcade Color Accent Strip */}
          <div className="grid grid-cols-3 h-1.5" aria-hidden="true">
            <div className="bg-emerald-500" />
            <div className="bg-blue-500" />
            <div className="bg-red-500" />
          </div>

          {/* Responsive Arcade Tabs */}
          {mode !== 'reset' && (
            <div
              role="tablist"
              aria-label="เลือกรูปแบบการเข้าใช้งาน"
              className="grid grid-cols-2 border-b border-zinc-800 bg-zinc-950/90"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`min-h-[50px] px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 -mb-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400 ${
                  mode === 'login'
                    ? 'border-emerald-400 text-emerald-400 bg-emerald-500/10'
                    : 'border-transparent text-zinc-400 hover:text-white hover:bg-zinc-900'
                }`}
              >
                <Joystick className="w-4 h-4" aria-hidden="true" />
                <span>เข้าสู่ระบบ</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`min-h-[50px] px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 -mb-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 ${
                  mode === 'register'
                    ? 'border-blue-400 text-blue-400 bg-blue-500/10'
                    : 'border-transparent text-zinc-400 hover:text-white hover:bg-zinc-900'
                }`}
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>สมัครสมาชิก</span>
              </button>
            </div>
          )}

          {/* Form Body */}
          <div className="p-5 sm:p-7 bg-[#0c0f16]/95">
            {/* Inline Feedback Alerts */}
            {errorMessage && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 px-3.5 py-3 rounded-lg bg-red-950/70 border border-red-500/80 text-red-200 text-sm"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="mb-5 flex items-start gap-2.5 px-3.5 py-3 rounded-lg bg-emerald-950/70 border border-emerald-500/80 text-emerald-200 text-sm"
              >
                <CheckCircle2
                  className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400"
                  aria-hidden="true"
                />
                <span>{successMessage}</span>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4 sm:space-y-5" noValidate>
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-sm font-medium text-emerald-300 mb-1.5"
                  >
                    ชื่อผู้ใช้ (Username)
                  </label>
                  <div className="relative">
                    <Shield
                      className="w-4 h-4 text-emerald-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder="กรอกชื่อผู้ใช้"
                      className="w-full h-11 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-blue-300"
                    >
                      รหัสผ่าน (Password)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetUsername(loginUsername);
                        switchMode('reset');
                      }}
                      className="text-xs text-red-400 hover:text-red-300 hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 rounded"
                    >
                      ลืมรหัสผ่าน?
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-blue-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      name="password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="กรอกรหัสผ่าน"
                      className="w-full h-11 pl-10 pr-11 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-zinc-400 hover:text-blue-300 hover:bg-zinc-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer select-none min-h-[24px]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-600 bg-zinc-950 accent-emerald-500 focus:ring-emerald-500"
                  />
                  <span className="text-sm text-zinc-300">จดจำฉันไว้ในอุปกรณ์นี้</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 px-4 arcade-chamfer flex items-center justify-center gap-2 text-sm font-bold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 active:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-[0_0_20px_-4px_rgba(34,197,94,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>กำลังตรวจสอบ...</span>
                    </>
                  ) : (
                    <>
                      <Swords className="w-4 h-4" aria-hidden="true" />
                      <span>เข้าสู่ระบบ</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* REGISTER FORM */}
            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
                <p className="text-xs text-zinc-400">
                  ประเภทบัญชีสำหรับสมัครใหม่:{' '}
                  <span className="font-semibold text-blue-400">สมาชิกทั่วไป</span>
                </p>

                <div>
                  <label
                    htmlFor="reg-display"
                    className="block text-sm font-medium text-emerald-300 mb-1.5"
                  >
                    ชื่อที่แสดง
                  </label>
                  <input
                    id="reg-display"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    value={regDisplayName}
                    onChange={(e) => setRegDisplayName(e.target.value)}
                    placeholder="เช่น สมชาย ใจดี"
                    className="w-full h-11 px-3.5 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-username"
                    className="block text-sm font-medium text-blue-300 mb-1.5"
                  >
                    ชื่อผู้ใช้ (Username)
                  </label>
                  <div className="relative">
                    <Shield
                      className="w-4 h-4 text-blue-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="ภาษาอังกฤษหรือตัวเลข 3–32 ตัว"
                      className="w-full h-11 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-medium text-red-300 mb-1.5"
                  >
                    รหัสผ่าน (Password)
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-red-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-password"
                      name="newPassword"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="อย่างน้อย 6 ตัวอักษร"
                      className="w-full h-11 pl-10 pr-11 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={showRegPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-zinc-400 hover:text-red-300 hover:bg-zinc-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {regPassword.length > 0 && (
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex-1 grid grid-cols-3 gap-1 h-1.5">
                        <div
                          className={`rounded-full ${
                            passwordStrength.score >= 1
                              ? passwordStrength.score === 1
                                ? 'bg-red-500'
                                : passwordStrength.score === 2
                                  ? 'bg-blue-500'
                                  : 'bg-emerald-400'
                              : 'bg-zinc-800'
                          }`}
                        />
                        <div
                          className={`rounded-full ${
                            passwordStrength.score >= 2
                              ? passwordStrength.score === 2
                                ? 'bg-blue-500'
                                : 'bg-emerald-400'
                              : 'bg-zinc-800'
                          }`}
                        />
                        <div
                          className={`rounded-full ${
                            passwordStrength.score >= 3 ? 'bg-emerald-400' : 'bg-zinc-800'
                          }`}
                        />
                      </div>
                      <span className="text-xs text-zinc-300 whitespace-nowrap shrink-0">
                        {passwordStrength.label}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-sm font-medium text-zinc-200 mb-1.5"
                  >
                    ยืนยันรหัสผ่าน
                  </label>
                  <input
                    id="reg-confirm"
                    name="confirmPassword"
                    type={showRegPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านอีกครั้ง"
                    className="w-full h-11 px-3.5 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 mt-1 px-4 arcade-chamfer flex items-center justify-center gap-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-[0_0_20px_-4px_rgba(59,130,246,0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>กำลังสร้างบัญชี...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      <span>สมัครสมาชิกและเข้าสู่ระบบ</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* RESET PASSWORD FORM */}
            {mode === 'reset' && (
              <form onSubmit={handleResetSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="reset-username"
                    className="block text-sm font-medium text-emerald-300 mb-1.5"
                  >
                    ชื่อผู้ใช้ (Username)
                  </label>
                  <div className="relative">
                    <Shield
                      className="w-4 h-4 text-emerald-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reset-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={resetUsername}
                      onChange={(e) => setResetUsername(e.target.value)}
                      placeholder="ระบุชื่อผู้ใช้ของคุณ"
                      className="w-full h-11 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="block text-sm font-medium text-blue-300 mb-1.5"
                  >
                    รหัสผ่านใหม่
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-blue-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reset-new-password"
                      name="newPassword"
                      type={showResetPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      placeholder="อย่างน้อย 6 ตัวอักษร"
                      className="w-full h-11 pl-10 pr-11 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((prev) => !prev)}
                      aria-label={showResetPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-zinc-400 hover:text-blue-300 hover:bg-zinc-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      {showResetPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-confirm-password"
                    className="block text-sm font-medium text-red-300 mb-1.5"
                  >
                    ยืนยันรหัสผ่านใหม่
                  </label>
                  <input
                    id="reset-confirm-password"
                    name="confirmPassword"
                    type={showResetPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                    className="w-full h-11 px-3.5 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg transition-colors focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 px-4 arcade-chamfer flex items-center justify-center gap-2 text-sm font-bold text-white bg-red-600 hover:bg-red-500 active:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-[0_0_20px_-4px_rgba(239,68,68,0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>กำลังบันทึก...</span>
                    </>
                  ) : (
                    <span>บันทึกรหัสผ่านใหม่</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full h-10 flex items-center justify-center gap-1.5 text-sm font-medium text-zinc-400 hover:text-white transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>กลับไปหน้าลงชื่อเข้าใช้</span>
                </button>
              </form>
            )}
          </div>
        </section>

        {/* Quiet Footer */}
        <footer className="mt-6 text-center text-xs text-zinc-500">
          <span>ข้อมูลบัญชีถูกจัดเก็บในอุปกรณ์นี้</span>
        </footer>
      </main>
    </div>
  );
}
