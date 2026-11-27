export interface PsychologyOptionItem {
  id: number;
  code: string;
  track: 'Psicologia Negra' | 'Terapias Clínicas' | 'Psicologia Avançada';
  category: string;
  title: string;
  prompt: string;
}

export const PSYCHOLOGY_CATEGORIES = [
  'Psicologia Negra & Afrocentrada',
  'Identidade, Pertencimento & Ubuntu',
  'Saúde Mental & Letramento Racial',
  'Terapia Cognitivo-Comportamental (TCC)',
  'Psicanálise & Psicodinâmica',
  'Gestalt, Humanismo & Existencial',
  'ACT, DBT & Regulação Emocional',
  'Terapia Sistêmica, Casal & Família',
  'Neuropsicologia & Avaliação Cognitiva',
  'Psicopatologia & Manejo Avançado',
] as const;

type CategoryName = (typeof PSYCHOLOGY_CATEGORIES)[number];

const TRACK_MAP: Record<CategoryName, PsychologyOptionItem['track']> = {
  'Psicologia Negra & Afrocentrada': 'Psicologia Negra',
  'Identidade, Pertencimento & Ubuntu': 'Psicologia Negra',
  'Saúde Mental & Letramento Racial': 'Psicologia Negra',
  'Terapia Cognitivo-Comportamental (TCC)': 'Terapias Clínicas',
  'Psicanálise & Psicodinâmica': 'Terapias Clínicas',
  'Gestalt, Humanismo & Existencial': 'Terapias Clínicas',
  'ACT, DBT & Regulação Emocional': 'Terapias Clínicas',
  'Terapia Sistêmica, Casal & Família': 'Terapias Clínicas',
  'Neuropsicologia & Avaliação Cognitiva': 'Psicologia Avançada',
  'Psicopatologia & Manejo Avançado': 'Psicologia Avançada',
};

const TEMPLATES: Record<CategoryName, { approaches: string[]; focuses: string[]; contexts: string[] }> = {
  'Psicologia Negra & Afrocentrada': {
    approaches: [
      'Acolhimento afrocentrado',
      'Escuta qualificada de memória ancestral',
      'Fortalecimento de subjetividade negra',
      'Prática clínica antirracista',
      'Roda de cuidado e aquilombamento',
      'Elaboração de feridas raciais',
      'Reconstrução de autoimagem positiva',
      'Pedagogia afetiva e territorial',
      'Atenção psicossocial comunitária',
      'Diálogo clínico decolonial',
    ],
    focuses: [
      'impactos subjetivos do racismo cotidiano',
      'valorização da estética e corporeidade negra',
      'isolamento em espaços corporativos e acadêmicos',
      'memória familiar e transmissão intergeracional',
      'pertencimento comunitário e redes de apoio',
      'exaustão emocional por hipervigilância',
      'autonomia afetiva e projetos de vida',
      'infância e adolescência negra na escola',
      'saúde mental da mulher negra',
      'masculinidades negras e cuidado emocional',
    ],
    contexts: ['atendimento individual', 'grupo terapêutico', 'orientação psicoeducativa', 'planejamento de sessão'],
  },
  'Identidade, Pertencimento & Ubuntu': {
    approaches: [
      'Filosofia Ubuntu aplicada à clínica',
      'Construção narrativa identitária',
      'Mapeamento de vínculos de pertencimento',
      'Resgate de referências culturais',
      'Fortalecimento de autoestima coletiva',
      'Prática dialógica de reconhecimento',
      'Mediação de conflitos identitários',
      'Escuta territorial e cultural',
      'Integração história-sujeito',
      'Cultivo de redes solidárias',
    ],
    focuses: [
      'transição de carreira e representatividade',
      'síndrome do impostor em contextos raciais',
      'relacionamentos inter-raciais e diálogo',
      'construção de limites emocionais saudáveis',
      'orgulho identitário na juventude',
      'reconciliação com a própria história',
      'liderança negra e autocuidado',
      'territórios periféricos e potência criativa',
      'espiritualidade e saúde integral',
      'envelhecimento digno e ancestralidade',
    ],
    contexts: ['sessão reflexiva', 'roteiro de acolhimento', 'dinâmica de grupo', 'guia clínico'],
  },
  'Saúde Mental & Letramento Racial': {
    approaches: [
      'Psicoeducação em letramento racial',
      'Análise de determinantes sociais da saúde',
      'Protocolo de escuta não revitimizante',
      'Prevenção ao adoecimento por microagressões',
      'Estratégia de proteção psíquica',
      'Diagnóstico diferencial sensível à cultura',
      'Formulação de caso interseccional',
      'Apoio emocional em ambientes institucionais',
      'Políticas de cuidado e equidade',
      'Supervisão clínica antirracista',
    ],
    focuses: [
      'esgotamento profissional (burnout) e raça',
      'ansiedade social em ambientes excludentes',
      'silenciamento emocional e validação',
      'interseccionalidade de gênero, classe e raça',
      'violência simbólica e reconstrução simbólica',
      'acesso e adesão ao cuidado psicológico',
      'rede familiar e proteção comunitária',
      'violência obstétrica e saúde perinatal',
      'saúde mental universitária',
      'resiliência sem romantização da dor',
    ],
    contexts: ['guia técnico', 'plano terapêutico', 'estudo de caso', 'material de apoio'],
  },
  'Terapia Cognitivo-Comportamental (TCC)': {
    approaches: [
      'Reestruturação cognitiva estruturada',
      'Registro de pensamentos automáticos (RPD)',
      'Exposição gradual com prevenção de resposta',
      'Ativação comportamental progressiva',
      'Identificação de crenças nucleares',
      'Treino de habilidades sociais e assertividade',
      'Resolução estruturada de problemas',
      'Psicoeducação sobre ciclo cognitivo',
      'Experimentos comportamentais guiados',
      'Prevenção de recaídas em TCC',
    ],
    focuses: [
      'transtorno de ansiedade generalizada',
      'episódio depressivo e anedonia',
      'fobia social e medo de avaliação',
      'perfeccionismo clínico e autocrítica',
      'procrastinação crônica e bloqueio',
      'insônia crônica (TCC-I)',
      'ataques de pânico e agorafobia',
      'pensamentos intrusivos e ruminação',
      'estresse pós-traumático',
      'manejo da raiva e impulsividade',
    ],
    contexts: ['protocolo de sessão', 'exercício para o paciente', 'formulação cognitiva', 'técnica prática'],
  },
  'Psicanálise & Psicodinâmica': {
    approaches: [
      'Análise de transferência e contratransferência',
      'Escuta da associação livre',
      'Elaboração de conflitos inconscientes',
      'Interpretação de defesas psíquicas',
      'Trabalho com sonhos e simbolização',
      'Psicoterapia psicodinâmica breve',
      'Análise do narcisismo e ideal de ego',
      'Holding e continência winnicottiana',
      'Elaboração do luto e melancolia',
      'Investigação da repetição sintomática',
    ],
    focuses: [
      'padrões relacionais repetitivos',
      'angústia de separação e abandono',
      'inibição criativa e autossabotagem',
      'conflitos familiares internalizados',
      'sensação de vazio existencial',
      'culpa inconsciente e autopunição',
      'identificação projetiva nos vínculos',
      'transições de fase da vida adulta',
      'luto por perdas significativas',
      'construção de espaço transicional',
    ],
    contexts: ['leitura clínica', 'hipótese psicodinâmica', 'aprofundamento teórico', 'reflexão terapêutica'],
  },
  'Gestalt, Humanismo & Existencial': {
    approaches: [
      'Ampliação de awareness no aqui-e-agora',
      'Experimento da cadeira vazia',
      'Abordagem Centrada na Pessoa (ACP)',
      'Escuta empática incondicional',
      'Logoterapia e busca de sentido',
      'Análise fenomenológica da experiência',
      'Trabalho com polaridades internas',
      'Fechamento de gestalten abertas',
      'Daseinsanalyse e projeto existencial',
      'Contato autêntico e fronteira de contato',
    ],
    focuses: [
      'conflitos não resolvidos com figuras afetivas',
      'crise de propósito e sentido de vida',
      'desconexão corporal e emocional',
      'medo de escolhas e liberdade',
      'dificuldade em dizer não e limites',
      'autenticidade nas relações',
      'ansiedade existencial diante de mudanças',
      'autoaceitação e congruência pessoal',
      'luto e finitude humana',
      'retomada da espontaneidade',
    ],
    contexts: ['experimento clínico', 'perguntas norteadoras', 'síntese fenomenológica', 'prática humanista'],
  },
  'ACT, DBT & Regulação Emocional': {
    approaches: [
      'Desfusão cognitiva em ACT',
      'Clarificação de valores pessoais',
      'Tolerância ao mal-estar (DBT)',
      'Regulação emocional passo a passo',
      'Efetividade interpessoal (DEAR MAN)',
      'Atenção plena e ancoragem somática',
      'Aceitação radical da realidade',
      'Mente sábia e equilíbrio emocional',
      'Autocompaixão baseada em evidências',
      'Ação comprometida orientada a valores',
    ],
    focuses: [
      'desregulação emocional intensa',
      'impulsividade e crises agudas',
      'esquiva experiencial prolongada',
      'dor crônica e adaptação psicológica',
      'medo de rejeição interpessoal',
      'sobrecarga sensorial e estresse',
      'autocrítica severa e vergonha',
      'reconstrução de rotina significativa',
      'estabilidade em momentos de crise',
      'flexibilidade psicológica diária',
    ],
    contexts: ['treino de habilidade', 'roteiro de crise', 'exercício guiado', 'plano semanal'],
  },
  'Terapia Sistêmica, Casal & Família': {
    approaches: [
      'Mapeamento por genograma familiar',
      'Questionamento circular sistêmico',
      'Reestruturação de fronteiras familiares',
      'Terapia Focada nas Emoções para casais',
      'Mediação de comunicação não violenta',
      'Análise de triangulações afetivas',
      'Reframing de padrões interacionais',
      'Aliança parental colaborativa',
      'Terapia narrativa de reautoria',
      'Intervenção em ciclos de conflito',
    ],
    focuses: [
      'desgaste comunicacional no casal',
      'reconstrução de confiança afetiva',
      'conflitos entre gerações na família',
      'adaptação após nascimento de filhos',
      'divórcio respeitoso e coparentalidade',
      'famílias recompostas e novos papéis',
      'dependência emocional no sistema familiar',
      'cuidadores sobrecarregados',
      'lealdades familiares invisíveis',
      'autonomia de jovens adultos',
    ],
    contexts: ['roteiro de sessão conjunta', 'exercício para o casal', 'hipótese sistêmica', 'guia de mediação'],
  },
  'Neuropsicologia & Avaliação Cognitiva': {
    approaches: [
      'Rastreio de funções executivas',
      'Reabilitação cognitiva compensatória',
      'Avaliação de atenção sustentada e alternada',
      'Mapeamento de memória de trabalho',
      'Psicoeducação neurofuncional',
      'Análise de velocidade de processamento',
      'Estratégias de organização externa',
      'Investigação de perfil neurodivergente adulto',
      'Entrevista de anamnese neuropsicológica',
      'Devolutiva clínica clara e acessível',
    ],
    focuses: [
      'TDAH em adultos e gestão de tempo',
      'dificuldades de memória pós-estresse',
      'declínio cognitivo leve no envelhecimento',
      'fadiga executiva e sobrecarga mental',
      'regulação sono-vigília e cognição',
      'adaptação acadêmica e laboral',
      'sequelas cognitivas pós-clínicas',
      'flexibilidade cognitiva e tomada de decisão',
      'controle inibitório e planejamento',
      'compreensão de laudos e encaminhamentos',
    ],
    contexts: ['protocolo de avaliação', 'plano de reabilitação', 'guia de entrevista', 'estratégia compensatória'],
  },
  'Psicopatologia & Manejo Avançado': {
    approaches: [
      'Formulações diagnósticas integradas',
      'Avaliação de risco e plano de segurança',
      'Manejo de comorbidades complexas',
      'Psicofarmacologia colaborativa (interface médica)',
      'Estabilização em transtornos do humor',
      'Avaliação longitudinal de sintomas',
      'Entrevista motivacional avançada',
      'Protocolo baseado em trauma (EMDR/TF-CBT)',
      'Cuidado integrado em rede multidisciplinar',
      'Prevenção de burnout do terapeuta',
    ],
    focuses: [
      'transtorno bipolar e monitoramento de humor',
      'transtorno obsessivo-compulsivo resistente',
      'trauma complexo e dissociação',
      'transtornos alimentares e imagem corporal',
      'dependência química e redução de danos',
      'somatização severa e dor psicogênica',
      'ideação de crise e rede de proteção',
      'transtornos de personalidade em acompanhamento',
      'depressão recorrente de longa duração',
      'adesão terapêutica em casos complexos',
    ],
    contexts: ['estudo avançado', 'diretriz clínica', 'árvore de decisão', 'revisão científica'],
  },
};

export const TOTAL_PSYCHOLOGY_OPTIONS = 10500;

export function getPsychologyOptionByIndex(index: number): PsychologyOptionItem {
  const safeIndex = Math.max(0, Math.min(TOTAL_PSYCHOLOGY_OPTIONS - 1, index));
  const categoryIndex = safeIndex % PSYCHOLOGY_CATEGORIES.length;
  const category = PSYCHOLOGY_CATEGORIES[categoryIndex];
  const tpl = TEMPLATES[category];

  const localIdx = Math.floor(safeIndex / PSYCHOLOGY_CATEGORIES.length);
  const approach = tpl.approaches[localIdx % tpl.approaches.length];
  const focus = tpl.focuses[Math.floor(localIdx / tpl.approaches.length) % tpl.focuses.length];
  const context =
    tpl.contexts[Math.floor(localIdx / (tpl.approaches.length * tpl.focuses.length)) % tpl.contexts.length];
  const cycle =
    Math.floor(localIdx / (tpl.approaches.length * tpl.focuses.length * tpl.contexts.length)) + 1;

  const code = `PSI-${String(safeIndex + 1).padStart(5, '0')}`;
  const title = `${approach}: ${focus} (${context} #${cycle})`;
  const prompt = `Atue como especialista em ${category} (${TRACK_MAP[category]}). Elabore um guia detalhado e ético de ${context} sobre "${approach}" focado em "${focus}", com fundamentação técnica, perguntas reflexivas, exercícios práticos e orientações respeitosas ao cliente.`;

  return {
    id: safeIndex + 1,
    code,
    track: TRACK_MAP[category],
    category,
    title,
    prompt,
  };
}

export function searchPsychologyOptions(
  query: string,
  trackFilter: string,
  categoryFilter: string,
  page: number,
  pageSize = 36
): { items: PsychologyOptionItem[]; totalMatches: number } {
  const cleanQ = query.trim().toLowerCase();
  const hasTrack = trackFilter !== 'Todas';
  const hasCategory = categoryFilter !== 'Todas';

  if (!cleanQ && !hasTrack && !hasCategory) {
    const start = page * pageSize;
    const end = Math.min(TOTAL_PSYCHOLOGY_OPTIONS, start + pageSize);
    const items: PsychologyOptionItem[] = [];
    for (let i = start; i < end; i++) {
      items.push(getPsychologyOptionByIndex(i));
    }
    return { items, totalMatches: TOTAL_PSYCHOLOGY_OPTIONS };
  }

  const matched: PsychologyOptionItem[] = [];
  const skip = page * pageSize;
  let totalMatches = 0;

  for (let i = 0; i < TOTAL_PSYCHOLOGY_OPTIONS; i++) {
    const cat = PSYCHOLOGY_CATEGORIES[i % PSYCHOLOGY_CATEGORIES.length];
    if (hasCategory && cat !== categoryFilter) continue;
    if (hasTrack && TRACK_MAP[cat] !== trackFilter) continue;

    const item = getPsychologyOptionByIndex(i);
    if (
      !cleanQ ||
      item.title.toLowerCase().includes(cleanQ) ||
      item.category.toLowerCase().includes(cleanQ) ||
      item.track.toLowerCase().includes(cleanQ) ||
      item.code.toLowerCase().includes(cleanQ)
    ) {
      if (totalMatches >= skip && matched.length < pageSize) {
        matched.push(item);
      }
      totalMatches++;
    }
  }

  return { items: matched, totalMatches };
}
