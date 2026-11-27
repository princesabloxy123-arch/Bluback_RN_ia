export async function safeParseJson<T>(res: Response): Promise<T & { error?: string }> {
  const rawText = await res.text();
  if (!rawText) {
    if (!res.ok) {
      return {
        error: `Erro HTTP ${res.status} ao comunicar com o servidor Blubeck.`,
      } as T & { error?: string };
    }
    return {} as T & { error?: string };
  }
  try {
    return JSON.parse(rawText) as T & { error?: string };
  } catch {
    const message =
      res.status === 413
        ? 'Arquivo acima do limite permitido pelo servidor (tente foto ou vídeo menor que 4 MB na nuvem).'
        : res.status === 504
          ? 'Tempo limite do servidor excedido na Vercel (HTTP 504). Atualize o deploy com a correção do servidor e confirme se GEMINI_API_KEY está configurada na Vercel.'
          : `Resposta inválida do servidor Blubeck (HTTP ${res.status}). Verifique se a GEMINI_API_KEY e as rotas /api estão configuradas.`;
    return { error: message } as T & { error?: string };
  }
}

export function getAdvancedTokenStorageKey(uid: string): string {
  return `blubeck_adv_unlock_${uid}`;
}

export function readAdvancedUnlockToken(uid: string): string {
  try {
    return localStorage.getItem(getAdvancedTokenStorageKey(uid)) || '';
  } catch {
    return '';
  }
}

export function saveAdvancedUnlockToken(uid: string, token: string): void {
  try {
    if (token) {
      localStorage.setItem(getAdvancedTokenStorageKey(uid), token);
    } else {
      localStorage.removeItem(getAdvancedTokenStorageKey(uid));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
