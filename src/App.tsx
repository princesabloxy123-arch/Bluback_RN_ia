import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthPortal } from './components/AuthPortal';
import { BlubeckChat } from './components/BlubeckChat';
import { BrandMark } from './components/BrandMark';
import { DetectiveTerminal } from './components/DetectiveTerminal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingPromoVideo } from './components/FloatingPromoVideo';
import { FloatingRoamingBrain } from './components/NeuralBrainCanvas';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SiteBuilder, SiteBuilderDraft } from './components/SiteBuilder';
import { auth, testFirestoreConnection } from './lib/firebase';
import { AuthUser } from './types/app';

type WorkspaceTab = 'chat' | 'sites' | 'detective' | 'admin';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [siteDraft, setSiteDraft] = useState<SiteBuilderDraft | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    void testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && fbUser.emailVerified) {
        try {
          const token = await fbUser.getIdToken();
          const isBootstrapAdmin =
            fbUser.email?.toLowerCase() === 'princesabloxy123@gmail.com';
          setUser((prev) =>
            prev && prev.provider === 'email'
              ? prev
              : {
                  uid: fbUser.uid,
                  displayName:
                    fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuário',
                  email: fbUser.email || '',
                  role: isBootstrapAdmin ? 'admin' : prev?.role || 'user',
                  provider: 'google',
                  token,
                }
          );
        } catch {
          // Ignore token refresh errors until next interactive sign-in
        }
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  const handleLogout = async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } finally {
      setUser(null);
      setActiveTab('chat');
      setSiteDraft(null);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#07090E] text-slate-400 flex items-center justify-center text-sm font-mono">
        Inicializando plataforma Blubeck...
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <FloatingRoamingBrain />
      <FloatingPromoVideo />
      <OfflineIndicator />
      {!user ? (
        <AuthPortal onAuthenticated={(authedUser) => setUser(authedUser)} />
      ) : (
        <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col">
          {/* Clean 3-zone Top Bar Contract */}
          <header className="w-full border-b border-slate-800/80 bg-[#07090E]/95 backdrop-blur sticky top-0 z-30">
            <div className="max-w-[1440px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
              {/* Zone 1: Brand Wordmark */}
              <BrandMark onClick={() => setActiveTab('chat')} />

              {/* Zone 2: Single-line navigation links */}
              <nav className="flex items-center gap-5 overflow-x-auto text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    activeTab === 'chat'
                      ? 'text-white border-cyan-400'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  IA & Psicologia
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('sites')}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    activeTab === 'sites'
                      ? 'text-white border-cyan-400'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  Sites & Links
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('detective')}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    activeTab === 'detective'
                      ? 'text-white border-cyan-400'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  Terminal
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    activeTab === 'admin'
                      ? 'text-white border-cyan-400'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  Painel Admin
                </button>
              </nav>

              {/* Zone 3: Primary action + PWA Install */}
              <div className="flex items-center gap-3 shrink-0">
                <PWAInstallButton />
                <span className="hidden md:inline text-xs text-slate-400 truncate max-w-[160px]">
                  {user.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sair</span>
                </button>
              </div>
            </div>
          </header>

          {/* Main Workspace Viewport */}
          <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
            {activeTab === 'chat' && (
              <BlubeckChat
                user={user}
                onSendToSiteBuilder={(draft) => {
                  setSiteDraft(typeof draft === 'string' ? { prompt: draft } : draft);
                  setActiveTab('sites');
                }}
              />
            )}
            {activeTab === 'sites' && (
              <SiteBuilder user={user} initialDraft={siteDraft} />
            )}
            {activeTab === 'detective' && <DetectiveTerminal user={user} />}
            {activeTab === 'admin' && <AdminDashboard user={user} />}
          </main>
        </div>
      )}
    </ErrorBoundary>
  );
}
