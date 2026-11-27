export interface DiagnosticModuleItem {
  id: number;
  code: string;
  category: string;
  title: string;
  description: string;
  command: string;
}

export const DIAGNOSTIC_CATEGORIES = [
  'Numeração E.164 & DDD',
  'Roteamento IP & ASN',
  'DNS & Registros MX',
  'Certificados TLS & SSL',
  'Cabeçalhos HTTP & CORS',
  'Sessão & Navegador',
  'Topologia & Latência',
  'Auditoria LGPD & Termos',
  'Telemetria Cloud & Vercel',
  'Análise Heurística IA',
] as const;

const CATEGORY_TEMPLATES: Record<(typeof DIAGNOSTIC_CATEGORIES)[number], { subjects: string[]; actions: string[]; cmdPrefix: string }> = {
  'Numeração E.164 & DDD': {
    cmdPrefix: 'analyze-ddd',
    actions: ['Validar plano público', 'Verificar faixa regional', 'Classificar prefixo móvel/fixo', 'Mapear fuso horário', 'Checar dígito verificador', 'Auditar código DDI', 'Correlacionar UF ANATEL', 'Validar comprimento E.164', 'Inspecionar área metropolitana', 'Catalogar operadora de origem'],
    subjects: ['Região Sudeste', 'Região Sul', 'Região Nordeste', 'Região Centro-Oeste', 'Região Norte', 'Plano Internacional +1', 'Plano Lusófono +351', 'Mercosul +54/+598', 'Faixa STFC Fixo', 'Faixa SMP 9º Dígito'],
  },
  'Roteamento IP & ASN': {
    cmdPrefix: 'trace-asn',
    actions: ['Inspecionar bloco CIDR', 'Verificar origem AS', 'Analisar cabeçalho X-Forwarded-For', 'Checar IPv4/IPv6 dual-stack', 'Validar máscara de sub-rede', 'Medir salto de borda', 'Detectar proxy reverso', 'Consultar tabela BGP pública', 'Auditar geolocalização de bloco', 'Verificar reverso PTR'],
    subjects: ['Borda Cloud Run', 'Edge Vercel Anycast', 'Backbone Nacional', 'Peering IX.br', 'Sub-rede Corporativa', 'Tunneling IPv6', 'Gateway Residencial', 'CDN PoP São Paulo', 'ASN Operadora Móvel', 'Rota Internacional'],
  },
  'DNS & Registros MX': {
    cmdPrefix: 'dns-check',
    actions: ['Consultar registro A/AAAA', 'Validar política SPF', 'Inspecionar assinatura DKIM', 'Auditar DMARC p=reject', 'Verificar propagação NS', 'Checar registro CAA', 'Analisar TTL de zona', 'Testar resolução DNSSEC', 'Listar servidores MX', 'Verificar registro TXT'],
    subjects: ['Domínio Corporativo', 'Subdomínio API', 'Zona Cloud DNS', 'Provedor Workspace', 'Endpoint Webhook', 'Registro Auth Domain', 'CDN CNAME', 'Mail Relay', 'Wildcard SSL', 'Zona Reversa'],
  },
  'Certificados TLS & SSL': {
    cmdPrefix: 'tls-audit',
    actions: ['Verificar cadeia X.509', 'Checar validade TLS 1.3', 'Auditar cifra AEAD', 'Inspecionar OCSP Stapling', 'Validar SAN do domínio', 'Testar HSTS preload', 'Checar expiração de chave', 'Verificar ALPN h2/h3', 'Auditar curva ECDSA', 'Analisar handshake'],
    subjects: ['Endpoint API', 'Gateway HTTPS', 'Auth Callback', 'Edge Proxy', 'Balanceador L7', 'Subdomínio Estático', 'Portal Administrativo', 'WebSocket Seguro', 'Serviço Firestore', 'Dominio Principal'],
  },
  'Cabeçalhos HTTP & CORS': {
    cmdPrefix: 'http-sec',
    actions: ['Auditar Content-Security-Policy', 'Verificar X-Content-Type-Options', 'Validar política Referrer', 'Inspecionar CORS Origin', 'Checar Permissions-Policy', 'Testar cache-control privado', 'Auditar Frame-Ancestors', 'Verificar Rate-Limit headers', 'Validar Content-Type JSON', 'Checar Vary Origin'],
    subjects: ['Rota /api/chat', 'Rota /api/auth', 'Rota /api/admin', 'Assets Estáticos', 'Webhook Receiver', 'Stream SSE', 'Upload Áudio', 'Endpoint Health', 'Painel SPA', 'OAuth Callback'],
  },
  'Sessão & Navegador': {
    cmdPrefix: 'session-probe',
    actions: ['Analisar User-Agent próprio', 'Verificar suporte WebGL/Canvas', 'Checar fuso horário local', 'Validar idioma navigator', 'Auditar permissões de microfone', 'Testar API de Geolocalização consentida', 'Verificar memória de token Bearer', 'Inspecionar resolução de tela', 'Checar estado online/offline', 'Auditar integridade CAPTCHA'],
    subjects: ['Sessão Atual', 'Navegador Desktop', 'Dispositivo Móvel', 'Contexto iFrame', 'Web Audio Recorder', 'Canal HTTPS', 'Token Firebase ID', 'Perfil Autenticado', 'Consentimento Explícito', 'Log de Segurança'],
  },
  'Topologia & Latência': {
    cmdPrefix: 'latency-check',
    actions: ['Medir RTT servidor', 'Avaliar jitter de resposta', 'Calcular throughput JSON', 'Monitorar tempo TTFB', 'Testar reconexão de rede', 'Auditar compressão Brotli/Gzip', 'Analisar keep-alive HTTP/2', 'Medir latência Firestore', 'Checar timeout de API', 'Avaliar fila de eventos'],
    subjects: ['Região us-west1', 'Região southamerica-east1', 'Pipeline Gemini AI', 'Transcrição 3.5', 'Banco Firestore', 'Static Bundle', 'API Gateway', 'Edge Cache', 'Websocket Fallback', 'Cliente Web'],
  },
  'Auditoria LGPD & Termos': {
    cmdPrefix: 'lgpd-audit',
    actions: ['Verificar consentimento explícito', 'Auditar minimização de PII', 'Validar criptografia em trânsito', 'Checar política de retenção', 'Confirmar transparência de termos', 'Auditar controle RBAC admin', 'Verificar isolamento por UID', 'Validar log de acesso próprio', 'Checar revogação de sessão', 'Auditar hash scrypt de senha'],
    subjects: ['Coleção /users', 'Coleção /conversations', 'Coleção /diagnosticLogs', 'Coleção /admins', 'Registro de E-mail', 'Login Google OAuth', 'Desafio CAPTCHA', 'Painel Admin', 'Transcrição de Voz', 'Histórico de Chat'],
  },
  'Telemetria Cloud & Vercel': {
    cmdPrefix: 'cloud-ops',
    actions: ['Validar variáveis de ambiente', 'Checar healthcheck /api/health', 'Auditar limites de payload', 'Monitorar quota Gemini API', 'Verificar build production', 'Checar headers x-vercel-ip', 'Analisar cold start Node', 'Validar bundle Vite', 'Inspecionar logs de erro', 'Checar política trust proxy'],
    subjects: ['Express Server', 'Vite Production Build', 'Vercel Edge Network', 'Cloud Run Container', 'Firebase Hosting', 'API Secrets', 'Rate Limiter', 'Static Assets', 'SSR Fallback', 'Monitoramento'],
  },
  'Análise Heurística IA': {
    cmdPrefix: 'ai-explain',
    actions: ['Correlacionar picos de cadastro', 'Detectar tentativas CAPTCHA inválidas', 'Resumir dispositivos ativos', 'Avaliar saúde operacional', 'Gerar alerta de segurança', 'Classificar padrão de consulta', 'Synthesize diagnóstico técnico', 'Explicar anomalia de rede', 'Auditar conformidade de prompt', 'Otimizar recomendações'],
    subjects: ['Modelo Gemini 4 Hydrogen', 'Modelo 3.1 Flash Lite', 'Modelo 3.5 Transcribe', 'Painel Administrador', 'Terminal Detetive', 'Fluxo de Autenticação', 'Sessões Ativas', 'Logs Consentidos', 'Alertas em Tempo Real', 'Assistente Blubeck'],
  },
};

export const TOTAL_DIAGNOSTIC_MODULES = 10000;

export function getDiagnosticModuleByIndex(index: number): DiagnosticModuleItem {
  const safeIndex = Math.max(0, Math.min(TOTAL_DIAGNOSTIC_MODULES - 1, index));
  const categoryIndex = safeIndex % DIAGNOSTIC_CATEGORIES.length;
  const category = DIAGNOSTIC_CATEGORIES[categoryIndex];
  const tpl = CATEGORY_TEMPLATES[category];

  const localIdx = Math.floor(safeIndex / DIAGNOSTIC_CATEGORIES.length);
  const action = tpl.actions[localIdx % tpl.actions.length];
  const subject = tpl.subjects[Math.floor(localIdx / tpl.actions.length) % tpl.subjects.length];
  const variant = Math.floor(localIdx / (tpl.actions.length * tpl.subjects.length)) + 1;

  const code = `BLU-${String(safeIndex + 1).padStart(5, '0')}`;
  const title = `${action} — ${subject} (Perfil #${variant})`;
  const description = `Módulo de diagnóstico ético e análise técnica para ${action.toLowerCase()} em ${subject.toLowerCase()} dentro da camada ${category}.`;
  const command = `${tpl.cmdPrefix} --module=${code} --profile=${variant}`;

  return {
    id: safeIndex + 1,
    code,
    category,
    title,
    description,
    command,
  };
}

export function searchDiagnosticModules(
  query: string,
  categoryFilter: string,
  page: number,
  pageSize = 40
): { items: DiagnosticModuleItem[]; totalMatches: number } {
  const cleanQ = query.trim().toLowerCase();
  const hasCategory = categoryFilter !== 'Todas';

  if (!cleanQ && !hasCategory) {
    const start = page * pageSize;
    const end = Math.min(TOTAL_DIAGNOSTIC_MODULES, start + pageSize);
    const items: DiagnosticModuleItem[] = [];
    for (let i = start; i < end; i++) {
      items.push(getDiagnosticModuleByIndex(i));
    }
    return { items, totalMatches: TOTAL_DIAGNOSTIC_MODULES };
  }

  const matched: DiagnosticModuleItem[] = [];
  const skip = page * pageSize;
  let totalMatches = 0;

  for (let i = 0; i < TOTAL_DIAGNOSTIC_MODULES; i++) {
    if (hasCategory && DIAGNOSTIC_CATEGORIES[i % DIAGNOSTIC_CATEGORIES.length] !== categoryFilter) {
      continue;
    }
    const item = getDiagnosticModuleByIndex(i);
    if (
      !cleanQ ||
      item.code.toLowerCase().includes(cleanQ) ||
      item.title.toLowerCase().includes(cleanQ) ||
      item.category.toLowerCase().includes(cleanQ) ||
      item.command.toLowerCase().includes(cleanQ)
    ) {
      if (totalMatches >= skip && matched.length < pageSize) {
        matched.push(item);
      }
      totalMatches++;
    }
  }

  return { items: matched, totalMatches };
}
