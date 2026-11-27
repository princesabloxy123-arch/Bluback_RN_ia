import { PhotoEditSpec, VideoAspectRatio, VideoEditSpec } from '../types/app';

export type MediaEditorKind = 'photo' | 'video';

export interface MediaEditorOptionItem {
  id: string;
  code: string;
  mediaType: MediaEditorKind;
  category: string;
  title: string;
  summary: string;
  prompt: string;
  photoPreset?: PhotoEditSpec;
  videoPreset?: VideoEditSpec;
}

export const TOTAL_MEDIA_EDITOR_OPTIONS = 2_400;
export const TOTAL_BASIC_MEDIA_EDITOR_OPTIONS = 1_200;

export const MEDIA_EDITOR_CATEGORIES = [
  'Foto · Retoque & Pele Studio HD',
  'Foto · Estética Negra & Afro Gold',
  'Foto · E-commerce, Lojas & Supermercados',
  'Foto · Neon, Cyber & Redes Sociais',
  'Foto · Cinema, Retrô & Preto e Branco',
  'Foto · Molduras, Capas & Posters',
  'Vídeo · Reels, TikTok & Shorts (9:16)',
  'Vídeo · YouTube & Widescreen (16:9)',
  'Vídeo · Color Grading & Efeitos Visuais',
  'Vídeo · Cortes, Slow-Mo & Velocidade',
  'Vídeo · Legendas, Ganchos & Marca d’Água',
  'Vídeo · Clínicas, Lojas & Igrejas',
] as const;

interface PhotoTemplateSeed {
  category: string;
  baseNames: string[];
  intents: string[];
  tones: string[];
  specBase: PhotoEditSpec;
}

interface VideoTemplateSeed {
  category: string;
  baseNames: string[];
  formats: string[];
  goals: string[];
  specBase: VideoEditSpec;
}

const PHOTO_SEEDS: PhotoTemplateSeed[] = [
  {
    category: 'Foto · Retoque & Pele Studio HD',
    baseNames: [
      'Iluminação Softbox Studio',
      'Retrato Executivo Limpo',
      'Correção de Exposição Natural',
      'Pele Suave com Nitidez HD',
      'Luz de Janela Editorial',
      'Realce de Olhos & Sorriso',
      'Equilíbrio Térmico Neutro',
      'Flash Suave de Estúdio',
      'Contraluz Dourada Suave',
      'Book Profissional Clínico',
    ],
    intents: [
      'Perfil Profissional',
      'Consulta & Terapia',
      'Foto Corporativa',
      'Capa de Portfólio',
      'Crachá & Identidade',
      'Redes Sociais',
      'Apresentação Pessoal',
      'Campanha Institucional',
      'Banner Principal',
      'Avatar Alta Definição',
    ],
    tones: ['Natural', 'Quente Suave', 'Frio Limpo', 'Editorial'],
    specBase: {
      presetName: 'Studio HD',
      brightness: 109,
      contrast: 114,
      saturate: 112,
      sepia: 4,
      grayscale: 0,
      hueRotate: 0,
      blur: 0,
      vignette: 0.22,
      duotoneColor: '#38BDF8',
      duotoneOpacity: 0.08,
      glow: 0.18,
      frameStyle: 'editorial',
      caption: '',
    },
  },
  {
    category: 'Foto · Estética Negra & Afro Gold',
    baseNames: [
      'Afro Gold Luminoso',
      'Melanina Realçada Âmbar',
      'Ouro Ancestral Editorial',
      'Brilho Dourado Ubuntu',
      'Terracota & Bronze HD',
      'Luz Solar de Fim de Tarde',
      'Retrato Identidade Negra',
      'Contraste Profundo Ébano',
      'Cobre Quente de Passarela',
      'Estúdio Cultural Afrofuturista',
    ],
    intents: [
      'Ensaio Artístico',
      'Marca Pessoal',
      'Palestra & Evento',
      'Capa Musical',
      'Moda & Beleza',
      'Consultório & Acolhimento',
      'Feed Instagram',
      'Poster Expositivo',
      'Revista Digital',
      'Campanha Cultural',
    ],
    tones: ['Ouro Quente', 'Âmbar Profundo', 'Bronze Suave', 'Afrofuturista'],
    specBase: {
      presetName: 'Afro Gold HD',
      brightness: 108,
      contrast: 120,
      saturate: 128,
      sepia: 20,
      grayscale: 0,
      hueRotate: -4,
      blur: 0,
      vignette: 0.34,
      duotoneColor: '#F59E0B',
      duotoneOpacity: 0.22,
      glow: 0.28,
      frameStyle: 'editorial',
      caption: '',
    },
  },
  {
    category: 'Foto · E-commerce, Lojas & Supermercados',
    baseNames: [
      'Vitrine Branca Ultra Clara',
      'Realce de Produto Oferta',
      'Foco Nítido Alimentos & Hortifrúti',
      'Embalagem Comercial Vibrante',
      'Catálogo Moda & Calçados',
      'Eletrônicos Reflexo Limpo',
      'Padaria & Café Aconchegante',
      'Cosméticos & Farmácia Clean',
      'Selo Promocional de Produto',
      'Banner Loja Online HD',
    ],
    intents: [
      'Card de Produto',
      'Catálogo WhatsApp',
      'Encarte Semanal',
      'Loja Virtual',
      'Mercado & Delivery',
      'Vitrine Destaque',
      'Anúncio Patrocinado',
      'Carrossel de Ofertas',
      'Tabela de Preços',
      'Página de Checkout',
    ],
    tones: ['Branco Puro', 'Alta Saturação', 'Clean Comercial', 'Luxo Escuro'],
    specBase: {
      presetName: 'E-commerce Limpo',
      brightness: 116,
      contrast: 118,
      saturate: 126,
      sepia: 0,
      grayscale: 0,
      hueRotate: 0,
      blur: 0,
      vignette: 0.1,
      duotoneColor: '#10B981',
      duotoneOpacity: 0.06,
      glow: 0.16,
      frameStyle: 'none',
      caption: 'DESTAQUE DA LOJA',
    },
  },
  {
    category: 'Foto · Neon, Cyber & Redes Sociais',
    baseNames: [
      'Neon Cyberpunk Ciano-Magenta',
      'Prisma Holográfico Futurista',
      'Noite Urbana Elétrica',
      'Vaporwave Duotone Intenso',
      'Laser Azul Neural',
      'Reflexo Noturno Tokyo',
      'Gradiente Pop Vibrante',
      'Aura Elétrica de Show',
      'Filtro Criador Tech',
      'Glow Espacial Profundo',
    ],
    intents: [
      'Capa de Reels',
      'Thumbnail YouTube',
      'Story Interativo',
      'Divulgação de Evento',
      'Banner Gamer / Tech',
      'Perfil Criativo',
      'Lançamento Digital',
      'Poster Noturno',
      'Capa de Playlist',
      'Anúncio Impactante',
    ],
    tones: ['Ciano Neon', 'Magenta Glow', 'Roxo Synth', 'Azul Neural'],
    specBase: {
      presetName: 'Neon Cyberpunk',
      brightness: 108,
      contrast: 128,
      saturate: 142,
      sepia: 0,
      grayscale: 0,
      hueRotate: 10,
      blur: 0,
      vignette: 0.45,
      duotoneColor: '#06B6D4',
      duotoneOpacity: 0.28,
      glow: 0.4,
      frameStyle: 'neon-border',
      caption: '',
    },
  },
  {
    category: 'Foto · Cinema, Retrô & Preto e Branco',
    baseNames: [
      'Teal & Orange Cinematográfico',
      'Preto e Branco Dramático',
      'Filme Analógico 35mm',
      'Sépia Nostálgico 90s',
      'Noir Sombrio de Alto Contraste',
      'Documentário Realista',
      'Clássico Prata Suave',
      'Crepúsculo Melancólico',
      'Granulado Editorial Fino',
      'Cinema Independente Europeu',
    ],
    intents: [
      'Fotografia Autoral',
      'Capa de Artigo',
      'Memória de Evento',
      'História da Igreja',
      'Ensaio Documental',
      'Quadro Decorativo',
      'Livro & Editorial',
      'Retrato Clássico',
      'Pôster de Palestra',
      'Galeria Minimalista',
    ],
    tones: ['Teal Cinema', 'Monocromático', 'Analógico Quente', 'Noir Forte'],
    specBase: {
      presetName: 'Editorial Cinema',
      brightness: 103,
      contrast: 125,
      saturate: 106,
      sepia: 14,
      grayscale: 0,
      hueRotate: -6,
      blur: 0,
      vignette: 0.56,
      duotoneColor: '#0EA5E9',
      duotoneOpacity: 0.16,
      glow: 0.14,
      frameStyle: 'editorial',
      caption: '',
    },
  },
  {
    category: 'Foto · Molduras, Capas & Posters',
    baseNames: [
      'Moldura Polaroid com Legenda',
      'Borda Editorial Escura',
      'Quadro Neon Tech',
      'Card de Convite com Tarja',
      'Cartaz Culto & Conferência',
      'Banner Clínica & Atendimento',
      'Capa de E-book com Título',
      'Certificado Fotográfico',
      'Anúncio de Vaga & Cadastro',
      'Cartão Digital de Visitas',
    ],
    intents: [
      'WhatsApp Status',
      'Feed Quadrado',
      'Convite Oficial',
      'Divulgação de Link',
      'Cartaz Impresso',
      'Header de Site',
      'Lembrete de Culto',
      'Aviso Comercial',
      'Comunicado Rápido',
      'Portfólio Visual',
    ],
    tones: ['Polaroid Branca', 'Borda Escura', 'Neon Ciano', 'Minimalista'],
    specBase: {
      presetName: 'Moldura Polaroid',
      brightness: 110,
      contrast: 114,
      saturate: 118,
      sepia: 6,
      grayscale: 0,
      hueRotate: 0,
      blur: 0,
      vignette: 0.22,
      duotoneColor: '#22D3EE',
      duotoneOpacity: 0.1,
      glow: 0.2,
      frameStyle: 'polaroid',
      caption: 'Blubeck Studio HD',
    },
  },
];

const VIDEO_SEEDS: VideoTemplateSeed[] = [
  {
    category: 'Vídeo · Reels, TikTok & Shorts (9:16)',
    baseNames: [
      'Corte Vertical Dinâmico 9:16',
      'Reels Vibrante com Título Topo',
      'Shorts Rápido 1.25x',
      'Gancho Viral 15 Segundos',
      'Clipe Vertical Estúdio Claro',
      'Trend Musical Sincronizada',
      'Tutorial Expresso 9:16',
      'Antes e Depois em Tela Cheia',
      'Depoimento de Cliente Vertical',
      'Chamada para Link na Bio',
    ],
    formats: ['Reels Instagram', 'TikTok Viral', 'YouTube Shorts', 'Status WhatsApp', 'Anúncio Story'],
    goals: ['Retenção 3s', 'Conversão Link', 'Alcance Orgânico', 'Apresentação Rápida'],
    specBase: {
      presetName: 'Reels 9:16 Vibrante',
      brightness: 108,
      contrast: 118,
      saturate: 128,
      sepia: 0,
      grayscale: 0,
      hueRotate: 0,
      playbackRate: 1.15,
      trimStartSec: 0,
      muteAudio: false,
      aspectRatio: '9:16',
      vignette: 0.2,
      tintColor: '#06B6D4',
      tintOpacity: 0.08,
      overlayTitle: 'ASSISTA ATÉ O FINAL',
      overlayPosition: 'top',
    },
  },
  {
    category: 'Vídeo · YouTube & Widescreen (16:9)',
    baseNames: [
      'Widescreen Cinema 16:9',
      'Aula & Palestra Nítida',
      'Vlog Iluminação Equilibrada',
      'Review de Produto 16:9',
      'Entrevista Clínica Profissional',
      'Transmissão de Culto HD',
      'Abertura de Canal com Título',
      'Resumo de Evento Completo',
      'Apresentação de Empresa',
      'Treinamento de Equipe',
    ],
    formats: ['YouTube 16:9', 'Site Institucional', 'Aula Gravada', 'Webinar'],
    goals: ['Clareza Visual', 'Autoridade', 'Audio Limpo', 'Captação de Leads', 'Retenção Média'],
    specBase: {
      presetName: 'YouTube 16:9 Studio',
      brightness: 106,
      contrast: 114,
      saturate: 114,
      sepia: 0,
      grayscale: 0,
      hueRotate: 0,
      playbackRate: 1,
      trimStartSec: 0,
      muteAudio: false,
      aspectRatio: '16:9',
      vignette: 0.25,
      tintColor: '#3B82F6',
      tintOpacity: 0.06,
      overlayTitle: '',
      overlayPosition: 'bottom',
    },
  },
  {
    category: 'Vídeo · Color Grading & Efeitos Visuais',
    baseNames: [
      'Color Grading Cinema Teal',
      'Afro Gold Vídeo Luminoso',
      'Neon Cyberpunk Noturno',
      'Preto e Branco Dramático',
      'Sépia Vintage / VHS Retrô',
      'Contraste Urbano Forte',
      'Luz Dourada de Verão',
      'Filtro Frio Tecnológico',
      'Saturação Tropical Viva',
      'Tom Pastel Acolhedor',
    ],
    formats: ['Clipe Criativo', 'Videoarte', 'Teaser de Marca', 'Moodboard Vídeo'],
    goals: ['Identidade Visual', 'Atmosfera', 'Estilo Moderno', 'Destaque Feed', 'Cinema'],
    specBase: {
      presetName: 'Cinema Color Grading',
      brightness: 104,
      contrast: 126,
      saturate: 120,
      sepia: 12,
      grayscale: 0,
      hueRotate: -5,
      playbackRate: 1,
      trimStartSec: 0,
      muteAudio: false,
      aspectRatio: 'original',
      vignette: 0.45,
      tintColor: '#0EA5E9',
      tintOpacity: 0.16,
      overlayTitle: '',
      overlayPosition: 'bottom',
    },
  },
  {
    category: 'Vídeo · Cortes, Slow-Mo & Velocidade',
    baseNames: [
      'Câmera Lenta Dramática 0.5x',
      'Slow Motion Suave 0.75x',
      'Aceleração Dinâmica 1.25x',
      'Time-Lapse Ágil 1.5x',
      'Hiper-Velocidade 2.0x',
      'Corte Limpo Início em 2s',
      'Corte Curto Mudo para Fundo',
      'Loop Quadrado 1:1 sem Áudio',
      'Ritmo Dinâmico de Bastidores',
      'Highlight Esportivo Lento',
    ],
    formats: ['Corte Preciso', 'Slow-Mo', 'Speed-Up', 'GIF/Loop WebM'],
    goals: ['Tirar Silêncios', 'Enfase Visual', 'Resumo Rápido', 'Vídeo Mudo Site', 'Dinamismo'],
    specBase: {
      presetName: 'Slow Motion 0.75x',
      brightness: 105,
      contrast: 112,
      saturate: 115,
      sepia: 0,
      grayscale: 0,
      hueRotate: 0,
      playbackRate: 0.75,
      trimStartSec: 0,
      muteAudio: false,
      aspectRatio: 'original',
      vignette: 0.18,
      tintColor: '#22D3EE',
      tintOpacity: 0.05,
      overlayTitle: '',
      overlayPosition: 'bottom',
    },
  },
  {
    category: 'Vídeo · Legendas, Ganchos & Marca d’Água',
    baseNames: [
      'Título Superior Chamativo',
      'Rodapé com Marca & Site',
      'Tarja Central de Impacto',
      'Legenda de Oferta Relâmpago',
      'Chamada de Agendamento Clínico',
      'Convite de Evento com Data',
      'Nome do Palestrante / Psicólogo',
      'Selo Loja & Preço Especial',
      'Aviso de Inscrição Aberta',
      'Marca d’Água Profissional',
    ],
    formats: ['Título Topo', 'Legenda Base', 'Overlay Centro', 'Marca Fixa'],
    goals: ['Leitura Sem Som', 'Branding', 'Link na Descrição', 'Aviso Claro', 'Conversão'],
    specBase: {
      presetName: 'Título & Marca',
      brightness: 106,
      contrast: 116,
      saturate: 114,
      sepia: 0,
      grayscale: 0,
      hueRotate: 0,
      playbackRate: 1,
      trimStartSec: 0,
      muteAudio: false,
      aspectRatio: '9:16',
      vignette: 0.24,
      tintColor: '#0284C7',
      tintOpacity: 0.08,
      overlayTitle: 'CADASTRE-SE NO LINK',
      overlayPosition: 'bottom',
    },
  },
  {
    category: 'Vídeo · Clínicas, Lojas & Igrejas',
    baseNames: [
      'Boas-Vindas de Clínica & Terapia',
      'Tour Rápido Supermercado & Loja',
      'Convite de Culto e Ministério',
      'Demonstração de Produto 1:1',
      'Orientação Psicológica Acolhedora',
      'Oferta do Dia Açougue e Hortifrúti',
      'Chamada Congresso & Conferência',
      'Apresentação de Farmácia & Saúde',
      'Vitrine Moda & Acessórios 9:16',
      'Recado Pastoral e Células',
    ],
    formats: ['Clínica', 'Supermercado', 'Loja Física', 'Igreja & Ministério'],
    goals: ['Atrair Clientes', 'Gerar Cadastros', 'Divulgar WhatsApp', 'Aumentar Vendas', 'Comunidade'],
    specBase: {
      presetName: 'Divulgação Comercial',
      brightness: 110,
      contrast: 116,
      saturate: 124,
      sepia: 4,
      grayscale: 0,
      hueRotate: 0,
      playbackRate: 1,
      trimStartSec: 0,
      muteAudio: false,
      aspectRatio: '1:1',
      vignette: 0.2,
      tintColor: '#10B981',
      tintOpacity: 0.08,
      overlayTitle: 'ACESSE NOSSO PAINEL',
      overlayPosition: 'bottom',
    },
  },
];

let cachedMediaOptions: MediaEditorOptionItem[] | null = null;

function buildAllMediaOptions(): MediaEditorOptionItem[] {
  if (cachedMediaOptions) return cachedMediaOptions;

  const list: MediaEditorOptionItem[] = [];
  let idx = 0;

  // Build 1,200 Photo Options + 1,200 Video Options = 2,400 total
  // Interleave or keep balanced so Basic Mode (first 1,200) gets 600 Photo + 600 Video cleanly!
  const photoItems: MediaEditorOptionItem[] = [];
  for (let s = 0; s < PHOTO_SEEDS.length; s++) {
    const seed = PHOTO_SEEDS[s];
    for (let b = 0; b < seed.baseNames.length; b++) {
      for (let i = 0; i < seed.intents.length; i++) {
        for (let t = 0; t < 2; t++) {
          const tone = seed.tones[(b + t) % seed.tones.length];
          const num = photoItems.length + 1;
          const brightnessOffset = (t === 0 ? 0 : 4) + ((b % 3) - 1) * 2;
          const contrastOffset = ((i % 3) - 1) * 3;
          const frameOptions: PhotoEditSpec['frameStyle'][] = ['none', 'editorial', 'neon-border', 'polaroid'];
          const chosenFrame =
            seed.category.includes('Molduras')
              ? frameOptions[(b + i) % frameOptions.length]
              : seed.specBase.frameStyle;

          const title = `${seed.baseNames[b]} — ${seed.intents[i]} (${tone})`;
          const preset: PhotoEditSpec = {
            ...seed.specBase,
            presetName: `${seed.specBase.presetName} · ${tone}`,
            brightness: Math.min(165, Math.max(70, seed.specBase.brightness + brightnessOffset)),
            contrast: Math.min(165, Math.max(75, seed.specBase.contrast + contrastOffset)),
            frameStyle: chosenFrame,
            caption: seed.category.includes('Molduras') || seed.category.includes('E-commerce') ? seed.intents[i] : '',
          };

          photoItems.push({
            id: `edt-photo-${num}`,
            code: `FOT-${String(num).padStart(4, '0')}`,
            mediaType: 'photo',
            category: seed.category,
            title,
            summary: `Brilho ${preset.brightness}% · Contraste ${preset.contrast}% · Saturação ${preset.saturate}% · Moldura ${preset.frameStyle}`,
            prompt: `Aplique na foto anexada o preset de edição "${title}" (${seed.category}): brilho ${preset.brightness}%, contraste ${preset.contrast}%, saturação ${preset.saturate}%, vinheta ${Math.round((preset.vignette ?? 0) * 100)}% e acabamento ${tone}.`,
            photoPreset: preset,
          });
        }
      }
    }
  }

  const videoItems: MediaEditorOptionItem[] = [];
  for (let s = 0; s < VIDEO_SEEDS.length; s++) {
    const seed = VIDEO_SEEDS[s];
    for (let b = 0; b < seed.baseNames.length; b++) {
      for (let f = 0; f < seed.formats.length; f++) {
        for (let g = 0; g < seed.goals.length; g++) {
          const num = videoItems.length + 1;
          const speedChoices = [0.5, 0.75, 1, 1.15, 1.25, 1.5];
          const aspectChoices: VideoAspectRatio[] = ['9:16', '16:9', '1:1', 'original'];
          const speed = seed.category.includes('Velocidade')
            ? speedChoices[b % speedChoices.length]
            : seed.specBase.playbackRate;
          const aspect =
            seed.category.includes('9:16')
              ? '9:16'
              : seed.category.includes('16:9')
                ? '16:9'
                : aspectChoices[(b + f) % aspectChoices.length];

          const title = `${seed.baseNames[b]} — ${seed.formats[f]} (${seed.goals[g]})`;
          const preset: VideoEditSpec = {
            ...seed.specBase,
            presetName: `${seed.specBase.presetName} · ${seed.goals[g]}`,
            playbackRate: speed,
            aspectRatio: aspect,
            muteAudio: seed.baseNames[b].toLowerCase().includes('mudo'),
            overlayTitle:
              seed.category.includes('Legendas') || seed.category.includes('Clínicas') || seed.category.includes('9:16')
                ? seed.goals[g].toUpperCase()
                : '',
          };

          videoItems.push({
            id: `edt-video-${num}`,
            code: `VID-${String(num).padStart(4, '0')}`,
            mediaType: 'video',
            category: seed.category,
            title,
            summary: `Proporção ${preset.aspectRatio} · Velocidade ${preset.playbackRate}x · Brilho ${preset.brightness}% · Contraste ${preset.contrast}%`,
            prompt: `Edite o vídeo com o preset "${title}" (${seed.category}): proporção ${preset.aspectRatio}, velocidade ${preset.playbackRate}x, brilho ${preset.brightness}%, contraste ${preset.contrast}% e acabamento otimizado para ${seed.formats[f]}.`,
            videoPreset: preset,
          });
        }
      }
    }
  }

  // Interleave photo and video so Basic Mode (first 1,200) includes 600 Photo + 600 Video
  const maxLen = Math.max(photoItems.length, videoItems.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < photoItems.length) {
      idx += 1;
      list.push({ ...photoItems[i], code: `EDT-${String(idx).padStart(4, '0')}` });
    }
    if (i < videoItems.length) {
      idx += 1;
      list.push({ ...videoItems[i], code: `EDT-${String(idx).padStart(4, '0')}` });
    }
  }

  cachedMediaOptions = list;
  return cachedMediaOptions;
}

export function searchMediaEditorOptions(
  query: string,
  mediaTypeFilter: 'all' | 'photo' | 'video',
  category: string,
  modeTier: 'basic' | 'advanced',
  page: number,
  pageSize = 30
): {
  items: MediaEditorOptionItem[];
  totalMatches: number;
  tierTotal: number;
} {
  const all = buildAllMediaOptions();
  const tierLimit = modeTier === 'basic' ? TOTAL_BASIC_MEDIA_EDITOR_OPTIONS : all.length;
  const scoped = all.slice(0, tierLimit);
  const q = query.trim().toLowerCase();

  const matches = scoped.filter((item) => {
    if (mediaTypeFilter !== 'all' && item.mediaType !== mediaTypeFilter) return false;
    if (category !== 'Todos' && item.category !== category) return false;
    if (q) {
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const safePage = Math.max(0, page);
  const start = safePage * pageSize;
  return {
    items: matches.slice(start, start + pageSize),
    totalMatches: matches.length,
    tierTotal: tierLimit,
  };
}
