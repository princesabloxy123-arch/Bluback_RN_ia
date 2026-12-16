import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check, Copy, CreditCard, ExternalLink, Lock, ShieldCheck, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { safeParseJson } from '../lib/safeJson';
import { AuthUser, BillingStatusInfo } from '../types/app';

interface PaymentUnlockModalProps {
  isOpen: boolean;
  user: AuthUser;
  billing: BillingStatusInfo | null;
  defaultTier?: 'basic' | 'advanced' | 'both';
  reasonMessage?: string;
  onClose: () => void;
  onBillingUpdated: (nextBilling: BillingStatusInfo) => void;
}

export const PaymentUnlockModal: React.FC<PaymentUnlockModalProps> = ({
  isOpen,
  user,
  billing,
  defaultTier = 'both',
  reasonMessage,
  onClose,
  onBillingUpdated,
}) => {
  const [requestedTier, setRequestedTier] = useState<'basic' | 'advanced' | 'both'>(defaultTier);
  const [paymentReference, setPaymentReference] = useState('');
  const [copiedCpf, setCopiedCpf] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    requestId: string;
    adminWhatsAppUrl: string;
  } | null>(null);

  if (!isOpen) return null;

  const pixCpf = billing?.pixCpf || '330.048.558.44';
  const recipientName = billing?.recipientName || 'Raimundo Netto';
  const monthlyPrice = billing?.monthlyPriceBrl ?? 100;
  const searchesUsed = billing?.searchesUsed ?? 0;
  const freeSearchLimit = billing?.freeSearchLimit ?? 10;
  const linksUsed = billing?.linksUsed ?? 0;
  const freeLimit = billing?.freeLimit ?? 3;
  const directWhatsAppUrl = `https://wa.me/5596981153517?text=${encodeURIComponent(
    `Olá Administrador ${recipientName}, atingi o limite de ${searchesUsed}/${freeSearchLimit} pesquisas na Blubeck e quero comprar/liberar meu acesso pelo Painel do Administrador. E-mail cadastrado: ${user.email}`
  )}`;

  const handleCopyCpf = () => {
    void navigator.clipboard.writeText(pixCpf);
    setCopiedCpf(true);
    setTimeout(() => setCopiedCpf(false), 1600);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentReference.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/billing/request-unlock', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          requestedTier,
          paymentReference: paymentReference.trim(),
        }),
      });
      const data = await safeParseJson<{
        request?: {
          requestId: string;
          ownerId: string;
          userEmail: string;
          userName: string;
          requestedTier: 'basic' | 'advanced' | 'both';
          amountBrl: number;
          recipientCpf: string;
          paymentReference: string;
        };
        adminWhatsAppUrl?: string;
        billing?: BillingStatusInfo;
      }>(res);

      if (!res.ok || !data.request) {
        setError(data.error || 'Não foi possível registrar a solicitação de liberação.');
        return;
      }

      if (user.provider === 'google') {
        try {
          await setDoc(doc(db, 'paymentRequests', data.request.requestId), {
            requestId: data.request.requestId,
            ownerId: user.uid,
            userEmail: user.email.slice(0, 180),
            userName: user.displayName.slice(0, 100),
            requestedTier: data.request.requestedTier,
            amountBrl: 100,
            recipientCpf: '330.048.558.44',
            paymentReference: data.request.paymentReference.slice(0, 160),
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(
            fsErr,
            OperationType.CREATE,
            `paymentRequests/${data.request.requestId}`
          );
        }
      }

      if (data.billing) {
        onBillingUpdated(data.billing);
      }
      setSubmittedResult({
        requestId: data.request.requestId,
        adminWhatsAppUrl:
          data.adminWhatsAppUrl ||
          `https://wa.me/5596981153517?text=${encodeURIComponent(
            `Olá ${recipientName}, solicitei liberação do plano Blubeck (${requestedTier}) via PIX CPF ${pixCpf}. E-mail: ${user.email}`
          )}`,
      });
      setPaymentReference('');
    } catch {
      setError('Erro de conexão ao enviar solicitação de pagamento.');
    } finally {
      setSubmitting(false);
    }
  };

  const tastingActive = Boolean(billing?.tastingActive);
  const tastingUsed = Boolean(billing?.tastingUsed);
  const tastingSecs = billing?.tastingRemainingSeconds ?? 0;
  const tastingHours = Math.floor(tastingSecs / 3600);
  const tastingMins = Math.max(0, Math.floor((tastingSecs % 3600) / 60));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-[#0E131D] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-[#0A0F18]">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Liberação de Acesso · Plano Mensal R$ {monthlyPrice},00
              </h3>
              <p className="text-[11px] text-slate-400">
                Cota gratuita: {searchesUsed}/{freeSearchLimit} pesquisas · {linksUsed}/{freeLimit} links
                {tastingActive
                  ? ` · Degustação ativa (${tastingHours}h ${String(tastingMins).padStart(2, '0')}m)`
                  : tastingUsed && !billing?.basicUnlocked && !billing?.advancedUnlocked && !billing?.unlimited
                    ? ' · Degustação de 2h encerrada'
                    : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de pagamento"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {reasonMessage && (
            <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-500/40 text-xs text-amber-100 leading-relaxed">
              {reasonMessage}
            </div>
          )}

          {tastingActive && !reasonMessage && (
            <div className="p-3 rounded-lg bg-cyan-950/35 border border-cyan-500/40 text-xs text-cyan-100 leading-relaxed">
              Você está no período de <strong>2 horas de degustação</strong> (restam{' '}
              <span className="font-mono text-cyan-300">
                {tastingHours}h {String(tastingMins).padStart(2, '0')}m
              </span>
              ). Você pode testar a IA e visualizar seus sites no <strong>Preview</strong>, mas baixar, copiar ou abrir links externamente exige pagamento e liberação no Painel do Administrador.
            </div>
          )}

          {/* PIX Recipient Card */}
          <div className="p-4 rounded-xl bg-[#07090E] border border-cyan-500/40 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                <CreditCard className="w-4 h-4" />
                <span>Dados para Pagamento PIX</span>
              </span>
              <span className="font-mono text-sm font-bold text-emerald-400">
                R$ {monthlyPrice},00 / mês
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <div className="text-[10px] text-slate-400">Administrador Recebedor</div>
                <div className="font-semibold text-white mt-0.5">{recipientName}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Chave PIX (CPF)</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono font-semibold text-cyan-300">{pixCpf}</span>
                  <button
                    type="button"
                    onClick={handleCopyCpf}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
                  >
                    {copiedCpf ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copiar CPF</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Após utilizar suas {freeSearchLimit} pesquisas gratuitas, faça o PIX de R$ {monthlyPrice},00 para o CPF acima, envie o comprovante/identificador abaixo e entre em contato com o Administrador ({recipientName}) para ele liberar seu acesso no Painel do Administrador.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
              {error}
            </div>
          )}

          {submittedResult ? (
            <div className="p-4 rounded-xl bg-emerald-950/35 border border-emerald-500/40 space-y-3">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>Solicitação enviada ao Painel Master!</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                Seu pedido (protocolo <span className="font-mono text-cyan-300">{submittedResult.requestId}</span>) já aparece para o administrador liberar seu acesso pelo login/e-mail cadastrado ({user.email}).
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={submittedResult.adminWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                >
                  <span>Notificar WhatsApp (96) 98115-3517</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
                >
                  Fechar
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitRequest} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Qual acesso deseja liberar após o pagamento?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'basic', label: 'Área Básica', sub: '30% gestão (3.000 opções)' },
                      { id: 'advanced', label: 'Modo Avançado', sub: '100% (10k + 2M opções)' },
                      { id: 'both', label: 'Básico + Avançado', sub: 'Liberação total' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRequestedTier(opt.id)}
                      className={`p-2.5 text-left rounded-lg border transition-colors ${
                        requestedTier === opt.id
                          ? 'bg-cyan-500/15 border-cyan-500 text-white'
                          : 'bg-[#07090E] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  ID / Código do Comprovante PIX ou Nome do Pagador
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Ex.: PIX E123456789 - Pago por João Silva"
                  className="w-full px-3 py-2 text-xs bg-[#07090E] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a
                  href={directWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 transition-colors"
                >
                  <span>Falar c/ Administrador (96) 98115-3517</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || paymentReference.trim().length < 3}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                  >
                    {submitting ? 'Enviando...' : 'Informar Pagamento e Solicitar Liberação'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
