import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, deleteField, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  Activity,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { safeParseJson } from '../lib/safeJson';
import { AuthUser, PaymentRequestRecord, UserProfileRecord } from '../types/app';

interface AdminDashboardProps {
  user: AuthUser;
}

interface GeneratedCredentialResult {
  email: string;
  displayName: string;
  generatedPassword: string;
  mailtoUrl: string;
}

interface ServerBillingSummary {
  uid: string;
  searchesUsed: number;
  linksUsed: number;
  basicUnlocked: boolean;
  advancedUnlocked: boolean;
  tastingUsed?: boolean;
  tastingStartedAt?: string | null;
  tastingExpiresAt?: string | null;
  tastingActive?: boolean;
  subscriptionStatus: 'free' | 'pending_payment' | 'active_basic' | 'active_advanced' | 'active_all';
  planExpiresAt: string | null;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ user }) => {
  const [adminToken, setAdminToken] = useState<string | null>(
    user.role === 'admin' ? user.token : null
  );
  const [hasAdminSecret, setHasAdminSecret] = useState<boolean>(true);
  const [hasMasterSecret, setHasMasterSecret] = useState<boolean>(false);
  const [authOption, setAuthOption] = useState<'admin' | 'master'>('master');
  const [statusLoading, setStatusLoading] = useState(true);

  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [firestoreUsers, setFirestoreUsers] = useState<UserProfileRecord[]>([]);
  const [serverUsers, setServerUsers] = useState<UserProfileRecord[]>([]);
  const [serverBillingByUid, setServerBillingByUid] = useState<Record<string, ServerBillingSummary>>({});
  const [serverRequests, setServerRequests] = useState<PaymentRequestRecord[]>([]);
  const [firestoreRequests, setFirestoreRequests] = useState<PaymentRequestRecord[]>([]);
  const [updatingAccessUid, setUpdatingAccessUid] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [providerFilter, setProviderFilter] = useState<'all' | 'google' | 'email' | 'pending'>('all');

  const [generatingForEmail, setGeneratingForEmail] = useState<string | null>(null);
  const [issuedCredential, setIssuedCredential] = useState<GeneratedCredentialResult | null>(null);
  const [copiedPass, setCopiedPass] = useState(false);
  const [actionError, setActionError] = useState('');

  const [advTargetName, setAdvTargetName] = useState('');
  const [advTargetEmail, setAdvTargetEmail] = useState('');
  const [generatingAdvPass, setGeneratingAdvPass] = useState(false);
  const [issuedAdvPass, setIssuedAdvPass] = useState<{
    advancedPassword: string;
    targetName: string;
    targetEmail: string;
    mailtoUrl: string;
    whatsappUrl: string;
  } | null>(null);
  const [copiedAdvPass, setCopiedAdvPass] = useState(false);

  const [fullUnlockBundle, setFullUnlockBundle] = useState<{
    displayName: string;
    email: string;
    loginPassword: string;
    advancedPassword: string;
    whatsappShareUrl: string;
    mailtoUrl: string;
    fullMessage: string;
  } | null>(null);
  const [copiedFullBundle, setCopiedFullBundle] = useState(false);

  const [aiAlerts, setAiAlerts] = useState('');
  const [aiAlertsAt, setAiAlertsAt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/admin/status', {
          headers: { Authorization: `Bearer ${adminToken || user.token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          hasAdminSecret: boolean;
          hasMasterSecret?: boolean;
          isAdminCaller: boolean;
        };
        if (!active) return;
        setHasAdminSecret(data.hasAdminSecret);
        setHasMasterSecret(Boolean(data.hasMasterSecret));
        if (data.hasAdminSecret && !data.hasMasterSecret) {
          setAuthOption('admin');
        } else {
          setAuthOption('master');
        }
        if (data.isAdminCaller && !adminToken) {
          setAdminToken(user.token);
        }
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    void checkStatus();
    return () => {
      active = false;
    };
  }, [adminToken, user.token]);

  const fetchServerUsers = useCallback(async (tokenToUse: string) => {
    try {
      const [usersRes, billingRes] = await Promise.all([
        fetch('/api/admin/users', { headers: { Authorization: `Bearer ${tokenToUse}` } }),
        fetch('/api/admin/billing', { headers: { Authorization: `Bearer ${tokenToUse}` } }),
      ]);
      if (usersRes.ok) {
        const data = (await usersRes.json()) as { users?: UserProfileRecord[] };
        if (Array.isArray(data.users)) {
          setServerUsers(data.users);
        }
      }
      if (billingRes.ok) {
        const bData = (await billingRes.json()) as {
          requests?: PaymentRequestRecord[];
          billings?: ServerBillingSummary[];
        };
        if (Array.isArray(bData.requests)) setServerRequests(bData.requests);
        if (Array.isArray(bData.billings)) {
          const map: Record<string, ServerBillingSummary> = {};
          for (const b of bData.billings) map[b.uid] = b;
          setServerBillingByUid(map);
        }
      }
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    if (!adminToken || user.provider !== 'google' || user.role !== 'admin') return;
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: UserProfileRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Usuário'),
            email: String(data.email || ''),
            authProvider: data.authProvider === 'google' ? 'google' : 'email',
            role: data.role === 'admin' ? 'admin' : 'user',
            accountStatus: data.accountStatus === 'pending_password' ? 'pending_password' : 'active',
            captchaVerified: Boolean(data.captchaVerified),
            termsAccepted: Boolean(data.termsAccepted),
            termsAcceptedAt: String(data.termsAcceptedAt || ''),
            deviceSummary: String(data.deviceSummary || 'Navegador Web'),
            lastIp: String(data.lastIp || '-'),
            lastRegion: String(data.lastRegion || '-'),
            linksUsed: typeof data.linksUsed === 'number' ? data.linksUsed : undefined,
            basicUnlocked: typeof data.basicUnlocked === 'boolean' ? data.basicUnlocked : undefined,
            advancedUnlocked: typeof data.advancedUnlocked === 'boolean' ? data.advancedUnlocked : undefined,
            subscriptionStatus: data.subscriptionStatus || undefined,
            planExpiresAt: typeof data.planExpiresAt === 'string' ? data.planExpiresAt : null,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : '',
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : '',
          };
        });
        setFirestoreUsers(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    );
    return () => unsub();
  }, [adminToken, user.provider, user.role]);

  useEffect(() => {
    if (!adminToken || user.provider !== 'google' || user.role !== 'admin') return;
    const unsub = onSnapshot(
      collection(db, 'paymentRequests'),
      (snap) => {
        const list: PaymentRequestRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              requestId: String(data.requestId || d.id),
              ownerId: String(data.ownerId || ''),
              userEmail: String(data.userEmail || ''),
              userName: String(data.userName || 'Usuário'),
              requestedTier:
                data.requestedTier === 'basic' || data.requestedTier === 'advanced'
                  ? data.requestedTier
                  : 'both',
              amountBrl: Number(data.amountBrl || 100),
              recipientCpf: String(data.recipientCpf || '330.048.558.44'),
              paymentReference: String(data.paymentReference || ''),
              status:
                data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending',
              reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
              createdAt: data.createdAt?.toDate
                ? data.createdAt.toDate().toISOString()
                : new Date().toISOString(),
              updatedAt: data.updatedAt?.toDate
                ? data.updatedAt.toDate().toISOString()
                : new Date().toISOString(),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setFirestoreRequests(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'paymentRequests');
      }
    );
    return () => unsub();
  }, [adminToken, user.provider, user.role]);

  useEffect(() => {
    if (!adminToken) return;
    void fetchServerUsers(adminToken);
  }, [adminToken, fetchServerUsers]);

  const allUsers = useMemo(() => {
    const byKey = new Map<string, UserProfileRecord>();
    for (const u of firestoreUsers) byKey.set(u.uid, u);
    for (const u of serverUsers) {
      const prev = byKey.get(u.uid);
      byKey.set(u.uid, prev ? { ...prev, ...u } : u);
    }
    return Array.from(byKey.values())
      .map((u) => {
        const srv = serverBillingByUid[u.uid];
        if (!srv) return u;
        return {
          ...u,
          searchesUsed: Math.max(u.searchesUsed ?? 0, srv.searchesUsed ?? 0),
          linksUsed: Math.max(u.linksUsed ?? 0, srv.linksUsed),
          basicUnlocked: srv.basicUnlocked || Boolean(u.basicUnlocked),
          advancedUnlocked: srv.advancedUnlocked || Boolean(u.advancedUnlocked),
          tastingUsed: srv.tastingUsed ?? u.tastingUsed,
          tastingStartedAt: srv.tastingStartedAt ?? u.tastingStartedAt ?? null,
          tastingExpiresAt: srv.tastingExpiresAt ?? u.tastingExpiresAt ?? null,
          tastingActive: srv.tastingActive ?? u.tastingActive,
          subscriptionStatus: srv.subscriptionStatus || u.subscriptionStatus,
          planExpiresAt: srv.planExpiresAt ?? u.planExpiresAt ?? null,
        };
      })
      .sort((a, b) =>
        (b.lastLoginAt || b.updatedAt || b.createdAt || '').localeCompare(
          a.lastLoginAt || a.updatedAt || a.createdAt || ''
        )
      );
  }, [firestoreUsers, serverUsers, serverBillingByUid]);

  const allPaymentRequests = useMemo(() => {
    const map = new Map<string, PaymentRequestRecord>();
    for (const r of firestoreRequests) map.set(r.requestId, r);
    for (const r of serverRequests) map.set(r.requestId, r);
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [firestoreRequests, serverRequests]);

  const pendingPaymentRequests = useMemo(
    () => allPaymentRequests.filter((r) => r.status === 'pending'),
    [allPaymentRequests]
  );

  const pendingUsers = useMemo(
    () => allUsers.filter((u) => u.accountStatus === 'pending_password'),
    [allUsers]
  );

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (providerFilter === 'google' && u.authProvider !== 'google') return false;
      if (providerFilter === 'email' && u.authProvider !== 'email') return false;
      if (providerFilter === 'pending' && u.accountStatus !== 'pending_password') return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.deviceSummary.toLowerCase().includes(q) ||
        u.lastIp.toLowerCase().includes(q) ||
        u.lastRegion.toLowerCase().includes(q)
      );
    });
  }, [allUsers, providerFilter, searchTerm]);

  const handleGenerateUserPassword = async (target: UserProfileRecord) => {
    if (!adminToken || generatingForEmail) return;
    setGeneratingForEmail(target.email);
    setActionError('');
    try {
      const res = await fetch('/api/admin/generate-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          targetUid: target.uid,
          email: target.email,
          displayName: target.displayName,
        }),
      });
      const data = await safeParseJson<GeneratedCredentialResult>(res);
      if (!res.ok || !data.generatedPassword) {
        setActionError(data.error || 'Não foi possível gerar a senha.');
        return;
      }
      setIssuedCredential(data);
      setCopiedPass(false);
      await fetchServerUsers(adminToken);
    } catch {
      setActionError('Erro de conexão ao gerar senha do usuário.');
    } finally {
      setGeneratingForEmail(null);
    }
  };

  const handleGenerateAdvancedPassword = async (targetName?: string, targetEmail?: string) => {
    if (!adminToken || generatingAdvPass) return;
    setGeneratingAdvPass(true);
    setActionError('');
    try {
      const res = await fetch('/api/admin/generate-advanced-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          targetName: (targetName ?? advTargetName).trim() || 'Cliente',
          targetEmail: (targetEmail ?? advTargetEmail).trim(),
        }),
      });
      const data = await safeParseJson<{
        advancedPassword?: string;
        targetName?: string;
        targetEmail?: string;
        mailtoUrl?: string;
        whatsappUrl?: string;
      }>(res);
      if (!res.ok || !data.advancedPassword) {
        setActionError(data.error || 'Não foi possível gerar a senha do Modo Avançado.');
        return;
      }
      setIssuedAdvPass({
        advancedPassword: data.advancedPassword,
        targetName: data.targetName || 'Cliente',
        targetEmail: data.targetEmail || '',
        mailtoUrl: data.mailtoUrl || '',
        whatsappUrl: data.whatsappUrl || '',
      });
      setCopiedAdvPass(false);
      if (!targetName && !targetEmail) {
        setAdvTargetName('');
        setAdvTargetEmail('');
      }
    } catch {
      setActionError('Erro de conexão ao gerar senha do Modo Avançado.');
    } finally {
      setGeneratingAdvPass(false);
    }
  };

  const handleSetUserAccess = async (params: {
    targetUid: string;
    targetEmail?: string;
    targetName?: string;
    accessTier: 'basic' | 'advanced' | 'both' | 'none';
    requestId?: string;
    action?: 'approve' | 'reject' | 'reset_quota';
  }) => {
    if (!adminToken || updatingAccessUid) return;
    setUpdatingAccessUid(params.targetUid);
    setActionError('');
    try {
      const res = await fetch('/api/admin/set-user-access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(params),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || 'Não foi possível atualizar a liberação de acesso.');
        return;
      }

      if (user.provider === 'google' && user.role === 'admin') {
        const hasFsUser = firestoreUsers.some((u) => u.uid === params.targetUid);
        if (hasFsUser && params.action !== 'reject' && params.action !== 'reset_quota') {
          const basicUnlocked = params.accessTier === 'basic' || params.accessTier === 'both';
          const advancedUnlocked = params.accessTier === 'advanced' || params.accessTier === 'both';
          const subscriptionStatus =
            params.accessTier === 'none'
              ? 'free'
              : params.accessTier === 'basic'
                ? 'active_basic'
                : params.accessTier === 'advanced'
                  ? 'active_advanced'
                  : 'active_all';
          const planExpiresAt =
            params.accessTier === 'none'
              ? null
              : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
          try {
            await updateDoc(doc(db, 'users', params.targetUid), {
              basicUnlocked,
              advancedUnlocked,
              subscriptionStatus,
              planExpiresAt: planExpiresAt ?? deleteField(),
              updatedAt: serverTimestamp(),
            });
          } catch (fsErr) {
            handleFirestoreError(fsErr, OperationType.UPDATE, `users/${params.targetUid}`);
          }
        }

        if (params.requestId && firestoreRequests.some((r) => r.requestId === params.requestId)) {
          try {
            await updateDoc(doc(db, 'paymentRequests', params.requestId), {
              status: params.action === 'reject' ? 'rejected' : 'approved',
              reviewedBy: user.email,
              updatedAt: serverTimestamp(),
            });
          } catch (fsErr) {
            handleFirestoreError(
              fsErr,
              OperationType.UPDATE,
              `paymentRequests/${params.requestId}`
            );
          }
        }
      }

      await fetchServerUsers(adminToken);
    } catch {
      setActionError('Erro de conexão ao atualizar acesso do usuário.');
    } finally {
      setUpdatingAccessUid(null);
    }
  };

  const handleUnlock100AndGeneratePassword = async (
    target: { uid: string; email: string; displayName: string },
    requestId?: string
  ) => {
    if (!adminToken || updatingAccessUid) return;
    setUpdatingAccessUid(target.uid);
    setActionError('');
    try {
      const accessRes = await fetch('/api/admin/set-user-access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          targetUid: target.uid,
          targetEmail: target.email,
          targetName: target.displayName,
          accessTier: 'both',
          requestId,
          action: 'approve',
        }),
      });
      if (!accessRes.ok) {
        const errData = await safeParseJson(accessRes);
        setActionError(errData.error || 'Não foi possível liberar o acesso 100%.');
        return;
      }

      if (user.provider === 'google' && user.role === 'admin') {
        const hasFsUser = firestoreUsers.some((u) => u.uid === target.uid);
        if (hasFsUser) {
          const planExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
          try {
            await updateDoc(doc(db, 'users', target.uid), {
              basicUnlocked: true,
              advancedUnlocked: true,
              subscriptionStatus: 'active_all',
              planExpiresAt,
              updatedAt: serverTimestamp(),
            });
          } catch (fsErr) {
            handleFirestoreError(fsErr, OperationType.UPDATE, `users/${target.uid}`);
          }
        }
        if (requestId && firestoreRequests.some((r) => r.requestId === requestId)) {
          try {
            await updateDoc(doc(db, 'paymentRequests', requestId), {
              status: 'approved',
              reviewedBy: user.email,
              updatedAt: serverTimestamp(),
            });
          } catch (fsErr) {
            handleFirestoreError(fsErr, OperationType.UPDATE, `paymentRequests/${requestId}`);
          }
        }
      }

      const [passRes, advRes] = await Promise.all([
        target.email && target.email.includes('@')
          ? fetch('/api/admin/generate-password', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${adminToken}`,
              },
              body: JSON.stringify({
                targetUid: target.uid,
                email: target.email,
                displayName: target.displayName,
              }),
            })
          : Promise.resolve(null),
        fetch('/api/admin/generate-advanced-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            targetName: target.displayName || 'Cliente',
            targetEmail: target.email || '',
          }),
        }),
      ]);

      const passData = passRes ? await safeParseJson<GeneratedCredentialResult>(passRes) : null;
      const advData = await safeParseJson<{ advancedPassword?: string }>(advRes);

      const loginPassword = passData?.generatedPassword || 'Login direto via Google';
      const advancedPassword = advData?.advancedPassword || '';
      const fullMessage = [
        `Olá ${target.displayName || 'Cliente'}, pagamento PIX confirmado (CPF 330.048.558.44 · Raimundo Netto)!`,
        '',
        'Seu acesso na plataforma Blubeck Neural AI foi LIBERADO 100% (Uso completo + Modo Básico e Avançado + Download e abertura de links dos seus projetos).',
        '',
        `E-mail de acesso: ${target.email}`,
        `Senha de Login: ${loginPassword}`,
        ...(advancedPassword ? [`Senha do Modo Avançado: ${advancedPassword}`] : []),
        '',
        'Seus links e downloads de projetos já estão liberados para baixar e abrir em nova aba.',
        'Suporte Admin WhatsApp: (96) 98115-3517',
      ].join('\n');

      setFullUnlockBundle({
        displayName: target.displayName || 'Cliente',
        email: target.email,
        loginPassword,
        advancedPassword,
        whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(fullMessage)}`,
        mailtoUrl: target.email
          ? `mailto:${encodeURIComponent(target.email)}?subject=${encodeURIComponent(
              'Acesso 100% Liberado · Senha e Download de Projetos Blubeck'
            )}&body=${encodeURIComponent(fullMessage)}`
          : '',
        fullMessage,
      });
      setCopiedFullBundle(false);
      await fetchServerUsers(adminToken);
    } catch {
      setActionError('Erro de conexão ao liberar acesso 100% e gerar senha.');
    } finally {
      setUpdatingAccessUid(null);
    }
  };

  const runAiAlertOptimization = useCallback(async () => {
    if (!adminToken || aiLoading) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/admin/analyze-alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          usersSnapshot: allUsers.slice(0, 50),
        }),
      });
      const data = (await res.json()) as {
        analysis?: string;
        generatedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setAiError(data.error || 'Falha ao otimizar alertas com IA.');
        return;
      }
      setAiAlerts(data.analysis || '');
      setAiAlertsAt(data.generatedAt || new Date().toISOString());
    } catch {
      setAiError('Erro de conexão ao gerar alertas com IA.');
    } finally {
      setAiLoading(false);
    }
  }, [adminToken, aiLoading, allUsers]);

  const selectedSecretConfigured = authOption === 'master' ? hasMasterSecret : hasAdminSecret;

  const handleAdminClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanPass = passcode.trim();
    if (cleanPass.length < 6) {
      setAuthError('A senha deve ter no mínimo 6 caracteres.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const endpoint = selectedSecretConfigured ? '/api/admin/login' : '/api/admin/claim';
      const payload = selectedSecretConfigured
        ? { passcode: cleanPass, authOption }
        : authOption === 'master'
          ? { masterPasscode: cleanPass }
          : { passcode: cleanPass };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await safeParseJson<{ token?: string }>(res);
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Não foi possível validar o acesso administrativo.');
        return;
      }
      setAdminToken(data.token);
      if (authOption === 'master') setHasMasterSecret(true);
      else setHasAdminSecret(true);
      setPasscode('');
    } catch {
      setAuthError('Erro de conexão ao verificar senha administrativa.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (statusLoading) {
    return (
      <div className="bg-[#0E131D] border border-slate-800 rounded-xl p-8 text-sm text-slate-400">
        Verificando permissões do painel administrativo...
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="max-w-lg mx-auto bg-[#0E131D] border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 text-cyan-400 shrink-0" />
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              {selectedSecretConfigured
                ? 'Autenticação do Painel Administrativo'
                : authOption === 'master'
                  ? 'Definir Senha Master Inicial'
                  : 'Definir Senha do Administrador Inicial'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {selectedSecretConfigured
                ? 'Digite a senha selecionada abaixo para desbloquear o console administrativo.'
                : 'Defina sua senha agora (mín. 6 caracteres) para ativar e entrar no painel.'}
            </p>
          </div>
        </div>

        {authError && (
          <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
            {authError}
          </div>
        )}

        <form onSubmit={handleAdminClaimOrLogin} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setAuthOption('master');
                setAuthError('');
                setPasscode('');
              }}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                authOption === 'master'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Senha Master
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthOption('admin');
                setAuthError('');
                setPasscode('');
              }}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                authOption === 'admin'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Senha do Administrador
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {selectedSecretConfigured
                ? authOption === 'master'
                  ? 'Digite a Senha Master'
                  : 'Digite a Senha do Administrador'
                : authOption === 'master'
                  ? 'Nova Senha Master (mín. 6 caracteres)'
                  : 'Nova Senha do Administrador (mín. 6 caracteres)'}
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <button
            type="submit"
            disabled={authSubmitting || passcode.trim().length < 6}
            className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {authSubmitting
              ? 'Verificando...'
              : selectedSecretConfigured
                ? authOption === 'master'
                  ? 'Entrar como Master'
                  : 'Desbloquear Painel Admin'
                : authOption === 'master'
                  ? 'Salvar Senha Master e Entrar'
                  : 'Salvar Senha Admin e Entrar'}
          </button>
        </form>
      </div>
    );
  }

  const googleCount = allUsers.filter((u) => u.authProvider === 'google').length;
  const emailCount = allUsers.filter((u) => u.authProvider === 'email').length;
  const whatsappSummaryUrl = `https://wa.me/5596981153517?text=${encodeURIComponent(
    `Resumo Blubeck Admin: ${allUsers.length} cadastros totais, ${pendingUsers.length} aguardando geração de senha.`
  )}`;

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-4">
          <div className="text-xs text-slate-400">Cadastros Registrados</div>
          <div className="text-2xl font-mono font-semibold text-white mt-1">
            {allUsers.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Consentimento e CAPTCHA ativos</div>
        </div>
        <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-4">
          <div className="text-xs text-slate-400">Aguardando Senha Admin</div>
          <div className="text-2xl font-mono font-semibold text-amber-400 mt-1">
            {pendingUsers.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Notificação WhatsApp (96) 98115-3517</div>
        </div>
        <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-4">
          <div className="text-xs text-slate-400">Login via Google (Firebase)</div>
          <div className="text-2xl font-mono font-semibold text-cyan-400 mt-1">{googleCount}</div>
          <div className="text-xs text-slate-500 mt-1">Sincronizado com Firestore</div>
        </div>
        <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-4">
          <div className="text-xs text-slate-400">100% Liberados (Uso + Links)</div>
          <div className="text-2xl font-mono font-semibold text-emerald-400 mt-1">
            {allUsers.filter((u) => u.basicUnlocked && u.advancedUnlocked).length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Google: {googleCount} · E-mail: {emailCount}
          </div>
        </div>
      </div>

      {/* WhatsApp Notification & Password Issuance Box */}
      <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-base font-semibold text-white">
            Painel Master · PIX CPF 330.048.558.44 · WhatsApp +55 (96) 98115-3517
          </h3>
          <p className="text-xs text-slate-400">
            Todas as pessoas que fizerem login ou cadastro (Google ou E-mail) aparecem abaixo. Após conferir o comprovante no WhatsApp, clique em <strong className="text-emerald-300">&quot;Liberar 100% + Senha&quot;</strong> para gerar a senha e liberar uso 100% e download dos links/projetos.
          </p>
        </div>

        <a
          href={whatsappSummaryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
        >
          <span>Abrir WhatsApp Admin (96 98115-3517)</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {fullUnlockBundle && (
        <div className="bg-emerald-950/35 border border-emerald-500/45 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h4 className="font-display text-sm font-semibold text-emerald-200">
                Acesso 100% + Download de Projetos Liberado para {fullUnlockBundle.displayName} ({fullUnlockBundle.email})
              </h4>
              <p className="text-xs text-slate-300 mt-0.5">
                Plano Básico + Avançado liberados e link liberado para baixar/abrir o projeto. Envie as senhas ao cliente pelo WhatsApp ou E-mail:
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(fullUnlockBundle.fullMessage);
                  setCopiedFullBundle(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
              >
                {copiedFullBundle ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedFullBundle ? 'Copiado!' : 'Copiar Tudo'}</span>
              </button>
              <a
                href={fullUnlockBundle.whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400"
              >
                <span>Enviar no WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {fullUnlockBundle.mailtoUrl && (
                <a
                  href={fullUnlockBundle.mailtoUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Enviar por E-mail</span>
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-[#07090E] border border-slate-800">
              <span className="text-slate-400">Senha de Login: </span>
              <span className="text-cyan-300 font-bold">{fullUnlockBundle.loginPassword}</span>
            </div>
            {fullUnlockBundle.advancedPassword && (
              <div className="p-2.5 rounded-lg bg-[#07090E] border border-slate-800">
                <span className="text-slate-400">Senha Modo Avançado: </span>
                <span className="text-emerald-300 font-bold">{fullUnlockBundle.advancedPassword}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {issuedCredential && (
        <div className="bg-cyan-950/30 border border-cyan-500/40 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-sm font-semibold text-white">
                Senha gerada para {issuedCredential.displayName} ({issuedCredential.email})
              </h4>
              <p className="text-xs text-slate-300 mt-0.5">
                Copie ou envie agora por e-mail para o usuário entrar na caixa de Login.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1.5 rounded-md bg-[#07090E] border border-slate-700 font-mono text-sm text-cyan-300">
                {issuedCredential.generatedPassword}
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(issuedCredential.generatedPassword);
                  setCopiedPass(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
              >
                {copiedPass ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPass ? 'Copiada' : 'Copiar Senha'}</span>
              </button>
              <a
                href={issuedCredential.mailtoUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Enviar por E-mail</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {actionError && (
        <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
          {actionError}
        </div>
      )}

      {/* Liberar Senha do Modo Avançado (70% Gestão + 2M Opções) */}
      <div className="bg-[#0E131D] border border-cyan-500/35 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Senha de Liberação do Modo Avançado (70% Gestão + 2M Opções)
              </h3>
              <p className="text-xs text-slate-400">
                No Modo Básico ficam 30% (3.000 opções). Gere aqui a senha exclusiva que o cliente digita para liberar o Modo Avançado.
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleGenerateAdvancedPassword();
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          <input
            type="text"
            value={advTargetName}
            onChange={(e) => setAdvTargetName(e.target.value)}
            placeholder="Nome do cliente (ex.: Gerson)"
            className="px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
          />
          <input
            type="email"
            value={advTargetEmail}
            onChange={(e) => setAdvTargetEmail(e.target.value)}
            placeholder="E-mail do cliente (opcional)"
            className="px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={generatingAdvPass}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {generatingAdvPass ? 'Gerando Senha...' : 'Gerar Senha do Modo Avançado'}
          </button>
        </form>

        {issuedAdvPass && (
          <div className="p-4 rounded-lg bg-[#07090E] border border-cyan-500/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-white">
                Senha Avançado gerada para {issuedAdvPass.targetName}
                {issuedAdvPass.targetEmail ? ` (${issuedAdvPass.targetEmail})` : ''}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                O usuário deve clicar em &quot;Modo Avançado&quot; e colar esta senha para desbloquear.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1.5 rounded-md bg-[#0E131D] border border-slate-700 font-mono text-sm font-bold text-cyan-300">
                {issuedAdvPass.advancedPassword}
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(issuedAdvPass.advancedPassword);
                  setCopiedAdvPass(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
              >
                {copiedAdvPass ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAdvPass ? 'Copiada' : 'Copiar'}</span>
              </button>
              {issuedAdvPass.whatsappUrl && (
                <a
                  href={issuedAdvPass.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                >
                  <span>Enviar no WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {issuedAdvPass.mailtoUrl && (
                <a
                  href={issuedAdvPass.mailtoUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>E-mail</span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Master Admin: Plan Unlocks & PIX Payments (R$ 100/mês · CPF 330.048.558.44) */}
      <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Painel Master · Liberação de Planos & Pagamentos (R$ 100,00/mês)
              </h3>
              <p className="text-xs text-slate-400">
                PIX CPF <span className="font-mono text-cyan-300">330.048.558.44</span> · Recebedor: Administrador Raimundo Netto · Pendentes: {pendingPaymentRequests.length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void fetchServerUsers(adminToken)}
            className="px-3 py-1.5 text-xs rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            Atualizar Pagamentos
          </button>
        </div>

        {allPaymentRequests.length === 0 ? (
          <div className="p-4 rounded-lg bg-[#07090E] border border-slate-800 text-xs text-slate-400">
            Nenhuma solicitação de pagamento registrada até o momento. Quando um usuário ultrapassar a cota gratuita de 10 pesquisas (ou 3 links) e informar o comprovante PIX, a solicitação aparecerá aqui para liberação no Básico ou Avançado.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
            {allPaymentRequests.map((reqItem) => (
              <div
                key={reqItem.requestId}
                className="p-3.5 rounded-lg bg-[#07090E] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">{reqItem.userName}</span>
                    <span className="font-mono text-[11px] text-cyan-300">{reqItem.userEmail}</span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-mono rounded ${
                        reqItem.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : reqItem.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {reqItem.status === 'approved'
                        ? 'Aprovado'
                        : reqItem.status === 'rejected'
                          ? 'Recusado'
                          : 'Aguardando Liberação'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Plano solicitado:{' '}
                    <strong className="text-cyan-300">
                      {reqItem.requestedTier === 'basic'
                        ? 'Área Básica (30%)'
                        : reqItem.requestedTier === 'advanced'
                          ? 'Modo Avançado (100%)'
                          : 'Básico + Avançado'}
                    </strong>{' '}
                    · Valor: R$ {reqItem.amountBrl},00 · Comprovante: <span className="font-mono text-emerald-300">{reqItem.paymentReference}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={updatingAccessUid === reqItem.ownerId}
                    onClick={() =>
                      void handleSetUserAccess({
                        targetUid: reqItem.ownerId,
                        targetEmail: reqItem.userEmail,
                        targetName: reqItem.userName,
                        accessTier: 'basic',
                        requestId: reqItem.requestId,
                        action: 'approve',
                      })
                    }
                    className="px-2.5 py-1.5 text-[11px] font-medium rounded bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 disabled:opacity-40"
                  >
                    Liberar Básico
                  </button>
                  <button
                    type="button"
                    disabled={updatingAccessUid === reqItem.ownerId}
                    onClick={() =>
                      void handleSetUserAccess({
                        targetUid: reqItem.ownerId,
                        targetEmail: reqItem.userEmail,
                        targetName: reqItem.userName,
                        accessTier: 'advanced',
                        requestId: reqItem.requestId,
                        action: 'approve',
                      })
                    }
                    className="px-2.5 py-1.5 text-[11px] font-medium rounded bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-emerald-300 disabled:opacity-40"
                  >
                    Liberar Avançado
                  </button>
                  <button
                    type="button"
                    disabled={updatingAccessUid === reqItem.ownerId}
                    onClick={() =>
                      void handleUnlock100AndGeneratePassword(
                        {
                          uid: reqItem.ownerId,
                          email: reqItem.userEmail,
                          displayName: reqItem.userName,
                        },
                        reqItem.requestId
                      )
                    }
                    className="px-2.5 py-1.5 text-[11px] font-semibold rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-40"
                  >
                    Liberar 100% + Senha
                  </button>
                  {reqItem.status === 'pending' && (
                    <button
                      type="button"
                      disabled={updatingAccessUid === reqItem.ownerId}
                      onClick={() =>
                        void handleSetUserAccess({
                          targetUid: reqItem.ownerId,
                          targetEmail: reqItem.userEmail,
                          targetName: reqItem.userName,
                          accessTier: 'none',
                          requestId: reqItem.requestId,
                          action: 'reject',
                        })
                      }
                      className="px-2.5 py-1.5 text-[11px] rounded bg-rose-950/60 border border-rose-800/70 text-rose-200 hover:bg-rose-900/60"
                    >
                      Recusar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Real-time AI Optimized Alerts Panel */}
      <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Alertas Operacionais Otimizados pela IA Blubeck
              </h3>
              <p className="text-xs text-slate-400">
                Análise automática dos registros de cadastro, dispositivos e senhas pendentes.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={aiLoading}
            onClick={() => void runAiAlertOptimization()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
            <span>{aiLoading ? 'Analisando dados...' : 'Otimizar Alertas com IA'}</span>
          </button>
        </div>

        {aiError && (
          <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
            {aiError}
          </div>
        )}

        {aiAlerts ? (
          <div className="p-4 rounded-lg bg-[#07090E] border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
            {aiAlerts}
            {aiAlertsAt && (
              <div className="mt-2 pt-2 border-t border-slate-800 font-mono text-[11px] text-slate-500">
                Atualizado em {new Date(aiAlertsAt).toLocaleString('pt-BR')}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-[#07090E] border border-slate-800 text-xs text-slate-400">
            Clique em &quot;Otimizar Alertas com IA&quot; para gerar uma leitura em tempo real dos cadastros e sessões ativas.
          </div>
        )}
      </div>

      {/* Registered Users Table */}
      <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Todos os Logins, Cadastros e Liberação 100% ({allUsers.length})
              </h3>
              <p className="text-[11px] text-slate-400">
                Pessoas que entraram com Google ou cadastraram por E-mail. Libere 100% após PIX CPF 330.048.558.44 e comprovante no Zap (96) 98115-3517.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar nome, e-mail, IP..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
              {(['all', 'pending', 'google', 'email'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setProviderFilter(tab)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                    providerFilter === tab
                      ? 'bg-slate-800 text-white font-medium'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab === 'all'
                    ? 'Todos'
                    : tab === 'pending'
                      ? 'Pendentes'
                      : tab === 'google'
                        ? 'Google'
                        : 'E-mail'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void fetchServerUsers(adminToken)}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 whitespace-nowrap"
            >
              Atualizar
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3 font-medium">Usuário</th>
                <th className="py-2.5 px-3 font-medium">Status · Método</th>
                <th className="py-2.5 px-3 font-medium">Plano / Acesso</th>
                <th className="py-2.5 px-3 font-medium">IP · Dispositivo</th>
                <th className="py-2.5 px-3 font-medium text-right">Ações Admin Master</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Nenhum registro encontrado para os filtros aplicados.
                  </td>
                </tr>
              )}
              {filteredUsers.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-100">{u.displayName}</div>
                    <div className="text-[11px] text-slate-400">{u.email}</div>
                    {typeof u.sitesCount === 'number' && u.sitesCount > 0 && (
                      <div className="text-[10px] font-mono text-cyan-400 mt-0.5">
                        {u.sitesCount} {u.sitesCount === 1 ? 'projeto/link criado' : 'projetos/links criados'}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div
                      className={
                        u.accountStatus === 'pending_password'
                          ? 'text-amber-400 font-medium'
                          : 'text-emerald-400 font-medium'
                      }
                    >
                      {u.accountStatus === 'pending_password' ? 'Aguardando Senha' : 'Ativo'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {u.authProvider === 'google' ? 'Login Google' : 'Cadastro E-mail'} · CAPTCHA OK
                    </div>
                    {(u.lastLoginAt || u.updatedAt) && (
                      <div className="text-[10px] font-mono text-slate-500">
                        Último acesso:{' '}
                        {new Date(u.lastLoginAt || u.updatedAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div
                      className={`font-mono text-[11px] ${
                        (u.searchesUsed ?? 0) >= 10 && !u.basicUnlocked && !u.advancedUnlocked
                          ? 'text-amber-300 font-semibold'
                          : 'text-slate-200'
                      }`}
                    >
                      Pesquisas: {u.searchesUsed ?? 0}/10 · Links: {u.linksUsed ?? 0}/3
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1 text-[10px] font-mono">
                      {u.basicUnlocked && u.advancedUnlocked ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold">
                          100% Liberado · Download OK
                        </span>
                      ) : (
                        <>
                          {u.basicUnlocked && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                              Básico OK
                            </span>
                          )}
                          {u.advancedUnlocked && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              Avançado OK
                            </span>
                          )}
                        </>
                      )}
                      {!u.basicUnlocked && !u.advancedUnlocked && (
                        <span
                          className={`px-1.5 py-0.5 rounded ${
                            u.tastingActive
                              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                              : u.tastingUsed || (u.searchesUsed ?? 0) >= 10
                                ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {u.subscriptionStatus === 'pending_payment'
                            ? 'Pgto Pendente'
                            : u.tastingActive
                              ? 'Degustação 2h (Preview)'
                              : u.tastingUsed
                                ? 'Degustação Expirada'
                                : (u.searchesUsed ?? 0) >= 10
                                  ? 'Cota Excedida (10/10)'
                                  : 'Gratuito (10 pesq.)'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-300">
                    <div>{u.lastIp}</div>
                    <div className="font-sans text-[11px] text-slate-500">
                      {u.deviceSummary} · {u.lastRegion}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={updatingAccessUid === u.uid}
                        onClick={() =>
                          void handleSetUserAccess({
                            targetUid: u.uid,
                            targetEmail: u.email,
                            targetName: u.displayName,
                            accessTier: 'basic',
                          })
                        }
                        title="Liberar Área Básica (30%)"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded bg-slate-800 text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 disabled:opacity-40"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>Básico</span>
                      </button>

                      <button
                        type="button"
                        disabled={updatingAccessUid === u.uid}
                        onClick={() =>
                          void handleSetUserAccess({
                            targetUid: u.uid,
                            targetEmail: u.email,
                            targetName: u.displayName,
                            accessTier: 'advanced',
                          })
                        }
                        title="Liberar Modo Avançado (100%)"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded bg-slate-800 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-40"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>Avançado</span>
                      </button>

                      <button
                        type="button"
                        disabled={updatingAccessUid === u.uid}
                        onClick={() =>
                          void handleUnlock100AndGeneratePassword({
                            uid: u.uid,
                            email: u.email,
                            displayName: u.displayName,
                          })
                        }
                        title="Liberar uso 100% + download de projetos/links e gerar senha após PIX"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40 whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>Liberar 100% + Senha</span>
                      </button>

                      {(u.basicUnlocked || u.advancedUnlocked) && (
                        <button
                          type="button"
                          disabled={updatingAccessUid === u.uid}
                          onClick={() =>
                            void handleSetUserAccess({
                              targetUid: u.uid,
                              targetEmail: u.email,
                              targetName: u.displayName,
                              accessTier: 'none',
                            })
                          }
                          title="Revogar plano pago"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] rounded bg-rose-950/60 border border-rose-800/70 text-rose-200 hover:bg-rose-900/70"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Bloquear</span>
                        </button>
                      )}

                      {((u.searchesUsed ?? 0) > 0 ||
                        (u.linksUsed ?? 0) > 0 ||
                        Boolean(u.tastingUsed)) && (
                        <button
                          type="button"
                          disabled={updatingAccessUid === u.uid}
                          onClick={() =>
                            void handleSetUserAccess({
                              targetUid: u.uid,
                              targetEmail: u.email,
                              targetName: u.displayName,
                              accessTier: 'none',
                              action: 'reset_quota',
                            })
                          }
                          title="Zerar contador de 10 pesquisas e 3 links"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] rounded bg-slate-800 text-amber-300 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-40"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Zerar Cota</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={generatingAdvPass}
                        onClick={() => void handleGenerateAdvancedPassword(u.displayName, u.email)}
                        title="Gerar senha de liberação do Modo Avançado"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-50 whitespace-nowrap"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Senha Avançado</span>
                      </button>

                      <button
                        type="button"
                        disabled={generatingForEmail === u.email}
                        onClick={() => void handleGenerateUserPassword(u)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>{generatingForEmail === u.email ? 'Gerando...' : 'Senha Login'}</span>
                      </button>

                      <a
                        href={`https://wa.me/5596981153517?text=${encodeURIComponent(
                          `Cadastro Blubeck: ${u.displayName} (${u.email})`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[10px] rounded bg-slate-800 text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                      >
                        <span>Zap</span>
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
