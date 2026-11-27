import { SiteTemplateType } from '../types/app';

export interface AdvancedOptionItem {
  id: string;
  code: string;
  templateType: SiteTemplateType;
  templateLabel: string;
  niche: string;
  style: string;
  module: string;
  suggestedSubdomain: string;
  title: string;
  prompt: string;
}

export interface TemplateDimension {
  type: SiteTemplateType;
  label: string;
  defaultSubPrefix: string;
}

export const TEMPLATE_DIMENSIONS: TemplateDimension[] = [
  { type: 'event_signup', label: 'Cadastro para Evento', defaultSubPrefix: 'evento' },
  { type: 'form_cadastro', label: 'Cadastro para Formulário', defaultSubPrefix: 'form' },
  { type: 'church_ministry', label: 'Igrejas & Ministérios', defaultSubPrefix: 'igreja' },
  { type: 'clinic_form', label: 'Formulários para Clínicas', defaultSubPrefix: 'clinica' },
  { type: 'prescription_doc', label: 'Documento de Receita', defaultSubPrefix: 'receita' },
  { type: 'sales_receipt', label: 'Recibo Compra e Venda', defaultSubPrefix: 'recibo' },
  { type: 'auth_portal', label: 'Registro & Login App', defaultSubPrefix: 'portal' },
  { type: 'ecommerce_store', label: 'Loja de Produtos', defaultSubPrefix: 'loja' },
  { type: 'web_app', label: 'App Web Completo', defaultSubPrefix: 'app' },
  { type: 'landing', label: 'Site Institucional', defaultSubPrefix: 'site' },
  { type: 'ecommerce_store', label: 'Marketplace Compra/Venda', defaultSubPrefix: 'vendas' },
  { type: 'church_ministry', label: 'Células & Conferências', defaultSubPrefix: 'ministerio' },
  { type: 'clinic_form', label: 'Triagem & Anamnese', defaultSubPrefix: 'saude' },
  { type: 'event_signup', label: 'Inscrição & Check-in', defaultSubPrefix: 'checkin' },
  { type: 'auth_portal', label: 'Área de Membros VIP', defaultSubPrefix: 'membros' },
  { type: 'web_app', label: 'Painel Cliente com API', defaultSubPrefix: 'apiapp' },
]; // 16

const NICHE_DIMENSIONS = [
  'Psicologia Negra & Afrocentrada',
  'Igreja Evangélica & Ministério Jovem',
  'Clínica Médica & Odontológica',
  'Clínica de Psicologia & Terapia',
  'Loja de Moda, Beleza & Cosméticos',
  'Eletrônicos, Celulares & Informática',
  'Eventos Corporativos & Workshops',
  'Congresso, Retiro & Culto Especial',
  'Cursos Online, Mentorias & Educação',
  'Consultoria Jurídica & Contratos',
  'Imobiliária, Compra & Venda de Imóveis',
  'Veículos, Autopeças & Serviços',
  'Restaurante, Delivery & Gastronomia',
  'Academia, Bem-Estar & Nutrição',
  'Estúdio de Fotografia & Artes Visuais',
  'Agência de Marketing & Tráfego',
  'ONG, Projeto Social & Comunidade',
  'Farmácia, Manipulação & Receituário',
  'Prestação de Serviços & Manutenção',
  'Ateliê, Artesanato & Produtos Locais',
  'Startup SaaS & Tecnologia Web',
  'Finanças, Seguros & Planejamento',
  'Pet Shop & Clínica Veterinária',
  'Música, Produção Cultural & Ingressos',
  'Comércio Geral & Atacado Digital',
]; // 25

const STYLE_DIMENSIONS = [
  'Estética Minimalista Dark Cyan',
  'Visual Claro Editorial Clínico',
  'Design Luxo Dourado & Ébano',
  'Layout Moderno Afrofuturista',
  'Interface Limpa Alta Conversão',
  'Estilo App Mobile Responsivo',
  'Identidade Solene Institucional',
  'Vitrine Catálogo com Carrinho',
  'Documento Oficial Imprimível A4',
  'Portal Seguro com Login e Senha',
  'Formulário Guiado Passo a Passo',
  'Página Rápida Expressa em 1 Bloco',
  'Design Neon Futurista Interativo',
  'Paleta Terrosa Acolhedora Ubuntu',
  'Visual Corporativo Azul Cobalto',
  'Layout Dinâmico para Redes Sociais',
  'Ficha Estruturada com Protocolo',
  'Loja Direta com Checkout Instantâneo',
  'Comprovante Comercial Numerado',
  'Landing Page com Prova Social',
  'Painel Administrativo Integrado',
  'Cartão Digital com Link Curto',
  'Hub Multilink com Cadastro',
  'Experiência Interativa com IA',
  'Sistema Completo Pronto para Produção',
]; // 25

const MODULE_DIMENSIONS = Array.from({ length: 200 }, (_, idx) => {
  const actions = [
    'com geração de link em subdomínio próprio',
    'com API e Token de acesso exclusivos para o cliente',
    'com backup automático e exportação de dados',
    'com formulário de cadastro validado e lista em tempo real',
    'com emissão de recibo e comprovante imprimível',
    'com integração à inteligência Gemini 4 Hydrogen',
    'com área de compra e venda e cálculo de pedido',
    'com tela de registro e login protegida por senha',
    'com confirmação imediata para atendimento via WhatsApp',
    'com painel de métricas e acompanhamento de leads',
  ];
  const extras = [
    'foco em alta velocidade',
    'campos personalizados',
    'leitura clara no celular',
    'identidade visual sob medida',
    'fluxo pronto para divulgação',
    'estrutura organizada em seções',
    'suporte a múltiplos usuários',
    'verificação automática de campos',
    'código de protocolo único',
    'organização profissional de dados',
    'acesso rápido por QR/link',
    'layout adaptado ao segmento',
    'atendimento automatizado',
    'registro histórico completo',
    'gestão centralizada no painel',
    'navegação fluida sem travamentos',
    'controle de permissões por cliente',
    'catálogo estruturado de ofertas',
    'documentação clara para equipe',
    'pronto para uso comercial',
  ];
  const a = actions[idx % actions.length];
  const e = extras[Math.floor(idx / actions.length) % extras.length];
  return `${a} e ${e} (#${idx + 1})`;
}); // 200

// Exact combinatorial count: 16 * 25 * 25 * 200 = 2,000,000
export const TOTAL_ADVANCED_OPTIONS =
  TEMPLATE_DIMENSIONS.length *
  NICHE_DIMENSIONS.length *
  STYLE_DIMENSIONS.length *
  MODULE_DIMENSIONS.length;

function slugifySub(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 26);
}

export function getAdvancedOptionAt(index: number): AdvancedOptionItem {
  const tCount = TEMPLATE_DIMENSIONS.length; // 16
  const nCount = NICHE_DIMENSIONS.length; // 25
  const sCount = STYLE_DIMENSIONS.length; // 25
  const mCount = MODULE_DIMENSIONS.length; // 200

  const mIdx = index % mCount;
  const sIdx = Math.floor(index / mCount) % sCount;
  const nIdx = Math.floor(index / (mCount * sCount)) % nCount;
  const tIdx = Math.floor(index / (mCount * sCount * nCount)) % tCount;

  const tpl = TEMPLATE_DIMENSIONS[tIdx];
  const niche = NICHE_DIMENSIONS[nIdx];
  const style = STYLE_DIMENSIONS[sIdx];
  const moduleDesc = MODULE_DIMENSIONS[mIdx];

  const title = `${tpl.label}: ${niche}`;
  const subHint = `${tpl.defaultSubPrefix}-${slugifySub(niche.split('&')[0])}`.slice(0, 32);

  return {
    id: `adv_${index + 1}`,
    code: `BLB-${String(index + 1).padStart(7, '0')}`,
    templateType: tpl.type,
    templateLabel: tpl.label,
    niche,
    style,
    module: moduleDesc,
    suggestedSubdomain: subHint,
    title,
    prompt: `Construir ${tpl.label} para ${niche}, com ${style}, ${moduleDesc}.`,
  };
}

export function searchAdvancedOptions(
  queryText: string,
  templateFilter: string,
  page: number,
  pageSize = 30
): { items: AdvancedOptionItem[]; totalMatches: number } {
  const cleanQuery = queryText.trim().toLowerCase();
  const hasFilter = templateFilter !== 'Todos';

  if (!cleanQuery && !hasFilter) {
    const start = page * pageSize;
    const end = Math.min(TOTAL_ADVANCED_OPTIONS, start + pageSize);
    const items: AdvancedOptionItem[] = [];
    for (let i = start; i < end; i++) {
      items.push(getAdvancedOptionAt(i));
    }
    return { items, totalMatches: TOTAL_ADVANCED_OPTIONS };
  }

  // Filter indices across dimensions cleanly without scanning 2M objects when unnecessary
  const matchingTemplates = TEMPLATE_DIMENSIONS.map((t, i) => ({ t, i })).filter(
    ({ t }) => !hasFilter || t.type === templateFilter || t.label === templateFilter
  );

  const items: AdvancedOptionItem[] = [];
  const skip = page * pageSize;
  let totalMatches = 0;

  for (const { t, i: tIdx } of matchingTemplates) {
    for (let nIdx = 0; nIdx < NICHE_DIMENSIONS.length; nIdx++) {
      const niche = NICHE_DIMENSIONS[nIdx];
      for (let sIdx = 0; sIdx < STYLE_DIMENSIONS.length; sIdx++) {
        const style = STYLE_DIMENSIONS[sIdx];
        const baseHaystack = `${t.label} ${niche} ${style}`.toLowerCase();
        const baseMatch = !cleanQuery || baseHaystack.includes(cleanQuery);

        if (baseMatch) {
          const baseOffset = ((tIdx * NICHE_DIMENSIONS.length + nIdx) * STYLE_DIMENSIONS.length + sIdx) * MODULE_DIMENSIONS.length;
          if (totalMatches + MODULE_DIMENSIONS.length > skip && items.length < pageSize) {
            const startM = Math.max(0, skip - totalMatches);
            for (let mIdx = startM; mIdx < MODULE_DIMENSIONS.length && items.length < pageSize; mIdx++) {
              items.push(getAdvancedOptionAt(baseOffset + mIdx));
            }
          }
          totalMatches += MODULE_DIMENSIONS.length;
        } else {
          // Check module dimension only if query wasn't already satisfied
          for (let mIdx = 0; mIdx < MODULE_DIMENSIONS.length; mIdx++) {
            const mod = MODULE_DIMENSIONS[mIdx];
            if (`${baseHaystack} ${mod.toLowerCase()}`.includes(cleanQuery)) {
              if (totalMatches >= skip && items.length < pageSize) {
                const idx = ((tIdx * NICHE_DIMENSIONS.length + nIdx) * STYLE_DIMENSIONS.length + sIdx) * MODULE_DIMENSIONS.length + mIdx;
                items.push(getAdvancedOptionAt(idx));
              }
              totalMatches += 1;
            }
          }
        }
      }
    }
  }

  return { items, totalMatches };
}
