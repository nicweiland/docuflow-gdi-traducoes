import { Idioma, TipoPedido } from './models';

export type Prazo = 'normal' | 'prioritario' | 'urgente';
export type TipoTexto = 'certidao' | 'pessoal' | 'diploma' | 'contrato' | 'tecnico' | 'judicial';
export type Sentido = 'para-pt' | 'do-pt';
export type ServicoDocumental = Exclude<TipoPedido, 'traducao'>;

export const IDIOMAS: Idioma[] = ['Italiano', 'Alemão', 'Espanhol', 'Inglês', 'Francês', 'Holandês', 'Russo', 'Chinês', 'Árabe'];

export const PRECO_PAGINA: Record<Idioma, number> = {
  Italiano: 95,
  Alemão: 125,
  Espanhol: 80,
  Inglês: 85,
  Francês: 100,
  Holandês: 140,
  Russo: 150,
  Chinês: 170,
  Árabe: 165,
};

export const TIPOS_TEXTO: { id: TipoTexto; label: string; fator: number }[] = [
  { id: 'certidao', label: 'Certidão', fator: 1 },
  { id: 'pessoal', label: 'Documento pessoal', fator: 0.9 },
  { id: 'diploma', label: 'Diploma e histórico escolar', fator: 1.1 },
  { id: 'contrato', label: 'Contrato ou documento jurídico', fator: 1.3 },
  { id: 'tecnico', label: 'Laudo ou texto técnico', fator: 1.35 },
  { id: 'judicial', label: 'Sentença ou texto judicial', fator: 1.25 },
];

export const SENTIDOS: { id: Sentido; label: string; fator: number }[] = [
  { id: 'para-pt', label: 'Para o português', fator: 1 },
  { id: 'do-pt', label: 'Do português', fator: 1.1 },
];

export const PRAZOS: { id: Prazo; label: string; detalhe: string; fator: number; dias: number }[] = [
  { id: 'normal', label: 'Normal', detalhe: '10 dias úteis', fator: 1, dias: 14 },
  { id: 'prioritario', label: 'Prioritário', detalhe: '5 dias úteis', fator: 1.25, dias: 7 },
  { id: 'urgente', label: 'Urgente', detalhe: '48 horas', fator: 1.6, dias: 2 },
];

export const EXTRAS: { id: string; label: string; preco: number }[] = [
  { id: 'apostila', label: 'Acompanhamento da apostila', preco: 90 },
  { id: 'via-fisica', label: 'Via física com envio por correio', preco: 55 },
  { id: 'revisao', label: 'Revisão por segundo tradutor', preco: 70 },
];

export const SERVICOS_DOCUMENTAIS: { id: ServicoDocumental; label: string; preco: number; detalhe: string }[] = [
  { id: 'apostila', label: 'Apostilamento de Haia', preco: 190, detalhe: 'por documento' },
  { id: 'legalizacao', label: 'Legalização consular', preco: 420, detalhe: 'por documento' },
  { id: 'notarial', label: 'Certificação notarial', preco: 140, detalhe: 'por documento' },
];

export const EXTRAS_SERVICO = EXTRAS.filter((e) => e.id === 'via-fisica');

export const FATOR_JURAMENTADA = 1.35;
export const VALOR_MINIMO = 90;

export interface EntradaOrcamento {
  idioma: Idioma;
  sentido: Sentido;
  tipoTexto: TipoTexto;
  paginas: number;
  juramentada: boolean;
  prazo: Prazo;
  extras: string[];
}

export interface EntradaServico {
  servico: ServicoDocumental;
  quantidade: number;
  prazo: Prazo;
  extras: string[];
}

export interface LinhaOrcamento {
  rotulo: string;
  valor: number;
}

export interface ResultadoOrcamento {
  linhas: LinhaOrcamento[];
  total: number;
}

function acrescentarPrazo(subtotal: number, prazo: Prazo, linhas: LinhaOrcamento[]): number {
  const meta = PRAZOS.find((p) => p.id === prazo);
  const fator = meta?.fator ?? 1;
  if (fator <= 1) {
    return subtotal;
  }
  const acrescimo = subtotal * (fator - 1);
  linhas.push({ rotulo: `Prazo ${meta?.label.toLowerCase()}`, valor: acrescimo });
  return subtotal + acrescimo;
}

function acrescentarExtras(subtotal: number, ids: string[], linhas: LinhaOrcamento[]): number {
  let total = subtotal;
  for (const extra of EXTRAS.filter((e) => ids.includes(e.id))) {
    linhas.push({ rotulo: extra.label, valor: extra.preco });
    total += extra.preco;
  }
  return total;
}

function aplicarMinimo(subtotal: number, linhas: LinhaOrcamento[]): number {
  if (subtotal >= VALOR_MINIMO) {
    return subtotal;
  }
  linhas.push({ rotulo: 'Ajuste ao valor mínimo', valor: VALOR_MINIMO - subtotal });
  return VALOR_MINIMO;
}

export function calcularOrcamento(entrada: EntradaOrcamento): ResultadoOrcamento {
  const fatorTipo = TIPOS_TEXTO.find((t) => t.id === entrada.tipoTexto)?.fator ?? 1;
  const sentido = SENTIDOS.find((s) => s.id === entrada.sentido);
  const base = PRECO_PAGINA[entrada.idioma] * entrada.paginas * fatorTipo * (sentido?.fator ?? 1);
  const direcao = entrada.sentido === 'para-pt' ? `${entrada.idioma} → Português` : `Português → ${entrada.idioma}`;
  const linhas: LinhaOrcamento[] = [{ rotulo: `${entrada.paginas} pág. · ${direcao}`, valor: base }];
  let subtotal = base;
  if (entrada.juramentada) {
    const acrescimo = base * (FATOR_JURAMENTADA - 1);
    linhas.push({ rotulo: 'Tradução juramentada', valor: acrescimo });
    subtotal += acrescimo;
  }
  subtotal = acrescentarPrazo(subtotal, entrada.prazo, linhas);
  subtotal = acrescentarExtras(subtotal, entrada.extras, linhas);
  subtotal = aplicarMinimo(subtotal, linhas);
  return { linhas, total: Math.round(subtotal) };
}

export function calcularServico(entrada: EntradaServico): ResultadoOrcamento {
  const meta = SERVICOS_DOCUMENTAIS.find((s) => s.id === entrada.servico);
  const base = (meta?.preco ?? 0) * entrada.quantidade;
  const linhas: LinhaOrcamento[] = [{ rotulo: `${entrada.quantidade} doc. · ${meta?.label ?? ''}`, valor: base }];
  let subtotal = acrescentarPrazo(base, entrada.prazo, linhas);
  subtotal = acrescentarExtras(subtotal, entrada.extras, linhas);
  return { linhas, total: Math.round(subtotal) };
}
