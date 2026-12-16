import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ChevronLeft, ChevronRight, Clock, Compass, Cpu, CreditCard, Lock, Network, Phone, Search, Terminal as TerminalIcon } from 'lucide-react';
import {
  DIAGNOSTIC_CATEGORIES,
  DiagnosticModuleItem,
  searchDiagnosticModules,
  TOTAL_DIAGNOSTIC_MODULES,
} from '../data/diagnosticCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { safeParseJson } from '../lib/safeJson';
import { AuthUser, BillingStatusInfo, NumberingResult, SelfNetworkInfo } from '../types/app';
import { PaymentUnlockModal } from './PaymentUnlockModal';

interface DetectiveTerminalProps {
  user: AuthUser;
}

interface TerminalLine {
  id: string;
  tag: 'SISTEMA' | 'DADOS' | 'BLUBECK IA' | 'COMANDO' | 'AVISO';
  text: string;
  timestamp: string;
}

export const DetectiveTerminal: React.FC<DetectiveTerminalProps> = ({ user }) => {
  const [activeTool, setActiveTool] = useState<'catalog' | 'numbering' | 'self'>('numbering');

  // Phone prefix inspector
  const [phoneInput, setPhoneInput] = useState('+55 11 98765-4321');
  const [numberingResult, setNumberingResult] = useState<NumberingResult | null>(null);
  const [numberingLoading, setNumberingLoading] = useState(false);

  // Consented self-diagnostics
  const [selfConsent, setSelfConsent] = useState(false);
  const [selfNetwork, setSelfNetwork] = useState<SelfNetworkInfo | null>(null);
  const [selfCoords, setSelfCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [selfLoading, setSelfLoading] = useState(false);

  // 10,000-option diagnostic catalog
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [page, setPage] = useState(0);
  const [explainingCode, setExplainingCode] = useState<string | null>(null);

  // 10-search quota & payment unlock modal state
  const [billingStatus, setBillingStatus] = useState<BillingStatusInfo | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentReason, setPaymentReason] = useState('');

  const loadBilling = useCallback(async () => {
    try {
      const res = await fetch('/api/billing/status', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (!res.ok) return;
      const data = await safeParseJson<BillingStatusInfo>(res);
      setBillingStatus(data);
    } catch {
      // Ignore transient errors
    }
  }, [user.token]);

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

  // Terminal console
  const [cmdInput, setCmdInput] = useState('');
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 'init-1',
      tag: 'SISTEMA',
      text: `Terminal Blubeck inicializado para ${user.displayName}. ${TOTAL_DIAGNOSTIC_MODULES.toLocaleString('pt-BR')} módulos de diagnóstico ético indexados.`,
      timestamp: new Date().toLocaleTimeString('pt-BR'),
    },
    {
      id: 'init-2',
      tag: 'AVISO',
      text: 'Operação transparente e em conformidade: análises telefônicas usam apenas planos públicos (DDI/DDD) e diagnósticos de rede/GPS ocorrem somente na sua própria sessão com consentimento.',
      timestamp: new Date().toLocaleTimeString('pt-BR'),
    },
  ]);

  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  const appendLine = (tag: TerminalLine['tag'], text: string) => {
    setLines((prev) => [
      ...prev.slice(-120),
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        tag,
        text,
        timestamp: new Date().toLocaleTimeString('pt-BR'),
      },
    ]);
    setTimeout(() => terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);
  };

  const logToFirestoreIfGoogle = async (category: string, queryLabel: string, summary: string) => {
    if (user.provider !== 'google') return;
    try {
      await addDoc(collection(db, 'diagnosticLogs'), {
        ownerId: user.uid,
        category: category.slice(0, 64),
        queryLabel: queryLabel.slice(0, 200),
        summary: summary.slice(0, 2000),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'diagnosticLogs');
    }
  };

  const catalogPage = useMemo(
    () => searchDiagnosticModules(searchQuery, categoryFilter, page, 40),
    [searchQuery, categoryFilter, page]
  );

  const totalPages = Math.max(1, Math.ceil(catalogPage.totalMatches / 40));

  const runNumberingLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!phoneInput.trim() || numberingLoading) return;
    setNumberingLoading(true);
    appendLine('COMANDO', `analyze-ddd --input="${phoneInput.trim()}"`);
    try {
      const res = await fetch('/api/diagnostics/phone-prefix', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ phoneNumber: phoneInput.trim() }),
      });
      const data = await safeParseJson<
        NumberingResult & { billing?: BillingStatusInfo; paymentRequired?: boolean }
      >(res);
      if (res.status === 402 || data.paymentRequired) {
        const msg =
          data.error ||
          'Cota gratuita de 10 pesquisas excedida. Compre o acesso e contate o Administrador para liberar no Painel.';
        appendLine('AVISO', msg);
        setPaymentReason(msg);
        setPaymentModalOpen(true);
        void loadBilling();
        return;
      }
      if (!res.ok) {
        appendLine('AVISO', data.error || 'Número inválido.');
        return;
      }
      if (data.billing) setBillingStatus(data.billing);
      setNumberingResult(data);
      const summary = `${data.e164} · ${data.country} · ${data.state} · ${data.region} · Cidades principais: ${data.cities.join(', ') || 'Conforme DDI'} · ${data.lineType}`;
      appendLine('DADOS', summary);
      await logToFirestoreIfGoogle('Numeração Pública', data.e164, summary);
    } catch {
      appendLine('AVISO', 'Erro de conexão ao consultar plano público de numeração.');
    } finally {
      setNumberingLoading(false);
    }
  };

  const runSelfNetworkCheck = async () => {
    if (!selfConsent) {
      appendLine('AVISO', 'Marque a caixa de consentimento explícito antes de diagnosticar sua sessão.');
      return;
    }
    setSelfLoading(true);
    appendLine('COMANDO', 'session-probe --self --consent=true');
    try {
      const res = await fetch('/api/network/self', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = (await res.json()) as SelfNetworkInfo & { error?: string };
      if (!res.ok) {
        appendLine('AVISO', data.error || 'Não foi possível inspecionar a sessão.');
        return;
      }
      setSelfNetwork(data);
      const summary = `IP da sua sessão: ${data.observedIp} | Região: ${data.region} | Dispositivo: ${data.deviceSummary}`;
      appendLine('DADOS', summary);
      await logToFirestoreIfGoogle('Sessão Própria', data.observedIp, summary);
    } catch {
      appendLine('AVISO', 'Falha ao consultar dados da sessão.');
    } finally {
      setSelfLoading(false);
    }
  };

  const requestSelfGps = () => {
    if (!selfConsent) {
      appendLine('AVISO', 'Confirme o consentimento explícito antes de solicitar sua localização.');
      return;
    }
    if (!navigator.geolocation) {
      appendLine('AVISO', 'Geolocalização não suportada neste navegador.');
      return;
    }
    appendLine('COMANDO', 'geo-self --browser-permission');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy),
        };
        setSelfCoords(coords);
        const msg = `Coordenadas próprias autorizadas: Lat ${coords.lat}, Lng ${coords.lng} (precisão ±${coords.accuracy}m)`;
        appendLine('DADOS', msg);
        void logToFirestoreIfGoogle('GPS Próprio Consentido', `${coords.lat},${coords.lng}`, msg);
      },
      (err) => {
        appendLine('AVISO', `Permissão de localização recusada ou indisponível: ${err.message}`);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const explainModuleInTerminal = async (mod: DiagnosticModuleItem) => {
    setExplainingCode(mod.code);
    appendLine('COMANDO', mod.command);
    appendLine('SISTEMA', `Consultando inteligência Blubeck para explicar ${mod.code} (${mod.title})...`);
    try {
      const res = await fetch('/api/diagnostics/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          moduleTitle: mod.title,
          moduleCategory: mod.category,
          commandInput: mod.command,
        }),
      });
      const data = await safeParseJson<{
        explanation?: string;
        billing?: BillingStatusInfo;
        paymentRequired?: boolean;
      }>(res);
      if (res.status === 402 || data.paymentRequired) {
        const msg =
          data.error ||
          'Cota gratuita de 10 pesquisas excedida. Compre o acesso e contate o Administrador para liberar no Painel.';
        appendLine('AVISO', msg);
        setPaymentReason(msg);
        setPaymentModalOpen(true);
        void loadBilling();
        return;
      }
      if (!res.ok) {
        appendLine('AVISO', data.error || 'Falha ao obter explicação da IA.');
        return;
      }
      if (data.billing) setBillingStatus(data.billing);
      appendLine('BLUBECK IA', data.explanation || 'Explicação concluída.');
    } catch {
      appendLine('AVISO', 'Erro de rede ao solicitar explicação ao servidor.');
    } finally {
      setExplainingCode(null);
    }
  };

  const handleTerminalCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = cmdInput.trim();
    if (!raw) return;
    setCmdInput('');
    appendLine('COMANDO', raw);

    const lower = raw.toLowerCase();
    if (lower === 'clear' || lower === 'cls') {
      setLines([]);
      return;
    }
    if (lower === 'help') {
      appendLine(
        'SISTEMA',
        'Comandos disponíveis: help | ddd <número> | self-ip | explain <assunto> | clear'
      );
      return;
    }
    if (lower.startsWith('ddd ')) {
      const num = raw.slice(4).trim();
      setPhoneInput(num);
      const res = await fetch('/api/diagnostics/phone-prefix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ phoneNumber: num }),
      });
      const data = await safeParseJson<
        NumberingResult & { billing?: BillingStatusInfo; paymentRequired?: boolean }
      >(res);
      if (res.status === 402 || data.paymentRequired) {
        const msg =
          data.error ||
          'Cota gratuita de 10 pesquisas excedida. Compre o acesso e contate o Administrador para liberar no Painel.';
        appendLine('AVISO', msg);
        setPaymentReason(msg);
        setPaymentModalOpen(true);
        void loadBilling();
        return;
      }
      if (!res.ok) appendLine('AVISO', data.error || 'Erro ao analisar DDD.');
      else {
        if (data.billing) setBillingStatus(data.billing);
        setNumberingResult(data);
        appendLine('DADOS', `${data.e164} · ${data.state} · ${data.region} · ${data.cities.join(', ')}`);
      }
      return;
    }
    if (lower === 'self-ip') {
      if (!selfConsent) {
        appendLine('AVISO', 'Ative o consentimento na aba "Minha Sessão & GPS" para executar self-ip.');
        return;
      }
      await runSelfNetworkCheck();
      return;
    }

    const topic = lower.startsWith('explain ') ? raw.slice(8).trim() : raw;
    appendLine('SISTEMA', `Solicitando explicação técnica à IA Blubeck sobre "${topic}"...`);
    try {
      const res = await fetch('/api/diagnostics/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          moduleTitle: topic,
          moduleCategory: 'Consulta de Terminal',
          commandInput: raw,
        }),
      });
      const data = await safeParseJson<{
        explanation?: string;
        billing?: BillingStatusInfo;
        paymentRequired?: boolean;
      }>(res);
      if (res.status === 402 || data.paymentRequired) {
        const msg =
          data.error ||
          'Cota gratuita de 10 pesquisas excedida. Compre o acesso e contate o Administrador para liberar no Painel.';
        appendLine('AVISO', msg);
        setPaymentReason(msg);
        setPaymentModalOpen(true);
        void loadBilling();
        return;
      }
      if (!res.ok) appendLine('AVISO', data.error || 'Não foi possível explicar o comando.');
      else {
        if (data.billing) setBillingStatus(data.billing);
        appendLine('BLUBECK IA', data.explanation || '');
      }
    } catch {
      appendLine('AVISO', 'Falha de comunicação com o terminal Blubeck.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Control Column */}
      <div className="lg:col-span-5 bg-[#0E131D] border border-slate-800/90 rounded-xl p-5 flex flex-col gap-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Detetive Digital & Diagnóstico Ético
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Análise pública de prefixos DDI/DDD, diagnóstico consentido da sua própria sessão e 10.000 módulos explicados por IA.
          </p>
        </div>

        {/* Mode selector buttons */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#07090E] rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTool('numbering')}
            className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTool === 'numbering'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            <span>DDI / DDD</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTool('self')}
            className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTool === 'self'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Minha Sessão</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTool('catalog')}
            className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTool === 'catalog'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>10 Mil Opções</span>
          </button>
        </div>

        {/* Tool 1: Public Numbering Plan (DDI / DDD) */}
        {activeTool === 'numbering' && (
          <div className="space-y-4">
            <form onSubmit={runNumberingLookup} className="space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                Número para análise de código público (DDI / DDD)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+55 11 99999-0000"
                  className="flex-1 px-3 py-2 text-sm font-mono bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={numberingLoading}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {numberingLoading ? 'Analisando...' : 'Inspecionar'}
                </button>
              </div>
            </form>

            {numberingResult && (
              <div className="p-4 rounded-lg bg-[#07090E] border border-slate-800 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-slate-400 font-mono">
                  <span>Formato E.164</span>
                  <span className="text-cyan-300 font-semibold">{numberingResult.e164}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>País / DDI</span>
                  <span className="text-slate-100">{numberingResult.country} ({numberingResult.countryCode})</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Estado / UF</span>
                  <span className="text-slate-100">{numberingResult.state}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Região ANATEL</span>
                  <span className="text-slate-100 text-right max-w-[60%]">{numberingResult.region}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Tipo de Linha</span>
                  <span className="text-slate-100">{numberingResult.lineType}</span>
                </div>
                {numberingResult.cities.length > 0 && (
                  <div className="pt-1 border-t border-slate-800">
                    <span className="block text-slate-400 mb-1">Principais cidades do DDD {numberingResult.ddd}:</span>
                    <span className="text-slate-200">{numberingResult.cities.join(' · ')}</span>
                  </div>
                )}
                <p className="pt-2 border-t border-slate-800 text-[11px] text-slate-500 leading-relaxed">
                  {numberingResult.disclaimer}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Tool 2: Consented Self Session & GPS */}
        {activeTool === 'self' && (
          <div className="space-y-4">
            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#07090E] border border-slate-800 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={selfConsent}
                onChange={(e) => setSelfConsent(e.target.checked)}
                className="mt-0.5 accent-cyan-500"
              />
              <span>
                Autorizo diagnosticar exclusivamente a minha sessão atual (meu próprio IP, navegador e coordenadas GPS se eu aprovar no navegador).
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!selfConsent || selfLoading}
                onClick={() => void runSelfNetworkCheck()}
                className="px-3 py-2.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Network className="w-3.5 h-3.5" />
                <span>{selfLoading ? 'Consultando...' : 'Ver Meu IP e Rede'}</span>
              </button>

              <button
                type="button"
                disabled={!selfConsent}
                onClick={requestSelfGps}
                className="px-3 py-2.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700 disabled:opacity-40 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Meu GPS (Navegador)</span>
              </button>
            </div>

            {selfNetwork && (
              <div className="p-4 rounded-lg bg-[#07090E] border border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">IP da Sessão</span>
                  <span className="font-mono text-cyan-300">{selfNetwork.observedIp}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Região / Borda</span>
                  <span className="text-slate-100">{selfNetwork.region}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Dispositivo</span>
                  <span className="text-slate-100">{selfNetwork.deviceSummary}</span>
                </div>
              </div>
            )}

            {selfCoords && (
              <div className="p-4 rounded-lg bg-[#07090E] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-400">GPS Próprio Autorizado</span>
                  <span className="text-emerald-400">±{selfCoords.accuracy}m</span>
                </div>
                <div className="flex items-center gap-4">
                  {/* Calibrated Coordinate Radar SVG */}
                  <svg viewBox="0 0 120 120" className="w-24 h-24 shrink-0">
                    <circle cx="60" cy="60" r="52" fill="#0A0F18" stroke="#1E293B" strokeWidth="1" />
                    <circle cx="60" cy="60" r="34" fill="none" stroke="#1E293B" strokeDasharray="3 3" />
                    <circle cx="60" cy="60" r="16" fill="none" stroke="#1E293B" />
                    <line x1="8" y1="60" x2="112" y2="60" stroke="#1E293B" strokeWidth="1" />
                    <line x1="60" y1="8" x2="60" y2="112" stroke="#1E293B" strokeWidth="1" />
                    <circle cx="60" cy="60" r="4.5" fill="#22D3EE" />
                  </svg>
                  <div className="text-xs font-mono space-y-1 text-slate-200">
                    <div>LAT: {selfCoords.lat}</div>
                    <div>LNG: {selfCoords.lng}</div>
                    <div className="text-[11px] text-slate-500 font-sans">
                      Coordenadas obtidas localmente via API do navegador com sua permissão.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tool 3: 10,000-Option Diagnostic & Ethical OSINT Catalog */}
        {activeTool === 'catalog' && (
          <div className="space-y-3 flex-1 flex flex-col">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>{catalogPage.totalMatches.toLocaleString('pt-BR')} opções encontradas</span>
              <span>Página {page + 1} / {totalPages}</span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Buscar entre 10.000 módulos (ex: DNS, ASN, DDD, TLS)..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(0);
              }}
              className="w-full px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="Todas">Todas as categorias (10.000 opções)</option>
              {DIAGNOSTIC_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
              {catalogPage.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={explainingCode !== null}
                  onClick={() => void explainModuleInTerminal(item)}
                  className="w-full text-left p-3 rounded-lg bg-[#07090E] hover:bg-slate-800/80 border border-slate-800 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-cyan-400">{item.code}</span>
                    <span className="text-slate-500 truncate">{item.category}</span>
                  </div>
                  <div className="text-xs font-medium text-slate-100">{item.title}</div>
                  <div className="text-[11px] text-slate-400 line-clamp-2">{item.description}</div>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-800 text-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-800 text-slate-200 disabled:opacity-40"
              >
                <span>Próxima</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Stage: Interactive Blubeck AI Terminal */}
      <div className="lg:col-span-7 bg-[#0A0E17] border border-slate-800/90 rounded-xl flex flex-col min-h-[540px] max-h-[680px] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 bg-[#0E131D] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-200">
            <TerminalIcon className="w-4 h-4 text-cyan-400" />
            <span>Terminal Blubeck · Explicador IA em Tempo Real</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setPaymentReason('');
                setPaymentModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-sans font-medium rounded-lg bg-[#07090E] border transition-colors whitespace-nowrap ${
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
                  : billingStatus?.basicUnlocked || billingStatus?.advancedUnlocked
                    ? 'Acesso Liberado'
                    : billingStatus?.tastingActive
                      ? `Degustação: ${formatTastingRemaining(billingStatus.tastingRemainingSeconds)} (somente preview)`
                      : billingStatus?.tastingUsed
                        ? 'Degustação encerrada · Liberar'
                        : `Pesquisas: ${billingStatus?.searchesUsed ?? 0}/${billingStatus?.freeSearchLimit ?? 10} grátis`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setLines([])}
              className="text-xs font-mono text-slate-400 hover:text-white transition-colors"
            >
              clear
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 font-mono text-xs leading-relaxed">
          {lines.length === 0 && (
            <div className="text-slate-500">
              Terminal limpo. Digite &quot;help&quot; ou selecione qualquer uma das 10.000 opções ao lado.
            </div>
          )}
          {lines.map((line) => (
            <div key={line.id} className="space-y-0.5">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-slate-600">{line.timestamp}</span>
                <span
                  className={
                    line.tag === 'BLUBECK IA'
                      ? 'text-cyan-400 font-semibold'
                      : line.tag === 'DADOS'
                        ? 'text-emerald-400 font-semibold'
                        : line.tag === 'AVISO'
                          ? 'text-amber-400 font-semibold'
                          : line.tag === 'COMANDO'
                            ? 'text-blue-400 font-semibold'
                            : 'text-slate-400 font-semibold'
                  }
                >
                  [{line.tag}]
                </span>
              </div>
              <div className="text-slate-200 whitespace-pre-wrap pl-2">{line.text}</div>
            </div>
          ))}
          <div ref={terminalEndRef} />
        </div>

        <form
          onSubmit={handleTerminalCommand}
          className="p-3 border-t border-slate-800 bg-[#0E131D] flex items-center gap-2"
        >
          <span className="font-mono text-xs text-cyan-400 select-none">blubeck$</span>
          <input
            type="text"
            value={cmdInput}
            onChange={(e) => setCmdInput(e.target.value)}
            placeholder="Digite help, ddd 21, self-ip ou explain DNSSEC..."
            className="flex-1 bg-transparent text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-mono rounded-md bg-slate-800 text-cyan-300 hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            Executar
          </button>
        </form>
      </div>
      <PaymentUnlockModal
        isOpen={paymentModalOpen}
        user={user}
        billing={billingStatus}
        defaultTier="both"
        reasonMessage={paymentReason}
        onClose={() => setPaymentModalOpen(false)}
        onBillingUpdated={(next) => setBillingStatus(next)}
      />
    </div>
  );
};
