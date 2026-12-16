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
  BookOpen,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  CreditCard,
  Film,
  Globe,
  ImagePlus,
  Layers,
  Link2,
  Lock,
  Mic,
  MicOff,
  Palette,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { AI_ENGINES_BANK, AiEngineProfile } from '../data/aiEnginesCatalog';
import {
  MANAGEMENT_SECTORS,
  searchManagementOptions,
  TOTAL_BASIC_MANAGEMENT_OPTIONS,
  TOTAL_MANAGEMENT_OPTIONS,
} from '../data/managementCatalog';
import {
  MEDIA_EDITOR_CATEGORIES,
  MediaEditorOptionItem,
  searchMediaEditorOptions,
  TOTAL_BASIC_MEDIA_EDITOR_OPTIONS,
  TOTAL_MEDIA_EDITOR_OPTIONS,
} from '../data/mediaEditorCatalog';
import {
  PSYCHOLOGY_CATEGORIES,
  PsychologyOptionItem,
  searchPsychologyOptions,
  TOTAL_PSYCHOLOGY_OPTIONS,
} from '../data/psychologyCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { readAdvancedUnlockToken, safeParseJson } from '../lib/safeJson';
import {
  AuthUser,
  BillingStatusInfo,
  ChatMessageItem,
  ConversationItem,
  GeneratedLinkInfo,
  PhotoEditSpec,
  SiteTemplateType,
  VectorArtSpec,
  VideoEditSpec,
} from '../types/app';
import { AdvancedPasswordModal } from './AdvancedPasswordModal';
import { GeneratedLinkCard, PhotoEditCard, VectorArtCard, VideoEditCard } from './ChatMediaCard';
import { BrainProcessingStage, NeuralBrainCanvas } from './NeuralBrainCanvas';
import { PaymentUnlockModal } from './PaymentUnlockModal';

interface BlubeckChatProps {
  user: AuthUser;
  onSendToSiteBuilder?: (draft: { prompt: string; templateType?: SiteTemplateType; subdomain?: string }) => void;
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

interface PendingAttachment {
  kind: 'image' | 'video';
  name: string;
  mimeType: string;
  data: string;
  dataUrl: string;
}

interface RichMessageMeta {
  attachmentPreview?: ChatMessageItem['attachmentPreview'];
  artSpec?: VectorArtSpec;
  photoEdit?: { sourceDataUrl: string; spec: PhotoEditSpec };
  videoEdit?: { sourceDataUrl: string; spec: VideoEditSpec };
  generatedLink?: GeneratedLinkInfo;
}

const STARTER_PROMPTS = [
  'Psicologia Negra: acolhimento clínico diante dos impactos do racismo estrutural',
  'Crie uma arte visual moderna para página de atendimento terapêutico',
  'Gere um texto completo e um link em nova aba para cadastro de clientes',
  'TCC Avançada: protocolo de reestruturação cognitiva para ansiedade e perfeccionismo',
];

const CHAT_LINK_KIND_OPTIONS: Array<{ value: LinkKind; label: string }> = [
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

function renderSafeMessageContent(content: string) {
  const segments = content.split(/(```[\s\S]*?```)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
      return (
        <pre
          key={idx}
          className="my-2 p-3 rounded-lg bg-[#05070B] border border-slate-800 text-xs font-mono text-cyan-200 overflow-x-auto whitespace-pre-wrap"
        >
          <code>{inner}</code>
        </pre>
      );
    }
    return (
      <span key={idx} className="whitespace-pre-wrap">
        {seg}
      </span>
    );
  });
}

export const BlubeckChat: React.FC<BlubeckChatProps> = ({ user, onSendToSiteBuilder }) => {
  const [advancedUnlockToken, setAdvancedUnlockToken] = useState<string>(() =>
    readAdvancedUnlockToken(user.uid)
  );
  const [firestoreAdvancedUnlocked, setFirestoreAdvancedUnlocked] = useState(false);
  const [advancedModalOpen, setAdvancedModalOpen] = useState(false);
  const [advancedLockReason, setAdvancedLockReason] = useState('');

  const [modeTier, setModeTier] = useState<'basic' | 'advanced'>(() =>
    user.role === 'admin' || Boolean(readAdvancedUnlockToken(user.uid)) ? 'advanced' : 'basic'
  );
  const [sidebarTab, setSidebarTab] = useState<
    'engines' | 'management' | 'media_editor' | 'psychology' | 'recommender' | 'history'
  >('management');
  const [selectedEngine, setSelectedEngine] = useState<AiEngineProfile>(AI_ENGINES_BANK[0]);
  const [engineSearch, setEngineSearch] = useState('');

  // Chat state
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [richMetaBySignature, setRichMetaBySignature] = useState<Record<string, RichMessageMeta>>({});
  const [input, setInput] = useState('');
  const [model, setModel] = useState<'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'>('gemini-4-hydrogen');
  const [actionMode, setActionMode] = useState<ActionMode>('chat');
  const [linkKind, setLinkKind] = useState<LinkKind>('management_panel');
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [pendingPresetOption, setPendingPresetOption] = useState<MediaEditorOptionItem | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Billing & 3-Link Quota State
  const [billingStatus, setBillingStatus] = useState<BillingStatusInfo | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentReason, setPaymentReason] = useState('');

  // 10,000 Management Catalog State (Basic 30% = 3k, Advanced 100% = 10k)
  const [mgmtSearch, setMgmtSearch] = useState('');
  const [mgmtSector, setMgmtSector] = useState('Todos');
  const [mgmtPage, setMgmtPage] = useState(0);
  const [showBoxMgmtBar, setShowBoxMgmtBar] = useState(true);

  // 2,400+ Photo & Video Editor Catalog State (Basic 50% = 1.2k, Advanced 100% = 2.4k)
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaKindFilter, setMediaKindFilter] = useState<'all' | 'photo' | 'video'>('all');
  const [mediaCategory, setMediaCategory] = useState('Todos');
  const [mediaPage, setMediaPage] = useState(0);

  // 10,500+ Psychology Options catalog state
  const [psySearch, setPsySearch] = useState('');
  const [psyTrack, setPsyTrack] = useState<string>('Todas');
  const [psyCategory, setPsyCategory] = useState<string>('Todas');
  const [psyPage, setPsyPage] = useState(0);

  // AI Smart Client Recommender state
  const [clientNeed, setClientNeed] = useState('');
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState('');
  const [recResult, setRecResult] = useState<{
    summary?: string;
    recommendedOptions?: Array<{ title: string; track: string; prompt: string }>;
    recommendedSitePrompt?: string;
  } | null>(null);

  // Microphone audio transcription state
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const isFirestoreBacked = user.provider === 'google';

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
    void loadBilling();
  }, [loadBilling]);

  useEffect(() => {
    if (!billingStatus?.tastingActive) return;
    const id = setInterval(() => {
      void loadBilling();
    }, 60_000);
    return () => clearInterval(id);
  }, [billingStatus?.tastingActive, loadBilling]);

  const formatTastingRemaining = (seconds?: number) => {
    const total = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    return `${h}h ${String(m).padStart(2, '0')}m`;
  };

  useEffect(() => {
    if (!isFirestoreBacked) return;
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
  }, [isFirestoreBacked, loadBilling, user.uid]);

  const canUseAdvanced =
    user.role === 'admin' ||
    Boolean(billingStatus?.advancedUnlocked) ||
    Boolean(advancedUnlockToken) ||
    firestoreAdvancedUnlocked;

  const filteredEngines = useMemo(() => {
    const q = engineSearch.trim().toLowerCase();
    if (!q) return AI_ENGINES_BANK;
    return AI_ENGINES_BANK.filter(
      (eng) =>
        eng.name.toLowerCase().includes(q) ||
        eng.domain.toLowerCase().includes(q) ||
        eng.description.toLowerCase().includes(q)
    );
  }, [engineSearch]);

  const mgmtCatalogPage = useMemo(
    () => searchManagementOptions(mgmtSearch, mgmtSector, modeTier, mgmtPage, 30),
    [mgmtSearch, mgmtSector, modeTier, mgmtPage]
  );
  const mgmtTotalPages = Math.max(1, Math.ceil(mgmtCatalogPage.totalMatches / 30));

  const mediaCatalogPage = useMemo(
    () =>
      searchMediaEditorOptions(
        mediaSearch,
        mediaKindFilter,
        mediaCategory,
        modeTier,
        mediaPage,
        30
      ),
    [mediaSearch, mediaKindFilter, mediaCategory, modeTier, mediaPage]
  );
  const mediaTotalPages = Math.max(1, Math.ceil(mediaCatalogPage.totalMatches / 30));

  const psyCatalogPage = useMemo(
    () => searchPsychologyOptions(psySearch, psyTrack, psyCategory, psyPage, 36),
    [psySearch, psyTrack, psyCategory, psyPage]
  );
  const psyTotalPages = Math.max(1, Math.ceil(psyCatalogPage.totalMatches / 36));

  useEffect(() => {
    if (!isFirestoreBacked) return;
    const convQuery = query(
      collection(db, 'conversations'),
      where('ownerId', '==', user.uid)
    );
    const unsub = onSnapshot(
      convQuery,
      (snap) => {
        const list: ConversationItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || 'Nova Pesquisa'),
              model: String(data.model || 'gemini-4-hydrogen'),
              updatedAt: data.updatedAt?.toDate
                ? data.updatedAt.toDate().toISOString()
                : new Date().toISOString(),
            };
          })
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setConversations(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'conversations');
      }
    );
    return () => unsub();
  }, [isFirestoreBacked, user.uid]);

  useEffect(() => {
    if (!isFirestoreBacked || !activeConvId) return;
    const msgQuery = query(
      collection(db, 'conversations', activeConvId, 'messages'),
      where('ownerId', '==', user.uid)
    );
    const unsub = onSnapshot(
      msgQuery,
      (snap) => {
        const list: ChatMessageItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              role: (data.role === 'assistant' ? 'assistant' : 'user') as 'assistant' | 'user',
              content: String(data.content || ''),
              model: String(data.model || 'gemini-4-hydrogen'),
              createdAt: data.createdAt?.toDate
                ? data.createdAt.toDate().toISOString()
                : new Date().toISOString(),
            };
          })
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        setMessages(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `conversations/${activeConvId}/messages`);
      }
    );
    return () => unsub();
  }, [isFirestoreBacked, activeConvId, user.uid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const startNewConversation = () => {
    setActiveConvId(null);
    setMessages([]);
    setAttachment(null);
    setError('');
  };

  const applyMediaPresetDirectly = (
    opt: MediaEditorOptionItem,
    mediaAtt: PendingAttachment
  ) => {
    const userContent = `Aplicar preset: ${opt.title}`;
    const assistantContent = `Preset "${opt.title}" aplicado no ${
      opt.mediaType === 'photo' ? 'Editor de Foto HD' : 'Editor de Vídeo Studio'
    }. Você pode ajustar os controles ou baixar o arquivo editado abaixo.`;

    const photoEditPayload =
      opt.mediaType === 'photo' && mediaAtt.kind === 'image' && opt.photoPreset
        ? { sourceDataUrl: mediaAtt.dataUrl, spec: opt.photoPreset }
        : undefined;
    const videoEditPayload =
      opt.mediaType === 'video' && mediaAtt.kind === 'video' && opt.videoPreset
        ? { sourceDataUrl: mediaAtt.dataUrl, spec: opt.videoPreset }
        : undefined;

    const uSig = `user:${userContent.slice(0, 120)}`;
    const aSig = `assistant:${assistantContent.slice(0, 120)}`;
    setRichMetaBySignature((prev) => ({
      ...prev,
      [uSig]: {
        attachmentPreview: {
          kind: mediaAtt.kind,
          name: mediaAtt.name,
          dataUrl: mediaAtt.dataUrl,
        },
      },
      [aSig]: {
        photoEdit: photoEditPayload,
        videoEdit: videoEditPayload,
      },
    }));

    const nowIso = new Date().toISOString();
    setMessages((prev) => [
      ...prev,
      {
        id: `local_u_${Date.now()}`,
        role: 'user',
        content: userContent,
        model,
        createdAt: nowIso,
        attachmentPreview: {
          kind: mediaAtt.kind,
          name: mediaAtt.name,
          dataUrl: mediaAtt.dataUrl,
        },
      },
      {
        id: `local_a_${Date.now() + 1}`,
        role: 'assistant',
        content: assistantContent,
        model: 'blubeck-studio',
        createdAt: nowIso,
        photoEdit: photoEditPayload,
        videoEdit: videoEditPayload,
      },
    ]);
    setAttachment(null);
    setPendingPresetOption(null);
  };

  const handleTriggerMediaPreset = (opt: MediaEditorOptionItem) => {
    const neededKind = opt.mediaType === 'photo' ? 'image' : 'video';
    if (attachment && attachment.kind === neededKind) {
      applyMediaPresetDirectly(opt, attachment);
      return;
    }
    setPendingPresetOption(opt);
    setActionMode(opt.mediaType === 'photo' ? 'photo_edit' : 'video_edit');
    fileInputRef.current?.click();
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      setPendingPresetOption(null);
      return;
    }
    setError('');

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      setError('Selecione um arquivo de foto (JPG, PNG, WEBP) ou vídeo (MP4, WEBM, MOV).');
      setPendingPresetOption(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('O arquivo anexado deve ter no máximo 10 MB.');
      setPendingPresetOption(null);
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      if (!base64Data) {
        setError('Não foi possível ler o arquivo selecionado.');
        setPendingPresetOption(null);
        return;
      }
      const nextAttachment: PendingAttachment = {
        kind: isImage ? 'image' : 'video',
        name: file.name,
        mimeType: file.type,
        data: base64Data,
        dataUrl,
      };
      if (
        pendingPresetOption &&
        ((pendingPresetOption.mediaType === 'photo' && isImage) ||
          (pendingPresetOption.mediaType === 'video' && isVideo))
      ) {
        applyMediaPresetDirectly(pendingPresetOption, nextAttachment);
      } else {
        setPendingPresetOption(null);
        setAttachment(nextAttachment);
      }
    };
    reader.readAsDataURL(file);
  };

  const findLatestAttachmentInHistory = (
    preferredKind?: 'image' | 'video'
  ): PendingAttachment | null => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      const sig = `${m.role}:${m.content.slice(0, 120)}`;
      const preview = m.attachmentPreview ?? richMetaBySignature[sig]?.attachmentPreview;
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

  const handleSendMessage = async (
    promptOverride?: string,
    modeOverride?: ActionMode,
    linkKindOverride?: LinkKind
  ) => {
    const modeToUse = modeOverride ?? actionMode;
    const effectiveLinkKind = linkKindOverride ?? linkKind;
    const rawText = (promptOverride ?? input).trim();
    const editIntentInChat =
      modeToUse === 'chat' &&
      /(texto|escrev|desenh|por cima|em cima|sobre|legenda|t[íi]tulo|marca d.?[áa]gua|edit|efeito|filtro|corte|cortar|velocidade|slow|reels|9:16|16:9|1:1|gerar.*(imagem|foto|v[íi]deo|arquivo)|baixar|download|novo arquivo|moldura)/i.test(
        rawText
      );

    let effectiveAttachment = attachment;
    if (!effectiveAttachment) {
      if (modeToUse === 'photo_edit') {
        effectiveAttachment = findLatestAttachmentInHistory('image');
      } else if (modeToUse === 'video_edit') {
        effectiveAttachment = findLatestAttachmentInHistory('video');
      } else if (editIntentInChat) {
        effectiveAttachment = findLatestAttachmentInHistory();
      }
    }

    const textToSend =
      rawText ||
      (effectiveAttachment
        ? modeToUse === 'photo_edit'
          ? 'Aplique ajustes visuais equilibrados nesta foto.'
          : modeToUse === 'video_edit'
            ? 'Edite este vídeo com color grading equilibrado, cortes e ritmo dinâmico.'
            : effectiveAttachment.kind === 'image'
              ? 'Analise esta foto em detalhes.'
              : 'Analise este vídeo em detalhes.'
        : '');

    if (!textToSend || sending) return;
    if (modeToUse === 'photo_edit' && (!effectiveAttachment || effectiveAttachment.kind !== 'image')) {
      setError('Para usar "Editar Foto", anexe uma foto clicando no ícone de foto.');
      return;
    }
    if (modeToUse === 'video_edit' && (!effectiveAttachment || effectiveAttachment.kind !== 'video')) {
      setError('Para usar "Editar Vídeo", anexe um vídeo clicando no ícone de foto/vídeo.');
      return;
    }

    setError('');
    setSending(true);
    if (!promptOverride) setInput('');
    const currentAttachment = effectiveAttachment;
    const hadNewAttachment = Boolean(attachment);
    if (attachment) setAttachment(null);

    const userContent = textToSend.slice(0, 16000);
    const userAttachmentPreview: ChatMessageItem['attachmentPreview'] =
      hadNewAttachment && currentAttachment
        ? {
            kind: currentAttachment.kind,
            name: currentAttachment.name,
            dataUrl: currentAttachment.dataUrl,
          }
        : undefined;

    if (userAttachmentPreview) {
      const sig = `user:${userContent.slice(0, 120)}`;
      setRichMetaBySignature((prev) => ({
        ...prev,
        [sig]: { attachmentPreview: userAttachmentPreview },
      }));
    }

    const userMsg: ChatMessageItem = {
      id: `local_${Date.now()}`,
      role: 'user',
      content: userContent,
      model,
      createdAt: new Date().toISOString(),
      attachmentPreview: userAttachmentPreview,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);

    let convId = activeConvId;

    try {
      if (isFirestoreBacked) {
        if (!convId) {
          const newConvRef = doc(collection(db, 'conversations'));
          convId = newConvRef.id;
          try {
            await setDoc(newConvRef, {
              ownerId: user.uid,
              title: textToSend.slice(0, 80) || 'Nova Pesquisa',
              model,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setActiveConvId(convId);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}`);
          }
        } else {
          try {
            await updateDoc(doc(db, 'conversations', convId), {
              model,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `conversations/${convId}`);
          }
        }

        try {
          await addDoc(collection(db, 'conversations', convId, 'messages'), {
            ownerId: user.uid,
            role: 'user',
            content: userMsg.content,
            model,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}/messages`);
        }
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
          ...(advancedUnlockToken ? { 'X-Blubeck-Advanced-Token': advancedUnlockToken } : {}),
        },
        body: JSON.stringify({
          model,
          actionMode: modeToUse,
          linkKind: effectiveLinkKind,
          modeTier,
          systemFocus: modeTier === 'advanced' ? selectedEngine.systemFocus : undefined,
          attachment: currentAttachment
            ? { mimeType: currentAttachment.mimeType, data: currentAttachment.data }
            : undefined,
          messages: nextHistory.slice(-20).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await safeParseJson<{
        text?: string;
        model?: string;
        artSpec?: VectorArtSpec;
        photoEditSpec?: PhotoEditSpec;
        videoEditSpec?: VideoEditSpec;
        generatedLink?: GeneratedLinkInfo;
        billing?: BillingStatusInfo;
        paymentRequired?: boolean;
        advancedLocked?: boolean;
      }>(res);
      if (res.status === 403 && data.advancedLocked) {
        setModeTier('basic');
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
            'Você atingiu o limite de 10 pesquisas gratuitas. Compre o acesso (R$ 100,00/mês via PIX CPF 330.048.558.44 · Raimundo Netto) e entre em contato com o Administrador para liberar via Painel do Administrador.'
        );
        setPaymentModalOpen(true);
        void loadBilling();
        return;
      }
      if (!res.ok) {
        setError(data.error || 'Erro ao obter resposta da inteligência Blubeck.');
        return;
      }

      if (data.billing) {
        setBillingStatus(data.billing);
      } else if (data.generatedLink) {
        void loadBilling();
      }

      const assistantText = (data.text || '').trim().slice(0, 16000) || 'Sem resposta retornada pelo modelo.';
      const photoEditPayload =
        data.photoEditSpec && currentAttachment?.kind === 'image'
          ? { sourceDataUrl: currentAttachment.dataUrl, spec: data.photoEditSpec }
          : undefined;
      const videoEditPayload =
        data.videoEditSpec && currentAttachment?.kind === 'video'
          ? { sourceDataUrl: currentAttachment.dataUrl, spec: data.videoEditSpec }
          : undefined;

      if (data.artSpec || photoEditPayload || videoEditPayload || data.generatedLink) {
        const sig = `assistant:${assistantText.slice(0, 120)}`;
        setRichMetaBySignature((prev) => ({
          ...prev,
          [sig]: {
            artSpec: data.artSpec,
            photoEdit: photoEditPayload,
            videoEdit: videoEditPayload,
            generatedLink: data.generatedLink,
          },
        }));
      }

      const assistantMsg: ChatMessageItem = {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: assistantText,
        model: data.model || model,
        createdAt: new Date().toISOString(),
        artSpec: data.artSpec,
        photoEdit: photoEditPayload,
        videoEdit: videoEditPayload,
        generatedLink: data.generatedLink,
      };

      if (isFirestoreBacked && convId) {
        try {
          await addDoc(collection(db, 'conversations', convId, 'messages'), {
            ownerId: user.uid,
            role: 'assistant',
            content: assistantMsg.content,
            model: assistantMsg.model,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}/messages`);
        }
      } else {
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha de comunicação com o servidor.');
    } finally {
      setSending(false);
    }
  };

  const handleRecommendForClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientNeed.trim() || recLoading) return;
    setRecLoading(true);
    setRecError('');
    try {
      const res = await fetch('/api/psychology/recommend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ clientNeed: clientNeed.trim() }),
      });
      const data = await safeParseJson<{
        summary?: string;
        recommendedOptions?: Array<{ title: string; track: string; prompt: string }>;
        recommendedSitePrompt?: string;
        billing?: BillingStatusInfo;
        paymentRequired?: boolean;
      }>(res);
      if (res.status === 402 || data.paymentRequired) {
        setPaymentReason(
          data.error ||
            'Você atingiu a cota gratuita de 10 pesquisas. Compre o acesso e entre em contato com o Administrador para liberar no Painel.'
        );
        setPaymentModalOpen(true);
        void loadBilling();
        return;
      }
      if (!res.ok) {
        setRecError(data.error || 'Não foi possível gerar recomendações.');
        return;
      }
      if (data.billing) {
        setBillingStatus(data.billing);
      }
      setRecResult(data);
    } catch {
      setRecError('Erro de conexão ao consultar recomendador IA.');
    } finally {
      setRecLoading(false);
    }
  };

  const toggleRecording = async () => {
    setError('');
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 100) return;

        setTranscribing(true);
        try {
          const reader = new FileReader();
          const base64: string = await new Promise((resolve, reject) => {
            reader.onloadend = () => {
              const result = String(reader.result || '');
              const idx = result.indexOf(',');
              resolve(idx >= 0 ? result.slice(idx + 1) : result);
            };
            reader.onerror = () => reject(new Error('Falha ao ler áudio gravado.'));
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${user.token}`,
            },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType,
            }),
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok) {
            setError(data.error || 'Erro ao transcrever áudio.');
            return;
          }
          const transcript = data.text ?? '';
          if (transcript) {
            setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Falha na transcrição de voz.');
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Permissão de microfone negada ou indisponível neste navegador.');
    }
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const selectPsychologyOption = (opt: PsychologyOptionItem) => {
    void handleSendMessage(opt.prompt, 'chat');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-120px)] min-h-[640px]">
      {/* Left Panel (Basic = Management 50% + Psychology + Sessions | Advanced = AI Bank + Management 100% + Psychology + Recommender + Sessions) */}
      <aside className="lg:col-span-5 bg-[#0E131D] border border-slate-800/90 rounded-xl p-4 flex flex-col gap-3.5 overflow-hidden">
        <div className="flex items-center gap-1.5 overflow-x-auto p-1.5 bg-[#07090E] border border-slate-800 rounded-lg shrink-0 blubeck-scroll-bar">
          {modeTier === 'advanced' && (
            <button
              type="button"
              onClick={() => setSidebarTab('engines')}
              className={`px-2.5 py-2 text-[11px] font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                sidebarTab === 'engines'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span>Banco IAs</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarTab('management')}
            className={`px-2.5 py-2 text-[11px] font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
              sidebarTab === 'management'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>{modeTier === 'basic' ? 'Gestão 30% (3k)' : 'Gestão 100% (10k)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab('media_editor')}
            className={`px-2.5 py-2 text-[11px] font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
              sidebarTab === 'media_editor'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span>Editor Foto/Vídeo</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab('psychology')}
            className={`px-2.5 py-2 text-[11px] font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
              sidebarTab === 'psychology'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>10 Mil Terapias</span>
          </button>
          {modeTier === 'advanced' && (
            <button
              type="button"
              onClick={() => setSidebarTab('recommender')}
              className={`px-2.5 py-2 text-[11px] font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                sidebarTab === 'recommender'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Guia IA</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarTab('history')}
            className={`px-2.5 py-2 text-[11px] font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
              sidebarTab === 'history'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Sessões</span>
          </button>
        </div>

        {/* Tab: 24,000+ Management Catalog (50% in Basic Mode, 100% in Advanced Mode) */}
        {sidebarTab === 'management' && (
          <div className="flex-1 flex flex-col gap-2.5 overflow-hidden">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span className="text-cyan-400 font-semibold">
                {modeTier === 'basic'
                  ? `Área Básica · ${TOTAL_BASIC_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')} (30%)`
                  : `Avançado · ${TOTAL_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')} (100%)`}
              </span>
              <span>
                Pág. {mgmtPage + 1}/{mgmtTotalPages}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mgmtSearch}
                onChange={(e) => {
                  setMgmtSearch(e.target.value);
                  setMgmtPage(0);
                }}
                placeholder="Buscar clínica, loja, supermercado, farmácia..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <select
              value={mgmtSector}
              onChange={(e) => {
                setMgmtSector(e.target.value);
                setMgmtPage(0);
              }}
              className="w-full px-3 py-1.5 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="Todos">
                Todos os setores ({mgmtCatalogPage.tierTotal.toLocaleString('pt-BR')} opções)
              </option>
              {MANAGEMENT_SECTORS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {mgmtCatalogPage.items.map((opt) => (
                <div
                  key={opt.id}
                  className="p-3 rounded-lg bg-[#07090E] border border-slate-800 hover:border-cyan-500/40 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-cyan-400">{opt.code}</span>
                    <span className="text-slate-400 truncate">{opt.suggestedSubdomain}.blubeck.app</span>
                  </div>
                  <div className="text-xs font-medium text-slate-100 leading-snug">{opt.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{opt.operationMode}</div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {onSendToSiteBuilder && (
                      <button
                        type="button"
                        onClick={() =>
                          onSendToSiteBuilder({
                            prompt: opt.prompt,
                            templateType: 'management_panel',
                            subdomain: opt.suggestedSubdomain,
                          })
                        }
                        className="px-2 py-1 text-[10px] rounded bg-slate-800 text-slate-200 hover:text-white"
                      >
                        Construtor
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSendMessage(opt.prompt, 'generate_link', 'management_panel')}
                      className="px-2.5 py-1 text-[10px] font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                    >
                      Gerar Painel + Link
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800 shrink-0">
              <button
                type="button"
                disabled={mgmtPage === 0}
                onClick={() => setMgmtPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-800 text-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
              <span className="text-[11px] font-mono text-slate-500">
                {mgmtCatalogPage.totalMatches.toLocaleString('pt-BR')} itens
              </span>
              <button
                type="button"
                disabled={mgmtPage + 1 >= mgmtTotalPages}
                onClick={() => setMgmtPage((p) => Math.min(mgmtTotalPages - 1, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-800 text-slate-200 disabled:opacity-40"
              >
                <span>Próxima</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Tab: 2,400+ Photo & Video Editor Database (50% Basic, 100% Advanced) */}
        {sidebarTab === 'media_editor' && (
          <div className="flex-1 flex flex-col gap-2.5 overflow-hidden">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span className="text-cyan-400 font-semibold">
                {modeTier === 'basic'
                  ? `Editor Foto & Vídeo · ${TOTAL_BASIC_MEDIA_EDITOR_OPTIONS.toLocaleString('pt-BR')} (50%)`
                  : `Banco Editor · ${TOTAL_MEDIA_EDITOR_OPTIONS.toLocaleString('pt-BR')} opções`}
              </span>
              <span>
                Pág. {mediaPage + 1}/{mediaTotalPages}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'photo', label: 'Editor Foto' },
                  { id: 'video', label: 'Editor Vídeo' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMediaKindFilter(item.id);
                    setMediaPage(0);
                  }}
                  className={`px-2 py-1.5 text-[11px] rounded-md border transition-colors ${
                    mediaKindFilter === item.id
                      ? 'bg-slate-800 border-cyan-500/60 text-cyan-300 font-medium'
                      : 'bg-[#07090E] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mediaSearch}
                onChange={(e) => {
                  setMediaSearch(e.target.value);
                  setMediaPage(0);
                }}
                placeholder="Buscar filtro, pele, reels 9:16, slow-mo, loja..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <select
              value={mediaCategory}
              onChange={(e) => {
                setMediaCategory(e.target.value);
                setMediaPage(0);
              }}
              className="w-full px-3 py-1.5 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="Todos">
                Todas as categorias ({mediaCatalogPage.tierTotal.toLocaleString('pt-BR')} opções)
              </option>
              {MEDIA_EDITOR_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {mediaCatalogPage.items.map((opt) => (
                <div
                  key={opt.id}
                  className="p-3 rounded-lg bg-[#07090E] border border-slate-800 hover:border-cyan-500/40 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-cyan-400">{opt.code}</span>
                    <span
                      className={`font-semibold ${
                        opt.mediaType === 'photo' ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {opt.mediaType === 'photo' ? 'FOTO HD' : 'VÍDEO STUDIO'}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-100 leading-snug">{opt.title}</div>
                  <div className="text-[11px] text-slate-400 leading-snug">{opt.summary}</div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() =>
                        void handleSendMessage(
                          opt.prompt,
                          attachment &&
                            ((opt.mediaType === 'photo' && attachment.kind === 'image') ||
                              (opt.mediaType === 'video' && attachment.kind === 'video'))
                            ? opt.mediaType === 'photo'
                              ? 'photo_edit'
                              : 'video_edit'
                            : 'chat'
                        )
                      }
                      className="px-2 py-1 text-[10px] rounded bg-slate-800 text-slate-200 hover:text-white disabled:opacity-50"
                    >
                      Pedir IA
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTriggerMediaPreset(opt)}
                      className="px-2.5 py-1 text-[10px] font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                    >
                      {attachment &&
                      ((opt.mediaType === 'photo' && attachment.kind === 'image') ||
                        (opt.mediaType === 'video' && attachment.kind === 'video'))
                        ? 'Aplicar Agora'
                        : opt.mediaType === 'photo'
                          ? 'Escolher Foto'
                          : 'Escolher Vídeo'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800 shrink-0">
              <button
                type="button"
                disabled={mediaPage === 0}
                onClick={() => setMediaPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-800 text-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
              <span className="text-[11px] font-mono text-slate-500">
                {mediaCatalogPage.totalMatches.toLocaleString('pt-BR')} itens
              </span>
              <button
                type="button"
                disabled={mediaPage + 1 >= mediaTotalPages}
                onClick={() => setMediaPage((p) => Math.min(mediaTotalPages - 1, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-800 text-slate-200 disabled:opacity-40"
              >
                <span>Próxima</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

          {/* Tab 1: Bank of Multiple Advanced AI Specialists */}
          {sidebarTab === 'engines' && (
            <div className="flex-1 flex flex-col gap-2.5 overflow-hidden">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>Banco de Inteligências Avançadas</span>
                <span className="text-cyan-400">{filteredEngines.length} módulos</span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={engineSearch}
                  onChange={(e) => setEngineSearch(e.target.value)}
                  placeholder="Buscar IA de código, arte, marketing, finanças..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {filteredEngines.map((eng) => {
                  const isActive = selectedEngine.id === eng.id;
                  return (
                    <div
                      key={eng.id}
                      onClick={() => {
                        setSelectedEngine(eng);
                        setModel(eng.baseModel);
                      }}
                      className={`cursor-pointer p-3 rounded-lg border transition-colors space-y-1.5 ${
                        isActive
                          ? 'bg-cyan-500/10 border-cyan-500/60'
                          : 'bg-[#07090E] hover:bg-slate-800/70 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{eng.name}</span>
                        <span className="text-[10px] font-mono text-cyan-400 shrink-0">{eng.domain}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{eng.description}</p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] font-mono text-slate-500">
                          {eng.baseModel === 'gemini-4-hydrogen' ? 'Gemini 4 Hydrogen' : 'Gemini 3.1 Flash'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEngine(eng);
                            setModel(eng.baseModel);
                            void handleSendMessage(eng.samplePrompt, 'chat');
                          }}
                          className="px-2 py-1 text-[10px] font-semibold rounded bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-200 transition-colors"
                        >
                          Testar Exemplo
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 2: 10,500+ Psychology & Therapy Options */}
          {sidebarTab === 'psychology' && (
            <div className="flex-1 flex flex-col gap-2.5 overflow-hidden">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>{psyCatalogPage.totalMatches.toLocaleString('pt-BR')} opções psicológicas</span>
                <span>
                  Pág. {psyPage + 1}/{psyTotalPages}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                {(['Todas', 'Psicologia Negra', 'Terapias Clínicas', 'Psicologia Avançada'] as const).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setPsyTrack(t);
                        setPsyPage(0);
                      }}
                      className={`px-2 py-1.5 text-[11px] rounded-md border transition-colors truncate ${
                        psyTrack === t
                          ? 'bg-slate-800 border-cyan-500/60 text-cyan-300 font-medium'
                          : 'bg-[#07090E] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {t === 'Todas' ? 'Todas (10.5k)' : t}
                    </button>
                  )
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={psySearch}
                  onChange={(e) => {
                    setPsySearch(e.target.value);
                    setPsyPage(0);
                  }}
                  placeholder="Pesquisar psicologia negra, TCC, trauma, neuro..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <select
                value={psyCategory}
                onChange={(e) => {
                  setPsyCategory(e.target.value);
                  setPsyPage(0);
                }}
                className="w-full px-3 py-1.5 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="Todas">
                  Todas as especialidades ({TOTAL_PSYCHOLOGY_OPTIONS.toLocaleString('pt-BR')})
                </option>
                {PSYCHOLOGY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {psyCatalogPage.items.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={sending}
                    onClick={() => selectPsychologyOption(opt)}
                    className="w-full text-left p-3 rounded-lg bg-[#07090E] hover:bg-slate-800/80 border border-slate-800 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-cyan-400">{opt.code}</span>
                      <span className="text-slate-400 truncate">{opt.track}</span>
                    </div>
                    <div className="text-xs font-medium text-slate-100 leading-snug">{opt.title}</div>
                    <div className="text-[11px] text-slate-500 truncate">{opt.category}</div>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800 shrink-0">
                <button
                  type="button"
                  disabled={psyPage === 0}
                  onClick={() => setPsyPage((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-800 text-slate-200 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  disabled={psyPage + 1 >= psyTotalPages}
                  onClick={() => setPsyPage((p) => Math.min(psyTotalPages - 1, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-800 text-slate-200 disabled:opacity-40"
                >
                  <span>Próxima</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Tab 3: AI Client Recommender */}
          {sidebarTab === 'recommender' && (
            <div className="flex-1 flex flex-col gap-3 overflow-y-auto pr-1">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  Orientação Inteligente para o Cliente
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Descreva a demanda do cliente para receber recomendações de pesquisa e estrutura de site personalizada.
                </p>
              </div>

              <form onSubmit={handleRecommendForClient} className="space-y-2.5">
                <textarea
                  rows={3}
                  value={clientNeed}
                  onChange={(e) => setClientNeed(e.target.value)}
                  placeholder="Ex.: Cliente buscando fortalecimento identitário, manejo de ansiedade profissional e página de agendamento..."
                  className="w-full px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={recLoading || !clientNeed.trim()}
                  className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  {recLoading ? 'Analisando...' : 'Sugerir Melhores Opções'}
                </button>
              </form>

              {recError && (
                <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
                  {recError}
                </div>
              )}

              {recResult && (
                <div className="space-y-3">
                  {recResult.summary && (
                    <div className="p-3 rounded-lg bg-[#07090E] border border-slate-800 text-xs text-slate-200 leading-relaxed">
                      {recResult.summary}
                    </div>
                  )}

                  {Array.isArray(recResult.recommendedOptions) &&
                    recResult.recommendedOptions.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void handleSendMessage(opt.prompt, 'chat')}
                        className="w-full text-left p-3 rounded-lg bg-[#07090E] hover:bg-slate-800/80 border border-slate-800 space-y-1 transition-colors"
                      >
                        <div className="text-[11px] font-mono text-cyan-400">{opt.track}</div>
                        <div className="text-xs font-medium text-white">{opt.title}</div>
                        <div className="text-[11px] text-slate-400">Clique para pesquisar no chat</div>
                      </button>
                    ))}

                  {recResult.recommendedSitePrompt && onSendToSiteBuilder && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendToSiteBuilder({
                          prompt: recResult.recommendedSitePrompt!,
                          templateType: 'clinic_form',
                        })
                      }
                      className="w-full py-2.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Gerar Site com Link para este Cliente</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Sessions & Model */}
          {sidebarTab === 'history' && (
            <div className="flex-1 flex flex-col gap-3 overflow-hidden">
              <button
                type="button"
                onClick={startNewConversation}
                className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Pesquisa</span>
              </button>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-400">Motor de IA</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value as 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite')}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <option value="gemini-4-hydrogen">Blubeck Pro (gemini-4-hydrogen)</option>
                  <option value="gemini-3.1-flash-lite">Blubeck Rápido (gemini-3.1-flash-lite)</option>
                </select>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {!isFirestoreBacked && (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Conversa ativa na sessão atual. Entre com Google para salvar histórico no Firestore.
                  </p>
                )}
                {isFirestoreBacked && conversations.length === 0 && (
                  <p className="text-xs text-slate-500">Nenhuma conversa salva ainda.</p>
                )}
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors truncate ${
                      activeConvId === conv.id
                        ? 'bg-slate-800 text-white border border-slate-700'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                    }`}
                  >
                    {conv.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Compact live brain activity */}
          <div className="h-24 shrink-0">
            <NeuralBrainCanvas activityBoost={sending || transcribing || recLoading} compact />
          </div>
        </aside>

      {/* Main Enlarged Chat Workspace */}
      <div className="lg:col-span-7 bg-[#0E131D] border border-slate-800/90 rounded-xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Blubeck IA {modeTier === 'advanced' ? `· ${selectedEngine.name}` : '· Área Básica'}
            </h2>
            <p className="text-xs text-slate-400">
              {modeTier === 'advanced'
                ? `${selectedEngine.domain} · ${TOTAL_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')} painéis (70% Avançado) & 10k psicologia`
                : `30% opções de gerenciamento (${TOTAL_BASIC_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')}) · Restante 70% liberado no Avançado`}
            </p>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1.5 blubeck-scroll-bar">
            <button
              type="button"
              onClick={() => {
                setPaymentReason('');
                setPaymentModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[#07090E] border transition-colors whitespace-nowrap shrink-0 ${
                billingStatus?.tastingActive
                  ? 'border-cyan-500/50 text-cyan-300 hover:border-cyan-400'
                  : 'border-amber-500/40 text-amber-300 hover:border-amber-400'
              }`}
            >
              {billingStatus?.unlimited ||
              billingStatus?.basicUnlocked ||
              billingStatus?.advancedUnlocked ? (
                <CreditCard className="w-3 h-3 text-emerald-400" />
              ) : billingStatus?.tastingActive ? (
                <Clock className="w-3 h-3 text-cyan-400" />
              ) : (
                <Lock className="w-3 h-3 text-amber-400" />
              )}
              <span>
                {billingStatus?.unlimited
                  ? 'Admin Ilimitado'
                  : (modeTier === 'basic' && billingStatus?.basicUnlocked) ||
                      (modeTier === 'advanced' && billingStatus?.advancedUnlocked)
                    ? 'Acesso Liberado'
                    : billingStatus?.tastingActive
                      ? `Degustação: ${formatTastingRemaining(billingStatus.tastingRemainingSeconds)} (somente preview)`
                      : billingStatus?.tastingUsed
                        ? 'Degustação encerrada · Liberar'
                        : `Pesquisas: ${billingStatus?.searchesUsed ?? 0}/${billingStatus?.freeSearchLimit ?? 10} grátis`}
              </span>
            </button>

            {modeTier === 'advanced' && (
              <select
                value={model}
                onChange={(e) => setModel(e.target.value as 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite')}
                aria-label="Motor Gemini unificado"
                className="px-2.5 py-1 text-[11px] font-mono bg-[#07090E] border border-slate-800 rounded-lg text-cyan-300 focus:outline-none focus:border-cyan-500 shrink-0"
              >
                <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
                <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash</option>
              </select>
            )}

            {modeTier === 'advanced' && onSendToSiteBuilder && (
              <button
                type="button"
                onClick={() => onSendToSiteBuilder({ prompt: '' })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-800 text-cyan-300 hover:bg-slate-700 border border-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>2M Opções · APIs · Backup</span>
              </button>
            )}

            {/* Always-visible Modo Básico | Modo Avançado toggle inside scrollable bar */}
            <div className="flex items-center p-0.5 bg-[#07090E] border border-slate-800 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => {
                  setModeTier('basic');
                  setMgmtPage(0);
                  setMediaPage(0);
                  if (sidebarTab === 'engines' || sidebarTab === 'recommender') {
                    setSidebarTab('management');
                  }
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  modeTier === 'basic'
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Modo Básico
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!canUseAdvanced) {
                    setAdvancedLockReason(
                      'No Modo Básico ficam liberados 30% (3.000 opções de gerenciamento). Os outros 70% e as ferramentas avançadas só abrem com a senha liberada pelo Administrador.'
                    );
                    setAdvancedModalOpen(true);
                    return;
                  }
                  setModeTier('advanced');
                  setMgmtPage(0);
                  setMediaPage(0);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                  modeTier === 'advanced'
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {!canUseAdvanced && <Lock className="w-3 h-3 text-amber-400" />}
                <span>Modo Avançado</span>
              </button>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={startNewConversation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-5">
              <div className="space-y-2">
                <h3 className="font-display text-xl font-semibold text-white">
                  {modeTier === 'advanced'
                    ? `${selectedEngine.name} pronta para pesquisar e criar`
                    : 'Blubeck IA no Modo Básico'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400">
                  Envie perguntas, anexe fotos ou vídeos para análise/edição, crie artes vetoriais ou gere páginas com link para abrir em nova aba.
                </p>
              </div>
              <div className="w-full flex items-stretch gap-2.5 overflow-x-auto pb-2 blubeck-scroll-bar">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSendMessage(prompt, 'chat')}
                    className="min-w-[230px] max-w-[260px] shrink-0 p-3.5 text-left text-xs text-slate-300 bg-[#07090E] hover:bg-slate-800/70 border border-slate-800 rounded-lg transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const sig = `${msg.role}:${msg.content.slice(0, 120)}`;
            const rich = richMetaBySignature[sig];
            const attachmentPreview = msg.attachmentPreview ?? rich?.attachmentPreview;
            const artSpec = msg.artSpec ?? rich?.artSpec;
            const photoEdit = msg.photoEdit ?? rich?.photoEdit;
            const videoEdit = msg.videoEdit ?? rich?.videoEdit;
            const generatedLink = msg.generatedLink ?? rich?.generatedLink;

            return (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-cyan-500/15 border border-cyan-500/30 text-slate-100'
                      : 'bg-[#07090E] border border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1.5 text-[11px] font-mono text-slate-400">
                    <span>{msg.role === 'user' ? user.displayName : `Blubeck · ${msg.model}`}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 hover:text-white transition-colors"
                    >
                      {copiedId === msg.id ? (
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

                  {attachmentPreview && (
                    <div className="mb-2.5 rounded-lg overflow-hidden border border-slate-700/70 bg-[#05070B]">
                      {attachmentPreview.kind === 'image' ? (
                        <img
                          src={attachmentPreview.dataUrl}
                          alt={attachmentPreview.name}
                          className="max-h-52 w-auto object-contain"
                        />
                      ) : (
                        <video src={attachmentPreview.dataUrl} controls className="max-h-52 w-auto" />
                      )}
                    </div>
                  )}

                  <div>{renderSafeMessageContent(msg.content)}</div>

                  {artSpec && <VectorArtCard art={artSpec} />}
                  {photoEdit && (
                    <PhotoEditCard
                      sourceDataUrl={photoEdit.sourceDataUrl}
                      spec={photoEdit.spec}
                      onUseInChat={(dataUrl, name) => {
                        const m = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
                        if (m) {
                          setAttachment({
                            kind: 'image',
                            name,
                            mimeType: m[1],
                            data: m[2],
                            dataUrl,
                          });
                          setActionMode('photo_edit');
                        }
                      }}
                    />
                  )}
                  {videoEdit && (
                    <VideoEditCard sourceDataUrl={videoEdit.sourceDataUrl} spec={videoEdit.spec} />
                  )}
                  {generatedLink && (
                    <GeneratedLinkCard
                      link={generatedLink}
                      linkDownloadBlocked={Boolean(
                        billingStatus?.linkDownloadBlocked || generatedLink.downloadBlocked
                      )}
                      onBlockedDownload={() => {
                        setPaymentReason(
                          'Você está no período de degustação de 2 horas: visualize a página no Preview do app. Para baixar, copiar ou abrir o link externo, libere o acesso via PIX e contate o Administrador.'
                        );
                        setPaymentModalOpen(true);
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}

          {(sending || transcribing || recLoading) && (
            <BrainProcessingStage
              label={
                transcribing
                  ? 'Transcrevendo áudio na rede neural...'
                  : recLoading
                    ? 'Analisando recomendações na rede neural...'
                    : 'Cérebro Blubeck processando...'
              }
              sublabel="Neurônios em movimento • Ao finalizar aparecerá na caixa e na aba"
              heightClass="h-60 sm:h-72"
            />
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="mx-5 mb-3 p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Composer Toolbar & Inputs */}
        <div className="p-4 border-t border-slate-800 bg-[#0A0F18] space-y-3">
          {/* 10,000 Management Options (Pagamento, Evento, Estoque, Banco de Dados) inside scrollable bar */}
          <div className="rounded-lg bg-[#07090E] border border-slate-800 p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="text-[11px] font-semibold text-white truncate">
                  Gerenciamento na Caixa: Pagamento, Cadastro de Evento, Estoque & Banco de Dados
                </span>
                <span className="text-[10px] font-mono text-cyan-400 whitespace-nowrap">
                  ({modeTier === 'basic'
                    ? `${TOTAL_BASIC_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')} Básico`
                    : `${TOTAL_MANAGEMENT_OPTIONS.toLocaleString('pt-BR')} Completo`}
                  )
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowBoxMgmtBar((v) => !v)}
                className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-300 hover:text-white whitespace-nowrap shrink-0"
              >
                {showBoxMgmtBar ? 'Recolher Barra' : 'Expandir 10k Opções'}
              </button>
            </div>

            {showBoxMgmtBar && (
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
                      placeholder="Buscar: pagamento, cadastro de evento, estoque, banco de dados..."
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
                    Todos ({mgmtCatalogPage.tierTotal.toLocaleString('pt-BR')})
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
                        disabled={sending}
                        onClick={() => {
                          setActionMode('generate_link');
                          setLinkKind(opt.recommendedLinkKind);
                          void handleSendMessage(opt.prompt, 'generate_link', opt.recommendedLinkKind);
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
              {CHAT_LINK_KIND_OPTIONS.map((opt) => (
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
                    {attachment.kind === 'image'
                      ? 'Foto pronta para análise, filtros ou editor na aba "Editor"'
                      : 'Vídeo pronto para cortes, filtros e editor na aba "Editor"'}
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendMessage();
            }}
            className="flex items-end gap-2.5"
          >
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
              className="p-3 rounded-lg bg-[#0E131D] border border-slate-700 text-slate-200 hover:border-cyan-500 hover:text-white transition-colors shrink-0"
            >
              <ImagePlus className="w-4 h-4 text-cyan-400" />
            </button>

            <button
              type="button"
              onClick={() => void toggleRecording()}
              disabled={transcribing}
              title={recording ? 'Parar gravação' : 'Gravar áudio para transcrever'}
              className={`p-3 rounded-lg border transition-colors shrink-0 ${
                recording
                  ? 'bg-rose-600 border-rose-500 text-white'
                  : 'bg-[#0E131D] border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
              }`}
            >
              {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendMessage();
                }
              }}
              placeholder={
                transcribing
                  ? 'Transcrevendo áudio...'
                  : recording
                    ? 'Gravando áudio... clique no microfone para finalizar'
                    : actionMode === 'art'
                      ? 'Descreva a arte que deseja gerar...'
                      : actionMode === 'photo_edit'
                        ? 'Anexe uma foto e descreva as mudanças desejadas...'
                        : actionMode === 'video_edit'
                          ? 'Anexe um vídeo e descreva os cortes, velocidade, cor ou texto desejado...'
                          : actionMode === 'generate_link'
                            ? 'Descreva o conteúdo ou página para gerar link em nova aba...'
                            : 'Pesquise qualquer assunto, peça textos completos ou anexe foto/vídeo...'
              }
              className="flex-1 resize-none px-3.5 py-2.5 text-sm bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />

            <button
              type="submit"
              disabled={sending || (!input.trim() && !attachment)}
              className="px-4 py-3 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-40 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Enviar</span>
            </button>
          </form>
        </div>
      </div>

      <PaymentUnlockModal
        isOpen={paymentModalOpen}
        user={user}
        billing={billingStatus}
        defaultTier={modeTier === 'basic' ? 'basic' : 'advanced'}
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
          setModeTier('advanced');
          setMgmtPage(0);
          setMediaPage(0);
        }}
        onOpenPaymentModal={() => {
          setPaymentReason('');
          setPaymentModalOpen(true);
        }}
      />
    </div>
  );
};
