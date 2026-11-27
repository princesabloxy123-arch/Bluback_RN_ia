import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  ImagePlus,
  Link2,
  Lock,
  Palette,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  MANAGEMENT_SECTORS,
  searchManagementOptions,
  TOTAL_BASIC_MANAGEMENT_OPTIONS,
  TOTAL_MANAGEMENT_OPTIONS,
} from '../data/managementCatalog';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { safeParseJson } from '../lib/safeJson';
import {
  AuthUser,
  CaptchaChallenge,
  GeneratedLinkInfo,
  PhotoEditSpec,
  SelfNetworkInfo,
  VectorArtSpec,
  VideoEditSpec,
} from '../types/app';
import { BrandMark } from './BrandMark';
import { GeneratedLinkCard, PhotoEditCard, VectorArtCard, VideoEditCard } from './ChatMediaCard';
import { BrainProcessingStage, NeuralBrainCanvas } from './NeuralBrainCanvas';

interface AuthPortalProps {
  onAuthenticated: (user: AuthUser) => void;
}

type ActionMode = 'chat' | 'art' | 'photo_edit' | 'video_edit' | 'generate_link';
type LinkKind =
  | 'management_panel'
  | 'signup'
  | 'ecommerce_store'
  | 'event_signup'
  | 'church_ministry'
  | 'therapy'
  | 'prescription_doc'
  | 'sales_receipt'
  | 'auth_portal'
  | 'portfolio'
  | 'article';

interface PublicChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentPreview?: {
    kind: 'image' | 'video';
    name: string;
    dataUrl: string;
  };
  artSpec?: VectorArtSpec;
  photoEdit?: {
    sourceDataUrl: string;
    spec: PhotoEditSpec;
  };
  videoEdit?: {
    sourceDataUrl: string;
    spec: VideoEditSpec;
  };
  generatedLink?: GeneratedLinkInfo;
}

interface PendingAttachment {
  kind: 'image' | 'video';
  name: string;
  mimeType: string;
  data: string;
  dataUrl: string;
}

const INITIAL_WELCOME: PublicChatMessage = {
  id: 'welcome-public',
  role: 'assistant',
  content:
    'Olá! Sou a inteligência Blubeck. Aqui no Modo Básico você pode conversar sobre qualquer tema, enviar fotos e vídeos para análise ou edição, criar artes visuais, escrever textos completos e gerar links para abrir em nova aba. Clique em "Acessar IA" para entrar no Modo Avançado com banco de IAs especializadas e mais de 10.500 opções de psicologia e terapia.',
};

const QUICK_PROMPTS: Array<{ label: string; prompt: string; mode: ActionMode; linkKind?: LinkKind }> = [
  {
    label: 'Gerar Gestão + Link',
    prompt: 'Crie um Painel de Gerenciamento completo com login e cadastro de clientes/estoque para minha empresa',
    mode: 'generate_link',
    linkKind: 'management_panel',
  },
  {
    label: 'Criar arte moderna',
    prompt: 'Crie uma arte visual futurista e acolhedora com foco em tecnologia e mente humana',
    mode: 'art',
  },
  {
    label: 'Gerar texto + link',
    prompt: 'Crie uma página completa de apresentação e cadastro para consultoria e atendimento online',
    mode: 'generate_link',
    linkKind: 'signup',
  },
  {
    label: 'Loja Compra & Venda',
    prompt: 'Crie uma loja online moderna com produtos em estoque, carrinho e recibo automático',
    mode: 'generate_link',
    linkKind: 'ecommerce_store',
  },
  {
    label: 'Clínica & Terapia',
    prompt: 'Crie uma página profissional de psicologia clínica e acolhimento com agendamento online',
    mode: 'generate_link',
    linkKind: 'therapy',
  },
];

const PUBLIC_LINK_KIND_OPTIONS: Array<{ value: LinkKind; label: string }> = [
  { value: 'management_panel', label: 'Painel de Gerenciamento + Login' },
  { value: 'signup', label: 'Cadastro / Formulário' },
  { value: 'ecommerce_store', label: 'Loja (Compra & Venda)' },
  { value: 'event_signup', label: 'Cadastro para Evento' },
  { value: 'church_ministry', label: 'Igreja & Ministério' },
  { value: 'therapy', label: 'Clínica / Terapia' },
  { value: 'prescription_doc', label: 'Documento de Receita' },
  { value: 'sales_receipt', label: 'Recibo Compra e Venda' },
  { value: 'auth_portal', label: 'App com Login e Registro' },
  { value: 'portfolio', label: 'Portfólio & Artes' },
  { value: 'article', label: 'Artigo / Texto Completo' },
];

export const AuthPortal: React.FC<AuthPortalProps> = ({ onAuthenticated }) => {
  const [activeScreen, setActiveScreen] = useState<'main' | 'access'>('main');
  const [brainBoost, setBrainBoost] = useState(false);

  // Public Chat state (Main Screen)
  const [publicMessages, setPublicMessages] = useState<PublicChatMessage[]>([INITIAL_WELCOME]);
  const [publicInput, setPublicInput] = useState('');
  const [actionMode, setActionMode] = useState<ActionMode>('chat');
  const [linkKind, setLinkKind] = useState<LinkKind>('management_panel');
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [publicSending, setPublicSending] = useState(false);
  const [publicError, setPublicError] = useState('');
  const [advancedHint, setAdvancedHint] = useState(false);
  const [showMgmtBar, setShowMgmtBar] = useState(true);
  const [mgmtSearch, setMgmtSearch] = useState('');
  const [mgmtSector, setMgmtSector] = useState('Todos');
  const [mgmtPage, setMgmtPage] = useState(0);
  const publicChatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const mgmtCatalogPage = useMemo(
    () => searchManagementOptions(mgmtSearch, mgmtSector, 'basic', mgmtPage, 20),
    [mgmtSearch, mgmtSector, mgmtPage]
  );
  const mgmtTotalPages = Math.max(1, Math.ceil(mgmtCatalogPage.totalMatches / 20));

  // Login state (Access Screen)
  const [loginMode, setLoginMode] = useState<'user' | 'master'>('user');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginTerms, setLoginTerms] = useState(false);
  const [loginCaptcha, setLoginCaptcha] = useState<CaptchaChallenge | null>(null);
  const [loginCaptchaAnswer, setLoginCaptchaAnswer] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Master / Admin Login state (Access Screen)
  const [masterAuthOption, setMasterAuthOption] = useState<'master' | 'admin'>('master');
  const [masterPasscode, setMasterPasscode] = useState('');
  const [hasMasterSecret, setHasMasterSecret] = useState(false);
  const [hasAdminSecret, setHasAdminSecret] = useState(false);
  const [masterError, setMasterError] = useState('');
  const [masterLoading, setMasterLoading] = useState(false);

  // Signup (Cadastro) state (Access Screen)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPasswordMode, setRegPasswordMode] = useState<'admin_generate' | 'self_password'>('admin_generate');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regTerms, setRegTerms] = useState(false);
  const [regCaptcha, setRegCaptcha] = useState<CaptchaChallenge | null>(null);
  const [regCaptchaAnswer, setRegCaptchaAnswer] = useState('');
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState<{ message: string; whatsappUrl: string } | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  const [showTermsModal, setShowTermsModal] = useState(false);

  const fetchCaptcha = useCallback(async (target: 'login' | 'register') => {
    try {
      const res = await fetch('/api/auth/captcha');
      if (!res.ok) return;
      const data = (await res.json()) as CaptchaChallenge;
      if (target === 'login') {
        setLoginCaptcha(data);
        setLoginCaptchaAnswer('');
      } else {
        setRegCaptcha(data);
        setRegCaptchaAnswer('');
      }
    } catch {
      // Ignore transient errors
    }
  }, []);

  const fetchAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status');
      if (!res.ok) return;
      const data = await safeParseJson<{
        hasAdminSecret?: boolean;
        hasMasterSecret?: boolean;
      }>(res);
      setHasAdminSecret(Boolean(data.hasAdminSecret));
      setHasMasterSecret(Boolean(data.hasMasterSecret));
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    void fetchCaptcha('login');
    void fetchCaptcha('register');
    void fetchAdminStatus();
  }, [fetchCaptcha, fetchAdminStatus]);

  useEffect(() => {
    publicChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [publicMessages, publicSending]);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPublicError('');

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      setPublicError('Selecione um arquivo de foto (JPG, PNG, WEBP) ou vídeo (MP4, WEBM, MOV).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPublicError('O arquivo anexado deve ter no máximo 10 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      if (!base64Data) {
        setPublicError('Não foi possível ler o arquivo selecionado.');
        return;
      }
      setAttachment({
        kind: isImage ? 'image' : 'video',
        name: file.name,
        mimeType: file.type,
        data: base64Data,
        dataUrl,
      });
    };
    reader.readAsDataURL(file);
  };

  const findLatestPublicAttachment = (
    preferredKind?: 'image' | 'video'
  ): PendingAttachment | null => {
    for (let i = publicMessages.length - 1; i >= 0; i--) {
      const preview = publicMessages[i].attachmentPreview;
      if (!preview) continue;
      if (preferredKind && preview.kind !== preferredKind) continue;
      const match = /^data:([^;]+);base64,(.+)$/.exec(preview.dataUrl);
      if (!match) continue;
      return {
        kind: preview.kind,
        name: preview.name,
        mimeType: match[1],
        data: match[2],
        dataUrl: preview.dataUrl,
      };
    }
    return null;
  };

  const sendPublicPrompt = async (
    overrideText?: string,
    overrideMode?: ActionMode,
    overrideLinkKind?: LinkKind
  ) => {
    const modeToUse = overrideMode ?? actionMode;
    const effectiveLinkKind = overrideLinkKind ?? linkKind;
    const rawText = (overrideText ?? publicInput).trim();
    const editIntentInChat =
      modeToUse === 'chat' &&
      /(texto|escrev|desenh|por cima|em cima|sobre|legenda|t[íi]tulo|marca d.?[áa]gua|edit|efeito|filtro|corte|cortar|velocidade|slow|reels|9:16|16:9|1:1|gerar.*(imagem|foto|v[íi]deo|arquivo)|baixar|download|novo arquivo|moldura)/i.test(
        rawText
      );

    let effectiveAttachment = attachment;
    if (!effectiveAttachment) {
      if (modeToUse === 'photo_edit') {
        effectiveAttachment = findLatestPublicAttachment('image');
      } else if (modeToUse === 'video_edit') {
        effectiveAttachment = findLatestPublicAttachment('video');
      } else if (editIntentInChat) {
        effectiveAttachment = findLatestPublicAttachment();
      }
    }

    const effectiveText =
      rawText ||
      (effectiveAttachment
        ? modeToUse === 'photo_edit'
          ? 'Aplique melhorias visuais equilibradas nesta foto.'
          : modeToUse === 'video_edit'
            ? 'Edite este vídeo com cortes, ritmo dinâmico e color grading equilibrado.'
            : effectiveAttachment.kind === 'image'
              ? 'Analise esta foto em detalhes.'
              : 'Analise este vídeo em detalhes.'
        : '');

    if (!effectiveText || publicSending) return;
    if (modeToUse === 'photo_edit' && (!effectiveAttachment || effectiveAttachment.kind !== 'image')) {
      setPublicError('Para usar "Editar Foto", anexe uma imagem primeiro clicando no ícone de foto.');
      return;
    }
    if (modeToUse === 'video_edit' && (!effectiveAttachment || effectiveAttachment.kind !== 'video')) {
      setPublicError('Para usar "Editar Vídeo", anexe um vídeo primeiro clicando no ícone de foto/vídeo.');
      return;
    }

    setPublicError('');
    if (!overrideText) setPublicInput('');
    const currentAttachment = effectiveAttachment;
    const hadNewAttachment = Boolean(attachment);
    if (attachment) setAttachment(null);
    setPublicSending(true);
    setBrainBoost(true);

    const userMsg: PublicChatMessage = {
      id: `pub_u_${Date.now()}`,
      role: 'user',
      content: effectiveText,
      attachmentPreview:
        hadNewAttachment && currentAttachment
          ? {
              kind: currentAttachment.kind,
              name: currentAttachment.name,
              dataUrl: currentAttachment.dataUrl,
            }
          : undefined,
    };

    const nextHistory = [...publicMessages, userMsg];
    setPublicMessages(nextHistory);

    try {
      const res = await fetch('/api/public-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.slice(-12).map((m) => ({ role: m.role, content: m.content })),
          actionMode: modeToUse,
          linkKind: effectiveLinkKind,
          attachment: currentAttachment
            ? { mimeType: currentAttachment.mimeType, data: currentAttachment.data }
            : undefined,
        }),
      });
      const data = await safeParseJson<{
        text?: string;
        artSpec?: VectorArtSpec;
        photoEditSpec?: PhotoEditSpec;
        videoEditSpec?: VideoEditSpec;
        generatedLink?: GeneratedLinkInfo;
      }>(res);
      if (!res.ok) {
        setPublicError(data.error || 'Não foi possível consultar a IA Blubeck.');
        return;
      }

      setPublicMessages((prev) => [
        ...prev,
        {
          id: `pub_a_${Date.now()}`,
          role: 'assistant',
          content: (data.text || '').trim() || 'Pronto!',
          artSpec: data.artSpec,
          photoEdit:
            data.photoEditSpec && currentAttachment?.kind === 'image'
              ? { sourceDataUrl: currentAttachment.dataUrl, spec: data.photoEditSpec }
              : undefined,
          videoEdit:
            data.videoEditSpec && currentAttachment?.kind === 'video'
              ? { sourceDataUrl: currentAttachment.dataUrl, spec: data.videoEditSpec }
              : undefined,
          generatedLink: data.generatedLink,
        },
      ]);
    } catch {
      setPublicError('Erro de conexão com o servidor Blubeck.');
    } finally {
      setPublicSending(false);
      setBrainBoost(false);
    }
  };

  const handlePublicChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPublicPrompt();
  };

  const openAccessScreen = (fromAdvancedToggle = false) => {
    setAdvancedHint(fromAdvancedToggle);
    setActiveScreen('access');
  };

  const handleGoogleSignIn = async () => {
    setLoginError('');
    if (!loginTerms) {
      setLoginError('Aceite os Termos de Uso visíveis antes de entrar com o Google.');
      return;
    }
    if (!loginCaptcha || !loginCaptchaAnswer.trim()) {
      setLoginError('Resolva o desafio CAPTCHA antes de continuar com o Google.');
      return;
    }

    setLoginLoading(true);
    setBrainBoost(true);
    try {
      const capCheck = await fetch('/api/auth/verify-captcha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          termsAccepted: loginTerms,
          captcha: {
            ...loginCaptcha,
            answer: loginCaptchaAnswer.trim(),
          },
        }),
      });
      const capData = await safeParseJson<{ verified?: boolean }>(capCheck);
      if (!capCheck.ok || !capData.verified) {
        setLoginError(capData.error || 'CAPTCHA inválido. Tente novamente.');
        await fetchCaptcha('login');
        return;
      }

      const credential = await signInWithPopup(auth, googleProvider);
      const fbUser = credential.user;
      const idToken = await fbUser.getIdToken();

      let selfInfo: SelfNetworkInfo = {
        observedIp: 'Sessão Google',
        deviceSummary: navigator.platform || 'Navegador Web',
        region: 'Sessão Web Verificada',
        acceptLanguage: navigator.language || 'pt-BR',
        timestamp: new Date().toISOString(),
      };
      try {
        const netRes = await fetch('/api/network/self', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (netRes.ok) {
          selfInfo = (await netRes.json()) as SelfNetworkInfo;
        }
      } catch {
        // Keep fallback
      }

      const userRef = doc(db, 'users', fbUser.uid);
      let existingRole: 'user' | 'admin' =
        fbUser.email?.toLowerCase() === 'princesabloxy123@gmail.com' ? 'admin' : 'user';

      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data?.role === 'admin') existingRole = 'admin';
          await updateDoc(userRef, {
            displayName: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuário').slice(0, 100),
            deviceSummary: selfInfo.deviceSummary.slice(0, 200),
            lastIp: selfInfo.observedIp.slice(0, 64),
            lastRegion: selfInfo.region.slice(0, 120),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, {
            uid: fbUser.uid,
            displayName: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuário').slice(0, 100),
            email: (fbUser.email || '').slice(0, 180),
            authProvider: 'google',
            role: 'user',
            accountStatus: 'active',
            captchaVerified: true,
            termsAccepted: true,
            termsAcceptedAt: new Date().toISOString(),
            deviceSummary: selfInfo.deviceSummary.slice(0, 200),
            lastIp: selfInfo.observedIp.slice(0, 64),
            lastRegion: selfInfo.region.slice(0, 120),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.WRITE, `users/${fbUser.uid}`);
      }

      onAuthenticated({
        uid: fbUser.uid,
        displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuário',
        email: fbUser.email || '',
        role: existingRole,
        provider: 'google',
        token: idToken,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao autenticar com Google.';
      setLoginError(message);
      await fetchCaptcha('login');
    } finally {
      setLoginLoading(false);
      setBrainBoost(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!loginTerms) {
      setLoginError('Você precisa aceitar os Termos de Uso visíveis para entrar.');
      return;
    }
    if (!loginCaptcha || !loginCaptchaAnswer.trim()) {
      setLoginError('Resolva o CAPTCHA de verificação.');
      return;
    }

    setLoginLoading(true);
    setBrainBoost(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
          termsAccepted: loginTerms,
          captcha: {
            ...loginCaptcha,
            answer: loginCaptchaAnswer.trim(),
          },
        }),
      });
      const data = await safeParseJson<{
        token?: string;
        user?: { uid: string; displayName: string; email: string; role: 'user' | 'admin' };
      }>(res);
      if (!res.ok || !data.token || !data.user) {
        setLoginError(data.error || 'Não foi possível entrar.');
        await fetchCaptcha('login');
        return;
      }
      onAuthenticated({
        uid: data.user.uid,
        displayName: data.user.displayName,
        email: data.user.email,
        role: data.user.role,
        provider: 'email',
        token: data.token,
      });
    } catch {
      setLoginError('Erro de conexão ao autenticar.');
      await fetchCaptcha('login');
    } finally {
      setLoginLoading(false);
      setBrainBoost(false);
    }
  };

  const handleMasterLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMasterError('');
    const cleanPass = masterPasscode.trim();
    if (cleanPass.length < 6) {
      setMasterError('A senha Master deve ter no mínimo 6 caracteres.');
      return;
    }

    const isConfigured = masterAuthOption === 'master' ? hasMasterSecret : hasAdminSecret;
    setMasterLoading(true);
    setBrainBoost(true);
    try {
      const endpoint = isConfigured ? '/api/admin/login' : '/api/admin/claim';
      const payload = isConfigured
        ? { passcode: cleanPass, authOption: masterAuthOption }
        : masterAuthOption === 'master'
          ? { masterPasscode: cleanPass }
          : { passcode: cleanPass };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await safeParseJson<{
        token?: string;
        user?: {
          uid: string;
          displayName: string;
          email: string;
          role: 'admin';
          provider: 'admin_passcode';
        };
      }>(res);

      if (!res.ok || !data.token) {
        setMasterError(data.error || 'Senha Master inválida.');
        await fetchAdminStatus();
        return;
      }

      if (masterAuthOption === 'master') setHasMasterSecret(true);
      else setHasAdminSecret(true);
      setMasterPasscode('');

      onAuthenticated({
        uid: data.user?.uid || 'local_admin',
        displayName:
          data.user?.displayName ||
          (masterAuthOption === 'master' ? 'Administrador Master' : 'Administrador Blubeck'),
        email: data.user?.email || 'princesabloxy123@gmail.com',
        role: 'admin',
        provider: 'admin_passcode',
        token: data.token,
      });
    } catch {
      setMasterError('Erro de conexão ao autenticar como Master.');
    } finally {
      setMasterLoading(false);
      setBrainBoost(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess(null);

    if (regPasswordMode === 'self_password' && regPassword !== regConfirm) {
      setRegError('As senhas digitadas não conferem.');
      return;
    }
    if (!regTerms) {
      setRegError('Aceite os Termos de Uso transparentes para concluir o cadastro.');
      return;
    }
    if (!regCaptcha || !regCaptchaAnswer.trim()) {
      setRegError('Resolva o CAPTCHA para concluir o cadastro.');
      return;
    }

    setRegLoading(true);
    setBrainBoost(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: regName.trim(),
          email: regEmail.trim(),
          password: regPasswordMode === 'self_password' ? regPassword : '',
          requestAdminPassword: regPasswordMode === 'admin_generate',
          termsAccepted: regTerms,
          captcha: {
            ...regCaptcha,
            answer: regCaptchaAnswer.trim(),
          },
        }),
      });
      const data = await safeParseJson<{
        pendingApproval?: boolean;
        token?: string;
        user?: { uid: string; displayName: string; email: string; role: 'user' | 'admin' };
        adminWhatsAppUrl?: string;
        message?: string;
      }>(res);
      if (!res.ok) {
        setRegError(data.error || 'Não foi possível concluir o cadastro.');
        await fetchCaptcha('register');
        return;
      }

      if (data.pendingApproval || !data.token || !data.user) {
        setRegSuccess({
          message:
            data.message ||
            'Cadastro enviado ao Painel do Administrador! Clique abaixo para notificar o WhatsApp (96) 98115-3517 e receber sua senha por e-mail.',
          whatsappUrl: data.adminWhatsAppUrl || 'https://wa.me/5596981153517',
        });
        setRegName('');
        setRegEmail('');
        setRegCaptchaAnswer('');
        await fetchCaptcha('register');
        return;
      }

      onAuthenticated({
        uid: data.user.uid,
        displayName: data.user.displayName,
        email: data.user.email,
        role: data.user.role,
        provider: 'email',
        token: data.token,
      });
    } catch {
      setRegError('Erro de conexão ao cadastrar.');
      await fetchCaptcha('register');
    } finally {
      setRegLoading(false);
      setBrainBoost(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full border-b border-slate-800/80 bg-[#07090E]/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <BrandMark onClick={() => setActiveScreen('main')} />

          <nav className="flex items-center gap-4 overflow-x-auto pb-0.5 text-sm font-medium text-slate-400">
            <button
              type="button"
              onClick={() => setActiveScreen('main')}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === 'main' ? 'text-white' : 'hover:text-white'
              }`}
            >
              Tela Principal
            </button>
            <button
              type="button"
              onClick={() => openAccessScreen(true)}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === 'access' ? 'text-white' : 'hover:text-white'
              }`}
            >
              Modo Avançado
            </button>
            <button
              type="button"
              onClick={() => setShowTermsModal(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Termos de Uso
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {activeScreen === 'main' ? (
              <button
                type="button"
                onClick={() => openAccessScreen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
              >
                Acessar IA
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveScreen('main')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar à Tela Principal</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* SCREEN 1: MAIN SCREEN (Animated Brain + Enlarged Blubeck AI Chat + Basic/Advanced Switcher) */}
      {activeScreen === 'main' && (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left column: Pure Animated Brain + Mode Overview */}
          <section className="lg:col-span-4 flex flex-col gap-4">
            <div id="brain-stage" className="h-[390px] lg:h-[460px]">
              <NeuralBrainCanvas activityBoost={brainBoost} />
            </div>

            <div className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold text-white">Modos da Inteligência</span>
                <span className="text-[11px] font-mono text-cyan-400">Blubeck</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 space-y-1">
                  <div className="text-xs font-semibold text-cyan-300">Modo Básico</div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Ativo aqui: chat completo, foto, vídeo, artes, edição e links.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openAccessScreen(true)}
                  className="text-left p-2.5 rounded-lg bg-[#07090E] hover:bg-slate-800/80 border border-slate-800 space-y-1 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-semibold text-white">
                    <span>Modo Avançado</span>
                    <Lock className="w-3 h-3 text-cyan-400 shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Entre em Acessar IA para liberar Banco de IAs e 10.500+ terapias.
                  </p>
                </button>
              </div>
            </div>
          </section>

          {/* Right column: Enlarged Multimodal Blubeck Chat Box */}
          <section
            id="public-chat"
            className="lg:col-span-8 bg-[#0E131D] border border-slate-800/90 rounded-xl flex flex-col min-h-[640px] lg:h-[calc(100vh-120px)] overflow-hidden"
          >
            {/* Clean Chat Header with Modo Básico | Modo Avançado */}
            <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                <h2 className="font-display text-base font-semibold text-white">Blubeck IA</h2>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-0.5">
                <div className="flex items-center p-0.5 bg-[#07090E] border border-slate-800 rounded-lg shrink-0">
                  <button
                    type="button"
                    className="px-3 py-1 text-xs font-semibold rounded-md bg-cyan-500 text-slate-950 whitespace-nowrap"
                  >
                    Modo Básico
                  </button>
                  <button
                    type="button"
                    onClick={() => openAccessScreen(true)}
                    className="px-3 py-1 text-xs font-medium rounded-md text-slate-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Lock className="w-3 h-3 text-cyan-400" />
                    <span>Modo Avançado</span>
                  </button>
                </div>

                {publicMessages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPublicMessages([INITIAL_WELCOME]);
                      setPublicError('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg bg-slate-800 text-slate-300 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Limpar</span>
                  </button>
                )}
              </div>
            </div>

            {/* Chat Messages Area */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {publicMessages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-cyan-500/15 border border-cyan-500/30 text-slate-100'
                        : 'bg-[#07090E] border border-slate-800 text-slate-200'
                    }`}
                  >
                    {m.attachmentPreview && (
                      <div className="mb-2.5 rounded-lg overflow-hidden border border-slate-700/70 bg-[#05070B]">
                        {m.attachmentPreview.kind === 'image' ? (
                          <img
                            src={m.attachmentPreview.dataUrl}
                            alt={m.attachmentPreview.name}
                            className="max-h-52 w-auto object-contain"
                          />
                        ) : (
                          <video
                            src={m.attachmentPreview.dataUrl}
                            controls
                            className="max-h-52 w-auto"
                          />
                        )}
                      </div>
                    )}

                    <div className="whitespace-pre-wrap">{m.content}</div>

                    {m.artSpec && <VectorArtCard art={m.artSpec} />}
                    {m.photoEdit && (
                      <PhotoEditCard
                        sourceDataUrl={m.photoEdit.sourceDataUrl}
                        spec={m.photoEdit.spec}
                        onUseInChat={(dataUrl, name) => {
                          const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
                          if (match) {
                            setAttachment({
                              kind: 'image',
                              name,
                              mimeType: match[1],
                              data: match[2],
                              dataUrl,
                            });
                            setActionMode('photo_edit');
                          }
                        }}
                      />
                    )}
                    {m.videoEdit && (
                      <VideoEditCard
                        sourceDataUrl={m.videoEdit.sourceDataUrl}
                        spec={m.videoEdit.spec}
                      />
                    )}
                    {m.generatedLink && <GeneratedLinkCard link={m.generatedLink} />}
                  </div>
                </div>
              ))}

              {publicMessages.length === 1 && (
                <div className="pt-2">
                  <div className="flex items-stretch gap-2.5 overflow-x-auto pb-2 blubeck-scroll-bar">
                    {QUICK_PROMPTS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setActionMode(item.mode);
                          if (item.linkKind) setLinkKind(item.linkKind);
                          void sendPublicPrompt(item.prompt, item.mode, item.linkKind);
                        }}
                        className="min-w-[215px] max-w-[235px] shrink-0 text-left p-3 rounded-lg bg-[#07090E] hover:bg-slate-800/70 border border-slate-800 transition-colors space-y-1"
                      >
                        <div className="text-xs font-semibold text-cyan-300 whitespace-nowrap truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-slate-400 line-clamp-2">{item.prompt}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {publicSending && (
                <BrainProcessingStage
                  label="Cérebro neural processando sua resposta..."
                  sublabel="Neurônios e sinapses ativos • O resultado aparecerá aqui ao finalizar"
                  heightClass="h-56 sm:h-64"
                />
              )}
              <div ref={publicChatEndRef} />
            </div>

            {publicError && (
              <div className="mx-5 mb-2 p-2.5 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                {publicError}
              </div>
            )}

            {/* Action Toolbar + Attachment Preview + Prompt Input */}
            <div className="p-4 border-t border-slate-800 bg-[#0A0F18] space-y-3">
              {/* 10,000 Management Options (Payments, Events, Inventory, Event DB) inside scrollable bar */}
              <div className="rounded-lg bg-[#07090E] border border-slate-800 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Building2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="text-[11px] font-semibold text-white truncate">
                      Gerenciamento: Pagamento, Cadastro de Evento, Estoque & Banco de Dados
                    </span>
                    <span className="text-[10px] font-mono text-cyan-400 whitespace-nowrap">
                      ({TOTAL_BASIC_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')} Básico /{' '}
                      {TOTAL_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')} Total)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openAccessScreen(true)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                    >
                      <Lock className="w-2.5 h-2.5" />
                      <span>Liberar 10k Avançado</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMgmtBar((v) => !v)}
                      className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-300 hover:text-white whitespace-nowrap"
                    >
                      {showMgmtBar ? 'Recolher' : 'Expandir Opções'}
                    </button>
                  </div>
                </div>

                {showMgmtBar && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[180px]">
                        <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={mgmtSearch}
                          onChange={(e) => {
                            setMgmtSearch(e.target.value);
                            setMgmtPage(0);
                          }}
                          placeholder="Buscar nas 10 mil opções: pagamento, evento, estoque, banco de dados..."
                          className="w-full pl-7 pr-2.5 py-1 text-[11px] bg-[#0E131D] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={mgmtPage === 0}
                          onClick={() => setMgmtPage((p) => Math.max(0, p - 1))}
                          className="p-1 rounded bg-[#0E131D] border border-slate-800 text-slate-300 disabled:opacity-40 hover:text-white"
                          title="Página anterior"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[10px] font-mono text-slate-400 px-1 whitespace-nowrap">
                          Pág. {mgmtPage + 1}/{mgmtTotalPages} · {mgmtCatalogPage.totalMatches.toLocaleString('pt-BR')}
                        </span>
                        <button
                          type="button"
                          disabled={mgmtPage + 1 >= mgmtTotalPages}
                          onClick={() => setMgmtPage((p) => Math.min(mgmtTotalPages - 1, p + 1))}
                          className="p-1 rounded bg-[#0E131D] border border-slate-800 text-slate-300 disabled:opacity-40 hover:text-white"
                          title="Próxima página"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Sector chips scrollable bar */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 blubeck-scroll-bar">
                      <button
                        type="button"
                        onClick={() => {
                          setMgmtSector('Todos');
                          setMgmtPage(0);
                        }}
                        className={`px-2.5 py-1 text-[10px] font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                          mgmtSector === 'Todos'
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                            : 'bg-[#0E131D] border-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        Todos ({TOTAL_BASIC_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')})
                      </button>
                      {MANAGEMENT_SECTORS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            setMgmtSector(sec);
                            setMgmtPage(0);
                          }}
                          className={`px-2.5 py-1 text-[10px] font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                            mgmtSector === sec
                              ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                              : 'bg-[#0E131D] border-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          {sec}
                        </button>
                      ))}
                    </div>

                    {/* Scrollable bar of management option cards inside the chat box */}
                    <div className="flex items-stretch gap-2 overflow-x-auto pb-1.5 blubeck-scroll-bar">
                      {mgmtCatalogPage.items.map((opt) => (
                        <div
                          key={opt.id}
                          className="min-w-[235px] max-w-[250px] shrink-0 p-2.5 rounded-lg bg-[#0E131D] border border-slate-800 hover:border-cyan-500/50 transition-colors flex flex-col justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                              <span className="text-cyan-400 font-semibold">{opt.code}</span>
                              <span className="text-slate-500 truncate">{opt.suggestedSubdomain}</span>
                            </div>
                            <div className="text-[11px] font-semibold text-slate-100 line-clamp-2 leading-snug">
                              {opt.panelType}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">{opt.sector}</div>
                          </div>
                          <button
                            type="button"
                            disabled={publicSending}
                            onClick={() => {
                              setActionMode('generate_link');
                              setLinkKind(opt.recommendedLinkKind);
                              void sendPublicPrompt(opt.prompt, 'generate_link', opt.recommendedLinkKind);
                            }}
                            className="w-full py-1 px-2 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[10px] font-semibold transition-colors disabled:opacity-40"
                          >
                            Operar com IA
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Action Mode Selector inside horizontal scrollable bar */}
              <div className="flex items-center gap-2 overflow-x-auto p-1.5 rounded-lg bg-[#07090E] border border-slate-800 blubeck-scroll-bar">
                <button
                  type="button"
                  onClick={() => setActionMode('chat')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    actionMode === 'chat'
                      ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                      : 'bg-[#0E131D] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  Conversa / Texto
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode('art')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    actionMode === 'art'
                      ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                      : 'bg-[#0E131D] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Criar Arte</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode('photo_edit')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    actionMode === 'photo_edit'
                      ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                      : 'bg-[#0E131D] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Editar Foto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode('video_edit')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    actionMode === 'video_edit'
                      ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                      : 'bg-[#0E131D] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Editar Vídeo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode('generate_link')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    actionMode === 'generate_link'
                      ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                      : 'bg-[#0E131D] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Gerar Link (Subdomínio)</span>
                </button>
              </div>

              {actionMode === 'generate_link' && (
                <div className="flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-lg bg-[#07090E] border border-cyan-500/30 blubeck-scroll-bar">
                  {PUBLIC_LINK_KIND_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setLinkKind(opt.value)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        linkKind === opt.value
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                          : 'bg-[#0E131D] border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {attachment && (
                <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#07090E] border border-cyan-500/40">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {attachment.kind === 'image' ? (
                      <img
                        src={attachment.dataUrl}
                        alt={attachment.name}
                        className="w-9 h-9 rounded object-cover shrink-0"
                      />
                    ) : (
                      <Video className="w-5 h-5 text-cyan-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{attachment.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {attachment.kind === 'image' ? 'Foto pronta para análise ou edição' : 'Vídeo pronto para análise'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <form onSubmit={handlePublicChatSubmit} className="flex items-end gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleFileSelected}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Enviar Foto ou Anexar Vídeo"
                  className="px-3 py-2.5 rounded-lg bg-[#0E131D] border border-slate-700 text-slate-200 hover:border-cyan-500 hover:text-white transition-colors inline-flex items-center gap-1.5 text-xs shrink-0"
                >
                  <ImagePlus className="w-4 h-4 text-cyan-400" />
                  <span className="hidden sm:inline">Foto / Vídeo</span>
                </button>

                <textarea
                  rows={2}
                  value={publicInput}
                  onChange={(e) => setPublicInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendPublicPrompt();
                    }
                  }}
                  placeholder={
                    actionMode === 'art'
                      ? 'Descreva a arte que deseja criar...'
                      : actionMode === 'photo_edit'
                        ? 'Anexe uma foto e descreva as mudanças visuais desejadas...'
                        : actionMode === 'video_edit'
                          ? 'Anexe um vídeo e descreva os cortes, velocidade, cor ou legenda...'
                          : actionMode === 'generate_link'
                            ? 'Descreva o texto ou página que deseja gerar com link para abrir em nova aba...'
                            : 'Digite qualquer pergunta, peça um texto completo ou anexe foto/vídeo...'
                  }
                  className="flex-1 resize-none px-3.5 py-2.5 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />

                <button
                  type="submit"
                  disabled={publicSending || (!publicInput.trim() && !attachment)}
                  className="px-4 py-3 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>Enviar</span>
                </button>
              </form>
            </div>
          </section>
        </main>
      )}

      {/* SCREEN 2: ACCESS AI (LOGIN + CADASTRO MOVED HERE) */}
      {activeScreen === 'access' && (
        <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Acessar IA Blubeck · Login & Cadastro
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                {advancedHint
                  ? 'Entre com sua conta ou faça o cadastro para liberar o Modo Avançado: Banco de IAs, 10.500+ opções psicológicas, criação de sites e painel administrativo.'
                  : 'Autentique-se para acessar o Modo Avançado completo da plataforma Blubeck.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Login Box */}
            <div
              id="login-box"
              className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">Entrar no Blubeck</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {loginMode === 'master'
                      ? 'Acesso direto de Administrador Master para gerenciar toda a plataforma.'
                      : 'Acesse com Google, e-mail liberado ou entre no Acesso Master.'}
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0" />
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('user');
                    setMasterError('');
                  }}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                    loginMode === 'user'
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  E-mail / Google
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('master');
                    setLoginError('');
                    void fetchAdminStatus();
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                    loginMode === 'master'
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Acesso Master</span>
                </button>
              </div>

              {loginMode === 'master' ? (
                <form onSubmit={handleMasterLogin} className="space-y-3.5">
                  {masterError && (
                    <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                      {masterError}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setMasterAuthOption('master');
                        setMasterError('');
                      }}
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                        masterAuthOption === 'master'
                          ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Senha Master
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMasterAuthOption('admin');
                        setMasterError('');
                      }}
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                        masterAuthOption === 'admin'
                          ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Senha Admin
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      {(masterAuthOption === 'master' ? hasMasterSecret : hasAdminSecret)
                        ? masterAuthOption === 'master'
                          ? 'Senha Master'
                          : 'Senha do Administrador'
                        : masterAuthOption === 'master'
                          ? 'Definir Senha Master Inicial (mín. 6 caracteres)'
                          : 'Definir Senha Admin Inicial (mín. 6 caracteres)'}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={masterPasscode}
                      onChange={(e) => setMasterPasscode(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={masterLoading || masterPasscode.trim().length < 6}
                    className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors"
                  >
                    {masterLoading
                      ? 'Validando acesso...'
                      : (masterAuthOption === 'master' ? hasMasterSecret : hasAdminSecret)
                        ? masterAuthOption === 'master'
                          ? 'Entrar como Administrador Master'
                          : 'Entrar como Administrador'
                        : masterAuthOption === 'master'
                          ? 'Ativar Senha Master e Entrar'
                          : 'Ativar Senha Admin e Entrar'}
                  </button>
                </form>
              ) : (
                <>
                  {loginError && (
                    <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                      {loginError}
                    </div>
                  )}

                  <form onSubmit={handleEmailLogin} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">E-mail</label>
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="voce@exemplo.com"
                        className="w-full px-3 py-2 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Senha</label>
                      <input
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#07090E] border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-cyan-300">
                          CAPTCHA: {loginCaptcha ? loginCaptcha.question : 'Carregando...'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void fetchCaptcha('login')}
                          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Trocar</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={loginCaptchaAnswer}
                        onChange={(e) => setLoginCaptchaAnswer(e.target.value)}
                        placeholder="Resultado numérico"
                        className="w-full px-3 py-1.5 text-sm font-mono bg-[#0E131D] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={loginTerms}
                        onChange={(e) => setLoginTerms(e.target.checked)}
                        className="mt-0.5 accent-cyan-500 rounded"
                      />
                      <span>
                        Li e aceito os{' '}
                        <button
                          type="button"
                          onClick={() => setShowTermsModal(true)}
                          className="text-cyan-400 underline hover:text-cyan-300"
                        >
                          Termos de Uso e Registro Transparente de Sessão
                        </button>
                        .
                      </span>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={loginLoading}
                        className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        {loginLoading ? 'Autenticando...' : 'Entrar com E-mail'}
                      </button>

                      <button
                        type="button"
                        disabled={loginLoading}
                        onClick={() => void handleGoogleSignIn()}
                        className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        Conectar com Google
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>

            {/* Cadastro Box */}
            <div
              id="register-box"
              className="bg-[#0E131D] border border-slate-800/90 rounded-xl p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Cadastro de Usuário</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  O cadastro aparece no painel do administrador com notificação para o WhatsApp (96) 98115-3517.
                </p>
              </div>

              {regError && (
                <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                  {regError}
                </div>
              )}

              {regSuccess && (
                <div className="p-3.5 rounded-lg bg-emerald-950/40 border border-emerald-700/70 text-xs text-emerald-100 space-y-2.5">
                  <p>{regSuccess.message}</p>
                  <a
                    href={regSuccess.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 transition-colors"
                  >
                    <span>Notificar WhatsApp (96) 98115-3517</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nome completo</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full px-3 py-2 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    E-mail para contato e acesso
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="cliente@exemplo.com"
                    className="w-full px-3 py-2 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setRegPasswordMode('admin_generate')}
                    className={`px-2 py-1.5 text-xs rounded-md transition-colors ${
                      regPasswordMode === 'admin_generate'
                        ? 'bg-slate-800 text-cyan-300 font-medium'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Admin gera senha
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegPasswordMode('self_password')}
                    className={`px-2 py-1.5 text-xs rounded-md transition-colors ${
                      regPasswordMode === 'self_password'
                        ? 'bg-slate-800 text-cyan-300 font-medium'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Definir senha agora
                  </button>
                </div>

                {regPasswordMode === 'self_password' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Senha</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full px-3 py-2 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Confirmar</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        placeholder="Repita a senha"
                        className="w-full px-3 py-2 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>
                )}

                <div className="p-2.5 rounded-lg bg-[#07090E] border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-cyan-300">
                      CAPTCHA: {regCaptcha ? regCaptcha.question : 'Carregando...'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void fetchCaptcha('register')}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Trocar</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={regCaptchaAnswer}
                    onChange={(e) => setRegCaptchaAnswer(e.target.value)}
                    placeholder="Resultado numérico"
                    className="w-full px-3 py-1.5 text-sm font-mono bg-[#0E131D] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regTerms}
                    onChange={(e) => setRegTerms(e.target.checked)}
                    className="mt-0.5 accent-cyan-500 rounded"
                  />
                  <span>
                    Concordo com os{' '}
                    <button
                      type="button"
                      onClick={() => setShowTermsModal(true)}
                      className="text-cyan-400 underline hover:text-cyan-300"
                    >
                      Termos de Uso
                    </button>{' '}
                    e autorizo o registro transparente do cadastro no painel administrativo.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={regLoading}
                  className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
                >
                  {regLoading
                    ? 'Registrando...'
                    : regPasswordMode === 'admin_generate'
                      ? 'Enviar Cadastro para Administrador'
                      : 'Criar Conta e Entrar'}
                </button>
              </form>
            </div>
          </div>
        </main>
      )}

      {/* Transparent Terms Modal */}
      {showTermsModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#0E131D] border border-slate-700 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-semibold text-white">
                Termos de Uso e Registro Transparente de Sessão
              </h3>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-sm text-slate-300 space-y-3 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
              <p>
                1. <strong>Transparência de Dados:</strong> Ao cadastrar-se ou entrar com Google na plataforma Blubeck, registramos de forma visível seu nome, e-mail, data de aceite, resumo do navegador/dispositivo e endereço IP da sessão para controle administrativo e emissão de credenciais.
              </p>
              <p>
                2. <strong>Uso Ético em Psicologia e Mídia:</strong> Os conteúdos terapêuticos e de psicologia negra/convencional gerados por IA servem para apoio educacional, estudo e organização de atendimentos, não substituindo acompanhamento clínico presencial.
              </p>
              <p>
                3. <strong>Segurança:</strong> Senhas são armazenadas com hash criptográfico no servidor (scrypt) e a chave da API permanece protegida no backend.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
