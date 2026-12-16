export type Pais = 'Itália' | 'Alemanha' | 'Portugal' | 'Espanha' | 'Canadá';

export type TipoDoc = 'nascimento' | 'casamento' | 'obito' | 'identidade' | 'apostila' | 'diploma';

export type StatusItem = 'pendente' | 'recebido' | 'conferencia' | 'corrigir' | 'aprovado' | 'rejeitado';

export type StatusTraducao = 'orcamento' | 'aprovacao' | 'pagamento' | 'execucao' | 'revisao' | 'concluido';

export type TipoPedido = 'traducao' | 'apostila' | 'legalizacao' | 'notarial';

export type AutorEvento = 'cliente' | 'equipe' | 'sistema';

export type Idioma = 'Italiano' | 'Alemão' | 'Espanhol' | 'Inglês' | 'Francês' | 'Holandês' | 'Russo' | 'Chinês' | 'Árabe';

export interface ItemChecklist {
  id: string;
  titulo: string;
  tipoDoc: TipoDoc;
  pessoa: string;
  status: StatusItem;
  apostila: boolean;
  traducao: boolean;
  arquivo?: string;
  motivoCorrecao?: string;
  revisor?: string;
  versoes: Versao[];
  atualizadoEm: Date;
}

export interface Versao {
  numero: number;
  arquivo: string;
  quando: Date;
  autor: string;
  nota?: string;
}

export interface Evento {
  quando: Date;
  texto: string;
  autor: AutorEvento;
}

export interface Processo {
  id: string;
  cliente: string;
  telefone: string;
  email: string;
  pais: Pais;
  tipo: string;
  responsavel: string;
  consentimento: boolean;
  criadoEm: Date;
  ultimoContato: Date;
  itens: ItemChecklist[];
  historico: Evento[];
}

export interface Traducao {
  id: string;
  tipo: TipoPedido;
  cliente: string;
  processoId?: string;
  descricao: string;
  idioma?: Idioma;
  sentido?: 'para-pt' | 'do-pt';
  paginas: number;
  juramentada: boolean;
  prazoEntrega: Date;
  valor: number;
  status: StatusTraducao;
  atualizadoEm: Date;
}

export interface CampoLido {
  chave: string;
  rotulo: string;
  original: string;
  lido: string;
  confianca: number;
  alerta?: string;
  ilegivel?: boolean;
  confirmado: boolean;
  valor: string;
}

export interface Leitura {
  itemId: string;
  processoId: string;
  titulo: string;
  tipo: TipoDoc;
  idioma: string;
  arquivo: string;
  legibilidade: number;
  cabecalho: string[];
  campos: CampoLido[];
}

export interface Automacao {
  id: string;
  gatilho: string;
  acao: string;
  canal: 'WhatsApp' | 'E-mail' | 'Alerta interno';
  mensagem: string;
  execucoes: number;
  ativa: boolean;
}

export interface LogAutomacao {
  quando: Date;
  automacao: string;
  destino: string;
  resultado: 'enviado' | 'bloqueado' | 'alerta';
  detalhe: string;
}

export interface MetaStatus {
  label: string;
  classe: string;
}

export interface Anexo {
  nome: string;
  tipoDoc?: TipoDoc;
  pessoa?: string;
  paginas?: number;
  anexado?: boolean;
}

export interface Mensagem {
  de: 'cliente' | 'equipe' | 'sistema';
  texto: string;
  quando: Date;
  anexos?: Anexo[];
}

export type StatusConversa = 'nova' | 'atendimento' | 'convertida' | 'arquivada';

export interface Conversa {
  id: string;
  contato: string;
  telefone: string;
  origem: string;
  status: StatusConversa;
  naoLidas: number;
  processoId?: string;
  pedidoIds: string[];
  foraDoExpediente: boolean;
  mensagens: Mensagem[];
}

export const STATUS_ITEM: Record<StatusItem, MetaStatus> = {
  pendente: { label: 'Ausente', classe: 'tag--warn' },
  recebido: { label: 'Recebido', classe: 'tag--blue' },
  conferencia: { label: 'Em revisão', classe: 'tag--accent' },
  corrigir: { label: 'Correção solicitada', classe: 'tag--gold' },
  aprovado: { label: 'Aprovado', classe: 'tag--ok' },
  rejeitado: { label: 'Rejeitado', classe: 'tag--bad' },
};

export const ETAPAS_TRADUCAO: { id: StatusTraducao; label: string; classe: string }[] = [
  { id: 'orcamento', label: 'Orçamento enviado', classe: 'tag--blue' },
  { id: 'aprovacao', label: 'Aguardando aprovação', classe: 'tag--warn' },
  { id: 'pagamento', label: 'Pagamento pendente', classe: 'tag--gold' },
  { id: 'execucao', label: 'Em execução', classe: 'tag--blue' },
  { id: 'revisao', label: 'Revisão ou retirada', classe: 'tag--gold' },
  { id: 'concluido', label: 'Concluído', classe: 'tag--ok' },
];

export const TIPOS_PEDIDO: { id: TipoPedido; label: string; unidade: string; execucao: string; revisao: string }[] = [
  { id: 'traducao', label: 'Tradução', unidade: 'pág.', execucao: 'Em tradução', revisao: 'Em revisão' },
  { id: 'apostila', label: 'Apostilamento de Haia', unidade: 'doc.', execucao: 'No órgão competente', revisao: 'Aguardando retirada' },
  { id: 'legalizacao', label: 'Legalização consular', unidade: 'doc.', execucao: 'No consulado', revisao: 'Aguardando retirada' },
  { id: 'notarial', label: 'Certificação notarial', unidade: 'doc.', execucao: 'No tabelionato', revisao: 'Aguardando retirada' },
];

export const PAISES: Pais[] = ['Itália', 'Alemanha', 'Portugal', 'Espanha', 'Canadá'];

export const EXPEDIENTE = { dias: [1, 2, 3, 4, 5], inicio: 9, fim: 19 };

export const SEM_RETORNO_HORAS = 48;

export function dentroDoExpediente(diaSemana: number, hora: number): boolean {
  return EXPEDIENTE.dias.includes(diaSemana) && hora >= EXPEDIENTE.inicio && hora < EXPEDIENTE.fim;
}

export function etapaDoPedido(tipo: TipoPedido, status: StatusTraducao): { label: string; classe: string } {
  const base = ETAPAS_TRADUCAO.find((e) => e.id === status) ?? ETAPAS_TRADUCAO[0];
  const meta = TIPOS_PEDIDO.find((t) => t.id === tipo);
  if (status === 'execucao' && meta) {
    return { label: meta.execucao, classe: base.classe };
  }
  if (status === 'revisao' && meta) {
    return { label: meta.revisao, classe: base.classe };
  }
  return { label: base.label, classe: base.classe };
}

export function rotuloTipoPedido(tipo: TipoPedido): string {
  return TIPOS_PEDIDO.find((t) => t.id === tipo)?.label ?? tipo;
}

export function unidadeDoPedido(tipo: TipoPedido): string {
  return TIPOS_PEDIDO.find((t) => t.id === tipo)?.unidade ?? 'un.';
}

export const LIMITE_PARADO_DIAS = 7;

export const DIA_MS = 86_400_000;

export const HORA_MS = 3_600_000;

export function etapaDoProcesso(processo: Processo): string {
  if (processo.itens.every((item) => item.status === 'aprovado')) {
    return 'Documentação completa';
  }
  if (processo.itens.some((item) => item.status === 'pendente' || item.status === 'corrigir' || item.status === 'rejeitado')) {
    return 'Aguardando cliente';
  }
  return 'Em conferência';
}

export function classeEtapa(etapa: string): string {
  if (etapa === 'Documentação completa') {
    return 'tag--ok';
  }
  return etapa === 'Aguardando cliente' ? 'tag--warn' : 'tag--accent';
}

export const EQUIPE = ['Camila Duarte', 'Rafael Lima'];

export const CATEGORIAS_DOC: Record<TipoDoc, string> = {
  nascimento: 'Registro civil',
  casamento: 'Registro civil',
  obito: 'Registro civil',
  identidade: 'Identificação',
  apostila: 'Legalização',
  diploma: 'Acadêmico',
};

export function servicoDoProcesso(processo: Processo): string {
  return processo.tipo.split(' · ')[0];
}

export function pendentesDoProcesso(processo: Processo): number {
  return processo.itens.filter((i) => i.status === 'pendente' || i.status === 'corrigir' || i.status === 'rejeitado').length;
}

export function ultimaAtividade(processo: Processo): string {
  return processo.historico[0]?.texto ?? 'Sem atividade';
}

export interface Tarefa {
  id: string;
  titulo: string;
  detalhe: string;
  responsavel: string;
  prazo: Date;
  atrasada: boolean;
  prioridade: 'alta' | 'media' | 'baixa';
  rota: string[];
  processoId?: string;
}

export function progresso(processo: Processo): { feitos: number; total: number; pct: number } {
  const total = processo.itens.length;
  const feitos = processo.itens.filter((item) => item.status === 'aprovado').length;
  return { feitos, total, pct: total === 0 ? 0 : Math.round((feitos / total) * 100) };
}

export function diasDesde(data: Date): number {
  return Math.floor((Date.now() - data.getTime()) / DIA_MS);
}
