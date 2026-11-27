import React, { useState } from 'react';
import { ExternalLink, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { safeParseJson, saveAdvancedUnlockToken } from '../lib/safeJson';
import { AuthUser, BillingStatusInfo } from '../types/app';

interface AdvancedPasswordModalProps {
  isOpen: boolean;
  user: AuthUser;
  reasonMessage?: string;
  onClose: () => void;
  onUnlocked: (unlockToken: string, billing?: BillingStatusInfo) => void;
  onOpenPaymentModal?: () => void;
}

export const AdvancedPasswordModal: React.FC<AdvancedPasswordModalProps> = ({
  isOpen,
  user,
  reasonMessage,
  onClose,
  onUnlocked,
  onOpenPaymentModal,
}) => {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const whatsappRequestUrl = `https://wa.me/5596981153517?text=${encodeURIComponent(
    `Olá Administrador Raimundo Netto! Solicito a senha de liberação para o Modo Avançado na plataforma Blubeck Neural AI.\nUsuário: ${user.displayName}\nE-mail: ${user.email}`
  )}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/unlock-advanced', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ password: password.trim() }),
      });
      const data = await safeParseJson<{
        ok?: boolean;
        advancedUnlockToken?: string;
        billing?: BillingStatusInfo;
      }>(res);

      if (!res.ok || !data.ok || !data.advancedUnlockToken) {
        setError(
          data.error ||
            'Senha não reconhecida. Solicite a senha de liberação do Modo Avançado ao Administrador no Painel.'
        );
        return;
      }

      saveAdvancedUnlockToken(user.uid, data.advancedUnlockToken);
      setPassword('');
      onUnlocked(data.advancedUnlockToken, data.billing);
      onClose();
    } catch {
      setError('Erro de conexão ao validar a senha do Modo Avançado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#0E131D] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-[#0A0F18]">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Liberar Modo Avançado
              </h3>
              <p className="text-[11px] text-slate-400">
                Acesso exclusivo mediante senha liberada pelo Administrador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de senha"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3.5 rounded-lg bg-[#07090E] border border-slate-800 text-xs text-slate-300 leading-relaxed space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Modo Básico (30%) ativo · Modo Avançado (70% + 2M) bloqueado</span>
            </div>
            <p className="text-slate-400">
              {reasonMessage ||
                'No Modo Básico você acessa 30% das 10.000 opções de gerenciamento (3.000 painéis). Os outros 70% (total 10.000), Banco de IAs e 2 milhões de opções no Modo Avançado são liberados somente com a senha emitida pelo Administrador no Painel.'}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Senha liberada pelo Administrador (ex.: ADV-XXXXXX-XXXXXX)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Cole aqui a senha liberada no Painel Admin"
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-[#07090E] border border-slate-700 rounded-lg text-cyan-200 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <a
              href={whatsappRequestUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
            >
              <span>Pedir Senha no WhatsApp</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <div className="flex items-center gap-2">
              {onOpenPaymentModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPaymentModal();
                  }}
                  className="px-3 py-2 text-xs rounded-lg bg-slate-800 text-amber-300 hover:bg-slate-700"
                >
                  Pagar PIX R$ 100
                </button>
              )}
              <button
                type="submit"
                disabled={loading || !password.trim()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                {loading ? 'Validando...' : 'Desbloquear Avançado'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
