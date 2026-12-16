import {
  Anexo,
  Automacao,
  CampoLido,
  Conversa,
  DIA_MS,
  Evento,
  ItemChecklist,
  Leitura,
  LogAutomacao,
  Pais,
  Processo,
  StatusItem,
  TipoDoc,
  Traducao,
  Versao,
  AutorEvento,
} from './models';

const atras = (dias: number) => new Date(Date.now() - dias * DIA_MS);
const adiante = (dias: number) => new Date(Date.now() + dias * DIA_MS);
const horasAtras = (horas: number) => new Date(Date.now() - horas * 3_600_000);

export const TITULOS: Record<TipoDoc, string> = {
  nascimento: 'Certidão de nascimento',
  casamento: 'Certidão de casamento',
  obito: 'Certidão de óbito',
  identidade: 'Documento de identificação',
  apostila: 'Apostila de Haia',
  diploma: 'Diploma e histórico escolar',
};

interface ItemSpec {
  d: TipoDoc;
  p: string;
  s: StatusItem;
  dias?: number;
  ap?: boolean;
  tr?: boolean;
  corr?: string;
}

interface EventoSpec {
  dias: number;
  texto: string;
  autor: AutorEvento;
}

interface ProcessoSpec {
  id: string;
  cliente: string;
  telefone: string;
  email: string;
  pais: Pais;
  tipo: string;
  responsavel: string;
  consentimento?: boolean;
  aberto: number;
  contato: number;
  itens: ItemSpec[];
  eventos: EventoSpec[];
}

function nomeArquivo(tipo: TipoDoc, pessoa: string): string {
  const slug = pessoa
    .replace(/\(.*\)/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${tipo}-${slug}.pdf`;
}

function montarProcesso(spec: ProcessoSpec): Processo {
  const itens: ItemChecklist[] = spec.itens.map((item, indice) => {
    const quando = atras(item.dias ?? spec.contato);
    const arquivo = item.s === 'pendente' ? undefined : nomeArquivo(item.d, item.p);
    const versoes: Versao[] = [];
    if (arquivo && item.s === 'corrigir') {
      versoes.push({ numero: 1, arquivo, quando, autor: 'Cliente', nota: item.corr });
    } else if (arquivo) {
      versoes.push({ numero: 1, arquivo, quando, autor: 'Cliente' });
    }
    return {
      id: `${spec.id}-${indice}`,
      titulo: TITULOS[item.d],
      tipoDoc: item.d,
      pessoa: item.p,
      status: item.s,
      apostila: item.ap ?? false,
      traducao: item.tr ?? (item.d !== 'identidade' && item.d !== 'diploma'),
      arquivo,
      motivoCorrecao: item.corr,
      revisor: item.s === 'aprovado' ? spec.responsavel : undefined,
      versoes,
      atualizadoEm: quando,
    };
  });
  const historico: Evento[] = spec.eventos.map((e) => ({ quando: atras(e.dias), texto: e.texto, autor: e.autor }));
  historico.sort((a, b) => b.quando.getTime() - a.quando.getTime());
  return {
    id: spec.id,
    cliente: spec.cliente,
    telefone: spec.telefone,
    email: spec.email,
    pais: spec.pais,
    tipo: spec.tipo,
    responsavel: spec.responsavel,
    consentimento: spec.consentimento ?? true,
    criadoEm: atras(spec.aberto),
    ultimoContato: atras(spec.contato),
    itens,
    historico,
  };
}

const SPECS: ProcessoSpec[] = [
  {
    id: 'P-2041',
    cliente: 'Marina Albuquerque Rossetti',
    telefone: '(21) 98877-1201',
    email: 'marina.rossetti@exemplo.com',
    pais: 'Itália',
    tipo: 'Cidadania italiana · descendência',
    responsavel: 'Camila Duarte',
    aberto: 26,
    contato: 1,
    itens: [
      { d: 'identidade', p: 'Marina Rossetti (requerente)', s: 'aprovado', dias: 20 },
      { d: 'nascimento', p: 'Marina Rossetti (requerente)', s: 'aprovado', dias: 18 },
      { d: 'nascimento', p: 'Roberto Rossetti Filho (pai)', s: 'aprovado', dias: 15 },
      { d: 'nascimento', p: 'Roberto Rossetti (avô)', s: 'conferencia', dias: 2 },
      { d: 'casamento', p: 'Roberto Rossetti e Ilda Moreira (avós)', s: 'recebido', dias: 1 },
      { d: 'nascimento', p: 'Giuseppe Rossetti (bisavô)', s: 'conferencia', dias: 1 },
      { d: 'obito', p: 'Giuseppe Rossetti (bisavô)', s: 'pendente', dias: 6 },
      { d: 'apostila', p: 'Certidão do bisavô (Itália)', s: 'pendente', dias: 6, ap: true, tr: false },
    ],
    eventos: [
      { dias: 26, texto: 'Processo aberto. Checklist de cidadania italiana aplicado.', autor: 'equipe' },
      { dias: 20, texto: 'Cliente enviou documento de identificação.', autor: 'cliente' },
      { dias: 15, texto: 'Certidões da requerente e do pai aprovadas na conferência.', autor: 'equipe' },
      { dias: 2, texto: 'Cliente enviou a certidão do avô.', autor: 'cliente' },
      { dias: 1, texto: 'Cliente enviou a certidão de casamento dos avós e o extrato do bisavô.', autor: 'cliente' },
      { dias: 1, texto: 'Lembrete automático enviado: faltam óbito e apostila do bisavô.', autor: 'sistema' },
    ],
  },
  {
    id: 'P-2042',
    cliente: 'Lucas Henrique Weber',
    telefone: '(21) 97712-4430',
    email: 'lucas.weber@exemplo.com',
    pais: 'Alemanha',
    tipo: 'Cidadania alemã · descendência',
    responsavel: 'Rafael Lima',
    aberto: 34,
    contato: 9,
    itens: [
      { d: 'identidade', p: 'Lucas Weber (requerente)', s: 'aprovado', dias: 30 },
      { d: 'nascimento', p: 'Lucas Weber (requerente)', s: 'aprovado', dias: 28 },
      { d: 'nascimento', p: 'Klaus Weber (avô)', s: 'corrigir', dias: 9, corr: 'Imagem cortada: falta o carimbo do cartório no rodapé.' },
      { d: 'casamento', p: 'Klaus Weber e Elke Hartmann (avós)', s: 'pendente', dias: 9 },
      { d: 'nascimento', p: 'Friedrich Weber (bisavô)', s: 'pendente', dias: 9 },
      { d: 'apostila', p: 'Certidão do bisavô (Alemanha)', s: 'pendente', dias: 9, ap: true, tr: false },
    ],
    eventos: [
      { dias: 34, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 28, texto: 'Documentos da requerente aprovados.', autor: 'equipe' },
      { dias: 9, texto: 'Certidão do avô devolvida: imagem cortada.', autor: 'equipe' },
      { dias: 9, texto: 'Lembrete automático enviado.', autor: 'sistema' },
    ],
  },
  {
    id: 'P-2043',
    cliente: 'Ana Clara Ferreira',
    telefone: '(21) 99620-8815',
    email: 'anaclara.ferreira@exemplo.com',
    pais: 'Portugal',
    tipo: 'Nacionalidade portuguesa · neta de português',
    responsavel: 'Camila Duarte',
    aberto: 18,
    contato: 2,
    itens: [
      { d: 'identidade', p: 'Ana Clara Ferreira (requerente)', s: 'aprovado', dias: 14 },
      { d: 'nascimento', p: 'Ana Clara Ferreira (requerente)', s: 'aprovado', dias: 14 },
      { d: 'nascimento', p: 'Paulo Ferreira (pai)', s: 'aprovado', dias: 10 },
      { d: 'nascimento', p: 'Joaquim Ferreira (avô)', s: 'aprovado', dias: 8 },
      { d: 'casamento', p: 'Joaquim Ferreira e Rosa Almeida (avós)', s: 'conferencia', dias: 2 },
      { d: 'obito', p: 'Joaquim Ferreira (avô)', s: 'pendente', dias: 3 },
    ],
    eventos: [
      { dias: 18, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 8, texto: 'Certidão do avô aprovada.', autor: 'equipe' },
      { dias: 2, texto: 'Cliente enviou a certidão de casamento dos avós.', autor: 'cliente' },
    ],
  },
  {
    id: 'P-2044',
    cliente: 'Paulo Vittorio Zanetti',
    telefone: '(21) 98104-2297',
    email: 'paulo.zanetti@exemplo.com',
    pais: 'Itália',
    tipo: 'Cidadania italiana · descendência',
    responsavel: 'Rafael Lima',
    consentimento: false,
    aberto: 15,
    contato: 12,
    itens: [
      { d: 'identidade', p: 'Paulo Zanetti (requerente)', s: 'recebido', dias: 12 },
      { d: 'nascimento', p: 'Paulo Zanetti (requerente)', s: 'pendente', dias: 12 },
      { d: 'nascimento', p: 'Mario Zanetti (pai)', s: 'pendente', dias: 12 },
      { d: 'nascimento', p: 'Vittorio Zanetti (avô)', s: 'pendente', dias: 12 },
    ],
    eventos: [
      { dias: 15, texto: 'Processo aberto. Cliente ainda não registrou consentimento para mensagens automáticas.', autor: 'equipe' },
      { dias: 12, texto: 'Cliente enviou o documento de identificação.', autor: 'cliente' },
    ],
  },
  {
    id: 'P-2045',
    cliente: 'Beatriz Moura Campos',
    telefone: '(21) 99231-6670',
    email: 'beatriz.campos@exemplo.com',
    pais: 'Espanha',
    tipo: 'Nacionalidade espanhola · neta de espanhol',
    responsavel: 'Camila Duarte',
    aberto: 12,
    contato: 3,
    itens: [
      { d: 'identidade', p: 'Beatriz Campos (requerente)', s: 'aprovado', dias: 10 },
      { d: 'nascimento', p: 'Beatriz Campos (requerente)', s: 'aprovado', dias: 10 },
      { d: 'nascimento', p: 'Carmen Moura (avó)', s: 'aprovado', dias: 6 },
      { d: 'apostila', p: 'Certidão da avó (Espanha)', s: 'recebido', dias: 3, ap: true, tr: false },
      { d: 'obito', p: 'Manuel Moura (avô)', s: 'conferencia', dias: 3 },
    ],
    eventos: [
      { dias: 12, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 3, texto: 'Cliente enviou o óbito do avô e a apostila.', autor: 'cliente' },
    ],
  },
  {
    id: 'P-2046',
    cliente: 'Fernanda Costa Bellini',
    telefone: '(21) 98450-3302',
    email: 'fernanda.bellini@exemplo.com',
    pais: 'Itália',
    tipo: 'Cidadania italiana · descendência',
    responsavel: 'Rafael Lima',
    aberto: 40,
    contato: 5,
    itens: [
      { d: 'identidade', p: 'Fernanda Bellini (requerente)', s: 'aprovado', dias: 30 },
      { d: 'nascimento', p: 'Fernanda Bellini (requerente)', s: 'aprovado', dias: 30 },
      { d: 'nascimento', p: 'Carlo Bellini (avô)', s: 'aprovado', dias: 22 },
      { d: 'casamento', p: 'Carlo Bellini e Teresa Gallo (avós)', s: 'aprovado', dias: 18 },
      { d: 'apostila', p: 'Certidão do avô (Itália)', s: 'aprovado', dias: 8, ap: true, tr: false },
    ],
    eventos: [
      { dias: 40, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 5, texto: 'Documentação completa. Entrega das traduções agendada.', autor: 'equipe' },
    ],
  },
  {
    id: 'P-2047',
    cliente: 'Ricardo Schmidt Neto',
    telefone: '(21) 97988-5521',
    email: 'ricardo.schmidt@exemplo.com',
    pais: 'Alemanha',
    tipo: 'Cidadania alemã · descendência',
    responsavel: 'Rafael Lima',
    aberto: 9,
    contato: 1,
    itens: [
      { d: 'identidade', p: 'Ricardo Schmidt (requerente)', s: 'aprovado', dias: 7 },
      { d: 'nascimento', p: 'Ricardo Schmidt (requerente)', s: 'aprovado', dias: 7 },
      { d: 'nascimento', p: 'Walter Schmidt (pai)', s: 'recebido', dias: 1 },
      { d: 'casamento', p: 'Walter Schmidt e Ingrid Voss (pais)', s: 'pendente', dias: 4 },
    ],
    eventos: [
      { dias: 9, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 1, texto: 'Cliente enviou a certidão do pai.', autor: 'cliente' },
    ],
  },
  {
    id: 'P-2048',
    cliente: 'Camila Rocha Lombardi',
    telefone: '(21) 98332-7740',
    email: 'camila.lombardi@exemplo.com',
    pais: 'Itália',
    tipo: 'Cidadania italiana · descendência',
    responsavel: 'Camila Duarte',
    aberto: 14,
    contato: 8,
    itens: [
      { d: 'identidade', p: 'Camila Lombardi (requerente)', s: 'pendente', dias: 8 },
      { d: 'nascimento', p: 'Camila Lombardi (requerente)', s: 'pendente', dias: 8 },
      { d: 'nascimento', p: 'Antonio Lombardi (avô)', s: 'pendente', dias: 8 },
      { d: 'apostila', p: 'Certidão do avô (Itália)', s: 'pendente', dias: 8, ap: true, tr: false },
    ],
    eventos: [
      { dias: 14, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 8, texto: 'Cliente pediu um prazo para localizar os documentos.', autor: 'cliente' },
    ],
  },
  {
    id: 'P-2049',
    cliente: 'Gustavo Pires Andrade',
    telefone: '(21) 99871-0045',
    email: 'gustavo.andrade@exemplo.com',
    pais: 'Portugal',
    tipo: 'Nacionalidade portuguesa · filho de português',
    responsavel: 'Rafael Lima',
    aberto: 10,
    contato: 2,
    itens: [
      { d: 'identidade', p: 'Gustavo Andrade (requerente)', s: 'aprovado', dias: 8 },
      { d: 'nascimento', p: 'Gustavo Andrade (requerente)', s: 'aprovado', dias: 8 },
      { d: 'nascimento', p: 'Manuel Andrade (pai)', s: 'corrigir', dias: 2, corr: 'Foto desfocada: o número de registro não ficou legível.' },
      { d: 'casamento', p: 'Manuel Andrade e Lúcia Pires (pais)', s: 'recebido', dias: 2 },
    ],
    eventos: [
      { dias: 10, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 2, texto: 'Certidão do pai devolvida: foto desfocada.', autor: 'equipe' },
    ],
  },
  {
    id: 'P-2050',
    cliente: 'Helena Tavares Ricci',
    telefone: '(21) 98765-9012',
    email: 'helena.ricci@exemplo.com',
    pais: 'Itália',
    tipo: 'Cidadania italiana · descendência',
    responsavel: 'Camila Duarte',
    aberto: 21,
    contato: 4,
    itens: [
      { d: 'identidade', p: 'Helena Ricci (requerente)', s: 'aprovado', dias: 18 },
      { d: 'nascimento', p: 'Helena Ricci (requerente)', s: 'aprovado', dias: 18 },
      { d: 'nascimento', p: 'Sergio Ricci (pai)', s: 'aprovado', dias: 12 },
      { d: 'nascimento', p: 'Enrico Ricci (avô)', s: 'pendente', dias: 4 },
      { d: 'obito', p: 'Enrico Ricci (avô)', s: 'pendente', dias: 4 },
    ],
    eventos: [
      { dias: 21, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 4, texto: 'Lembrete automático enviado: faltam nascimento e óbito do avô.', autor: 'sistema' },
    ],
  },
  {
    id: 'P-2051',
    cliente: 'Matheus Oliveira Brandt',
    telefone: '(21) 97644-1189',
    email: 'matheus.brandt@exemplo.com',
    pais: 'Canadá',
    tipo: 'Imigração · residência permanente',
    responsavel: 'Rafael Lima',
    aberto: 8,
    contato: 6,
    itens: [
      { d: 'identidade', p: 'Matheus Brandt (requerente)', s: 'aprovado', dias: 6 },
      { d: 'nascimento', p: 'Matheus Brandt (requerente)', s: 'recebido', dias: 6 },
      { d: 'casamento', p: 'Matheus Brandt e Júlia Prado (requerente e cônjuge)', s: 'pendente', dias: 6 },
      { d: 'diploma', p: 'Matheus Brandt (graduação em Engenharia)', s: 'pendente', dias: 6 },
    ],
    eventos: [
      { dias: 8, texto: 'Dossiê aberto.', autor: 'equipe' },
      { dias: 6, texto: 'Cliente enviou identificação e certidão própria.', autor: 'cliente' },
    ],
  },
  {
    id: 'P-2052',
    cliente: 'Larissa Nunes Esposito',
    telefone: '(21) 99105-6638',
    email: 'larissa.esposito@exemplo.com',
    pais: 'Itália',
    tipo: 'Cidadania italiana · descendência',
    responsavel: 'Camila Duarte',
    aberto: 6,
    contato: 0,
    itens: [
      { d: 'identidade', p: 'Larissa Esposito (requerente)', s: 'aprovado', dias: 4 },
      { d: 'nascimento', p: 'Larissa Esposito (requerente)', s: 'conferencia', dias: 0 },
      { d: 'nascimento', p: 'Gennaro Esposito (avô)', s: 'conferencia', dias: 0 },
    ],
    eventos: [
      { dias: 6, texto: 'Processo aberto.', autor: 'equipe' },
      { dias: 0, texto: 'Cliente enviou duas certidões pela área do cliente.', autor: 'cliente' },
    ],
  },
];

export function criarProcessos(): Processo[] {
  return SPECS.map(montarProcesso);
}

function hash(texto: string): number {
  let h = 7;
  for (const c of texto) {
    h = (h * 31 + c.charCodeAt(0)) % 100_003;
  }
  return h;
}

const LOCAIS = ['Niterói, RJ', 'Petrópolis, RJ', 'Rio de Janeiro, RJ', 'Campos dos Goytacazes, RJ', 'Juiz de Fora, MG', 'São Paulo, SP'];

function dataTexto(h: number, anoBase: number): string {
  const dia = String((h % 27) + 1).padStart(2, '0');
  const mes = String((h % 12) + 1).padStart(2, '0');
  return `${dia}/${mes}/${anoBase + (h % 14)}`;
}

function anoPorParentesco(pessoa: string): number {
  if (pessoa.includes('bisav')) {
    return 1882;
  }
  if (pessoa.includes('avô') || pessoa.includes('avó') || pessoa.includes('avós')) {
    return 1914;
  }
  if (pessoa.includes('pai') || pessoa.includes('mãe') || pessoa.includes('pais')) {
    return 1944;
  }
  return 1978;
}

function campo(
  chave: string,
  rotulo: string,
  valor: string,
  confianca: number,
  extra: Partial<CampoLido> = {},
): CampoLido {
  return { chave, rotulo, original: valor, lido: valor, confianca, confirmado: false, valor: '', ...extra };
}

function nomeDe(pessoa: string): string {
  return pessoa.replace(/\s*\(.*\)\s*$/, '');
}

export function gerarLeitura(processo: Processo, item: ItemChecklist): Leitura {
  const h = hash(item.id);
  const nome = nomeDe(item.pessoa);
  const ano = anoPorParentesco(item.pessoa);
  const local = LOCAIS[h % LOCAIS.length];
  const matricula = `${String(10_000 + (h % 89_999))} 01 55 ${ano + (h % 10)} 1 ${String(h % 99_999).padStart(5, '0')} 123 ${String(h % 9_999_999).padStart(7, '0')} 11`;
  const baixa = h % 3 !== 0;
  const cabecalho = ['República Federativa do Brasil', 'Registro Civil das Pessoas Naturais'];
  let campos: CampoLido[];
  if (item.tipoDoc === 'casamento') {
    const [a, b] = nome.split(' e ');
    campos = [
      campo('c1', 'Cônjuge', a, 0.97),
      campo('c2', 'Cônjuge', b ?? a, baixa ? 0.74 : 0.96, baixa ? { alerta: 'Sobrenome com acento incomum. Compare com o documento.' } : {}),
      campo('data', 'Data do casamento', dataTexto(h, ano + 22), 0.95),
      campo('local', 'Local', local, 0.93),
      campo('matricula', 'Matrícula', matricula, 0.88, { alerta: 'Número longo: confira dígito a dígito.' }),
    ];
  } else if (item.tipoDoc === 'obito') {
    campos = [
      campo('nome', 'Nome do falecido', nome, 0.97),
      campo('data', 'Data do óbito', dataTexto(h, ano + 70), baixa ? 0.72 : 0.95, baixa ? { alerta: 'Dígito do ano pouco nítido (1 ou 7).' } : {}),
      campo('local', 'Local do óbito', local, 0.92),
      campo('matricula', 'Matrícula', matricula, 0.88, { alerta: 'Número longo: confira dígito a dígito.' }),
    ];
  } else if (item.tipoDoc === 'identidade') {
    campos = [
      campo('nome', 'Nome', nome, 0.98),
      campo('nascimento', 'Data de nascimento', dataTexto(h, ano), 0.96),
      campo('rg', 'Registro geral', `${String(10 + (h % 80))}.${String(h % 999).padStart(3, '0')}.${String(h % 999).padStart(3, '0')}-${h % 9}`, 0.9),
      campo('orgao', 'Órgão emissor', 'DETRAN/RJ', 0.95),
    ];
  } else if (item.tipoDoc === 'diploma') {
    cabecalho[1] = 'Instituição de ensino superior';
    campos = [
      campo('nome', 'Nome do diplomado', nome, 0.97),
      campo('curso', 'Curso', 'Engenharia', 0.95),
      campo('instituicao', 'Instituição', 'Universidade Federal do Rio de Janeiro', 0.92),
      campo('data', 'Data de conclusão', dataTexto(h, 2008), baixa ? 0.76 : 0.95, baixa ? { alerta: 'Data parcialmente coberta pelo carimbo.' } : {}),
      campo('registro', 'Registro do diploma', String(100_000 + (h % 899_999)), 0.87, { alerta: 'Confira o número de registro.' }),
    ];
  } else if (item.tipoDoc === 'apostila') {
    cabecalho[0] = 'Apostila (Convenção de Haia de 5 de outubro de 1961)';
    cabecalho[1] = 'País de emissão do documento';
    campos = [
      campo('pais', 'País', processo.pais, 0.97),
      campo('autoridade', 'Autoridade', 'Autoridade competente do país emissor', 0.9),
      campo('data', 'Data da apostila', dataTexto(h, 2023), 0.94),
      campo('numero', 'Número', String(100_000 + (h % 899_999)), 0.89, { alerta: 'Confira o número no carimbo.' }),
    ];
  } else {
    campos = [
      campo('nome', 'Nome', nome, 0.98),
      campo('nascimento', 'Data de nascimento', dataTexto(h, ano), baixa ? 0.73 : 0.96, baixa ? { alerta: 'Mês manuscrito com traço ambíguo (6 ou 8).' } : {}),
      campo('local', 'Local de nascimento', local, 0.93),
      campo('mae', 'Filiação (mãe)', `${['Maria', 'Ana', 'Rosa', 'Lúcia', 'Teresa'][h % 5]} ${nome.split(' ').slice(-1)[0]}`, 0.9),
      campo('matricula', 'Matrícula', matricula, 0.88, { alerta: 'Número longo: confira dígito a dígito.' }),
    ];
  }
  return {
    itemId: item.id,
    processoId: processo.id,
    titulo: item.titulo,
    tipo: item.tipoDoc,
    idioma: 'Português',
    arquivo: item.arquivo ?? `${item.tipoDoc}.pdf`,
    legibilidade: baixa ? 0.86 : 0.8,
    cabecalho,
    campos,
  };
}

function leituraGiuseppe(processo: Processo, item: ItemChecklist): Leitura {
  return {
    itemId: item.id,
    processoId: processo.id,
    titulo: 'Estratto per riassunto dell’atto di nascita',
    tipo: 'nascimento',
    idioma: 'Italiano',
    arquivo: 'estratto-giuseppe-rossetti.pdf',
    legibilidade: 0.74,
    cabecalho: ['Repubblica Italiana', 'Comune di Treviso · Ufficio dello Stato Civile'],
    campos: [
      campo('nome', 'Nome', 'Giuseppe Rossetti', 0.71, {
        lido: 'Giuseppe Rosetti',
        alerta: 'Letra dobrada pode ter sido lida como simples. Compare com o documento.',
      }),
      campo('nascimento', 'Data de nascimento', '14 marzo 1889', 0.96, { lido: '14/03/1889' }),
      campo('local', 'Local de nascimento', 'Treviso (TV)', 0.94),
      campo('pai', 'Filiação (pai)', 'Antonio Rossetti', 0.9),
      campo('mae', 'Filiação (mãe)', 'Maria Za▒in', 0.52, {
        lido: 'Maria Zanin',
        ilegivel: true,
        alerta: 'Trecho borrado no original. Confirme com o documento físico ou peça nova via.',
      }),
      campo('registro', 'Registro', 'Atto n. 212, Parte I', 0.86, { alerta: 'Número 212 ou 217? Verifique.' }),
    ],
  };
}

function leituraRoberto(processo: Processo, item: ItemChecklist): Leitura {
  return {
    ...gerarLeitura(processo, item),
    campos: [
      campo('nome', 'Nome', 'Roberto Rossetti', 0.99),
      campo('nascimento', 'Data de nascimento', '02/08/1921', 0.97),
      campo('local', 'Local de nascimento', 'Petrópolis, RJ', 0.95),
      campo('mae', 'Filiação (mãe)', 'Giulia Bortolon', 0.93),
      campo('matricula', 'Matrícula', '12345 01 55 1921 1 00088 120 0004431 17', 0.9, { alerta: 'Número longo: confira dígito a dígito.' }),
    ],
    legibilidade: 0.93,
  };
}

const FIXTURES: Record<string, (p: Processo, i: ItemChecklist) => Leitura> = {
  'P-2041-3': leituraRoberto,
  'P-2041-5': leituraGiuseppe,
};

export function criarLeituras(processos: Processo[]): Record<string, Leitura> {
  const mapa: Record<string, Leitura> = {};
  for (const processo of processos) {
    for (const item of processo.itens) {
      if (item.status === 'conferencia') {
        const fixture = FIXTURES[item.id];
        mapa[item.id] = fixture ? fixture(processo, item) : gerarLeitura(processo, item);
      }
    }
  }
  return mapa;
}

function pedido(
  id: string,
  tipo: Traducao['tipo'],
  cliente: string,
  processoId: string | undefined,
  descricao: string,
  paginas: number,
  valor: number,
  status: Traducao['status'],
  entrega: number,
  atualizado: number,
  detalhes: Partial<Traducao> = {},
): Traducao {
  return {
    id,
    tipo,
    cliente,
    processoId,
    descricao,
    paginas,
    juramentada: tipo === 'traducao',
    prazoEntrega: adiante(entrega),
    valor,
    status,
    atualizadoEm: atras(atualizado),
    ...detalhes,
  };
}

export function criarTraducoes(): Traducao[] {
  const it = { idioma: 'Italiano' as const, sentido: 'do-pt' as const };
  const es = { idioma: 'Espanhol' as const, sentido: 'do-pt' as const };
  return [
    pedido('T-301', 'traducao', 'Fernanda Costa Bellini', 'P-2046', 'Certidões da requerente e do avô', 4, 513, 'revisao', 2, 1, it),
    pedido('T-302', 'traducao', 'Marina Albuquerque Rossetti', 'P-2041', 'Certidões da requerente e do pai', 2, 257, 'execucao', 5, 2, it),
    pedido('T-303', 'traducao', 'Ana Clara Ferreira', 'P-2043', 'Certidões do pai e do avô', 2, 216, 'pagamento', 6, 0.8, es),
    pedido('T-304', 'traducao', 'Beatriz Moura Campos', 'P-2045', 'Certidão da requerente e da avó', 2, 216, 'aprovacao', 9, 3, es),
    pedido('T-305', 'traducao', 'Ricardo Schmidt Neto', 'P-2047', 'Certidão da requerente', 1, 169, 'orcamento', 10, 1, { idioma: 'Alemão', sentido: 'do-pt' }),
    pedido('T-306', 'traducao', 'Brasil Fit Franquias', undefined, 'Contrato de franquia (cláusulas e anexos)', 18, 3_240, 'aprovacao', 12, 3, { idioma: 'Inglês', sentido: 'para-pt', juramentada: false }),
    pedido('T-307', 'traducao', 'Dra. Renata Salgado', undefined, 'Diploma e histórico escolar de mestrado', 3, 612, 'orcamento', 9, 2.5, { idioma: 'Inglês', sentido: 'do-pt' }),
    pedido('T-308', 'traducao', 'Estaleiro Baía Sul', undefined, 'Laudo técnico de inspeção naval', 24, 4_860, 'orcamento', 14, 4, { idioma: 'Inglês', sentido: 'para-pt', juramentada: false }),
    pedido('T-309', 'apostila', 'Marina Albuquerque Rossetti', 'P-2041', 'Apostila da certidão do bisavô', 1, 190, 'aprovacao', 8, 2.2),
    pedido('T-310', 'legalizacao', 'Matheus Oliveira Brandt', 'P-2051', 'Legalização consular do diploma', 1, 420, 'execucao', 12, 3),
    pedido('T-311', 'notarial', 'Escritório Moraes & Neto', undefined, 'Certificação de cópias de contrato social', 4, 560, 'pagamento', 4, 1),
    pedido('T-312', 'traducao', 'Fernanda Costa Bellini', 'P-2046', 'Certidão de casamento dos avós', 2, 257, 'concluido', -1, 1, it),
    pedido('T-313', 'traducao', 'Lucas Henrique Weber', 'P-2042', 'Certidão da requerente', 1, 169, 'concluido', -12, 12, { idioma: 'Alemão', sentido: 'do-pt' }),
    pedido('T-314', 'traducao', 'Helena Tavares Ricci', 'P-2050', 'Certidões da requerente e do pai', 2, 257, 'execucao', 7, 3, it),
  ];
}

export function criarAutomacoes(): Automacao[] {
  return [
    {
      id: 'A1',
      gatilho: 'Cliente envia um documento',
      acao: 'Registra no processo e confirma o recebimento',
      canal: 'WhatsApp',
      mensagem: 'Recebemos seu documento! Nossa equipe vai conferir e avisar se precisar de algo.',
      execucoes: 128,
      ativa: true,
    },
    {
      id: 'A2',
      gatilho: 'Documento ilegível ou incompleto',
      acao: 'Pede o reenvio explicando o motivo',
      canal: 'WhatsApp',
      mensagem: 'Precisamos que reenvie o documento: a imagem não ficou legível. Dica: fotografe com boa luz, sem cortar as bordas.',
      execucoes: 34,
      ativa: true,
    },
    {
      id: 'A3',
      gatilho: 'Orçamento sem resposta há 48 horas',
      acao: 'Envia um lembrete gentil ao cliente',
      canal: 'WhatsApp',
      mensagem: 'Olá! Seu orçamento de tradução segue disponível. Posso ajudar com alguma dúvida?',
      execucoes: 57,
      ativa: true,
    },
    {
      id: 'A4',
      gatilho: 'Tradução concluída',
      acao: 'Avisa que o arquivo está disponível na área do cliente',
      canal: 'E-mail',
      mensagem: 'Sua tradução foi concluída. Acesse a área do cliente para baixar os arquivos.',
      execucoes: 41,
      ativa: true,
    },
    {
      id: 'A5',
      gatilho: 'Processo parado há 7 dias por falta de documento',
      acao: 'Alerta o responsável pelo atendimento',
      canal: 'Alerta interno',
      mensagem: 'O processo está parado há 7 dias aguardando documentos do cliente.',
      execucoes: 19,
      ativa: false,
    },
    {
      id: 'A6',
      gatilho: 'Pedido recebido fora do expediente',
      acao: 'Registra o pedido e avisa quando haverá retorno',
      canal: 'WhatsApp',
      mensagem: 'Recebemos seu pedido! Nosso atendimento é de segunda a sexta, das 9h às 19h. Já registramos tudo e retornamos no próximo dia útil.',
      execucoes: 86,
      ativa: true,
    },
  ];
}

export function criarLog(): LogAutomacao[] {
  return [
    { quando: horasAtras(1), automacao: 'Cliente envia um documento', destino: 'Larissa Esposito', resultado: 'enviado', detalhe: 'Confirmação de recebimento enviada.' },
    { quando: horasAtras(3), automacao: 'Pedido recebido fora do expediente', destino: 'Estaleiro Baía Sul', resultado: 'enviado', detalhe: 'Pedido de orçamento registrado às 21h40. Retorno prometido para as 9h.' },
    { quando: horasAtras(5), automacao: 'Orçamento sem resposta há 48 horas', destino: 'Brasil Fit Franquias', resultado: 'enviado', detalhe: 'Lembrete do orçamento T-306.' },
    { quando: horasAtras(26), automacao: 'Documento ilegível ou incompleto', destino: 'Gustavo Andrade', resultado: 'enviado', detalhe: 'Pedido de reenvio da certidão do pai.' },
    { quando: horasAtras(30), automacao: 'Processo parado há 7 dias por falta de documento', destino: 'Responsável: Rafael Lima', resultado: 'alerta', detalhe: 'P-2042 está parado há 9 dias.' },
    { quando: horasAtras(48), automacao: 'Orçamento sem resposta há 48 horas', destino: 'Paulo Zanetti', resultado: 'bloqueado', detalhe: 'Sem consentimento registrado. Mensagem retida para revisão manual.' },
  ];
}

const minutosAtras = (minutos: number) => new Date(Date.now() - minutos * 60_000);

export const AUTO_FORA_EXPEDIENTE =
  'Resposta automática: recebemos seu pedido. Nosso atendimento é de segunda a sexta, das 9h às 19h. Já registramos tudo e retornamos no próximo dia útil.';

export function criarConversas(): Conversa[] {
  return [
    {
      id: 'C-501',
      contato: 'Rodrigo Castellani',
      telefone: '(21) 98155-0412',
      origem: 'Instagram',
      status: 'nova',
      naoLidas: 3,
      pedidoIds: [],
      foraDoExpediente: false,
      mensagens: [
        { de: 'cliente', quando: minutosAtras(28), texto: 'Boa tarde! Vi o perfil de vocês no Instagram. Meu bisavô era italiano, de Treviso. Vocês fazem o processo completo de cidadania?' },
        {
          de: 'cliente',
          quando: minutosAtras(26),
          texto: 'Tenho a certidão de nascimento do meu avô e o meu RG. Seguem as fotos.',
          anexos: [
            { nome: 'nascimento-avo-rodrigo.jpg', tipoDoc: 'nascimento', pessoa: 'Avô', paginas: 1 },
            { nome: 'rg-rodrigo.pdf', tipoDoc: 'identidade', pessoa: 'Rodrigo', paginas: 1 },
          ],
        },
        { de: 'cliente', quando: minutosAtras(25), texto: 'Quanto fica a tradução das duas?' },
      ],
    },
    {
      id: 'C-502',
      contato: 'Aline Fontes',
      telefone: '(21) 99703-2188',
      origem: 'Google',
      status: 'nova',
      naoLidas: 2,
      pedidoIds: [],
      foraDoExpediente: false,
      mensagens: [
        { de: 'cliente', quando: minutosAtras(95), texto: 'Bom dia. Preciso traduzir um contrato de locação do inglês para o português, com tradução juramentada. Pode me passar valor e prazo?' },
        { de: 'cliente', quando: minutosAtras(93), texto: 'Segue o contrato, são 12 páginas.', anexos: [{ nome: 'contrato-locacao-en.pdf', paginas: 12 }] },
      ],
    },
    {
      id: 'C-503',
      contato: 'Henrique Alves',
      telefone: '(21) 98840-7731',
      origem: 'Indicação',
      status: 'atendimento',
      naoLidas: 1,
      pedidoIds: [],
      foraDoExpediente: false,
      mensagens: [
        { de: 'cliente', quando: minutosAtras(1500), texto: 'Preciso legalizar no consulado português um diploma de mestrado. Já tenho o apostilamento.' },
        { de: 'equipe', quando: minutosAtras(1490), texto: 'Perfeito, Henrique. Posso enviar a proposta ainda hoje. Quantos documentos?' },
        { de: 'cliente', quando: minutosAtras(180), texto: 'Apenas o diploma e o histórico escolar: 2 documentos.' },
      ],
    },
    {
      id: 'C-504',
      contato: 'Marina Albuquerque Rossetti',
      telefone: '(21) 98877-1201',
      origem: 'Cliente',
      status: 'atendimento',
      naoLidas: 1,
      processoId: 'P-2041',
      pedidoIds: [],
      foraDoExpediente: false,
      mensagens: [
        {
          de: 'cliente',
          quando: minutosAtras(12),
          texto: 'Camila, consegui a certidão de óbito do bisavô. Está legível?',
          anexos: [{ nome: 'obito-giuseppe-rossetti.pdf', tipoDoc: 'obito', pessoa: 'Giuseppe Rossetti', paginas: 1 }],
        },
      ],
    },
    {
      id: 'C-505',
      contato: 'Caio Nogueira',
      telefone: '(21) 97112-5509',
      origem: 'Site',
      status: 'nova',
      naoLidas: 1,
      pedidoIds: [],
      foraDoExpediente: true,
      mensagens: [
        { de: 'cliente', quando: minutosAtras(660), texto: 'Boa noite. Preciso apostilar a certidão de casamento dos meus pais para usar em Portugal. Quanto custa?' },
        { de: 'sistema', quando: minutosAtras(660), texto: AUTO_FORA_EXPEDIENTE },
      ],
    },
  ];
}

export interface RoteiroConversa {
  contato: string;
  telefone: string;
  origem: string;
  mensagens: { texto: string; anexos?: Anexo[] }[];
}

export const ROTEIROS_CONVERSA: RoteiroConversa[] = [
  {
    contato: 'Patrícia Lemos',
    telefone: '(21) 98266-4017',
    origem: 'Instagram',
    mensagens: [
      { texto: 'Olá! Quero iniciar a cidadania espanhola pela minha avó. Como funciona?' },
      { texto: 'Tenho a certidão dela e a minha. Mando aqui?', anexos: [{ nome: 'nascimento-avo-patricia.pdf', tipoDoc: 'nascimento', pessoa: 'Avó', paginas: 2 }, { nome: 'nascimento-patricia.pdf', tipoDoc: 'nascimento', pessoa: 'Patrícia', paginas: 1 }] },
    ],
  },
  {
    contato: 'Marcelo Duarte',
    telefone: '(21) 99318-0244',
    origem: 'Google',
    mensagens: [
      { texto: 'Boa tarde, preciso de tradução juramentada de um diploma de graduação para o inglês.' },
      { texto: 'São 3 páginas, histórico incluso.', anexos: [{ nome: 'diploma-historico-marcelo.pdf', tipoDoc: 'diploma', pessoa: 'Marcelo', paginas: 3 }] },
    ],
  },
  {
    contato: 'Fernanda Albuquerque',
    telefone: '(21) 98700-5521',
    origem: 'Indicação',
    mensagens: [
      { texto: 'Oi, uma amiga indicou vocês. Preciso da certidão de nascimento traduzida para o alemão, urgente.' },
      { texto: 'Segue o arquivo. Consegue em 48 horas?', anexos: [{ nome: 'nascimento-fernanda.pdf', tipoDoc: 'nascimento', pessoa: 'Fernanda', paginas: 1 }] },
    ],
  },
];
