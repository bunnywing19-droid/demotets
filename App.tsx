import { useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { AccountDashboard } from './components/AccountDashboard';
import {
  SessionInfo,
  clearSession,
  ensureFixedAdminAccount,
  getActiveSession,
} from './lib/auth';

export default function App() {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<SessionInfo | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      await ensureFixedAdminAccount();
      if (!active) return;
      setSession(getActiveSession());
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = () => {
    clearSession(session?.username);
    setSession(null);
  };

  if (!ready) {
    return (
      <div className="min-h-dvh bg-[#050608] flex items-center justify-center text-sm text-emerald-400">
        กำลังโหลด...
      </div>
    );
  }

  if (!session) {
    return <AuthScreen onAuthenticated={setSession} />;
  }

  return <AccountDashboard session={session} onSignOut={handleSignOut} />;
}
