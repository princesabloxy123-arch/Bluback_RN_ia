export interface DddInfo {
  ddd: string;
  state: string;
  uf: string;
  region: string;
  cities: string[];
  timezone: string;
}

export const BRAZIL_DDD_DIRECTORY: Record<string, DddInfo> = {
  '11': { ddd: '11', state: 'São Paulo', uf: 'SP', region: 'Região Metropolitana de São Paulo', cities: ['São Paulo', 'Guarulhos', 'Osasco', 'Santo André', 'São Bernardo do Campo', 'Jundiaí'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '12': { ddd: '12', state: 'São Paulo', uf: 'SP', region: 'Vale do Paraíba e Litoral Norte', cities: ['São José dos Campos', 'Taubaté', 'Jacareí', 'Ubatuba'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '13': { ddd: '13', state: 'São Paulo', uf: 'SP', region: 'Baixada Santista e Vale do Ribeira', cities: ['Santos', 'São Vicente', 'Guarujá', 'Praia Grande'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '14': { ddd: '14', state: 'São Paulo', uf: 'SP', region: 'Centro-Oeste Paulista', cities: ['Bauru', 'Marília', 'Botucatu', 'Jaú'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '15': { ddd: '15', state: 'São Paulo', uf: 'SP', region: 'Região de Sorocaba', cities: ['Sorocaba', 'Itapetininga', 'Itu'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '16': { ddd: '16', state: 'São Paulo', uf: 'SP', region: 'Nordeste Paulista', cities: ['Ribeirão Preto', 'São Carlos', 'Araraquara', 'Franca'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '17': { ddd: '17', state: 'São Paulo', uf: 'SP', region: 'Noroeste Paulista', cities: ['São José do Rio Preto', 'Catanduva', 'Barretos'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '18': { ddd: '18', state: 'São Paulo', uf: 'SP', region: 'Oeste Paulista', cities: ['Presidente Prudente', 'Araçatuba', 'Assis'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '19': { ddd: '19', state: 'São Paulo', uf: 'SP', region: 'Região Metropolitana de Campinas', cities: ['Campinas', 'Piracicaba', 'Limeira', 'Americana'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '21': { ddd: '21', state: 'Rio de Janeiro', uf: 'RJ', region: 'Região Metropolitana do Rio de Janeiro', cities: ['Rio de Janeiro', 'Niterói', 'Duque de Caxias', 'Nova Iguaçu'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '22': { ddd: '22', state: 'Rio de Janeiro', uf: 'RJ', region: 'Norte Fluminense e Região dos Lagos', cities: ['Campos dos Goytacazes', 'Macaé', 'Cabo Frio'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '24': { ddd: '24', state: 'Rio de Janeiro', uf: 'RJ', region: 'Região Serrana e Sul Fluminense', cities: ['Petrópolis', 'Volta Redonda', 'Teresópolis', 'Angra dos Reis'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '27': { ddd: '27', state: 'Espírito Santo', uf: 'ES', region: 'Região Metropolitana de Vitória e Norte', cities: ['Vitória', 'Vila Velha', 'Serra', 'Cariacica'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '28': { ddd: '28', state: 'Espírito Santo', uf: 'ES', region: 'Sul do Espírito Santo', cities: ['Cachoeiro de Itapemirim', 'Guarapari'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '31': { ddd: '31', state: 'Minas Gerais', uf: 'MG', region: 'Região Metropolitana de Belo Horizonte', cities: ['Belo Horizonte', 'Contagem', 'Betim', 'Ipatinga'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '32': { ddd: '32', state: 'Minas Gerais', uf: 'MG', region: 'Zona da Mata Mineira', cities: ['Juiz de Fora', 'Barbacena', 'Ubá'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '33': { ddd: '33', state: 'Minas Gerais', uf: 'MG', region: 'Vale do Rio Doce e Mucuri', cities: ['Governador Valadares', 'Teófilo Otoni'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '34': { ddd: '34', state: 'Minas Gerais', uf: 'MG', region: 'Triângulo Mineiro e Alto Paranaíba', cities: ['Uberlândia', 'Uberaba', 'Patos de Minas'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '35': { ddd: '35', state: 'Minas Gerais', uf: 'MG', region: 'Sul e Sudoeste de Minas', cities: ['Poços de Caldas', 'Pouso Alegre', 'Varginha'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '37': { ddd: '37', state: 'Minas Gerais', uf: 'MG', region: 'Centro-Oeste Mineiro', cities: ['Divinópolis', 'Itaúna', 'Formiga'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '38': { ddd: '38', state: 'Minas Gerais', uf: 'MG', region: 'Norte de Minas e Jequitinhonha', cities: ['Montes Claros', 'Sete Lagoas', 'Diamantina'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '41': { ddd: '41', state: 'Paraná', uf: 'PR', region: 'Região Metropolitana de Curitiba e Litoral', cities: ['Curitiba', 'São José dos Pinhais', 'Paranaguá'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '42': { ddd: '42', state: 'Paraná', uf: 'PR', region: 'Campos Gerais e Centro-Sul', cities: ['Ponta Grossa', 'Guarapuava'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '43': { ddd: '43', state: 'Paraná', uf: 'PR', region: 'Norte do Paraná', cities: ['Londrina', 'Apucarana'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '44': { ddd: '44', state: 'Paraná', uf: 'PR', region: 'Noroeste do Paraná', cities: ['Maringá', 'Umuarama', 'Campo Mourão'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '45': { ddd: '45', state: 'Paraná', uf: 'PR', region: 'Oeste do Paraná', cities: ['Cascavel', 'Foz do Iguaçu', 'Toledo'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '46': { ddd: '46', state: 'Paraná', uf: 'PR', region: 'Sudoeste do Paraná', cities: ['Pato Branco', 'Francisco Beltrão'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '47': { ddd: '47', state: 'Santa Catarina', uf: 'SC', region: 'Norte e Vale do Itajaí', cities: ['Joinville', 'Blumenau', 'Itajaí', 'Balneário Camboriú'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '48': { ddd: '48', state: 'Santa Catarina', uf: 'SC', region: 'Grande Florianópolis e Sul', cities: ['Florianópolis', 'São José', 'Criciúma', 'Tubarão'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '49': { ddd: '49', state: 'Santa Catarina', uf: 'SC', region: 'Oeste e Serra Catarinense', cities: ['Chapecó', 'Lages'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '51': { ddd: '51', state: 'Rio Grande do Sul', uf: 'RS', region: 'Região Metropolitana de Porto Alegre', cities: ['Porto Alegre', 'Canoas', 'Novo Hamburgo', 'São Leopoldo'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '53': { ddd: '53', state: 'Rio Grande do Sul', uf: 'RS', region: 'Sul do Rio Grande do Sul', cities: ['Pelotas', 'Rio Grande', 'Bagé'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '54': { ddd: '54', state: 'Rio Grande do Sul', uf: 'RS', region: 'Serra Gaúcha e Planalto', cities: ['Caxias do Sul', 'Passo Fundo', 'Bento Gonçalves'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '55': { ddd: '55', state: 'Rio Grande do Sul', uf: 'RS', region: 'Centro e Fronteira Oeste', cities: ['Santa Maria', 'Uruguaiana', 'Santo Ângelo'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '61': { ddd: '61', state: 'Distrito Federal e Entorno', uf: 'DF', region: 'Brasília e Região Integrada', cities: ['Brasília', 'Taguatinga', 'Águas Lindas de Goiás'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '62': { ddd: '62', state: 'Goiás', uf: 'GO', region: 'Região Metropolitana de Goiânia', cities: ['Goiânia', 'Aparecida de Goiânia', 'Anápolis'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '63': { ddd: '63', state: 'Tocantins', uf: 'TO', region: 'Todo o Estado do Tocantins', cities: ['Palmas', 'Araguaína', 'Gurupi'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '64': { ddd: '64', state: 'Goiás', uf: 'GO', region: 'Sul e Sudoeste Goiano', cities: ['Rio Verde', 'Itumbiara', 'Caldas Novas'], timezone: 'America/Sao_Paulo (UTC-3)' },
  '65': { ddd: '65', state: 'Mato Grosso', uf: 'MT', region: 'Região Metropolitana de Cuiabá', cities: ['Cuiabá', 'Várzea Grande', 'Cáceres'], timezone: 'America/Cuiaba (UTC-4)' },
  '66': { ddd: '66', state: 'Mato Grosso', uf: 'MT', region: 'Norte e Leste de Mato Grosso', cities: ['Rondonópolis', 'Sinop', 'Sorriso'], timezone: 'America/Cuiaba (UTC-4)' },
  '67': { ddd: '67', state: 'Mato Grosso do Sul', uf: 'MS', region: 'Todo o Estado de Mato Grosso do Sul', cities: ['Campo Grande', 'Dourados', 'Três Lagoas'], timezone: 'America/Campo_Grande (UTC-4)' },
  '68': { ddd: '68', state: 'Acre', uf: 'AC', region: 'Todo o Estado do Acre', cities: ['Rio Branco', 'Cruzeiro do Sul'], timezone: 'America/Rio_Branco (UTC-5)' },
  '69': { ddd: '69', state: 'Rondônia', uf: 'RO', region: 'Todo o Estado de Rondônia', cities: ['Porto Velho', 'Ji-Paraná', 'Ariquemes'], timezone: 'America/Porto_Velho (UTC-4)' },
  '71': { ddd: '71', state: 'Bahia', uf: 'BA', region: 'Região Metropolitana de Salvador', cities: ['Salvador', 'Lauro de Freitas', 'Camaçari'], timezone: 'America/Bahia (UTC-3)' },
  '73': { ddd: '73', state: 'Bahia', uf: 'BA', region: 'Sul e Extremo Sul da Bahia', cities: ['Itabuna', 'Ilhéus', 'Porto Seguro'], timezone: 'America/Bahia (UTC-3)' },
  '74': { ddd: '74', state: 'Bahia', uf: 'BA', region: 'Norte e Centro-Norte Baiano', cities: ['Juazeiro', 'Jacobina'], timezone: 'America/Bahia (UTC-3)' },
  '75': { ddd: '75', state: 'Bahia', uf: 'BA', region: 'Recôncavo e Nordeste Baiano', cities: ['Feira de Santana', 'Alagoinhas'], timezone: 'America/Bahia (UTC-3)' },
  '77': { ddd: '77', state: 'Bahia', uf: 'BA', region: 'Oeste e Sudoeste da Bahia', cities: ['Vitória da Conquista', 'Barreiras'], timezone: 'America/Bahia (UTC-3)' },
  '79': { ddd: '79', state: 'Sergipe', uf: 'SE', region: 'Todo o Estado de Sergipe', cities: ['Aracaju', 'Nossa Senhora do Socorro', 'Lagarto'], timezone: 'America/Maceio (UTC-3)' },
  '81': { ddd: '81', state: 'Pernambuco', uf: 'PE', region: 'Região Metropolitana do Recife e Agreste', cities: ['Recife', 'Jaboatão dos Guararapes', 'Olinda', 'Caruaru'], timezone: 'America/Recife (UTC-3)' },
  '82': { ddd: '82', state: 'Alagoas', uf: 'AL', region: 'Todo o Estado de Alagoas', cities: ['Maceió', 'Arapiraca'], timezone: 'America/Maceio (UTC-3)' },
  '83': { ddd: '83', state: 'Paraíba', uf: 'PB', region: 'Todo o Estado da Paraíba', cities: ['João Pessoa', 'Campina Grande', 'Patos'], timezone: 'America/Fortaleza (UTC-3)' },
  '84': { ddd: '84', state: 'Rio Grande do Norte', uf: 'RN', region: 'Todo o Estado do Rio Grande do Norte', cities: ['Natal', 'Mossoró', 'Parnamirim'], timezone: 'America/Fortaleza (UTC-3)' },
  '85': { ddd: '85', state: 'Ceará', uf: 'CE', region: 'Região Metropolitana de Fortaleza', cities: ['Fortaleza', 'Caucaia', 'Maracanaú'], timezone: 'America/Fortaleza (UTC-3)' },
  '86': { ddd: '86', state: 'Piauí', uf: 'PI', region: 'Norte e Centro-Norte do Piauí', cities: ['Teresina', 'Parnaíba'], timezone: 'America/Fortaleza (UTC-3)' },
  '87': { ddd: '87', state: 'Pernambuco', uf: 'PE', region: 'Sertão Pernambucano', cities: ['Petrolina', 'Garanhuns', 'Serra Talhada'], timezone: 'America/Recife (UTC-3)' },
  '88': { ddd: '88', state: 'Ceará', uf: 'CE', region: 'Interior do Ceará', cities: ['Juazeiro do Norte', 'Sobral', 'Crato'], timezone: 'America/Fortaleza (UTC-3)' },
  '89': { ddd: '89', state: 'Piauí', uf: 'PI', region: 'Sul do Piauí', cities: ['Picos', 'Floriano'], timezone: 'America/Fortaleza (UTC-3)' },
  '91': { ddd: '91', state: 'Pará', uf: 'PA', region: 'Região Metropolitana de Belém', cities: ['Belém', 'Ananindeua', 'Castanhal'], timezone: 'America/Belem (UTC-3)' },
  '92': { ddd: '92', state: 'Amazonas', uf: 'AM', region: 'Região Metropolitana de Manaus', cities: ['Manaus', 'Parintins', 'Itacoatiara'], timezone: 'America/Manaus (UTC-4)' },
  '93': { ddd: '93', state: 'Pará', uf: 'PA', region: 'Oeste do Pará', cities: ['Santarém', 'Itaituba', 'Altamira'], timezone: 'America/Santarem (UTC-3)' },
  '94': { ddd: '94', state: 'Pará', uf: 'PA', region: 'Sudeste do Pará', cities: ['Marabá', 'Parauapebas', 'Redenção'], timezone: 'America/Belem (UTC-3)' },
  '95': { ddd: '95', state: 'Roraima', uf: 'RR', region: 'Todo o Estado de Roraima', cities: ['Boa Vista'], timezone: 'America/Boa_Vista (UTC-4)' },
  '96': { ddd: '96', state: 'Amapá', uf: 'AP', region: 'Todo o Estado do Amapá', cities: ['Macapá', 'Santana'], timezone: 'America/Belem (UTC-3)' },
  '97': { ddd: '97', state: 'Amazonas', uf: 'AM', region: 'Interior do Amazonas', cities: ['Tefé', 'Tabatinga', 'Coari'], timezone: 'America/Manaus (UTC-4)' },
  '98': { ddd: '98', state: 'Maranhão', uf: 'MA', region: 'Norte do Maranhão', cities: ['São Luís', 'São José de Ribamar'], timezone: 'America/Fortaleza (UTC-3)' },
  '99': { ddd: '99', state: 'Maranhão', uf: 'MA', region: 'Centro e Sul do Maranhão', cities: ['Imperatriz', 'Caxias', 'Timon'], timezone: 'America/Fortaleza (UTC-3)' },
};

export const INTERNATIONAL_DDI_DIRECTORY: Record<string, { country: string; code: string; region: string }> = {
  '1': { country: 'Estados Unidos / Canadá', code: '+1', region: 'América do Norte (NANP)' },
  '351': { country: 'Portugal', code: '+351', region: 'Europa Ocidental' },
  '34': { country: 'Espanha', code: '+34', region: 'Europa Ocidental' },
  '44': { country: 'Reino Unido', code: '+44', region: 'Europa' },
  '33': { country: 'França', code: '+33', region: 'Europa' },
  '49': { country: 'Alemanha', code: '+49', region: 'Europa' },
  '39': { country: 'Itália', code: '+39', region: 'Europa' },
  '54': { country: 'Argentina', code: '+54', region: 'América do Sul' },
  '55': { country: 'Brasil', code: '+55', region: 'América do Sul' },
  '56': { country: 'Chile', code: '+56', region: 'América do Sul' },
  '57': { country: 'Colômbia', code: '+57', region: 'América do Sul' },
  '595': { country: 'Paraguai', code: '+595', region: 'América do Sul' },
  '598': { country: 'Uruguai', code: '+598', region: 'América do Sul' },
  '52': { country: 'México', code: '+52', region: 'América do Norte' },
  '81': { country: 'Japão', code: '+81', region: 'Ásia' },
};

export function inspectPublicNumbering(rawInput: string) {
  const digits = rawInput.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    return {
      valid: false,
      error: 'Informe entre 8 e 15 dígitos no padrão E.164 (ex.: +55 11 99999-0000 ou 11 99999-0000).',
    };
  }

  let countryCode = '55';
  let nationalNumber = digits;

  if (rawInput.trim().startsWith('+') || digits.length >= 12) {
    if (digits.startsWith('55') && digits.length >= 12) {
      countryCode = '55';
      nationalNumber = digits.slice(2);
    } else if (digits.startsWith('351') || digits.startsWith('595') || digits.startsWith('598')) {
      countryCode = digits.slice(0, 3);
      nationalNumber = digits.slice(3);
    } else if (digits.startsWith('1') && digits.length === 11) {
      countryCode = '1';
      nationalNumber = digits.slice(1);
    } else if (!digits.startsWith('55')) {
      const twoDigit = digits.slice(0, 2);
      if (INTERNATIONAL_DDI_DIRECTORY[twoDigit]) {
        countryCode = twoDigit;
        nationalNumber = digits.slice(2);
      }
    }
  }

  const ddiInfo = INTERNATIONAL_DDI_DIRECTORY[countryCode] ?? {
    country: `Código Internacional +${countryCode}`,
    code: `+${countryCode}`,
    region: 'Plano Global ITU-T E.164',
  };

  if (countryCode === '55') {
    const ddd = nationalNumber.slice(0, 2);
    const subscriber = nationalNumber.slice(2);
    const dddInfo = BRAZIL_DDD_DIRECTORY[ddd] || null;
    const isMobile = subscriber.length === 9 && subscriber.startsWith('9');
    const isLandline = subscriber.length === 8 && ['2', '3', '4', '5'].includes(subscriber[0]);

    return {
      valid: true,
      e164: `+55${nationalNumber}`,
      country: ddiInfo.country,
      countryCode: '+55',
      ddd: dddInfo ? dddInfo.ddd : ddd,
      state: dddInfo ? `${dddInfo.state} (${dddInfo.uf})` : 'DDD não mapeado na tabela ANATEL',
      region: dddInfo ? dddInfo.region : 'Região desconhecida',
      cities: dddInfo ? dddInfo.cities : [],
      timezone: dddInfo ? dddInfo.timezone : 'America/Sao_Paulo',
      lineType: isMobile
        ? 'Móvel (Serviço Móvel Pessoal - 9 dígitos)'
        : isLandline
          ? 'Fixo (STFC - 8 dígitos)'
          : 'Formato Nacional',
      disclaimer:
        'Análise estrutural baseada exclusivamente em planos públicos de numeração (ITU-T E.164 e ANATEL). Não acessa dispositivos, operadoras privadas ou localização em tempo real de terceiros.',
    };
  }

  return {
    valid: true,
    e164: `+${countryCode}${nationalNumber}`,
    country: ddiInfo.country,
    countryCode: ddiInfo.code,
    ddd: nationalNumber.slice(0, 3),
    state: ddiInfo.region,
    region: ddiInfo.region,
    cities: [],
    timezone: 'Conforme código DDI internacional',
    lineType: 'Numeração Internacional E.164',
    disclaimer:
      'Análise estrutural baseada exclusivamente em planos públicos de numeração ITU-T E.164. Não acessa dispositivos ou localização de terceiros.',
  };
}
