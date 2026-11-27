export type ManagementLinkKind =
  | 'management_panel'
  | 'event_signup'
  | 'ecommerce_store'
  | 'sales_receipt'
  | 'church_ministry'
  | 'therapy';

export interface ManagementOptionItem {
  id: string;
  code: string;
  sector: string;
  panelType: string;
  operationMode: string;
  featureFocus: string;
  suggestedSubdomain: string;
  recommendedLinkKind: ManagementLinkKind;
  title: string;
  prompt: string;
}

export const MANAGEMENT_SECTORS = [
  'Eventos, Shows, Conferências & Cadastro de Evento',
  'Banco de Dados de Eventos, Credenciamento & Check-in',
  'Pagamentos, PIX, Mensalidades & Conciliação',
  'Estoque, Almoxarifado, Lotes & Fornecedores',
  'Cadastro Geral, Participantes, Membros & CRM',
  'Clínica Médica, Psicologia, Odonto & Prontuários',
  'Loja de Roupas, Eletrônicos, Calçados & Moda',
  'Supermercado, Atacarejo, Padaria & Hortifruti',
  'Farmácia, Drogaria, Pet Shop & Veterinária',
  'Igreja, Ministério, Restaurante, Academia & Serviços',
] as const; // 10

const PANEL_TYPES = [
  'Gerenciamento de Pagamentos, PIX, Baixas e Recibos',
  'Cadastro de Evento, Ingressos, Lotes e Presença',
  'Banco de Dados de Evento, Participantes e Exportação',
  'Controle de Estoque, Entradas, Saídas e Insumos',
  'Painel Completo com Login, Cadastro e Operação',
  'Frente de Caixa (PDV), Vendas e Faturamento',
  'Gestão Financeira, Fluxo de Caixa e Cobranças',
  'Agenda de Atendimentos, Reservas e Filas',
  'Painel de Equipe, Permissões e Auditoria',
  'Relatórios Gerenciais, Metas e Banco de Dados',
]; // 10

const OPERATION_MODES = [
  'Unidade Única + Login Seguro',
  'Rede Multifilial e Multi-Eventos com Controle por Equipe',
  'Credenciamento Express na Portaria / Balcão',
  'Operação Integrada com Catálogo e Inscrição Online',
  'Controle de Lotes, Validade, Vencimentos e Alertas',
  'Acesso por Níveis (Administrador, Operador, Participante)',
  'Emissão Automática de Comprovante, QR e Recibo',
  'Gestão de Comissões, Taxas e Produtividade',
  'Portal Self-Service de Cadastro e Pagamento',
  'Dashboard Executivo e Banco de Dados em Tempo Real',
]; // 10

const FEATURE_FOCUSES = [
  'com login, cadastro e banco de dados pronto para celular e computador (#1)',
  'com busca rápida por código, CPF, ingresso, pagamento ou produto (#2)',
  'com registro de movimentações e histórico completo por turno/evento (#3)',
  'com painel de metas diárias, vendas e fechamento de caixa (#4)',
  'com alertas de estoque mínimo, lotes esgotando e reposição automática (#5)',
  'com ficha cadastral completa, pagamento confirmado e observações (#6)',
  'com agendamento de horários, check-in e confirmação de presença (#7)',
  'com controle de entrada e saída de mercadorias, kits e equipamentos (#8)',
  'com emissão de recibo numerado, comprovante PIX e protocolo (#9)',
  'com link exclusivo em subdomínio próprio para toda a equipe (#10)',
]; // 10

// Total = 10 * 10 * 10 * 10 = 10,000 management options
export const TOTAL_MANAGEMENT_OPTIONS =
  MANAGEMENT_SECTORS.length * PANEL_TYPES.length * OPERATION_MODES.length * FEATURE_FOCUSES.length;

// Basic Tier = exact 30% (first 3 out of 10 feature focuses across every sector/panel/mode = 3,000 options)
// Advanced Tier = 100% (30% Basic + remaining 70% = 10,000 options)
export const BASIC_FEATURE_LIMIT = 3;
export const TOTAL_BASIC_MANAGEMENT_OPTIONS = (TOTAL_MANAGEMENT_OPTIONS * 30) / 100; // 3,000
export const TOTAL_ADVANCED_ONLY_MANAGEMENT_OPTIONS =
  TOTAL_MANAGEMENT_OPTIONS - TOTAL_BASIC_MANAGEMENT_OPTIONS; // 7,000

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 26);
}

function inferLinkKind(sector: string, panelType: string): ManagementLinkKind {
  const combined = `${sector} ${panelType}`.toLowerCase();
  if (combined.includes('evento') && (combined.includes('cadastro') || combined.includes('ingresso'))) {
    return 'event_signup';
  }
  if (combined.includes('recibo')) {
    return 'sales_receipt';
  }
  if (combined.includes('igreja')) {
    return 'church_ministry';
  }
  if (combined.includes('clínica') || combined.includes('psicologia')) {
    return 'therapy';
  }
  return 'management_panel';
}

export function getManagementOptionAt(index: number): ManagementOptionItem {
  const fCount = FEATURE_FOCUSES.length; // 10
  const oCount = OPERATION_MODES.length; // 10
  const pCount = PANEL_TYPES.length; // 10
  const sCount = MANAGEMENT_SECTORS.length; // 10

  const fIdx = index % fCount;
  const oIdx = Math.floor(index / fCount) % oCount;
  const pIdx = Math.floor(index / (fCount * oCount)) % pCount;
  const sIdx = Math.floor(index / (fCount * oCount * pCount)) % sCount;

  const sector = MANAGEMENT_SECTORS[sIdx];
  const panelType = PANEL_TYPES[pIdx];
  const operationMode = OPERATION_MODES[oIdx];
  const featureFocus = FEATURE_FOCUSES[fIdx];

  const subPrefix = slugify(sector.split('&')[0]).slice(0, 18);
  const suggestedSubdomain = `gestao-${subPrefix}`.slice(0, 32);

  return {
    id: `mgmt_${index + 1}`,
    code: `GER-${String(index + 1).padStart(5, '0')}`,
    sector,
    panelType,
    operationMode,
    featureFocus,
    suggestedSubdomain,
    recommendedLinkKind: inferLinkKind(sector, panelType),
    title: `${sector} · ${panelType}`,
    prompt: `Gerar Painel de Gerenciamento completo com banco de dados, login e link compartilhável para ${sector}: ${panelType} (${operationMode}), ${featureFocus}.`,
  };
}

export function searchManagementOptions(
  queryText: string,
  sectorFilter: string,
  tier: 'basic' | 'advanced',
  page: number,
  pageSize = 24
): { items: ManagementOptionItem[]; totalMatches: number; tierTotal: number } {
  const cleanQuery = queryText.trim().toLowerCase();
  const hasSectorFilter = sectorFilter !== 'Todos';
  const maxFeatureIdx = tier === 'basic' ? BASIC_FEATURE_LIMIT : FEATURE_FOCUSES.length;
  const tierTotal = tier === 'basic' ? TOTAL_BASIC_MANAGEMENT_OPTIONS : TOTAL_MANAGEMENT_OPTIONS;

  const items: ManagementOptionItem[] = [];
  const skip = page * pageSize;
  let totalMatches = 0;

  for (let sIdx = 0; sIdx < MANAGEMENT_SECTORS.length; sIdx++) {
    const sector = MANAGEMENT_SECTORS[sIdx];
    if (hasSectorFilter && sector !== sectorFilter) continue;

    for (let pIdx = 0; pIdx < PANEL_TYPES.length; pIdx++) {
      const panel = PANEL_TYPES[pIdx];
      for (let oIdx = 0; oIdx < OPERATION_MODES.length; oIdx++) {
        const op = OPERATION_MODES[oIdx];
        const baseHay = `${sector} ${panel} ${op}`.toLowerCase();
        const baseMatches = !cleanQuery || baseHay.includes(cleanQuery);

        const baseOffset =
          ((sIdx * PANEL_TYPES.length + pIdx) * OPERATION_MODES.length + oIdx) * FEATURE_FOCUSES.length;

        if (baseMatches) {
          if (totalMatches + maxFeatureIdx > skip && items.length < pageSize) {
            const startF = Math.max(0, skip - totalMatches);
            for (let fIdx = startF; fIdx < maxFeatureIdx && items.length < pageSize; fIdx++) {
              items.push(getManagementOptionAt(baseOffset + fIdx));
            }
          }
          totalMatches += maxFeatureIdx;
        } else {
          for (let fIdx = 0; fIdx < maxFeatureIdx; fIdx++) {
            if (`${baseHay} ${FEATURE_FOCUSES[fIdx].toLowerCase()}`.includes(cleanQuery)) {
              if (totalMatches >= skip && items.length < pageSize) {
                items.push(getManagementOptionAt(baseOffset + fIdx));
              }
              totalMatches += 1;
            }
          }
        }
      }
    }
  }

  return { items, totalMatches, tierTotal };
}
