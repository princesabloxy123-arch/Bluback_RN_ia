import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bot,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudDownload,
  Copy,
  CreditCard,
  DatabaseBackup,
  ExternalLink,
  Eye,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  AdvancedOptionItem,
  searchAdvancedOptions,
  TOTAL_ADVANCED_OPTIONS,
} from '../data/advancedBuilderCatalog';
import {
  MANAGEMENT_SECTORS,
  ManagementOptionItem,
  searchManagementOptions,
  TOTAL_BASIC_MANAGEMENT_OPTIONS,
  TOTAL_MANAGEMENT_OPTIONS,
} from '../data/managementCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { readAdvancedUnlockToken, safeParseJson } from '../lib/safeJson';
import {
  AuthUser,
  BackupSnapshotMetadata,
  BillingStatusInfo,
  ClientApiIssuedResponse,
  ClientApiRecord,
  GeneratedSiteLead,
  GeneratedSiteRecord,
  ManagerAccessCredential,
  SiteManagementRecord,
  SiteOrderRecord,
  SiteTemplateType,
} from '../types/app';
import { AdvancedPasswordModal } from './AdvancedPasswordModal';
import { BrainProcessingStage } from './NeuralBrainCanvas';
import { PaymentUnlockModal } from './PaymentUnlockModal';

export interface SiteBuilderDraft {
  prompt: string;
  templateType?: SiteTemplateType;
  subdomain?: string;
}

interface SiteBuilderProps {
  user: AuthUser;
  initialDraft?: SiteBuilderDraft | null;
}

const TEMPLATE_OPTIONS: Array<{ value: SiteTemplateType; label: string; defaultSub: string }> = [
  { value: 'management_panel', label: 'Painel de Gerenciamento + Login (Clínicas/Lojas/Mercados)', defaultSub: 'painel-gestao' },
  { value: 'ecommerce_store', label: 'Loja de Produtos (Compra e Venda)', defaultSub: 'minha-loja' },
  { value: 'event_signup', label: 'Cadastro para Evento', defaultSub: 'evento-vip' },
  { value: 'form_cadastro', label: 'Cadastro para Formulário', defaultSub: 'cadastro-web' },
  { value: 'church_ministry', label: 'Cadastro de Igrejas & Ministérios', defaultSub: 'igreja-vida' },
  { value: 'clinic_form', label: 'Formulários para Clínicas', defaultSub: 'clinica-saude' },
  { value: 'prescription_doc', label: 'Documento de Receita Imprimível', defaultSub: 'receita-doc' },
  { value: 'sales_receipt', label: 'Recibo de Compra e Venda', defaultSub: 'recibo-oficial' },
  { value: 'auth_portal', label: 'App com Registro & Login', defaultSub: 'portal-app' },
  { value: 'web_app', label: 'App Web Completo', defaultSub: 'app-blubeck' },
  { value: 'landing', label: 'Site Institucional / Página', defaultSub: 'site-oficial' },
];

const QUICK_PRESETS: Array<{ label: string; templateType: SiteTemplateType; subdomain: string; prompt: string }> = [
  {
    label: 'Painel Supermercado',
    templateType: 'management_panel',
    subdomain: 'gestao-mercado',
    prompt:
      'Painel de gerenciamento completo para supermercado com login e cadastro de operadores, controle de estoque, frente de caixa e clientes.',
  },
  {
    label: 'Painel Clínica Médica',
    templateType: 'management_panel',
    subdomain: 'gestao-clinica',
    prompt:
      'Painel de gerenciamento para clínica com login de acesso, cadastro de pacientes, agenda de consultas e controle financeiro.',
  },
  {
    label: 'Loja Compra & Venda',
    templateType: 'ecommerce_store',
    subdomain: 'loja-blubeck',
    prompt:
      'Loja virtual completa de eletrônicos e acessórios com 5 produtos prontos para venda, carrinho interativo e emissão de recibo.',
  },
  {
    label: 'Recibo Compra/Venda',
    templateType: 'sales_receipt',
    subdomain: 'recibo-express',
    prompt:
      'Documento profissional de recibo de compra e venda imprimível com dados do vendedor, comprador, valor e código de autenticação.',
  },
];

function formatBrl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function sanitizeSubdomainInput(val: string): string {
  return val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 42);
}

export const SiteBuilder: React.FC<SiteBuilderProps> = ({ user, initialDraft }) => {
  const [studioTab, setStudioTab] = useState<'builder' | 'apis' | 'backup'>('builder');

  // Site / App Builder State
  const [templateType, setTemplateType] = useState<SiteTemplateType>('management_panel');
  const [subdomain, setSubdomain] = useState('painel-gestao');
  const [prompt, setPrompt] = useState('');
  const [includeSignupForm, setIncludeSignupForm] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const [advancedUnlockToken, setAdvancedUnlockToken] = useState<string>(() =>
    readAdvancedUnlockToken(user.uid)
  );
  const [firestoreAdvancedUnlocked, setFirestoreAdvancedUnlocked] = useState(false);
  const [advancedModalOpen, setAdvancedModalOpen] = useState(false);
  const [advancedLockReason, setAdvancedLockReason] = useState('');

  // Catalog Switcher & 10,000 Management Options (Basic 30% vs Advanced 100%)
  const [catalogMode, setCatalogMode] = useState<'management' | 'advanced_sites'>('management');
  const [mgmtTier, setMgmtTier] = useState<'basic' | 'advanced'>(() =>
    user.role === 'admin' || Boolean(readAdvancedUnlockToken(user.uid)) ? 'advanced' : 'basic'
  );
  const [mgmtSearch, setMgmtSearch] = useState('');
  const [mgmtSector, setMgmtSector] = useState('Todos');
  const [mgmtPage, setMgmtPage] = useState(0);

  // Billing & 3-Link Quota State
  const [billingStatus, setBillingStatus] = useState<BillingStatusInfo | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentReason, setPaymentReason] = useState('');

  // 2,000,000 Advanced Options Browser State
  const [advSearch, setAdvSearch] = useState('');
  const [advFilter, setAdvFilter] = useState<string>('Todos');
  const [advPage, setAdvPage] = useState(0);

  // Sites, Preview, Operations, Leads & Store Orders State
  const [sites, setSites] = useState<GeneratedSiteRecord[]>([]);
  const [selectedSite, setSelectedSite] = useState<GeneratedSiteRecord | null>(null);
  const [previewTab, setPreviewTab] = useState<'preview' | 'leads'>('preview');
  const [leads, setLeads] = useState<GeneratedSiteLead[]>([]);
  const [orders, setOrders] = useState<SiteOrderRecord[]>([]);
  const [records, setRecords] = useState<SiteManagementRecord[]>([]);
  const [defaultManagerEmail, setDefaultManagerEmail] = useState('');
  const [managerAccessBySlug, setManagerAccessBySlug] = useState<
    Record<string, ManagerAccessCredential>
  >({});
  const [resettingManager, setResettingManager] = useState(false);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [roboPrompt, setRoboPrompt] = useState('');
  const [roboSending, setRoboSending] = useState(false);
  const [roboReply, setRoboReply] = useState('');
  const [newOpCategory, setNewOpCategory] = useState('Pagamentos');
  const [newOpTitle, setNewOpTitle] = useState('');
  const [newOpReference, setNewOpReference] = useState('');
  const [newOpAmount, setNewOpAmount] = useState('');
  const [opBusyId, setOpBusyId] = useState<string | null>(null);
  const [opsError, setOpsError] = useState('');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Client API & Access Token State
  const [apis, setApis] = useState<ClientApiRecord[]>([]);
  const [apiClientName, setApiClientName] = useState('');
  const [apiSiteSlug, setApiSiteSlug] = useState('geral');
  const [apiScopes, setApiScopes] = useState('ai:hydrogen,sites:read,orders:read');
  const [issuingApi, setIssuingApi] = useState(false);
  const [apiError, setApiError] = useState('');
  const [issuedCredentials, setIssuedCredentials] = useState<ClientApiIssuedResponse | null>(null);
  const [copiedCred, setCopiedCred] = useState<string | null>(null);
  const [apiTestOutput, setApiTestOutput] = useState('');
  const [apiTesting, setApiTesting] = useState(false);

  // Backup & Restore State
  const [backupLabel, setBackupLabel] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');
  const [backupError, setBackupError] = useState('');
  const [cloudBackups, setCloudBackups] = useState<BackupSnapshotMetadata[]>([]);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialDraft?.prompt) {
      setPrompt(initialDraft.prompt);
      if (initialDraft.templateType) setTemplateType(initialDraft.templateType);
      if (initialDraft.subdomain) setSubdomain(sanitizeSubdomainInput(initialDraft.subdomain));
      setStudioTab('builder');
    }
  }, [initialDraft]);

  const mgmtCatalogPage = useMemo(
    () => searchManagementOptions(mgmtSearch, mgmtSector, mgmtTier, mgmtPage, 24),
    [mgmtSearch, mgmtSector, mgmtTier, mgmtPage]
  );
  const mgmtTotalPages = Math.max(1, Math.ceil(mgmtCatalogPage.totalMatches / 24));

  const advCatalogPage = useMemo(
    () => searchAdvancedOptions(advSearch, advFilter, advPage, 24),
    [advSearch, advFilter, advPage]
  );
  const advTotalPages = Math.max(1, Math.ceil(advCatalogPage.totalMatches / 24));

  const loadBilling = useCallback(async () => {
    try {
      const res = await fetch('/api/billing/status', {
        headers: {
          Authorization: `Bearer ${user.token}`,
          ...(advancedUnlockToken ? { 'X-Blubeck-Advanced-Token': advancedUnlockToken } : {}),
        },
      });
      if (!res.ok) return;
      const data = await safeParseJson<BillingStatusInfo>(res);
      setBillingStatus(data);
    } catch {
      // Ignore transient errors
    }
  }, [advancedUnlockToken, user.token]);

  useEffect(() => {
    if (user.provider !== 'google') return;
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (data?.advancedUnlocked === true) {
          setFirestoreAdvancedUnlocked(true);
        }
        if (data?.basicUnlocked === true || data?.advancedUnlocked === true) {
          void loadBilling();
        }
      },
      () => {
        // Ignore transient Firestore listener error
      }
    );
    return () => unsub();
  }, [loadBilling, user.provider, user.uid]);

  const canUseAdvanced =
    user.role === 'admin' ||
    Boolean(billingStatus?.advancedUnlocked) ||
    Boolean(advancedUnlockToken) ||
    firestoreAdvancedUnlocked;

  const loadSites = useCallback(async () => {
    try {
      const res = await fetch('/api/sites', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { sites?: GeneratedSiteRecord[] };
      if (Array.isArray(data.sites)) {
        setSites(data.sites);
        setSelectedSite((prev) => {
          if (prev) {
            return data.sites!.find((s) => s.slug === prev.slug) || data.sites![0] || null;
          }
          return data.sites![0] || null;
        });
      }
    } catch {
      // Ignore transient errors
    }
  }, [user.token]);

  const loadApis = useCallback(async () => {
    try {
      const res = await fetch('/api/client-apis', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { apis?: ClientApiRecord[] };
      if (Array.isArray(data.apis)) {
        setApis(data.apis);
      }
    } catch {
      // Ignore transient errors
    }
  }, [user.token]);

  useEffect(() => {
    void loadSites();
    void loadApis();
    void loadBilling();
  }, [loadSites, loadApis, loadBilling]);

  useEffect(() => {
    if (!billingStatus?.tastingActive) return;
    const id = setInterval(() => {
      void loadBilling();
    }, 60_000);
    return () => clearInterval(id);
  }, [billingStatus?.tastingActive, loadBilling]);

  useEffect(() => {
    if (user.provider !== 'google') return;
    const qBackups = query(collection(db, 'backups'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      qBackups,
      (snap) => {
        const list: BackupSnapshotMetadata[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              label: String(data.label || 'Backup Blubeck'),
              sitesCount: Number(data.sitesCount || 0),
              tokensCount: Number(data.tokensCount || 0),
              leadsCount: Number(data.leadsCount || 0),
              ordersCount: Number(data.ordersCount || 0),
              createdAt: data.createdAt?.toDate
                ? data.createdAt.toDate().toISOString()
                : new Date().toISOString(),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setCloudBackups(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'backups');
      }
    );
    return () => unsub();
  }, [user.provider, user.uid]);

  const loadSiteOperations = useCallback(
    async (slug: string) => {
      try {
        const res = await fetch(`/api/sites/${encodeURIComponent(slug)}/leads`, {
          headers: { Authorization: `Bearer ${user.token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          leads?: GeneratedSiteLead[];
          orders?: SiteOrderRecord[];
          records?: SiteManagementRecord[];
          defaultManagerEmail?: string;
        };
        if (Array.isArray(data.leads)) setLeads(data.leads);
        if (Array.isArray(data.orders)) setOrders(data.orders);
        if (Array.isArray(data.records)) setRecords(data.records);
        if (data.defaultManagerEmail) setDefaultManagerEmail(data.defaultManagerEmail);
      } catch {
        // Ignore transient errors
      }
    },
    [user.token]
  );

  useEffect(() => {
    if (selectedSite) {
      setOpsError('');
      setRoboReply('');
      void loadSiteOperations(selectedSite.slug);
    } else {
      setLeads([]);
      setOrders([]);
      setRecords([]);
      setDefaultManagerEmail('');
    }
  }, [loadSiteOperations, selectedSite]);

  const runGenerateSite = async (
    promptToUse: string,
    templateToUse: SiteTemplateType,
    subdomainToUse: string,
    tierToUse: 'basic' | 'advanced' = catalogMode === 'management' && mgmtTier === 'basic'
      ? 'basic'
      : canUseAdvanced
        ? 'advanced'
        : 'basic'
  ) => {
    if (!promptToUse.trim() || generating) return;
    setGenerating(true);
    setError('');
    try {
      const res = await fetch('/api/sites/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
          ...(advancedUnlockToken ? { 'X-Blubeck-Advanced-Token': advancedUnlockToken } : {}),
        },
        body: JSON.stringify({
          prompt: promptToUse.trim(),
          templateType: templateToUse,
          subdomain: sanitizeSubdomainInput(subdomainToUse) || undefined,
          includeSignupForm,
          modeTier: tierToUse,
        }),
      });
      const data = await safeParseJson<{
        site?: GeneratedSiteRecord;
        billing?: BillingStatusInfo;
        paymentRequired?: boolean;
        advancedLocked?: boolean;
      }>(res);
      if (res.status === 403 && data.advancedLocked) {
        setMgmtTier('basic');
        setCatalogMode('management');
        setAdvancedLockReason(
          data.error ||
            'Modo Avançado bloqueado. Informe a senha liberada pelo Administrador no Painel.'
        );
        setAdvancedModalOpen(true);
        return;
      }
      if (res.status === 402 || data.paymentRequired) {
        setPaymentReason(
          data.error ||
            'Você atingiu o limite gratuito (10 pesquisas / 3 links). Compre o acesso (R$ 100,00/mês via PIX CPF 330.048.558.44 · Raimundo Netto) e solicite liberação ao Administrador.'
        );
        setPaymentModalOpen(true);
        void loadBilling();
        return;
      }
      if (!res.ok || !data.site) {
        setError(data.error || 'Não foi possível gerar o projeto.');
        return;
      }

      if (data.billing) {
        setBillingStatus(data.billing);
      } else {
        void loadBilling();
      }

      if (user.provider === 'google') {
        try {
          await addDoc(collection(db, 'generatedSites'), {
            ownerId: user.uid,
            slug: data.site.slug,
            subdomain: data.site.subdomain,
            templateType: data.site.templateType,
            title: data.site.title.slice(0, 160),
            subtitle: data.site.subtitle.slice(0, 500),
            createdAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.CREATE, 'generatedSites');
        }
      }

      if (data.site.defaultManagerAccess) {
        const cred = data.site.defaultManagerAccess;
        setManagerAccessBySlug((prev) => ({ ...prev, [data.site!.slug]: cred }));
      }
      setSites((prev) => [data.site!, ...prev]);
      setSelectedSite(data.site);
      setPreviewTab('preview');
      setPreviewVersion((v) => v + 1);
      setPrompt('');
      void loadSiteOperations(data.site.slug);
    } catch {
      setError('Erro de conexão ao gerar projeto com Gemini Hydrogen.');
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateSite = (e: React.FormEvent) => {
    e.preventDefault();
    void runGenerateSite(prompt, templateType, subdomain);
  };

  const handleResetManagerAccess = async () => {
    if (!selectedSite || resettingManager) return;
    setResettingManager(true);
    setOpsError('');
    try {
      const res = await fetch(
        `/api/sites/${encodeURIComponent(selectedSite.slug)}/reset-manager`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );
      const data = await safeParseJson<{ email?: string; passcode?: string }>(res);
      if (!res.ok || !data.email || !data.passcode) {
        setOpsError(data.error || 'Não foi possível gerar nova senha de gerenciamento.');
        return;
      }
      setDefaultManagerEmail(data.email);
      setManagerAccessBySlug((prev) => ({
        ...prev,
        [selectedSite.slug]: { email: data.email!, passcode: data.passcode! },
      }));
      setPreviewVersion((v) => v + 1);
    } catch {
      setOpsError('Erro ao renovar credenciais padrão deste link.');
    } finally {
      setResettingManager(false);
    }
  };

  const handleSiteRoboCommand = async (e?: React.FormEvent, overridePrompt?: string) => {
    if (e) e.preventDefault();
    if (!selectedSite || roboSending) return;
    const msg = (overridePrompt ?? roboPrompt).trim();
    if (msg.length < 2) return;
    setRoboSending(true);
    setOpsError('');
    try {
      const res = await fetch(
        `/api/sites/${encodeURIComponent(selectedSite.slug)}/ai-assist`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ message: msg }),
        }
      );
      const data = await safeParseJson<{ reply?: string; changed?: boolean }>(res);
      if (!res.ok) {
        setOpsError(data.error || 'Robozinho não conseguiu executar o pedido agora.');
        return;
      }
      setRoboReply(data.reply || 'Operação executada e atualizada na tela principal do link.');
      if (!overridePrompt) setRoboPrompt('');
      await loadSiteOperations(selectedSite.slug);
      setPreviewVersion((v) => v + 1);
    } catch {
      setOpsError('Erro de conexão com o Robozinho IA deste link.');
    } finally {
      setRoboSending(false);
    }
  };

  const handleAddSiteRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSite || newOpTitle.trim().length < 2 || opBusyId) return;
    setOpBusyId('new');
    setOpsError('');
    try {
      const res = await fetch(
        `/api/sites/${encodeURIComponent(selectedSite.slug)}/management-records`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({
            category: newOpCategory,
            title: newOpTitle.trim(),
            reference: newOpReference.trim(),
            amount: newOpAmount.trim(),
            status: 'Ativo',
          }),
        }
      );
      const data = await safeParseJson<{ ok?: boolean }>(res);
      if (!res.ok) {
        setOpsError(data.error || 'Não foi possível inserir o lançamento.');
        return;
      }
      setNewOpTitle('');
      setNewOpReference('');
      setNewOpAmount('');
      await loadSiteOperations(selectedSite.slug);
      setPreviewVersion((v) => v + 1);
    } catch {
      setOpsError('Erro ao inserir lançamento na página.');
    } finally {
      setOpBusyId(null);
    }
  };

  const handleToggleSiteRecordStatus = async (
    rec: SiteManagementRecord,
    nextStatus: string
  ) => {
    if (!selectedSite || opBusyId) return;
    setOpBusyId(rec.id);
    setOpsError('');
    try {
      const res = await fetch(
        `/api/sites/${encodeURIComponent(selectedSite.slug)}/management-records/${encodeURIComponent(rec.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (!res.ok) {
        const d = await safeParseJson(res);
        setOpsError(d.error || 'Erro ao atualizar lançamento.');
        return;
      }
      await loadSiteOperations(selectedSite.slug);
      setPreviewVersion((v) => v + 1);
    } catch {
      setOpsError('Erro de conexão ao atualizar lançamento.');
    } finally {
      setOpBusyId(null);
    }
  };

  const handleDeleteSiteRecord = async (id: string) => {
    if (!selectedSite || opBusyId) return;
    setOpBusyId(id);
    setOpsError('');
    try {
      const res = await fetch(
        `/api/sites/${encodeURIComponent(selectedSite.slug)}/management-records/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );
      if (!res.ok) {
        const d = await safeParseJson(res);
        setOpsError(d.error || 'Erro ao remover lançamento.');
        return;
      }
      await loadSiteOperations(selectedSite.slug);
      setPreviewVersion((v) => v + 1);
    } catch {
      setOpsError('Erro de conexão ao remover lançamento.');
    } finally {
      setOpBusyId(null);
    }
  };

  const handleDeleteSiteLead = async (id: string) => {
    if (!selectedSite || opBusyId) return;
    setOpBusyId(id);
    setOpsError('');
    try {
      const res = await fetch(
        `/api/sites/${encodeURIComponent(selectedSite.slug)}/leads/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );
      if (!res.ok) {
        const d = await safeParseJson(res);
        setOpsError(d.error || 'Erro ao remover cadastro.');
        return;
      }
      await loadSiteOperations(selectedSite.slug);
      setPreviewVersion((v) => v + 1);
    } catch {
      setOpsError('Erro de conexão ao remover cadastro.');
    } finally {
      setOpBusyId(null);
    }
  };

  const applyManagementOption = (opt: ManagementOptionItem, generateNow = false) => {
    setTemplateType('management_panel');
    setSubdomain(opt.suggestedSubdomain);
    setIncludeSignupForm(true);
    setPrompt(opt.prompt);
    if (generateNow) {
      void runGenerateSite(opt.prompt, 'management_panel', opt.suggestedSubdomain, mgmtTier);
    }
  };

  const applyAdvancedOption = (opt: AdvancedOptionItem, generateNow = false) => {
    setTemplateType(opt.templateType);
    setSubdomain(opt.suggestedSubdomain);
    setPrompt(opt.prompt);
    if (generateNow) {
      void runGenerateSite(opt.prompt, opt.templateType, opt.suggestedSubdomain, 'advanced');
    }
  };

  const formatTastingRemaining = (seconds?: number) => {
    const total = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    return `${h}h ${String(m).padStart(2, '0')}m`;
  };

  const isDownloadBlocked = Boolean(
    billingStatus?.linkDownloadBlocked || selectedSite?.downloadBlocked
  );

  const openTastingBlockedModal = (customReason?: string) => {
    setPaymentReason(
      customReason ||
        'Modo Degustação (2 horas): você pode testar tudo no Preview aqui dentro do app, mas baixar, copiar ou abrir o link externo está bloqueado até a liberação do acesso.'
    );
    setPaymentModalOpen(true);
  };

  const getSitePath = (site: GeneratedSiteRecord) =>
    `/s/${site.subdomain || 'app'}/${site.slug}`;

  const getPreviewIframeUrl = (site: GeneratedSiteRecord) => {
    const base = site.previewPath || getSitePath(site);
    if (!previewVersion) return base;
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}v=${previewVersion}`;
  };

  const getPublicUrl = (site: GeneratedSiteRecord) =>
    `${typeof window !== 'undefined' ? window.location.origin : ''}${getSitePath(site)}`;

  const handleCopyLink = (site: GeneratedSiteRecord) => {
    if (billingStatus?.linkDownloadBlocked || site.downloadBlocked) {
      openTastingBlockedModal();
      return;
    }
    void navigator.clipboard.writeText(getPublicUrl(site));
    setCopiedSlug(site.slug);
    setTimeout(() => setCopiedSlug(null), 1600);
  };

  const handleCopyText = (key: string, val: string) => {
    void navigator.clipboard.writeText(val);
    setCopiedCred(key);
    setTimeout(() => setCopiedCred(null), 1500);
  };

  const handleIssueClientApi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiClientName.trim() || issuingApi) return;
    setIssuingApi(true);
    setApiError('');
    setApiTestOutput('');
    try {
      const res = await fetch('/api/client-apis/issue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          clientName: apiClientName.trim(),
          siteSlug: apiSiteSlug,
          scopes: apiScopes.trim() || 'ai:hydrogen,sites:read,orders:read',
        }),
      });
      const data = (await res.json()) as ClientApiIssuedResponse & { error?: string };
      if (!res.ok || !data.record) {
        setApiError(data.error || 'Não foi possível gerar API Key e Token.');
        return;
      }

      if (user.provider === 'google') {
        try {
          await setDoc(doc(db, 'clientApiTokens', data.record.tokenId), {
            ownerId: user.uid,
            tokenId: data.record.tokenId,
            clientName: data.record.clientName.slice(0, 120),
            siteSlug: data.record.siteSlug.slice(0, 120),
            apiPrefix: data.record.apiPrefix.slice(0, 32),
            tokenPrefix: data.record.tokenPrefix.slice(0, 32),
            scopes: data.record.scopes.slice(0, 200),
            status: 'active',
            createdAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.CREATE, `clientApiTokens/${data.record.tokenId}`);
        }
      }

      setIssuedCredentials(data);
      setApis((prev) => [data.record, ...prev]);
      setApiClientName('');
    } catch {
      setApiError('Erro de comunicação ao gerar credenciais.');
    } finally {
      setIssuingApi(false);
    }
  };

  const handleRevokeApi = async (tokenId: string) => {
    setApiError('');
    try {
      const res = await fetch('/api/client-apis/revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ tokenId }),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        setApiError(d.error || 'Erro ao revogar token.');
        return;
      }
      if (user.provider === 'google') {
        try {
          await updateDoc(doc(db, 'clientApiTokens', tokenId), { status: 'revoked' });
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.UPDATE, `clientApiTokens/${tokenId}`);
        }
      }
      setApis((prev) =>
        prev.map((a) => (a.tokenId === tokenId ? { ...a, status: 'revoked' } : a))
      );
    } catch {
      setApiError('Erro de conexão ao revogar token.');
    }
  };

  const handleTestClientEndpoint = async () => {
    if (!issuedCredentials || apiTesting) return;
    setApiTesting(true);
    setApiTestOutput('');
    try {
      const res = await fetch(issuedCredentials.endpointAiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Blubeck-Api-Key': issuedCredentials.clientApiKey,
          Authorization: `Bearer ${issuedCredentials.accessToken}`,
        },
        body: JSON.stringify({
          prompt: `Confirme em 2 linhas que a API do cliente "${issuedCredentials.record.clientName}" está ativa na rede Blubeck Hydrogen.`,
          model: 'gemini-4-hydrogen',
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      setApiTestOutput(res.ok ? data.text || 'OK' : `Erro: ${data.error || res.status}`);
      void loadApis();
    } catch {
      setApiTestOutput('Erro ao testar endpoint.');
    } finally {
      setApiTesting(false);
    }
  };

  const handleExportBackup = async () => {
    if (backupBusy) return;
    if (billingStatus?.linkDownloadBlocked) {
      openTastingBlockedModal(
        'Modo Degustação (2 horas): o download de backups e links está bloqueado durante a degustação. Libere o plano para baixar.'
      );
      return;
    }
    setBackupBusy(true);
    setBackupStatus('');
    setBackupError('');
    try {
      const res = await fetch('/api/backup/export', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (res.status === 402) {
        const errData = await safeParseJson<{ error?: string }>(res);
        openTastingBlockedModal(
          errData.error ||
            'Download bloqueado no período de degustação ou após o término. Libere o acesso com o Administrador.'
        );
        void loadBilling();
        return;
      }
      if (!res.ok) {
        setBackupError('Não foi possível exportar o backup.');
        return;
      }
      const payload = (await res.json()) as {
        exportedAt?: string;
        counts?: { sites: number; leads: number; orders: number; apis: number };
        sites?: Array<{ slug: string }>;
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `blubeck-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (user.provider === 'google') {
        const cleanSlugs = (payload.sites || [])
          .map((s) => String(s.slug || '').slice(0, 80))
          .filter(Boolean)
          .slice(0, 50);

        try {
          await addDoc(collection(db, 'backups'), {
            ownerId: user.uid,
            label: (backupLabel.trim() || `Backup ${new Date().toLocaleDateString('pt-BR')}`).slice(0, 160),
            sitesCount: Math.max(0, Math.round(payload.counts?.sites || 0)),
            tokensCount: Math.max(0, Math.round(payload.counts?.apis || 0)),
            leadsCount: Math.max(0, Math.round(payload.counts?.leads || 0)),
            ordersCount: Math.max(0, Math.round(payload.counts?.orders || 0)),
            siteSlugs: cleanSlugs,
            createdAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.CREATE, 'backups');
        }
      }

      setBackupStatus(
        `Backup concluído (${payload.counts?.sites ?? 0} sites/apps, ${payload.counts?.leads ?? 0} cadastros, ${payload.counts?.orders ?? 0} pedidos, ${payload.counts?.apis ?? 0} APIs).`
      );
      setBackupLabel('');
    } catch {
      setBackupError('Falha ao gerar backup.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupBusy(true);
    setBackupError('');
    setBackupStatus('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const res = await fetch('/api/backup/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify(parsed),
      });
      const data = (await res.json()) as { restoredSites?: number; error?: string };
      if (!res.ok) {
        setBackupError(data.error || 'Arquivo de backup inválido.');
        return;
      }
      setBackupStatus(`${data.restoredSites ?? 0} sites, apps e cadastros restaurados com sucesso!`);
      await loadSites();
    } catch {
      setBackupError('Não foi possível ler ou restaurar o arquivo JSON selecionado.');
    } finally {
      setBackupBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Studio Sub-Navigation Header & Quota Bar */}
      <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Estúdio & Gerenciamento · {TOTAL_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')} Painéis (30% Básico / 70% Avançado)
          </h2>
          <p className="text-xs text-slate-400">
            Clínicas, lojas, supermercados, igrejas e apps com login, subdomínio e link. O Modo Avançado abre mediante senha liberada pelo Administrador.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setPaymentReason('');
              setPaymentModalOpen(true);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#07090E] border transition-colors ${
              billingStatus?.tastingActive
                ? 'border-cyan-500/50 text-cyan-300 hover:border-cyan-400'
                : 'border-amber-500/40 text-amber-300 hover:border-amber-400'
            }`}
          >
            {billingStatus?.unlimited ||
            billingStatus?.basicUnlocked ||
            billingStatus?.advancedUnlocked ? (
              <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
            ) : billingStatus?.tastingActive ? (
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>
              {billingStatus?.unlimited
                ? 'Admin Ilimitado'
                : billingStatus?.advancedUnlocked && billingStatus?.basicUnlocked
                  ? 'Básico + Avançado Liberados'
                  : billingStatus?.advancedUnlocked
                    ? 'Modo Avançado Liberado'
                    : billingStatus?.basicUnlocked
                      ? 'Área Básica Liberada'
                      : billingStatus?.tastingActive
                        ? `Degustação: ${formatTastingRemaining(billingStatus.tastingRemainingSeconds)} (somente preview)`
                        : billingStatus?.tastingUsed
                          ? 'Degustação encerrada · Liberar'
                          : `Pesquisas: ${billingStatus?.searchesUsed ?? 0}/${billingStatus?.freeSearchLimit ?? 10} · Links: ${billingStatus?.linksUsed ?? 0}/${billingStatus?.freeLimit ?? 3}`}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setStudioTab('builder')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                studioTab === 'builder'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Construtor & Catálogos</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('apis')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                studioTab === 'apis'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>APIs & Tokens Clientes</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('backup')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                studioTab === 'backup'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <DatabaseBackup className="w-3.5 h-3.5" />
              <span>Backup & Restauração</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: BUILDER + 2,000,000 OPTIONS CATALOG + ADJACENT PREVIEW */}
      {studioTab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Form + 2M Options + Sites List */}
          <div className="lg:col-span-5 bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 flex flex-col gap-5">
            {error && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleGenerateSite} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tipo de Site / App / Documento
                  </label>
                  <select
                    value={templateType}
                    onChange={(e) => {
                      const next = e.target.value as SiteTemplateType;
                      setTemplateType(next);
                      const found = TEMPLATE_OPTIONS.find((t) => t.value === next);
                      if (found) setSubdomain(found.defaultSub);
                    }}
                    className="w-full px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {TEMPLATE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Subdomínio Personalizado
                  </label>
                  <input
                    type="text"
                    value={subdomain}
                    onChange={(e) => setSubdomain(sanitizeSubdomainInput(e.target.value))}
                    placeholder="minha-loja"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#07090E] border border-slate-800 rounded-lg text-cyan-300 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                  <div className="text-[10px] font-mono text-slate-500 mt-1 truncate">
                    Host: {subdomain || 'app'}.blubeck.app
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  O que construir para o cliente?
                </label>
                <textarea
                  rows={3}
                  required
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Descreva produtos para venda, formulário de igreja/clínica/evento, receita, recibo ou app com login..."
                  className="w-full px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSignupForm}
                  onChange={(e) => setIncludeSignupForm(e.target.checked)}
                  className="accent-cyan-500 rounded"
                />
                <span>Incluir formulário de cadastro / compra na página gerada</span>
              </label>

              <button
                type="submit"
                disabled={generating || !prompt.trim()}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{generating ? 'Gerando com Gemini Hydrogen...' : 'Construir e Gerar Link'}</span>
              </button>
            </form>

            {/* Quick Templates */}
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTemplateType(p.templateType);
                    setSubdomain(p.subdomain);
                    setPrompt(p.prompt);
                  }}
                  className="text-left px-2.5 py-2 text-[11px] text-slate-300 bg-[#07090E] hover:bg-slate-800/70 border border-slate-800 rounded-lg transition-colors truncate"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Dual Catalog Browser: 24,000 Management Panels OR 2,000,000 App/Site Options */}
            <div className="space-y-2.5 pt-3 border-t border-slate-800">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCatalogMode('management')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                    catalogMode === 'management'
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Gerenciamento (10k)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!canUseAdvanced) {
                      setAdvancedLockReason(
                        'As 2 milhões de opções e os 70% avançados de gerenciamento só são liberados com a senha emitida pelo Administrador no Painel.'
                      );
                      setAdvancedModalOpen(true);
                      return;
                    }
                    setCatalogMode('advanced_sites');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                    catalogMode === 'advanced_sites'
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {!canUseAdvanced ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Layers className="w-3.5 h-3.5" />}
                  <span>Sites & Apps (2M)</span>
                </button>
              </div>

              {catalogMode === 'management' ? (
                <>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setMgmtTier('basic');
                        setMgmtPage(0);
                      }}
                      className={`px-2 py-1 text-[11px] rounded transition-colors ${
                        mgmtTier === 'basic'
                          ? 'bg-slate-800 text-cyan-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Área Básica · 30% ({TOTAL_BASIC_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!canUseAdvanced) {
                          setAdvancedLockReason(
                            'No Modo Básico você acessa 30% (3.000 opções). Os outros 70% (total 10.000) só são liberados com a senha do Administrador.'
                          );
                          setAdvancedModalOpen(true);
                          return;
                        }
                        setMgmtTier('advanced');
                        setMgmtPage(0);
                      }}
                      className={`px-2 py-1 text-[11px] rounded transition-colors inline-flex items-center justify-center gap-1 ${
                        mgmtTier === 'advanced'
                          ? 'bg-slate-800 text-cyan-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {!canUseAdvanced && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                      <span>Avançado · 100% ({TOTAL_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')})</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-cyan-400 font-semibold">
                      {mgmtCatalogPage.tierTotal.toLocaleString('pt-BR')} Opções de Gerenciamento
                    </span>
                    <span className="text-slate-400">
                      Pág. {mgmtPage + 1}/{mgmtTotalPages.toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={mgmtSearch}
                        onChange={(e) => {
                          setMgmtSearch(e.target.value);
                          setMgmtPage(0);
                        }}
                        placeholder="Clínica, loja, supermercado..."
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <select
                      value={mgmtSector}
                      onChange={(e) => {
                        setMgmtSector(e.target.value);
                        setMgmtPage(0);
                      }}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="Todos">Todos os setores ({mgmtCatalogPage.tierTotal.toLocaleString('pt-BR')})</option>
                      {MANAGEMENT_SECTORS.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="max-h-[210px] overflow-y-auto space-y-1.5 pr-1">
                    {mgmtCatalogPage.items.map((opt) => (
                      <div
                        key={opt.id}
                        className="p-2.5 rounded-lg bg-[#07090E] border border-slate-800 hover:border-cyan-500/40 transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="text-cyan-400">{opt.code}</span>
                          <span className="text-slate-400 truncate">{opt.suggestedSubdomain}.blubeck.app</span>
                        </div>
                        <div className="text-xs font-medium text-slate-100 leading-snug">{opt.title}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">{opt.operationMode}</div>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => applyManagementOption(opt, false)}
                            className="px-2 py-1 text-[10px] rounded bg-slate-800 text-slate-200 hover:text-white"
                          >
                            Carregar
                          </button>
                          <button
                            type="button"
                            disabled={generating}
                            onClick={() => applyManagementOption(opt, true)}
                            className="px-2 py-1 text-[10px] font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                          >
                            Gerar Painel + Link
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      disabled={mgmtPage === 0}
                      onClick={() => setMgmtPage((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Anterior</span>
                    </button>
                    <span className="text-[11px] font-mono text-slate-500">
                      {mgmtCatalogPage.totalMatches.toLocaleString('pt-BR')} resultados
                    </span>
                    <button
                      type="button"
                      disabled={mgmtPage + 1 >= mgmtTotalPages}
                      onClick={() => setMgmtPage((p) => Math.min(mgmtTotalPages - 1, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40"
                    >
                      <span>Próxima</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-cyan-400 font-semibold">
                      {TOTAL_ADVANCED_OPTIONS.toLocaleString('pt-BR')} Opções de Apps & Sites
                    </span>
                    <span className="text-slate-400">
                      Pág. {advPage + 1}/{advTotalPages.toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={advSearch}
                        onChange={(e) => {
                          setAdvSearch(e.target.value);
                          setAdvPage(0);
                        }}
                        placeholder="Buscar igreja, loja, recibo..."
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <select
                      value={advFilter}
                      onChange={(e) => {
                        setAdvFilter(e.target.value);
                        setAdvPage(0);
                      }}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="Todos">Todos os tipos (2.000.000)</option>
                      {TEMPLATE_OPTIONS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="max-h-[210px] overflow-y-auto space-y-1.5 pr-1">
                    {advCatalogPage.items.map((opt) => (
                      <div
                        key={opt.id}
                        className="p-2.5 rounded-lg bg-[#07090E] border border-slate-800 hover:border-cyan-500/40 transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="text-cyan-400">{opt.code}</span>
                          <span className="text-slate-400 truncate">{opt.suggestedSubdomain}.blubeck.app</span>
                        </div>
                        <div className="text-xs font-medium text-slate-100 leading-snug">{opt.title}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">{opt.style} · {opt.module}</div>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => applyAdvancedOption(opt, false)}
                            className="px-2 py-1 text-[10px] rounded bg-slate-800 text-slate-200 hover:text-white"
                          >
                            Carregar
                          </button>
                          <button
                            type="button"
                            disabled={generating}
                            onClick={() => applyAdvancedOption(opt, true)}
                            className="px-2 py-1 text-[10px] font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                          >
                            Gerar Link
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      disabled={advPage === 0}
                      onClick={() => setAdvPage((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Anterior</span>
                    </button>
                    <span className="text-[11px] font-mono text-slate-500">
                      {advCatalogPage.totalMatches.toLocaleString('pt-BR')} resultados
                    </span>
                    <button
                      type="button"
                      disabled={advPage + 1 >= advTotalPages}
                      onClick={() => setAdvPage((p) => Math.min(advTotalPages - 1, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40"
                    >
                      <span>Próxima</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Generated Sites List */}
            <div className="space-y-2 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                <span>Apps & Sites Gerados ({sites.length})</span>
                <button
                  type="button"
                  onClick={() => setStudioTab('backup')}
                  className="text-[11px] text-cyan-400 hover:underline"
                >
                  Fazer Backup
                </button>
              </div>
              {sites.length === 0 && (
                <p className="text-xs text-slate-500">
                  Nenhum link gerado ainda nesta sessão. Escolha uma das 2 milhões de opções ou descreva acima.
                </p>
              )}
              <div className="max-h-[200px] overflow-y-auto space-y-2 pr-1">
                {sites.map((site) => (
                  <div
                    key={site.slug}
                    onClick={() => {
                      setSelectedSite(site);
                      setPreviewTab('preview');
                    }}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors space-y-1 ${
                      selectedSite?.slug === site.slug
                        ? 'bg-slate-800/80 border-cyan-500/60'
                        : 'bg-[#07090E] border-slate-800 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">{site.title}</span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {site.templateType}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-cyan-400">
                      <span className="truncate">{site.subdomain || 'app'}.blubeck.app</span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleCopyLink(site);
                        }}
                        className="inline-flex items-center gap-1 text-slate-300 hover:text-white shrink-0"
                      >
                        {billingStatus?.linkDownloadBlocked || site.downloadBlocked ? (
                          <>
                            <Lock className="w-3 h-3 text-amber-400" />
                            <span className="text-amber-300">Bloqueado</span>
                          </>
                        ) : copiedSlug === site.slug ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Subdomain Preview + Captured Leads & Store Orders */}
          <div className="lg:col-span-7 bg-[#0E131D] border border-slate-800/90 rounded-xl flex flex-col min-h-[680px] overflow-hidden">
            {generating ? (
              <div className="flex-1 flex flex-col justify-center p-6">
                <BrainProcessingStage
                  heightClass="h-[460px]"
                  label="Cérebro neural construindo seu app/site..."
                  sublabel="Neurônios e sinapses ativos • Ao finalizar aparecerá nesta aba e na caixa de link"
                />
              </div>
            ) : !selectedSite ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
                <Globe className="w-9 h-9 text-cyan-400" />
                <h3 className="font-display text-lg font-semibold text-white">
                  Pré-visualização em Subdomínio Próprio
                </h3>
                <p className="text-xs text-slate-400 max-w-md">
                  Gere qualquer loja, formulário de igreja/clínica, evento, receita, recibo ou app com login ao lado para abrir o link completo nesta aba e enviá-lo aos clientes.
                </p>
              </div>
            ) : (
              <>
                <div className="p-4 border-b border-slate-800 bg-[#0A0F18] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-cyan-400">
                      Subdomínio: https://{selectedSite.subdomain || 'app'}.blubeck.app
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setApiSiteSlug(selectedSite.slug);
                        setApiClientName(selectedSite.title.slice(0, 60));
                        setStudioTab('apis');
                      }}
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-cyan-300"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Gerar API & Token para este App</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                      <input
                        type="text"
                        readOnly
                        value={
                          isDownloadBlocked
                            ? 'Bloqueado na degustação (2h) — Visualize no Preview abaixo'
                            : getPublicUrl(selectedSite)
                        }
                        className={`flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-[#07090E] border rounded-md focus:outline-none ${
                          isDownloadBlocked
                            ? 'border-amber-500/40 text-amber-300'
                            : 'border-slate-800 text-cyan-300'
                        }`}
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(selectedSite)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                          isDownloadBlocked
                            ? 'bg-amber-500/15 border border-amber-500/40 text-amber-200 hover:bg-amber-500/25'
                            : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                        }`}
                      >
                        {isDownloadBlocked ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-amber-400" />
                            <span>Link Bloqueado</span>
                          </>
                        ) : copiedSlug === selectedSite.slug ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar Link</span>
                          </>
                        )}
                      </button>

                      {isDownloadBlocked ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openTastingBlockedModal()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 border border-amber-500/40 text-amber-300 hover:bg-slate-700 whitespace-nowrap"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Dashboard (Liberar)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openTastingBlockedModal()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-500/30 whitespace-nowrap"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Download Bloqueado</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <a
                            href={`${getSitePath(selectedSite)}?painel=1`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
                          >
                            <span>Dashboard de Controle</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          <a
                            href={getSitePath(selectedSite)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
                          >
                            <span>Abrir em Nova Aba</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#0E131D]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('preview')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        previewTab === 'preview'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Aba do App / Site</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('leads')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        previewTab === 'leads'
                          ? 'bg-slate-800 text-cyan-300 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>
                        Operações do Link ({records.length + leads.length + orders.length})
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setPreviewVersion((v) => v + 1);
                      void loadSiteOperations(selectedSite.slug);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-md bg-[#07090E] border border-slate-800 text-slate-300 hover:text-white"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Sincronizar Tela</span>
                  </button>
                </div>

                {previewTab === 'preview' ? (
                  <div className="flex-1 bg-[#07090E] overflow-hidden">
                    <iframe
                      key={`${selectedSite.slug}-${previewVersion}`}
                      title={selectedSite.title}
                      src={getPreviewIframeUrl(selectedSite)}
                      className="w-full h-full min-h-[540px] border-0"
                    />
                  </div>
                ) : (
                  <div className="flex-1 p-5 overflow-y-auto space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-white">
                          Operações & Robozinho em {selectedSite.title}
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          Tudo que for lançado ou respondido pelo Robozinho aparece na tela principal do link gerado.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadSiteOperations(selectedSite.slug)}
                        className="px-3 py-1 text-xs rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700"
                      >
                        Atualizar
                      </button>
                    </div>

                    {opsError && (
                      <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                        {opsError}
                      </div>
                    )}

                    {/* Standard Manager Login Credentials */}
                    {(() => {
                      const activeCred = managerAccessBySlug[selectedSite.slug];
                      const effectiveEmail =
                        activeCred?.email ||
                        defaultManagerEmail ||
                        selectedSite.defaultManagerEmail ||
                        `gestao@${selectedSite.subdomain || 'app'}.blubeck.app`;
                      return (
                        <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-500/35 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
                              <KeyRound className="w-4 h-4" />
                              <span>Login Padrão de Gerenciamento deste Link</span>
                            </div>
                            <button
                              type="button"
                              disabled={resettingManager}
                              onClick={() => void handleResetManagerAccess()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3 h-3 ${resettingManager ? 'animate-spin' : ''}`} />
                              <span>
                                {resettingManager
                                  ? 'Gerando...'
                                  : activeCred?.passcode
                                    ? 'Gerar Nova Senha Padrão'
                                    : 'Gerar / Ver Senha Padrão'}
                              </span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="p-2.5 rounded-lg bg-[#07090E] border border-slate-800 space-y-1">
                              <div className="text-[10px] font-mono text-slate-400">
                                Login / E-mail Padrão
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-cyan-300 truncate">
                                  {effectiveEmail}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyText('mgr-email', effectiveEmail)}
                                  className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-200 hover:text-white shrink-0"
                                >
                                  {copiedCred === 'mgr-email' ? 'Copiado' : 'Copiar'}
                                </button>
                              </div>
                            </div>

                            <div className="p-2.5 rounded-lg bg-[#07090E] border border-slate-800 space-y-1">
                              <div className="text-[10px] font-mono text-slate-400">
                                Senha Padrão (também aceita usuário master + Senha Master)
                              </div>
                              {activeCred?.passcode ? (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-emerald-300 font-semibold">
                                    {activeCred.passcode}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText('mgr-pass', activeCred.passcode)}
                                    className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-200 hover:text-white shrink-0"
                                  >
                                    {copiedCred === 'mgr-pass' ? 'Copiado' : 'Copiar'}
                                  </button>
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-400">
                                  Clique em &quot;Gerar / Ver Senha Padrão&quot; ou entre dentro do link usando{' '}
                                  <span className="font-mono text-amber-300">master</span> e sua Senha Master.
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Embedded Robozinho AI Assistant Control */}
                    <div className="p-4 rounded-xl bg-[#07090E] border border-cyan-500/35 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-300">
                          <Bot className="w-4 h-4 text-cyan-400" />
                          <span>Robozinho Inteligente deste Link (Operação por Texto Livre)</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">Sem códigos</span>
                      </div>

                      <form onSubmit={(e) => void handleSiteRoboCommand(e)} className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={roboPrompt}
                          onChange={(e) => setRoboPrompt(e.target.value)}
                          placeholder="Descreva o que deseja: cadastrar pessoa, lançar pagamento, estoque, evento ou criar seção..."
                          className="flex-1 px-3 py-2 text-xs bg-[#0A0F18] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          type="submit"
                          disabled={roboSending || roboPrompt.trim().length < 2}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{roboSending ? 'Executando...' : 'Pedir ao Robozinho'}</span>
                        </button>
                      </form>

                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'Lance um novo pagamento de R$ 150,00 como Pago na tela principal',
                          'Cadastre um cliente VIP e confirme participação no evento',
                          'Adicione um módulo informativo de horários e atendimento na página',
                        ].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={roboSending}
                            onClick={() => void handleSiteRoboCommand(undefined, chip)}
                            className="px-2.5 py-1 text-[11px] rounded-md bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-white disabled:opacity-50"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>

                      {roboReply && (
                        <div className="p-3 rounded-lg bg-cyan-950/30 border border-cyan-500/30 text-xs text-cyan-100">
                          <span className="font-semibold text-cyan-300">Robozinho: </span>
                          {roboReply}
                        </div>
                      )}
                    </div>

                    {/* Live Management Operations (displayed on main screen of the link) */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">
                          Lançamentos Visíveis na Tela Principal do Link ({records.length})
                        </span>
                      </div>

                      <form
                        onSubmit={handleAddSiteRecord}
                        className="p-3 rounded-lg bg-[#07090E] border border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2"
                      >
                        <select
                          value={newOpCategory}
                          onChange={(e) => setNewOpCategory(e.target.value)}
                          className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-[#0A0F18] border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-cyan-500"
                        >
                          <option value="Pagamentos">Pagamentos</option>
                          <option value="Eventos">Eventos</option>
                          <option value="Estoque">Estoque</option>
                          <option value="Clientes">Clientes</option>
                          <option value="Agenda">Agenda</option>
                          <option value="Geral">Geral</option>
                        </select>
                        <input
                          type="text"
                          required
                          value={newOpTitle}
                          onChange={(e) => setNewOpTitle(e.target.value)}
                          placeholder="Descrição da operação..."
                          className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-[#0A0F18] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                        />
                        <input
                          type="text"
                          value={newOpReference}
                          onChange={(e) => setNewOpReference(e.target.value)}
                          placeholder="Responsável / Ref."
                          className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-[#0A0F18] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                        />
                        <input
                          type="text"
                          value={newOpAmount}
                          onChange={(e) => setNewOpAmount(e.target.value)}
                          placeholder="R$ / Qtd"
                          className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-[#0A0F18] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          type="submit"
                          disabled={opBusyId === 'new' || newOpTitle.trim().length < 2}
                          className="sm:col-span-1 inline-flex items-center justify-center px-2.5 py-1.5 rounded-md bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-50"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </form>

                      {records.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Nenhum lançamento ainda. Adicione acima ou peça ao Robozinho.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {records.map((rec) => (
                            <div
                              key={rec.id}
                              className="p-3 rounded-lg bg-[#07090E] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                                    {rec.category}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 text-[10px] font-mono rounded ${
                                      rec.status === 'Pago' || rec.status === 'Concluído'
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                    }`}
                                  >
                                    {rec.status}
                                  </span>
                                  <span className="font-semibold text-white">{rec.title}</span>
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {rec.reference || 'Sem referência'}
                                  {rec.amount ? ` · ${rec.amount}` : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={opBusyId === rec.id}
                                  onClick={() => void handleToggleSiteRecordStatus(rec, 'Pago')}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-emerald-950/60 border border-emerald-700/60 text-emerald-200 hover:bg-emerald-900/60"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Pago</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={opBusyId === rec.id}
                                  onClick={() => void handleToggleSiteRecordStatus(rec, 'Concluído')}
                                  className="px-2 py-1 text-[11px] rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
                                >
                                  Concluir
                                </button>
                                <button
                                  type="button"
                                  disabled={opBusyId === rec.id}
                                  onClick={() => void handleDeleteSiteRecord(rec.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-rose-950/60 border border-rose-800/70 text-rose-200 hover:bg-rose-900/60"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Store Orders */}
                    {orders.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                          <ShoppingBag className="w-4 h-4" />
                          <span>Pedidos de Compra & Venda ({orders.length})</span>
                        </div>
                        {orders.map((ord) => (
                          <div
                            key={ord.id}
                            className="p-3.5 rounded-lg bg-[#07090E] border border-emerald-500/30 space-y-1.5 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white">
                                {ord.buyerName} · <span className="text-emerald-400">{formatBrl(ord.totalCents)}</span>
                              </span>
                              <span className="font-mono text-[11px] text-cyan-300">{ord.receiptCode}</span>
                            </div>
                            <div className="text-slate-400">
                              {ord.buyerEmail} {ord.buyerPhone ? `· ${ord.buyerPhone}` : ''}
                            </div>
                            <div className="text-[11px] text-slate-300">
                              Itens: {ord.items.map((it) => `${it.qty}x ${it.name}`).join(', ')}
                            </div>
                            {ord.deliveryNotes && (
                              <div className="text-[11px] text-slate-400">{ord.deliveryNotes}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Leads / Form Submissions */}
                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-slate-300">
                        Pessoas Cadastradas & Formulários ({leads.length})
                      </div>
                      {leads.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Nenhum cadastro enviado por este link ainda.
                        </p>
                      ) : (
                        leads.map((lead) => (
                          <div
                            key={lead.id}
                            className="p-3.5 rounded-lg bg-[#07090E] border border-slate-800 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-white">{lead.name}</span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] text-slate-500">
                                  {new Date(lead.createdAt).toLocaleString('pt-BR')}
                                </span>
                                <button
                                  type="button"
                                  disabled={opBusyId === lead.id}
                                  onClick={() => void handleDeleteSiteLead(lead.id)}
                                  className="p-1 rounded bg-rose-950/60 border border-rose-800/70 text-rose-200 hover:bg-rose-900/60"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                            <div className="text-cyan-300">{lead.email}</div>
                            {lead.phone && <div className="text-slate-300 font-mono">{lead.phone}</div>}
                            {lead.extraField && (
                              <div className="text-xs text-blue-300">{lead.extraField}</div>
                            )}
                            {lead.notes && <div className="text-slate-400 pt-1">{lead.notes}</div>}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CLIENT API KEYS & ACCESS TOKENS */}
      {studioTab === 'apis' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Emitir API Key & Token para Cliente
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Gere chaves exclusivas para cada aplicativo ou site de cliente acessar a inteligência Gemini Hydrogen e consultar seus cadastros/pedidos.
              </p>
            </div>

            {apiError && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                {apiError}
              </div>
            )}

            <form onSubmit={handleIssueClientApi} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nome do Cliente ou App
                </label>
                <input
                  type="text"
                  required
                  value={apiClientName}
                  onChange={(e) => setApiClientName(e.target.value)}
                  placeholder="Ex.: Loja Maria Fashion / App Igreja Vida"
                  className="w-full px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Vincular a Site / App Gerado
                </label>
                <select
                  value={apiSiteSlug}
                  onChange={(e) => setApiSiteSlug(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <option value="geral">Acesso Geral (IA Gemini Hydrogen)</option>
                  {sites.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.title} ({s.subdomain}.blubeck.app)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Escopos Permitidos
                </label>
                <input
                  type="text"
                  value={apiScopes}
                  onChange={(e) => setApiScopes(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#07090E] border border-slate-800 rounded-lg text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <button
                type="submit"
                disabled={issuingApi || !apiClientName.trim()}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{issuingApi ? 'Emitindo Credenciais...' : 'Gerar API Key e Access Token'}</span>
              </button>
            </form>

            {issuedCredentials && (
              <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-300">
                    Credenciais Geradas ({issuedCredentials.record.clientName})
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400">Copie agora</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <div className="text-[10px] font-mono text-slate-400 mb-0.5">X-Blubeck-Api-Key</div>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={issuedCredentials.clientApiKey}
                        className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-[#07090E] border border-slate-800 rounded text-cyan-300"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopyText('apikey', issuedCredentials.clientApiKey)}
                        className="px-2.5 py-1.5 rounded bg-slate-800 text-slate-200 hover:text-white text-[11px]"
                      >
                        {copiedCred === 'apikey' ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-mono text-slate-400 mb-0.5">Authorization: Bearer (Access Token)</div>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={issuedCredentials.accessToken}
                        className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-[#07090E] border border-slate-800 rounded text-emerald-300"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopyText('token', issuedCredentials.accessToken)}
                        className="px-2.5 py-1.5 rounded bg-slate-800 text-slate-200 hover:text-white text-[11px]"
                      >
                        {copiedCred === 'token' ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={apiTesting}
                    onClick={() => void handleTestClientEndpoint()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{apiTesting ? 'Testando...' : 'Testar Endpoint /api/v1/client/ai'}</span>
                  </button>
                </div>

                {apiTestOutput && (
                  <div className="p-2.5 rounded bg-[#07090E] border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap">
                    {apiTestOutput}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Issued APIs Table & Integration Snippet */}
          <div className="lg:col-span-7 bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                APIs & Tokens Emitidos ({apis.length})
              </h3>
              <button
                type="button"
                onClick={() => void loadApis()}
                className="px-3 py-1 text-xs rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700"
              >
                Atualizar
              </button>
            </div>

            {apis.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nenhuma API de cliente gerada ainda. Crie a primeira ao lado para integrar seus apps e sites externos.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {apis.map((api) => (
                  <div
                    key={api.tokenId}
                    className="p-3.5 rounded-lg bg-[#07090E] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{api.clientName}</span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono rounded ${
                            api.status === 'active'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {api.status === 'active' ? 'Ativo' : 'Revogado'}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        Key: {api.apiPrefix}••• · Token: {api.tokenPrefix}••• · Uso: {api.usageCount} req
                      </div>
                      <div className="text-[11px] text-slate-500">
                        App: {api.siteSlug} · Escopos: {api.scopes}
                      </div>
                    </div>

                    {api.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void handleRevokeApi(api.tokenId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-rose-950/60 border border-rose-800/70 text-rose-200 hover:bg-rose-900/60"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Revogar</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#07090E] border border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-cyan-300">
                Exemplo de Integração para Apps & Sites de Clientes
              </div>
              <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
{`// Consultar IA Gemini Hydrogen via API do Cliente:
fetch('${typeof window !== 'undefined' ? window.location.origin : ''}/api/v1/client/ai', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Blubeck-Api-Key': 'SUA_CLIENT_API_KEY',
    'Authorization': 'Bearer SEU_ACCESS_TOKEN'
  },
  body: JSON.stringify({ prompt: 'Sua pergunta ou comando', model: 'gemini-4-hydrogen' })
});

// Ler dados de cadastros & pedidos do site vinculado:
fetch('${typeof window !== 'undefined' ? window.location.origin : ''}/api/v1/client/data', {
  headers: {
    'X-Blubeck-Api-Key': 'SUA_CLIENT_API_KEY',
    'Authorization': 'Bearer SEU_ACCESS_TOKEN'
  }
});`}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FULL BACKUP & RESTORE */}
      {studioTab === 'backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Backup Completo & Restauração
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Exporte todos os seus sites, lojas, cadastros, pedidos e metadados de API em arquivo .json seguro e registre snapshots na nuvem.
              </p>
            </div>

            {backupError && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                {backupError}
              </div>
            )}
            {backupStatus && (
              <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-700/70 text-xs text-emerald-100">
                {backupStatus}
              </div>
            )}

            <div className="space-y-2.5">
              <label className="block text-xs font-medium text-slate-300">
                Rótulo do Backup (opcional)
              </label>
              <input
                type="text"
                value={backupLabel}
                onChange={(e) => setBackupLabel(e.target.value)}
                placeholder="Ex.: Backup Loja & Formulários Novembro"
                className="w-full px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />

              <button
                type="button"
                disabled={backupBusy}
                onClick={() => void handleExportBackup()}
                className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg disabled:opacity-50 inline-flex items-center justify-center gap-2 ${
                  billingStatus?.linkDownloadBlocked
                    ? 'bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-500/30'
                    : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                }`}
              >
                {billingStatus?.linkDownloadBlocked ? (
                  <Lock className="w-4 h-4 text-amber-400" />
                ) : (
                  <CloudDownload className="w-4 h-4" />
                )}
                <span>
                  {backupBusy
                    ? 'Processando Backup...'
                    : billingStatus?.linkDownloadBlocked
                      ? 'Backup Bloqueado na Degustação (Liberar Acesso)'
                      : 'Baixar Backup Completo (.json + Nuvem)'}
                </span>
              </button>
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-2.5">
              <div className="text-xs font-medium text-slate-300">
                Restaurar a partir de arquivo .json
              </div>
              <input
                ref={restoreInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleRestoreFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => restoreInputRef.current?.click()}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700 inline-flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-cyan-400" />
                <span>Selecionar Arquivo de Backup (.json)</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              Estado Atual & Snapshots na Nuvem
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-[#07090E] border border-slate-800">
                <div className="text-[11px] text-slate-400">Sites & Apps</div>
                <div className="font-mono text-lg font-bold text-white">{sites.length}</div>
              </div>
              <div className="p-3 rounded-lg bg-[#07090E] border border-slate-800">
                <div className="text-[11px] text-slate-400">APIs Ativas</div>
                <div className="font-mono text-lg font-bold text-cyan-400">
                  {apis.filter((a) => a.status === 'active').length}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#07090E] border border-slate-800">
                <div className="text-[11px] text-slate-400">Cadastros</div>
                <div className="font-mono text-lg font-bold text-emerald-400">
                  {sites.reduce((acc, s) => acc + (s.leadsCount || 0), 0)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#07090E] border border-slate-800">
                <div className="text-[11px] text-slate-400">Pedidos Loja</div>
                <div className="font-mono text-lg font-bold text-blue-400">
                  {sites.reduce((acc, s) => acc + (s.ordersCount || 0), 0)}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="text-xs font-medium text-slate-300">
                Registros de Backup na Nuvem ({cloudBackups.length})
              </div>
              {user.provider !== 'google' && (
                <p className="text-xs text-slate-500">
                  Entre com Google para salvar também o histórico de snapshots no Firestore (o download/restauração local em .json funciona em todas as contas).
                </p>
              )}
              {user.provider === 'google' && cloudBackups.length === 0 && (
                <p className="text-xs text-slate-500">
                  Nenhum snapshot gravado na nuvem ainda. Clique em "Baixar Backup Completo" ao lado.
                </p>
              )}
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {cloudBackups.map((bk) => (
                  <div
                    key={bk.id}
                    className="p-3 rounded-lg bg-[#07090E] border border-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{bk.label}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {bk.sitesCount} sites · {bk.leadsCount} cadastros · {bk.ordersCount} pedidos · {bk.tokensCount} APIs
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0">
                      {new Date(bk.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      <PaymentUnlockModal
        isOpen={paymentModalOpen}
        user={user}
        billing={billingStatus}
        defaultTier={mgmtTier === 'basic' ? 'basic' : 'advanced'}
        reasonMessage={paymentReason}
        onClose={() => setPaymentModalOpen(false)}
        onBillingUpdated={(next) => setBillingStatus(next)}
      />

      <AdvancedPasswordModal
        isOpen={advancedModalOpen}
        user={user}
        reasonMessage={advancedLockReason}
        onClose={() => setAdvancedModalOpen(false)}
        onUnlocked={(token, nextBilling) => {
          setAdvancedUnlockToken(token);
          if (nextBilling) setBillingStatus(nextBilling);
          setMgmtTier('advanced');
          setMgmtPage(0);
        }}
        onOpenPaymentModal={() => {
          setPaymentReason('');
          setPaymentModalOpen(true);
        }}
      />
    </div>
  );
};
