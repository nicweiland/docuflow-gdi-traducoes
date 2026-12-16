import { ItemChecklist, Pais, TipoDoc } from './models';

export interface ItemModelo {
  d: TipoDoc;
  pessoa: string;
  apostila?: boolean;
  traducao?: boolean;
}

export interface ModeloChecklist {
  pais: Pais;
  tipo: string;
  itens: (nome: string) => ItemModelo[];
}

export const TITULOS_DOC: Record<TipoDoc, string> = {
  nascimento: 'Certidão de nascimento',
  casamento: 'Certidão de casamento',
  obito: 'Certidão de óbito',
  identidade: 'Documento de identificação',
  apostila: 'Apostila de Haia',
  diploma: 'Diploma e histórico escolar',
};

export const MODELOS: ModeloChecklist[] = [
  {
    pais: 'Itália',
    tipo: 'Cidadania italiana · descendência',
    itens: (nome) => [
      { d: 'identidade', pessoa: `${nome} (requerente)`, traducao: false },
      { d: 'nascimento', pessoa: `${nome} (requerente)` },
      { d: 'nascimento', pessoa: 'Genitor na linha de descendência' },
      { d: 'nascimento', pessoa: 'Avô ou avó na linha de descendência' },
      { d: 'casamento', pessoa: 'Casamento dos ascendentes' },
      { d: 'nascimento', pessoa: 'Ascendente italiano' },
      { d: 'obito', pessoa: 'Ascendente italiano' },
      { d: 'apostila', pessoa: 'Certidões italianas', apostila: true, traducao: false },
    ],
  },
  {
    pais: 'Alemanha',
    tipo: 'Cidadania alemã · descendência',
    itens: (nome) => [
      { d: 'identidade', pessoa: `${nome} (requerente)`, traducao: false },
      { d: 'nascimento', pessoa: `${nome} (requerente)` },
      { d: 'nascimento', pessoa: 'Genitor na linha de descendência' },
      { d: 'casamento', pessoa: 'Casamento dos ascendentes' },
      { d: 'nascimento', pessoa: 'Ascendente alemão' },
      { d: 'apostila', pessoa: 'Certidões alemãs', apostila: true, traducao: false },
    ],
  },
  {
    pais: 'Portugal',
    tipo: 'Nacionalidade portuguesa · descendência',
    itens: (nome) => [
      { d: 'identidade', pessoa: `${nome} (requerente)`, traducao: false },
      { d: 'nascimento', pessoa: `${nome} (requerente)` },
      { d: 'nascimento', pessoa: 'Genitor na linha de descendência' },
      { d: 'nascimento', pessoa: 'Ascendente português' },
      { d: 'casamento', pessoa: 'Casamento dos ascendentes' },
    ],
  },
  {
    pais: 'Espanha',
    tipo: 'Nacionalidade espanhola · descendência',
    itens: (nome) => [
      { d: 'identidade', pessoa: `${nome} (requerente)`, traducao: false },
      { d: 'nascimento', pessoa: `${nome} (requerente)` },
      { d: 'nascimento', pessoa: 'Ascendente espanhol' },
      { d: 'obito', pessoa: 'Ascendente espanhol' },
      { d: 'apostila', pessoa: 'Certidões espanholas', apostila: true, traducao: false },
    ],
  },
  {
    pais: 'Canadá',
    tipo: 'Imigração · residência permanente',
    itens: (nome) => [
      { d: 'identidade', pessoa: `${nome} (requerente)`, traducao: false },
      { d: 'nascimento', pessoa: `${nome} (requerente)` },
      { d: 'casamento', pessoa: 'Requerente e cônjuge (se aplicável)' },
      { d: 'diploma', pessoa: `${nome} (graduação)`, traducao: false },
    ],
  },
];

export function modeloDoPais(pais: Pais): ModeloChecklist {
  return MODELOS.find((m) => m.pais === pais) ?? MODELOS[0];
}

export function montarItens(processoId: string, modelo: ModeloChecklist, nome: string): ItemChecklist[] {
  const agora = new Date();
  return modelo.itens(nome).map((item, indice) => ({
    id: `${processoId}-${indice}`,
    titulo: TITULOS_DOC[item.d],
    tipoDoc: item.d,
    pessoa: item.pessoa,
    status: 'pendente',
    apostila: item.apostila ?? false,
    traducao: item.traducao ?? true,
    versoes: [],
    atualizadoEm: agora,
  }));
}
