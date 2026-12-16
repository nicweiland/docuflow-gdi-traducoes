import { Injectable, computed, signal } from '@angular/core';
import {
  AUTO_FORA_EXPEDIENTE,
  ROTEIROS_CONVERSA,
  criarAutomacoes,
  criarConversas,
  criarLeituras,
  criarLog,
  criarProcessos,
  criarTraducoes,
  gerarLeitura,
} from './demo-data';
import {
  Anexo,
  AutorEvento,
  Conversa,
  DIA_MS,
  ETAPAS_TRADUCAO,
  HORA_MS,
  ItemChecklist,
  LIMITE_PARADO_DIAS,
  Leitura,
  LogAutomacao,
  Processo,
  SEM_RETORNO_HORAS,
  StatusTraducao,
  Tarefa,
  TipoDoc,
  Traducao,
  dentroDoExpediente,
  diasDesde,
  etapaDoProcesso,
  pendentesDoProcesso,
} from './models';

import { modeloDoPais, montarItens, TITULOS_DOC } from './modelos-checklist';

const AVISO_MS = 3000;
const CONFIANCA_ALTA = 0.9;
const JANELA_PRAZOS_DIAS = 14;

export interface ItemDaFila {
  processo: Processo;
  item: ItemChecklist;
  leitura: Leitura;
}

export interface Atividade {
  quando: Date;
  texto: string;
  autor: AutorEvento;
  cliente: string;
  processoId: string;
}

export interface Cliente {
  nome: string;
  processoId?: string;
  pais?: string;
  servico?: string;
  responsavel?: string;
  telefone?: string;
  email?: string;
  consentimento?: boolean;
  cadastrado?: boolean;
  pedidos: number;
  valorAberto: number;
  ultimoContato: Date;
}

export interface NovoCliente {
  nome: string;
  telefone: string;
  email: string;
  consentimento: boolean;
}

export interface ClienteCadastro extends NovoCliente {
  criadoEm: Date;
}

export interface NovoCaso {
  cliente: string;
  telefone: string;
  email: string;
  pais: Processo['pais'];
  responsavel: string;
  consentimento: boolean;
}

export interface LinhaFinanceira {
  pedido: Traducao;
  situacao: 'proposta' | 'aguardando' | 'pago';
}

export interface Configuracao {
  exigirConsentimento: boolean;
}

@Injectable({ providedIn: 'root' })
export class DocuStore {
  readonly processos = signal<Processo[]>(criarProcessos());
  readonly traducoes = signal<Traducao[]>(criarTraducoes());
  readonly leituras = signal<Record<string, Leitura>>(criarLeituras(this.processos()));
  readonly automacoes = signal(criarAutomacoes());
  readonly log = signal<LogAutomacao[]>(criarLog());
  readonly config = signal<Configuracao>({ exigirConsentimento: true });
  readonly conversas = signal<Conversa[]>(criarConversas());
  readonly clientesCadastrados = signal<ClienteCadastro[]>([]);
  readonly aviso = signal('');
  private temporizador?: ReturnType<typeof setTimeout>;
  private roteiro = 0;

  readonly naoLidas = computed(() =>
    this.conversas()
      .filter((c) => c.status !== 'arquivada')
      .reduce((soma, c) => soma + c.naoLidas, 0),
  );

  readonly fila = computed<ItemDaFila[]>(() => {
    const leituras = this.leituras();
    const itens: ItemDaFila[] = [];
    for (const processo of this.processos()) {
      for (const item of processo.itens) {
        const leitura = leituras[item.id];
        if (item.status === 'conferencia' && leitura) {
          itens.push({ processo, item, leitura });
        }
      }
    }
    return itens;
  });

  readonly parados = computed(() =>
    this.processos()
      .filter((p) => diasDesde(p.ultimoContato) >= LIMITE_PARADO_DIAS && pendentesDoProcesso(p) > 0)
      .sort((a, b) => a.ultimoContato.getTime() - b.ultimoContato.getTime()),
  );

  readonly semRetorno = computed(() => {
    const limite = Date.now() - SEM_RETORNO_HORAS * HORA_MS;
    const lista = this.traducoes().filter(
      (t) => (t.status === 'orcamento' || t.status === 'aprovacao') && t.atualizadoEm.getTime() <= limite,
    );
    return { lista, valor: lista.reduce((soma, t) => soma + t.valor, 0) };
  });

  readonly kpis = computed(() => {
    const processos = this.processos();
    const ativos = processos.filter((p) => etapaDoProcesso(p) !== 'Documentação completa');
    const pedidos = this.traducoes();
    return {
      ativos: ativos.length,
      completos: processos.length - ativos.length,
      documentosPendentes: ativos.reduce((soma, p) => soma + pendentesDoProcesso(p), 0),
      conferencia: this.fila().length,
      traducoesEmAndamento: pedidos.filter((t) => t.tipo === 'traducao' && (t.status === 'execucao' || t.status === 'revisao')).length,
      emExecucao: pedidos.filter((t) => t.status === 'execucao' || t.status === 'revisao').length,
      aguardandoCliente: pedidos.filter((t) => t.status === 'orcamento' || t.status === 'aprovacao' || t.status === 'pagamento').length,
      valorAberto: pedidos.filter((t) => t.status !== 'concluido').reduce((soma, t) => soma + t.valor, 0),
    };
  });

  readonly prazos = computed(() => {
    const limite = Date.now() + JANELA_PRAZOS_DIAS * DIA_MS;
    return this.traducoes()
      .filter((t) => t.status !== 'concluido' && t.status !== 'orcamento' && t.prazoEntrega.getTime() <= limite)
      .sort((a, b) => a.prazoEntrega.getTime() - b.prazoEntrega.getTime());
  });

  readonly atividade = computed<Atividade[]>(() =>
    this.processos()
      .flatMap((p) => p.historico.map((e) => ({ ...e, cliente: p.cliente, processoId: p.id })))
      .sort((a, b) => b.quando.getTime() - a.quando.getTime()),
  );

  readonly envios = computed(() =>
    this.processos()
      .flatMap((p) =>
        p.itens
          .filter((i) => i.versoes.length > 0)
          .map((i) => ({ processo: p, item: i, versao: i.versoes[i.versoes.length - 1] })),
      )
      .sort((a, b) => b.versao.quando.getTime() - a.versao.quando.getTime()),
  );

  readonly tarefas = computed<Tarefa[]>(() => {
    const agora = Date.now();
    const lista: Tarefa[] = [];
    const montar = (base: Omit<Tarefa, 'atrasada' | 'prioridade'>): Tarefa => {
      const restante = base.prazo.getTime() - agora;
      const prioridade = restante < 0 ? 'alta' : restante < 2 * DIA_MS ? 'media' : 'baixa';
      return { ...base, atrasada: restante < 0, prioridade };
    };
    for (const p of this.processos()) {
      for (const i of p.itens) {
        const base = { responsavel: p.responsavel, processoId: p.id };
        if (i.status === 'pendente') {
          lista.push(montar({ ...base, id: `tk-${i.id}`, titulo: `Solicitar ${i.titulo.toLowerCase()}`, detalhe: `${p.cliente} · ${i.pessoa}`, prazo: new Date(i.atualizadoEm.getTime() + 14 * DIA_MS), rota: ['/dossies', p.id] }));
        } else if (i.status === 'corrigir' || i.status === 'rejeitado') {
          lista.push(montar({ ...base, id: `tk-${i.id}`, titulo: `Cobrar reenvio: ${i.titulo.toLowerCase()}`, detalhe: `${p.cliente} · ${i.pessoa}`, prazo: new Date(i.atualizadoEm.getTime() + 10 * DIA_MS), rota: ['/dossies', p.id] }));
        } else if (i.status === 'recebido') {
          lista.push(montar({ ...base, id: `tk-${i.id}`, titulo: `Iniciar revisão: ${i.titulo.toLowerCase()}`, detalhe: `${p.cliente} · ${i.pessoa}`, prazo: new Date(i.atualizadoEm.getTime() + 3 * DIA_MS), rota: ['/dossies', p.id] }));
        } else if (i.status === 'conferencia') {
          lista.push(montar({ ...base, id: `tk-${i.id}`, titulo: `Validar ${i.titulo.toLowerCase()}`, detalhe: `${p.cliente} · ${i.pessoa}`, prazo: new Date(i.atualizadoEm.getTime() + 3 * DIA_MS), rota: ['/conferencia', i.id] }));
        }
      }
    }
    for (const t of this.traducoes()) {
      const responsavel = this.porId(t.processoId)?.responsavel ?? 'Atendimento';
      const base = { responsavel, processoId: t.processoId, rota: ['/orcamentos'] };
      if (t.status === 'orcamento' || t.status === 'aprovacao') {
        lista.push(montar({ ...base, id: `tk-${t.id}`, titulo: `Retomar contato sobre ${t.id}`, detalhe: `${t.cliente} · ${t.descricao}`, prazo: new Date(t.atualizadoEm.getTime() + 4 * DIA_MS) }));
      } else if (t.status === 'pagamento') {
        lista.push(montar({ ...base, id: `tk-${t.id}`, titulo: `Confirmar pagamento de ${t.id}`, detalhe: `${t.cliente} · ${t.descricao}`, prazo: new Date(t.atualizadoEm.getTime() + 4 * DIA_MS) }));
      } else if (t.status === 'revisao') {
        lista.push(montar({ ...base, id: `tk-${t.id}`, titulo: `Entregar ${t.id}`, detalhe: `${t.cliente} · ${t.descricao}`, prazo: t.prazoEntrega }));
      }
    }
    return lista.sort((a, b) => a.prazo.getTime() - b.prazo.getTime());
  });

  readonly clientes = computed<Cliente[]>(() => {
    const mapa = new Map<string, Cliente>();
    for (const c of this.clientesCadastrados()) {
      mapa.set(c.nome, {
        nome: c.nome,
        telefone: c.telefone,
        email: c.email,
        consentimento: c.consentimento,
        cadastrado: true,
        pedidos: 0,
        valorAberto: 0,
        ultimoContato: c.criadoEm,
      });
    }
    for (const p of this.processos()) {
      mapa.set(p.cliente, {
        nome: p.cliente,
        processoId: p.id,
        pais: p.pais,
        servico: p.tipo.split(' · ')[0],
        responsavel: p.responsavel,
        telefone: p.telefone,
        email: p.email,
        consentimento: p.consentimento,
        pedidos: 0,
        valorAberto: 0,
        ultimoContato: p.ultimoContato,
      });
    }
    for (const t of this.traducoes()) {
      const atual = mapa.get(t.cliente) ?? { nome: t.cliente, pedidos: 0, valorAberto: 0, ultimoContato: t.atualizadoEm };
      atual.pedidos += 1;
      atual.valorAberto += t.status === 'concluido' ? 0 : t.valor;
      if (t.atualizadoEm > atual.ultimoContato) {
        atual.ultimoContato = t.atualizadoEm;
      }
      mapa.set(t.cliente, atual);
    }
    return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  });

  readonly financeiro = computed<LinhaFinanceira[]>(() =>
    this.traducoes().map((pedido) => ({
      pedido,
      situacao: pedido.status === 'orcamento' || pedido.status === 'aprovacao' ? 'proposta' : pedido.status === 'pagamento' ? 'aguardando' : 'pago',
    })),
  );

  porId(id: string | undefined): Processo | undefined {
    return this.processos().find((p) => p.id === id);
  }

  itemPorId(itemId: string): { processo: Processo; item: ItemChecklist } | undefined {
    for (const processo of this.processos()) {
      const item = processo.itens.find((i) => i.id === itemId);
      if (item) {
        return { processo, item };
      }
    }
    return undefined;
  }

  notificar(texto: string): void {
    this.aviso.set(texto);
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.aviso.set(''), AVISO_MS);
  }

  alternarConfig(chave: keyof Configuracao): void {
    this.config.update((c) => ({ ...c, [chave]: !c[chave] }));
  }

  receberArquivo(processoId: string, itemId: string, nomeArquivo: string, autor = 'Cliente'): void {
    const processo = this.porId(processoId);
    const item = processo?.itens.find((i) => i.id === itemId);
    if (!processo || !item) {
      return;
    }
    const versao = { numero: item.versoes.length + 1, arquivo: nomeArquivo, quando: new Date(), autor };
    this.alterar(processoId, itemId, { status: 'recebido', arquivo: nomeArquivo, motivoCorrecao: undefined, versoes: [...item.versoes, versao] });
    this.registrar(processoId, `${autor === 'Cliente' ? 'Cliente enviou' : 'Equipe anexou'}: ${item.titulo} (${item.pessoa}), versão ${versao.numero}.`, autor === 'Cliente' ? 'cliente' : 'equipe');
    this.registrarAutomacao('Cliente envia um documento', processo, 'Confirmação de recebimento enviada.');
  }

  enviarParaConferencia(processoId: string, itemId: string): void {
    const processo = this.porId(processoId);
    const item = processo?.itens.find((i) => i.id === itemId);
    if (!processo || !item) {
      return;
    }
    if (!this.leituras()[itemId]) {
      const leitura = gerarLeitura(processo, item);
      this.leituras.update((mapa) => ({ ...mapa, [itemId]: leitura }));
    }
    this.alterar(processoId, itemId, { status: 'conferencia' });
    this.registrar(processoId, `Leitura automática concluída: ${item.titulo} (${item.pessoa}) aguarda validação.`, 'sistema');
  }

  solicitarDocumento(processoId: string, itemId: string): void {
    const processo = this.porId(processoId);
    const item = processo?.itens.find((i) => i.id === itemId);
    if (!processo || !item) {
      return;
    }
    this.registrar(processoId, `Solicitado ao cliente: ${item.titulo} (${item.pessoa}).`, 'equipe');
    this.registrarAutomacao('Cliente sem documento', processo, `Pedido enviado: ${item.titulo}.`);
    const bloqueado = this.config().exigirConsentimento && !processo.consentimento;
    this.notificar(bloqueado ? 'Sem consentimento registrado: mensagem retida.' : 'Pedido enviado ao cliente.');
  }

  solicitarReenvio(processoId: string, itemId: string, motivo: string): void {
    const processo = this.porId(processoId);
    const item = processo?.itens.find((i) => i.id === itemId);
    if (!processo || !item) {
      return;
    }
    this.alterar(processoId, itemId, { status: 'corrigir', motivoCorrecao: motivo });
    this.registrar(processoId, `Correção solicitada: ${item.titulo} (${item.pessoa}). Motivo: ${motivo}`, 'equipe');
    this.registrarAutomacao('Documento ilegível ou incompleto', processo, `Pedido de reenvio: ${item.titulo}.`);
    this.notificar('Correção solicitada ao cliente.');
  }

  rejeitarDocumento(processoId: string, itemId: string, motivo: string): void {
    const processo = this.porId(processoId);
    const item = processo?.itens.find((i) => i.id === itemId);
    if (!processo || !item) {
      return;
    }
    this.alterar(processoId, itemId, { status: 'rejeitado', motivoCorrecao: motivo });
    this.registrar(processoId, `Documento rejeitado: ${item.titulo} (${item.pessoa}). Motivo: ${motivo}`, 'equipe');
    this.notificar('Documento rejeitado.');
  }

  confirmarCampo(itemId: string, chave: string, valor: string): void {
    this.alterarLeitura(itemId, (leitura) => ({
      ...leitura,
      campos: leitura.campos.map((c) => (c.chave === chave ? { ...c, confirmado: true, valor: valor.trim() } : c)),
    }));
  }

  desfazerCampo(itemId: string, chave: string): void {
    this.alterarLeitura(itemId, (leitura) => ({
      ...leitura,
      campos: leitura.campos.map((c) => (c.chave === chave ? { ...c, confirmado: false, valor: '' } : c)),
    }));
  }

  confirmarAltaConfianca(itemId: string): void {
    this.alterarLeitura(itemId, (leitura) => ({
      ...leitura,
      campos: leitura.campos.map((c) =>
        !c.confirmado && c.confianca >= CONFIANCA_ALTA && !c.alerta ? { ...c, confirmado: true, valor: c.lido } : c,
      ),
    }));
  }

  aprovarLeitura(itemId: string): void {
    const leitura = this.leituras()[itemId];
    if (!leitura || leitura.campos.some((c) => !c.confirmado)) {
      return;
    }
    const processo = this.porId(leitura.processoId);
    const item = processo?.itens.find((i) => i.id === itemId);
    if (!processo || !item) {
      return;
    }
    this.alterar(processo.id, itemId, { status: 'aprovado', revisor: processo.responsavel });
    this.registrar(processo.id, `Validação aprovada: ${item.titulo} (${item.pessoa}).`, 'equipe');
    this.notificar('Validação aprovada e registrada no caso.');
  }

  avancarTraducao(id: string): void {
    this.traducoes.update((lista) =>
      lista.map((t) => {
        const indice = ETAPAS_TRADUCAO.findIndex((e) => e.id === t.status);
        const proxima = ETAPAS_TRADUCAO[indice + 1];
        return t.id === id && proxima ? { ...t, status: proxima.id, atualizadoEm: new Date() } : t;
      }),
    );
    const traducao = this.traducoes().find((t) => t.id === id);
    const processo = this.porId(traducao?.processoId);
    if (traducao?.status === 'concluido' && processo) {
      this.registrar(processo.id, `Concluído: ${traducao.descricao}.`, 'sistema');
      this.registrarAutomacao('Tradução concluída', processo, 'Aviso de arquivo disponível na área do cliente.');
    }
  }

  definirStatusTraducao(id: string, status: StatusTraducao): void {
    this.traducoes.update((lista) => lista.map((t) => (t.id === id ? { ...t, status, atualizadoEm: new Date() } : t)));
  }

  criarProposta(traducao: Omit<Traducao, 'id' | 'status' | 'atualizadoEm'>): string {
    const numero = 301 + this.traducoes().length;
    const id = `T-${numero}`;
    this.traducoes.update((lista) => [{ ...traducao, id, status: 'orcamento', atualizadoEm: new Date() }, ...lista]);
    if (traducao.processoId) {
      this.registrar(traducao.processoId, `Proposta ${id} enviada ao cliente.`, 'equipe');
    }
    return id;
  }

  cancelarPedido(id: string): void {
    const pedido = this.traducoes().find((t) => t.id === id);
    this.traducoes.update((lista) => lista.filter((t) => t.id !== id));
    if (pedido?.processoId) {
      this.registrar(pedido.processoId, `Pedido ${id} cancelado.`, 'equipe');
    }
    this.notificar(`Pedido ${id} cancelado.`);
  }

  alternarAutomacao(id: string): void {
    this.automacoes.update((lista) => lista.map((a) => (a.id === id ? { ...a, ativa: !a.ativa } : a)));
  }

  marcarLida(id: string): void {
    this.atualizarConversa(id, (c) => (c.naoLidas ? { ...c, naoLidas: 0 } : c));
  }

  enviarMensagem(id: string, texto: string): void {
    const limpo = texto.trim();
    if (!limpo) {
      return;
    }
    this.atualizarConversa(id, (c) => ({
      ...c,
      naoLidas: 0,
      status: c.status === 'nova' ? 'atendimento' : c.status,
      mensagens: [...c.mensagens, { de: 'equipe', texto: limpo, quando: new Date() }],
    }));
  }

  arquivarConversa(id: string): void {
    this.atualizarConversa(id, (c) => ({ ...c, status: 'arquivada', naoLidas: 0 }));
    this.notificar('Conversa arquivada.');
  }

  simularMensagem(): string {
    const roteiro = ROTEIROS_CONVERSA[this.roteiro++ % ROTEIROS_CONVERSA.length];
    const id = `C-${501 + this.conversas().length}`;
    const agora = new Date();
    const mensagens: Conversa['mensagens'] = roteiro.mensagens.map((m, i) => ({
      de: 'cliente',
      texto: m.texto,
      anexos: m.anexos?.map((a) => ({ ...a })),
      quando: new Date(agora.getTime() - (roteiro.mensagens.length - i) * 20_000),
    }));
    const fora = !dentroDoExpediente(agora.getDay(), agora.getHours());
    if (fora) {
      mensagens.push({ de: 'sistema', texto: AUTO_FORA_EXPEDIENTE, quando: agora });
    }
    this.conversas.update((lista) => [
      { id, contato: roteiro.contato, telefone: roteiro.telefone, origem: roteiro.origem, status: 'nova', naoLidas: roteiro.mensagens.length, pedidoIds: [], foraDoExpediente: fora, mensagens },
      ...lista,
    ]);
    this.notificar(`Nova conversa de ${roteiro.contato}.`);
    return id;
  }

  cadastrarCliente(dados: NovoCliente): void {
    this.clientesCadastrados.update((lista) => [{ ...dados, criadoEm: new Date() }, ...lista]);
    this.notificar(`Cliente ${dados.nome} cadastrado.`);
  }

  clienteCadastrado(nome: string): ClienteCadastro | undefined {
    return this.clientesCadastrados().find((c) => c.nome === nome);
  }

  nomeJaExiste(nome: string): boolean {
    const alvo = nome.trim().toLowerCase();
    return this.clientes().some((c) => c.nome.trim().toLowerCase() === alvo);
  }

  abrirCaso(dados: NovoCaso, anexos: Anexo[] = [], origem = 'cadastro manual', autorAnexo = 'Cliente'): { id: string; anexados: number; itens: number } {
    const maior = Math.max(...this.processos().map((p) => Number(p.id.replace('P-', ''))));
    const id = `P-${maior + 1}`;
    const modelo = modeloDoPais(dados.pais);
    const agora = new Date();
    let itens = montarItens(id, modelo, dados.cliente);
    let anexados = 0;
    for (const anexo of anexos) {
      const alvo = this.alvoDoAnexo(itens, anexo, dados.cliente);
      if (alvo) {
        itens = itens.map((i) =>
          i.id === alvo.id
            ? { ...i, status: 'recebido', arquivo: anexo.nome, versoes: [{ numero: 1, arquivo: anexo.nome, quando: agora, autor: autorAnexo }], atualizadoEm: agora }
            : i,
        );
        anexo.anexado = true;
        anexados += 1;
      }
    }
    const processo: Processo = {
      id,
      cliente: dados.cliente,
      telefone: dados.telefone,
      email: dados.email,
      pais: dados.pais,
      tipo: modelo.tipo,
      responsavel: dados.responsavel,
      consentimento: dados.consentimento,
      criadoEm: agora,
      ultimoContato: agora,
      itens,
      historico: [
        {
          quando: agora,
          texto: `Caso criado a partir de ${origem}.${anexados ? ` ${anexados} documento(s) anexado(s) automaticamente.` : ''}`,
          autor: 'equipe',
        },
      ],
    };
    this.processos.update((lista) => [processo, ...lista]);
    this.clientesCadastrados.update((lista) => lista.filter((c) => c.nome !== dados.cliente));
    return { id, anexados, itens: itens.length };
  }

  criarCasoDaConversa(conversaId: string, dados: NovoCaso): string | undefined {
    const conversa = this.conversas().find((c) => c.id === conversaId);
    if (!conversa) {
      return undefined;
    }
    const anexos = conversa.mensagens.flatMap((m) => m.anexos ?? []);
    const criado = this.abrirCaso(dados, anexos, `conversa ${conversa.id} (WhatsApp)`, 'Cliente (WhatsApp)');
    this.atualizarConversa(conversaId, (c) => ({
      ...c,
      status: 'convertida',
      naoLidas: 0,
      processoId: criado.id,
      mensagens: [...c.mensagens, { de: 'sistema', texto: `Caso ${criado.id} criado com ${criado.itens} itens no checklist.`, quando: new Date() }],
    }));
    this.notificar(`Caso ${criado.id} criado.`);
    return criado.id;
  }

  adicionarItem(processoId: string, tipoDoc: TipoDoc, pessoa: string): void {
    const processo = this.porId(processoId);
    const texto = pessoa.trim();
    if (!processo || !texto) {
      return;
    }
    const proximo = Math.max(-1, ...processo.itens.map((i) => Number(i.id.split('-').pop()))) + 1;
    const item: ItemChecklist = {
      id: `${processoId}-${proximo}`,
      titulo: TITULOS_DOC[tipoDoc],
      tipoDoc,
      pessoa: texto,
      status: 'pendente',
      apostila: tipoDoc === 'apostila',
      traducao: tipoDoc !== 'identidade' && tipoDoc !== 'diploma' && tipoDoc !== 'apostila',
      versoes: [],
      atualizadoEm: new Date(),
    };
    this.processos.update((lista) => lista.map((p) => (p.id === processoId ? { ...p, itens: [...p.itens, item] } : p)));
    this.registrar(processoId, `Item adicionado ao checklist: ${item.titulo} (${texto}).`, 'equipe');
    this.notificar('Item adicionado ao checklist.');
  }

  anexarAoCaso(conversaId: string): number {
    const conversa = this.conversas().find((c) => c.id === conversaId);
    const processo = this.porId(conversa?.processoId);
    if (!conversa || !processo) {
      return 0;
    }
    let anexados = 0;
    for (const anexo of conversa.mensagens.flatMap((m) => m.anexos ?? [])) {
      if (anexo.anexado || !anexo.tipoDoc) {
        continue;
      }
      const alvo = this.alvoDoAnexo(this.porId(processo.id)?.itens ?? [], anexo, processo.cliente);
      if (alvo) {
        this.receberArquivo(processo.id, alvo.id, anexo.nome, 'Cliente (WhatsApp)');
        anexo.anexado = true;
        anexados += 1;
      }
    }
    this.atualizarConversa(conversaId, (c) => ({
      ...c,
      naoLidas: 0,
      mensagens: [
        ...c.mensagens,
        { de: 'sistema', texto: anexados ? `${anexados} documento(s) anexado(s) ao caso ${processo.id}.` : 'Nenhum item pendente corresponde aos anexos desta conversa.', quando: new Date() },
      ],
    }));
    this.notificar(anexados ? `${anexados} documento(s) anexado(s) ao caso.` : 'Nenhum item pendente corresponde aos anexos.');
    return anexados;
  }

  gerarPropostaDaConversa(conversaId: string, proposta: Omit<Traducao, 'id' | 'status' | 'atualizadoEm'>): string {
    const id = this.criarProposta(proposta);
    this.atualizarConversa(conversaId, (c) => ({
      ...c,
      naoLidas: 0,
      status: c.status === 'nova' ? 'atendimento' : c.status,
      pedidoIds: [...c.pedidoIds, id],
      mensagens: [...c.mensagens, { de: 'sistema', texto: `Proposta ${id} enviada ao cliente: ${proposta.descricao}.`, quando: new Date() }],
    }));
    return id;
  }

  private alvoDoAnexo(itens: ItemChecklist[], anexo: Anexo, cliente: string): ItemChecklist | undefined {
    const candidatos = itens.filter(
      (i) => (i.status === 'pendente' || i.status === 'corrigir' || i.status === 'rejeitado') && !!anexo.tipoDoc && i.tipoDoc === anexo.tipoDoc,
    );
    const pessoa = (anexo.pessoa ?? '').toLowerCase();
    const requerente = !!pessoa && cliente.toLowerCase().includes(pessoa.split(' ')[0]);
    return (
      candidatos.find((i) => !!pessoa && i.pessoa.toLowerCase().includes(pessoa)) ??
      (requerente ? candidatos.find((i) => i.pessoa.includes('requerente')) : undefined) ??
      candidatos[0]
    );
  }

  private atualizarConversa(id: string, fn: (c: Conversa) => Conversa): void {
    this.conversas.update((lista) => lista.map((c) => (c.id === id ? fn(c) : c)));
  }

  private alterar(processoId: string, itemId: string, mudanca: Partial<ItemChecklist>): void {
    this.processos.update((lista) =>
      lista.map((p) =>
        p.id === processoId
          ? {
              ...p,
              ultimoContato: new Date(),
              itens: p.itens.map((i) => (i.id === itemId ? { ...i, ...mudanca, atualizadoEm: new Date() } : i)),
            }
          : p,
      ),
    );
  }

  private alterarLeitura(itemId: string, fn: (leitura: Leitura) => Leitura): void {
    this.leituras.update((mapa) => (mapa[itemId] ? { ...mapa, [itemId]: fn(mapa[itemId]) } : mapa));
  }

  private registrar(processoId: string, texto: string, autor: AutorEvento): void {
    this.processos.update((lista) =>
      lista.map((p) => (p.id === processoId ? { ...p, historico: [{ quando: new Date(), texto, autor }, ...p.historico] } : p)),
    );
  }

  private registrarAutomacao(automacao: string, processo: Processo, detalhe: string): void {
    const bloqueado = this.config().exigirConsentimento && !processo.consentimento;
    this.log.update((lista) => [
      {
        quando: new Date(),
        automacao,
        destino: processo.cliente,
        resultado: bloqueado ? 'bloqueado' : 'enviado',
        detalhe: bloqueado ? 'Sem consentimento registrado. Mensagem retida para revisão manual.' : detalhe,
      },
      ...lista,
    ]);
  }
}
