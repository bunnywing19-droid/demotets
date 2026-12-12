import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  Gamepad2,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  SessionInfo,
  adminSetUserPassword,
  changeUserPassword,
  getRoleLabel,
  listAllUsers,
} from '../lib/auth';
import {
  HEARTBEAT_INTERVAL_MS,
  ONLINE_TIMEOUT_MS,
  PublicProfileEntry,
  adminUpdateUserCredit,
  getLocalUserCredit,
  setPresenceOffline,
  setPresenceStatus,
  subscribePublicProfiles,
  syncLocalProfilesToCloud,
} from '../lib/publicProfiles';
import { SlotNumbersBackground } from './SlotNumbersBackground';
import { MiniGamesPage } from './MiniGamesPage';

interface AccountDashboardProps {
  session: SessionInfo;
  onSignOut: () => void;
}

type DashboardTab = 'overview' | 'games';

export function AccountDashboard({
  session,
  onSignOut,
}: AccountDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [activityVersion, setActivityVersion] = useState(0);

  // Password modal state (accessible via KeyRound icon for every account)
  const [modalTarget, setModalTarget] = useState<{
    username: string;
    displayName: string;
    isSelf: boolean;
  } | null>(null);
  const [modalCurrentPassword, setModalCurrentPassword] = useState('');
  const [modalNewPassword, setModalNewPassword] = useState('');
  const [modalConfirmPassword, setModalConfirmPassword] = useState('');
  const [modalShowPassword, setModalShowPassword] = useState(false);
  const [modalSaving, setModalSaving] = useState(false);
  const [modalFeedback, setModalFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [cloudProfiles, setCloudProfiles] = useState<PublicProfileEntry[] | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [creditDrafts, setCreditDrafts] = useState<Record<string, string>>({});
  const [savingCreditUser, setSavingCreditUser] = useState<string | null>(null);
  const [savedCreditUser, setSavedCreditUser] = useState<string | null>(null);
  const [creditErrorUser, setCreditErrorUser] = useState<string | null>(null);

  useEffect(() => {
    const currentIdentity = {
      username: session.username,
      displayName: session.displayName,
      role: session.role,
    };

    void syncLocalProfilesToCloud(listAllUsers(), session.username);
    void setPresenceStatus(currentIdentity, true);

    const unsubscribe = subscribePublicProfiles(
      (profiles) => {
        setCloudProfiles(profiles);
        setNowMs(Date.now());
      },
      () => {
        setCloudProfiles(null);
      }
    );

    const heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void setPresenceStatus(currentIdentity, true);
      }
    }, HEARTBEAT_INTERVAL_MS);

    const clockTimer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void setPresenceStatus(currentIdentity, true);
      }
    };

    const handlePageHide = () => {
      void setPresenceOffline(currentIdentity.username);
    };

    const handleStorageChange = () => {
      setActivityVersion((v) => v + 1);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      unsubscribe();
      window.clearInterval(heartbeatTimer);
      window.clearInterval(clockTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('storage', handleStorageChange);
      void setPresenceOffline(currentIdentity.username);
    };
  }, [session.username, session.displayName, session.role]);

  const isAdmin = session.role === 'admin';

  const allAccounts = useMemo<PublicProfileEntry[]>(() => {
    void activityVersion;
    const byKey = new Map<string, PublicProfileEntry>();

    // Seed from local accounts first as fallback
    for (const u of listAllUsers()) {
      const key = u.username.toLowerCase();
      byKey.set(key, {
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        credit: getLocalUserCredit(u.username),
        isOnline: key === session.username.toLowerCase(),
        lastSeenAtMs: key === session.username.toLowerCase() ? nowMs : 0,
      });
    }

    // Override/extend with real-time cloud profiles
    if (cloudProfiles) {
      for (const p of cloudProfiles) {
        byKey.set(p.username.toLowerCase(), p);
      }
    }

    // Ensure current signed-in user is always present immediately
    const selfLower = session.username.toLowerCase();
    const existingSelf = byKey.get(selfLower);
    if (!existingSelf) {
      byKey.set(selfLower, {
        username: session.username,
        displayName: session.displayName,
        role: session.role,
        credit: getLocalUserCredit(session.username),
        isOnline: true,
        lastSeenAtMs: nowMs,
      });
    }

    const isEntryOnline = (p: PublicProfileEntry) =>
      p.username.toLowerCase() === selfLower ||
      (p.isOnline && p.lastSeenAtMs > 0 && nowMs - p.lastSeenAtMs <= ONLINE_TIMEOUT_MS);

    return Array.from(byKey.values()).sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      const aOnline = isEntryOnline(a);
      const bOnline = isEntryOnline(b);
      if (aOnline !== bOnline) return aOnline ? -1 : 1;
      if (b.credit !== a.credit) return b.credit - a.credit;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [cloudProfiles, activityVersion, nowMs, session.username, session.displayName, session.role]);

  const onlineAccounts = useMemo<PublicProfileEntry[]>(() => {
    const selfLower = session.username.toLowerCase();
    return allAccounts.filter(
      (p) =>
        p.username.toLowerCase() === selfLower ||
        (p.isOnline && p.lastSeenAtMs > 0 && nowMs - p.lastSeenAtMs <= ONLINE_TIMEOUT_MS)
    );
  }, [allAccounts, nowMs, session.username]);

  const handleSaveMemberCredit = async (acct: PublicProfileEntry) => {
    if (!isAdmin) return;
    const key = acct.username.toLowerCase();
    const rawValue = (creditDrafts[key] ?? String(acct.credit)).trim();
    const parsed = Number(rawValue);
    if (rawValue === '' || !Number.isFinite(parsed) || parsed < 0) {
      setCreditErrorUser(key);
      return;
    }

    setCreditErrorUser(null);
    setSavingCreditUser(key);
    try {
      await adminUpdateUserCredit(acct, parsed);
      setCreditDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setActivityVersion((v) => v + 1);
      setSavedCreditUser(key);
      window.setTimeout(() => {
        setSavedCreditUser((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      setCreditErrorUser(key);
    } finally {
      setSavingCreditUser((curr) => (curr === key ? null : curr));
    }
  };

  const creditBalance = useMemo(() => {
    void activityVersion;
    const match = cloudProfiles?.find(
      (p) => p.username.toLowerCase() === session.username.toLowerCase()
    );
    if (match) return match.credit;
    return getLocalUserCredit(session.username);
  }, [cloudProfiles, session.username, activityVersion]);

  const openPasswordModal = (target: {
    username: string;
    displayName: string;
    isSelf: boolean;
  }) => {
    setModalTarget(target);
    setModalCurrentPassword('');
    setModalNewPassword('');
    setModalConfirmPassword('');
    setModalShowPassword(false);
    setModalFeedback(null);
  };

  const closePasswordModal = () => {
    setModalTarget(null);
    setModalFeedback(null);
  };

  const handleModalPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTarget) return;
    setModalFeedback(null);
    setModalSaving(true);
    try {
      const result = modalTarget.isSelf
        ? await changeUserPassword(
            session.username,
            modalCurrentPassword,
            modalNewPassword,
            modalConfirmPassword
          )
        : await adminSetUserPassword(
            session.username,
            modalTarget.username,
            modalNewPassword,
            modalConfirmPassword
          );
      if (!result.ok) {
        setModalFeedback({
          type: 'error',
          text: result.error ?? 'ไม่สามารถเปลี่ยนรหัสผ่านได้',
        });
        return;
      }
      setModalCurrentPassword('');
      setModalNewPassword('');
      setModalConfirmPassword('');
      setActivityVersion((v) => v + 1);
      setModalFeedback({
        type: 'success',
        text: `เปลี่ยนรหัสผ่านของ ${modalTarget.username} เรียบร้อยแล้ว`,
      });
    } finally {
      setModalSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 h-dvh w-screen bg-[#050608] text-zinc-100 flex flex-col overflow-hidden">
      <SlotNumbersBackground />

      {/* Arcade Top Bar */}
      <header className="relative z-10 shrink-0 bg-[#0b0e15]/90 backdrop-blur-md border-b-2 border-blue-500/50 px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <div className="hidden sm:inline-flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 arcade-chamfer bg-zinc-950 border border-emerald-500 flex items-center justify-center">
            <Gamepad2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          </div>
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            ARCADE ZONE
          </span>
        </div>

        <nav className="flex items-center gap-4 sm:gap-6 overflow-x-auto" aria-label="เมนูหลัก">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeTab === 'overview'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            ภาพรวมบัญชี
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('games')}
            className={`py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeTab === 'games'
                ? 'border-blue-400 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            มินิเกม
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              openPasswordModal({
                username: session.username,
                displayName: session.displayName,
                isSelf: true,
              })
            }
            aria-label="เปลี่ยนรหัสผ่าน"
            title="เปลี่ยนรหัสผ่าน"
            className="h-9 w-9 inline-flex items-center justify-center text-blue-400 bg-zinc-950 border-2 border-blue-500/70 rounded-lg hover:bg-blue-500/15 hover:text-blue-300 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <KeyRound className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="h-9 px-3 sm:px-4 inline-flex items-center gap-2 text-sm font-semibold text-red-300 bg-zinc-950 border-2 border-red-500/70 rounded-lg hover:bg-red-500/15 hover:text-red-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">ออกจากระบบ</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 min-h-0 w-full overflow-y-auto">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 lg:py-10">
        {/* Greeting Header */}
        <section className="pb-6 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-zinc-400 mb-2">
              <span className={isAdmin ? 'text-red-400 font-semibold' : 'text-blue-400 font-semibold'}>
                {getRoleLabel(session.role)}
              </span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span className="font-mono text-zinc-300">{session.username}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              สวัสดีคุณ {session.displayName}
            </h1>
          </div>
          <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>สถานะบัญชีพร้อมใช้งาน</span>
          </div>
        </section>

        {activeTab === 'overview' && (
          <div className="mt-8 space-y-8">
            {/* Credit Window */}
            <section className="bg-[#0c0f16]/90 border-2 border-blue-500/80 rounded-2xl p-6 sm:p-7 flex items-center gap-4 shadow-[0_0_24px_-8px_rgba(59,130,246,0.45)]">
              <div className="w-12 h-12 arcade-chamfer bg-blue-500/15 border-2 border-blue-400 flex items-center justify-center shrink-0">
                <Coins className="w-6 h-6 text-sky-400" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-sky-300 tracking-wide">
                  Credit (แต้ม)
                </p>
                <p className="mt-1 text-3xl sm:text-4xl font-bold text-white tabular-nums">
                  {creditBalance.toLocaleString('en-US')}
                </p>
              </div>
            </section>

            {/* Online Accounts List (Display Name & Credit) */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white">บัญชีผู้ใช้ทั้งหมดในระบบ</h2>
                <span className="text-xs text-emerald-300 tabular-nums">
                  ออนไลน์ตอนนี้ {onlineAccounts.length} บัญชี
                </span>
              </div>

              <div className="bg-[#0c0f16]/90 border-2 border-emerald-500/70 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-zinc-950/90">
                      <th className="py-3 px-5 text-xs font-semibold text-emerald-300">
                        ชื่อที่แสดง
                      </th>
                      <th className="py-3 px-5 text-xs font-semibold text-sky-300 text-right">
                        Credit (แต้ม)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {onlineAccounts.map((acct) => {
                      const acctKey = acct.username.toLowerCase();
                      const canEditCredit = isAdmin;
                      const draftValue = creditDrafts[acctKey] ?? String(acct.credit);
                      const isSavingThis = savingCreditUser === acctKey;
                      const isSavedThis = savedCreditUser === acctKey;
                      const hasErrorThis = creditErrorUser === acctKey;

                      return (
                        <tr
                          key={acct.username}
                          className="hover:bg-zinc-900/70 transition-colors"
                        >
                          <td className="py-3.5 px-5 text-sm font-medium text-white">
                            <span className="inline-flex items-center gap-2.5">
                              <span
                                className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                                title="ออนไลน์"
                                aria-label="ออนไลน์"
                              />
                              <span>{acct.displayName}</span>
                            </span>
                          </td>
                          <td className="py-3 px-5 text-sm font-semibold text-sky-300 text-right tabular-nums">
                            {canEditCredit ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  void handleSaveMemberCredit(acct);
                                }}
                                className="inline-flex items-center justify-end gap-2"
                              >
                                <input
                                  type="number"
                                  min={0}
                                  max={1000000000}
                                  step={1}
                                  value={draftValue}
                                  onChange={(e) => {
                                    setCreditErrorUser((curr) => (curr === acctKey ? null : curr));
                                    setCreditDrafts((prev) => ({
                                      ...prev,
                                      [acctKey]: e.target.value,
                                    }));
                                  }}
                                  aria-label={`กำหนดแต้มให้ ${acct.displayName}`}
                                  className={`w-28 h-8 px-2.5 text-right text-sm font-semibold tabular-nums text-white bg-zinc-950 border rounded-lg focus:outline-none ${
                                    hasErrorThis
                                      ? 'border-red-500 focus:border-red-400'
                                      : 'border-zinc-700 focus:border-sky-400'
                                  }`}
                                />
                                <button
                                  type="submit"
                                  disabled={isSavingThis}
                                  className="h-8 px-3 inline-flex items-center gap-1 rounded-lg text-xs font-bold text-zinc-950 bg-sky-400 hover:bg-sky-300 disabled:opacity-60 transition-colors shrink-0"
                                >
                                  {isSavingThis ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  ) : isSavedThis ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>แล้ว</span>
                                    </>
                                  ) : (
                                    <span>บันทึก</span>
                                  )}
                                </button>
                              </form>
                            ) : (
                              acct.credit.toLocaleString('en-US')
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'games' && <MiniGamesPage username={session.username} />}
        </div>
      </main>

      {/* Change Password Modal */}
      {modalTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-password-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePasswordModal();
          }}
        >
          <div className="w-full max-w-md arcade-frame-rgb rounded-2xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="modal-password-title"
                  className="text-lg font-bold text-white inline-flex items-center gap-2"
                >
                  <KeyRound className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  <span>เปลี่ยนรหัสผ่าน</span>
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  บัญชี:{' '}
                  <span className="font-mono font-semibold text-emerald-400">
                    {modalTarget.username}
                  </span>
                  <span className="mx-1.5 text-zinc-600" aria-hidden="true">·</span>
                  <span>{modalTarget.displayName}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={closePasswordModal}
                aria-label="ปิดหน้าต่าง"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {modalFeedback && (
              <div
                role={modalFeedback.type === 'error' ? 'alert' : 'status'}
                className={`mt-4 flex items-start gap-2.5 px-3.5 py-3 rounded-lg text-sm border ${
                  modalFeedback.type === 'error'
                    ? 'bg-red-950/70 border-red-500/80 text-red-200'
                    : 'bg-emerald-950/70 border-emerald-500/80 text-emerald-200'
                }`}
              >
                {modalFeedback.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
                )}
                <span>{modalFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleModalPasswordSubmit} className="mt-5 space-y-4">
              {modalTarget.isSelf && (
                <div>
                  <label
                    htmlFor="modal-current-password"
                    className="block text-sm font-medium text-emerald-300 mb-1.5"
                  >
                    รหัสผ่านปัจจุบัน
                  </label>
                  <input
                    id="modal-current-password"
                    type={modalShowPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={modalCurrentPassword}
                    onChange={(e) => setModalCurrentPassword(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm text-white bg-zinc-950 border-2 border-zinc-800 rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="modal-new-password"
                    className="block text-sm font-medium text-blue-300"
                  >
                    รหัสผ่านใหม่
                  </label>
                  <button
                    type="button"
                    onClick={() => setModalShowPassword((v) => !v)}
                    className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1"
                  >
                    {modalShowPassword ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ซ่อน</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>แสดง</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="modal-new-password"
                  type={modalShowPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={modalNewPassword}
                  onChange={(e) => setModalNewPassword(e.target.value)}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  className="w-full h-11 px-3.5 text-sm text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-confirm-password"
                  className="block text-sm font-medium text-red-300 mb-1.5"
                >
                  ยืนยันรหัสผ่านใหม่
                </label>
                <input
                  id="modal-confirm-password"
                  type={modalShowPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={modalConfirmPassword}
                  onChange={(e) => setModalConfirmPassword(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm text-white bg-zinc-950 border-2 border-zinc-800 rounded-lg focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closePasswordModal}
                  className="h-10 px-4 text-sm font-medium text-zinc-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors"
                >
                  ปิด
                </button>
                <button
                  type="submit"
                  disabled={modalSaving}
                  className="h-10 px-5 arcade-chamfer inline-flex items-center justify-center gap-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 transition-colors"
                >
                  {modalSaving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>บันทึกรหัสผ่านใหม่</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
