import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import { DIA_MS, EQUIPE, Idioma, PAISES, Pais, Conversa, StatusConversa, TIPOS_PEDIDO, TipoPedido, Traducao } from '../core/models';
import { modeloDoPais } from '../core/modelos-checklist';
import { IDIOMAS, PRAZOS, Prazo, calcularOrcamento, calcularServico } from '../core/pricing';
import { IconComponent } from '../shared/icon.component';
import { TempoPipe } from '../shared/tempo.pipe';

type Filtro = 'ativas' | 'nao-lidas' | 'convertidas' | 'arquivadas';
type Painel = 'caso' | 'proposta';

const MAX_MENSAGEM = 500;
const MAX_NOME = 80;
const MAX_TELEFONE = 20;

const ROTULO_STATUS: Record<StatusConversa, { label: string; classe: string }> = {
  nova: { label: 'Nova', classe: 'tag--warn' },
  atendimento: { label: 'Em atendimento', classe: 'tag--accent' },
  convertida: { label: 'Caso criado', classe: 'tag--ok' },
  arquivada: { label: 'Arquivada', classe: 'tag' },
};

@Component({
  selector: 'df-caixa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, RouterLink, IconComponent, TempoPipe],
  styleUrl: './caixa.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Caixa de entrada</h1>
          <p>Conversas recebidas pelo WhatsApp. {{ store.naoLidas() }} mensagens não lidas.</p>
        </div>
        <div class="page-head__acoes">
          <button type="button" class="btn" (click)="simular()">Simular mensagem recebida</button>
        </div>
      </div>

      <div class="caixa">
        <aside class="lista" aria-label="Conversas">
          <div class="chips rolavel lista__filtros" role="group" aria-label="Filtrar conversas">
            @for (f of filtros; track f.id) {
              <button type="button" class="chip" [class.is-on]="filtro() === f.id" (click)="filtro.set(f.id)">{{ f.rotulo }}</button>
            }
          </div>
          <ul class="conversas">
            @for (c of visiveis(); track c.id) {
              <li>
                <button type="button" class="conversa" [class.is-ativa]="selecionada()?.id === c.id" (click)="selecionar(c.id)">
                  <span class="avatar" aria-hidden="true">{{ iniciais(c.contato) }}</span>
                  <span class="conversa__corpo">
                    <span class="conversa__topo">
                      <strong>{{ c.contato }}</strong>
                      <span class="muted conversa__tempo">{{ ultima(c).quando | tempo }}</span>
                    </span>
                    <span class="conversa__previa muted">{{ previa(c) }}</span>
                    <span class="conversa__rodape">
                      <span class="tag" [class]="'tag ' + status[c.status].classe">{{ status[c.status].label }}</span>
                      @if (c.naoLidas > 0) {
                        <span class="nao-lidas">{{ c.naoLidas }}</span>
                      }
                    </span>
                  </span>
                </button>
              </li>
            } @empty {
              <li class="vazio-bloco"><strong>Nenhuma conversa.</strong><span class="muted">Mensagens recebidas aparecem aqui.</span></li>
            }
          </ul>
        </aside>

        @if (selecionada(); as c) {
          <section class="thread" [attr.aria-label]="'Conversa com ' + c.contato">
            <header class="thread__cab">
              <div>
                <strong>{{ c.contato }}</strong>
                <span class="muted">{{ c.telefone }} · via {{ c.origem }}</span>
              </div>
              <span class="tag" [class]="'tag ' + status[c.status].classe">{{ status[c.status].label }}</span>
            </header>

            <div #mensagens class="mensagens" role="log" aria-live="polite">
              @for (m of c.mensagens; track $index) {
                @if (m.de === 'sistema') {
                  <p class="sistema">{{ m.texto }}</p>
                } @else {
                  <div class="msg" [class.msg--equipe]="m.de === 'equipe'">
                    @if (m.texto) {
                      <p>{{ m.texto }}</p>
                    }
                    @for (a of m.anexos ?? []; track a.nome) {
                      <span class="anexo">
                        <df-icon name="arquivo" [size]="14" />
                        <span class="code">{{ a.nome }}</span>
                        @if (a.anexado) {
                          <span class="tag tag--ok">Anexado</span>
                        }
                      </span>
                    }
                    <span class="msg__hora muted">{{ m.quando | date: 'HH:mm' }}</span>
                  </div>
                }
              }
            </div>

            <footer class="compor">
              <div class="rapidas">
                @if (c.processoId) {
                  <button type="button" class="chip" (click)="inserirLink(c)">Link da área do cliente</button>
                }
                <button type="button" class="chip" (click)="rascunho.set('Para começar, preciso do documento de identificação e das certidões de nascimento. Pode enviar por aqui.')">Pedir documentos</button>
                <button type="button" class="chip" (click)="rascunho.set('Já estou preparando a proposta com valor e prazo e retorno em seguida.')">Avisar que vai orçar</button>
              </div>
              <div class="compor__linha">
                <input
                  type="text"
                  [attr.maxlength]="maxMensagem"
                  placeholder="Escreva uma resposta"
                  [value]="rascunho()"
                  (input)="rascunho.set($any($event.target).value)"
                  (keydown.enter)="enviar(c.id)"
                  aria-label="Mensagem"
                />
                <button type="button" class="btn" [disabled]="!rascunho().trim()" (click)="enviar(c.id)">Enviar</button>
              </div>
            </footer>
          </section>

          <aside class="acoes" aria-label="Ações da conversa">
            <div class="abas" role="tablist">
              <button type="button" role="tab" class="aba" [class.is-on]="painel() === 'caso'" [attr.aria-selected]="painel() === 'caso'" (click)="painel.set('caso')">Cliente e caso</button>
              <button type="button" role="tab" class="aba" [class.is-on]="painel() === 'proposta'" [attr.aria-selected]="painel() === 'proposta'" (click)="painel.set('proposta')">Proposta</button>
            </div>

            @if (painel() === 'caso') {
              @if (c.processoId; as pid) {
                <div class="bloco">
                  <h2>Caso vinculado</h2>
                  <p class="muted">{{ c.contato }} já tem o caso <span class="code">{{ pid }}</span>.</p>
                  <div class="botoes">
                    <a class="btn" [routerLink]="['/dossies', pid]">Abrir caso</a>
                    @if (pendentesAnexar(c) > 0) {
                      <button type="button" class="btn btn--primary" (click)="store.anexarAoCaso(c.id)">Anexar {{ pendentesAnexar(c) }} documento(s) ao caso</button>
                    }
                  </div>
                  @if (pendentesAnexar(c) === 0) {
                    <p class="muted">Sem anexos pendentes nesta conversa.</p>
                  }
                </div>
              } @else if (c.status !== 'arquivada') {
                <form class="bloco" (submit)="criarCaso($event, c)" novalidate>
                  <h2>Criar cliente e caso</h2>
                  <label class="campo">
                    <span>Nome</span>
                    <input type="text" [attr.maxlength]="maxNome" [class.is-invalid]="tentou() && !nome().trim()" [value]="nome()" (input)="nome.set($any($event.target).value)" aria-label="Nome do cliente" />
                    @if (tentou() && !nome().trim()) {
                      <p class="erro" role="alert">Informe o nome do cliente.</p>
                    }
                  </label>
                  <label class="campo">
                    <span>Telefone</span>
                    <input type="text" [attr.maxlength]="maxTelefone" [class.is-invalid]="tentou() && !telefone().trim()" [value]="telefone()" (input)="telefone.set($any($event.target).value)" aria-label="Telefone" />
                    @if (tentou() && !telefone().trim()) {
                      <p class="erro" role="alert">Informe o telefone.</p>
                    }
                  </label>
                  <div class="duas-colunas">
                    <label class="campo">
                      <span>País</span>
                      <select (change)="pais.set($any($event.target).value)" aria-label="País de destino">
                        @for (p of paises; track p) {
                          <option [value]="p" [selected]="pais() === p">{{ p }}</option>
                        }
                      </select>
                    </label>
                    <label class="campo">
                      <span>Responsável</span>
                      <select (change)="responsavel.set($any($event.target).value)" aria-label="Responsável">
                        @for (r of equipe; track r) {
                          <option [value]="r" [selected]="responsavel() === r">{{ r }}</option>
                        }
                      </select>
                    </label>
                  </div>
                  <label class="opcao">
                    <input type="checkbox" [checked]="consentimento()" (change)="consentimento.set($any($event.target).checked)" />
                    Consentimento para mensagens registrado (o cliente iniciou a conversa)
                  </label>
                  <div class="modelo">
                    <span class="rotulo">Checklist do modelo</span>
                    <span>{{ modelo().tipo }}: {{ modelo().itens(nome() || 'Cliente').length }} documentos</span>
                    @if (anexosDaConversa(c) > 0) {
                      <span class="muted">{{ anexosDaConversa(c) }} anexo(s) desta conversa serão vinculados aos itens correspondentes.</span>
                    }
                  </div>
                  <button type="submit" class="btn btn--primary">Criar cliente e caso</button>
                </form>
              }

              @if (c.status !== 'arquivada') {
                <div class="bloco bloco--fim">
                  <button type="button" class="btn btn--ghost btn--sm" (click)="store.arquivarConversa(c.id)">Arquivar conversa</button>
                </div>
              }
            } @else {
              <form class="bloco" (submit)="enviarProposta($event, c)" novalidate>
                <h2>Gerar proposta</h2>
                <label class="campo">
                  <span>Serviço</span>
                  <select (change)="trocarServico($any($event.target).value)" aria-label="Serviço">
                    @for (t of tipos; track t.id) {
                      <option [value]="t.id" [selected]="servico() === t.id">{{ t.label }}</option>
                    }
                  </select>
                </label>
                @if (servico() === 'traducao') {
                  <div class="duas-colunas">
                    <label class="campo">
                      <span>Idioma</span>
                      <select (change)="idioma.set($any($event.target).value)" aria-label="Idioma">
                        @for (i of idiomas; track i) {
                          <option [value]="i" [selected]="idioma() === i">{{ i }}</option>
                        }
                      </select>
                    </label>
                    <label class="campo">
                      <span>Páginas</span>
                      <input type="number" min="1" max="200" [value]="quantidade()" (input)="definirQuantidade($any($event.target).value)" aria-label="Páginas" />
                    </label>
                  </div>
                  <label class="opcao">
                    <input type="checkbox" [checked]="juramentada()" (change)="juramentada.set($any($event.target).checked)" />
                    Tradução juramentada
                  </label>
                } @else {
                  <label class="campo">
                    <span>Documentos</span>
                    <input type="number" min="1" max="200" [value]="quantidade()" (input)="definirQuantidade($any($event.target).value)" aria-label="Documentos" />
                  </label>
                }
                <label class="campo">
                  <span>Prazo</span>
                  <select (change)="prazo.set($any($event.target).value)" aria-label="Prazo">
                    @for (p of prazos; track p.id) {
                      <option [value]="p.id" [selected]="prazo() === p.id">{{ p.label }} · {{ p.detalhe }}</option>
                    }
                  </select>
                </label>
                <div class="total">
                  <span class="rotulo">Estimado</span>
                  <strong>{{ estimativa().total | currency: 'BRL' : 'symbol' : '1.0-0' }}</strong>
                </div>
                <button type="submit" class="btn btn--primary">Enviar proposta</button>
                <p class="muted nota">A proposta entra em Traduções e fica vinculada a esta conversa.</p>
              </form>
            }
          </aside>
        } @else {
          <div class="vazio-bloco centro">
            <strong>Selecione uma conversa.</strong>
            <span class="muted">Ou simule uma nova mensagem para ver a triagem.</span>
          </div>
        }
      </div>
    </div>
  `,
})
export class CaixaPage {
  protected readonly store = inject(DocuStore);
  private readonly router = inject(Router);
  private readonly areaMensagens = viewChild<ElementRef<HTMLElement>>('mensagens');

  protected readonly status = ROTULO_STATUS;
  protected readonly paises = PAISES;
  protected readonly equipe = EQUIPE;
  protected readonly tipos = TIPOS_PEDIDO;
  protected readonly idiomas = IDIOMAS;
  protected readonly prazos = PRAZOS;
  protected readonly maxMensagem = MAX_MENSAGEM;
  protected readonly maxNome = MAX_NOME;
  protected readonly maxTelefone = MAX_TELEFONE;
  protected readonly filtros: { id: Filtro; rotulo: string }[] = [
    { id: 'ativas', rotulo: 'Ativas' },
    { id: 'nao-lidas', rotulo: 'Não lidas' },
    { id: 'convertidas', rotulo: 'Com caso' },
    { id: 'arquivadas', rotulo: 'Arquivadas' },
  ];

  protected readonly filtro = signal<Filtro>('ativas');
  protected readonly painel = signal<Painel>('caso');
  protected readonly selecionadaId = signal<string | null>(null);
  protected readonly rascunho = signal('');

  protected readonly nome = signal('');
  protected readonly telefone = signal('');
  protected readonly pais = signal<Pais>('Itália');
  protected readonly responsavel = signal(EQUIPE[0]);
  protected readonly consentimento = signal(true);
  protected readonly tentou = signal(false);

  protected readonly servico = signal<TipoPedido>('traducao');
  protected readonly idioma = signal<Idioma>('Inglês');
  protected readonly quantidade = signal(1);
  protected readonly juramentada = signal(true);
  protected readonly prazo = signal<Prazo>('normal');

  protected readonly visiveis = computed(() => {
    const conversas = this.store.conversas();
    switch (this.filtro()) {
      case 'nao-lidas':
        return conversas.filter((c) => c.naoLidas > 0 && c.status !== 'arquivada');
      case 'convertidas':
        return conversas.filter((c) => !!c.processoId && c.status !== 'arquivada');
      case 'arquivadas':
        return conversas.filter((c) => c.status === 'arquivada');
      default:
        return conversas.filter((c) => c.status !== 'arquivada');
    }
  });

  protected readonly selecionada = computed<Conversa | undefined>(() => {
    const todas = this.store.conversas();
    return todas.find((c) => c.id === this.selecionadaId()) ?? this.visiveis()[0];
  });

  private readonly idSelecionado = computed(() => this.selecionada()?.id);

  protected readonly modelo = computed(() => modeloDoPais(this.pais()));

  protected readonly estimativa = computed(() => {
    const tipo = this.servico();
    if (tipo === 'traducao') {
      return calcularOrcamento({
        idioma: this.idioma(),
        sentido: 'para-pt',
        tipoTexto: 'certidao',
        paginas: this.quantidade(),
        juramentada: this.juramentada(),
        prazo: this.prazo(),
        extras: [],
      });
    }
    return calcularServico({ servico: tipo, quantidade: this.quantidade(), prazo: this.prazo(), extras: [] });
  });

  constructor() {
    effect(() => {
      const conversa = this.selecionada();
      const area = this.areaMensagens();
      if (conversa && area) {
        queueMicrotask(() => (area.nativeElement.scrollTop = area.nativeElement.scrollHeight));
      }
    });
    effect(() => {
      const id = this.idSelecionado();
      const conversa = untracked(() => this.selecionada());
      if (id && conversa) {
        untracked(() => this.preencher(conversa));
      }
    });
  }

  protected selecionar(id: string): void {
    this.selecionadaId.set(id);
    this.store.marcarLida(id);
    const conversa = this.store.conversas().find((c) => c.id === id);
    const temDocumentoDeCaso = !!conversa?.mensagens.some((m) => m.anexos?.some((a) => !!a.tipoDoc));
    this.painel.set(conversa?.processoId || temDocumentoDeCaso ? 'caso' : 'proposta');
  }

  protected simular(): void {
    const id = this.store.simularMensagem();
    this.filtro.set('ativas');
    this.selecionar(id);
  }

  protected enviar(id: string): void {
    this.store.enviarMensagem(id, this.rascunho());
    this.rascunho.set('');
  }

  protected inserirLink(c: Conversa): void {
    this.rascunho.set(`Segue o link da sua área do cliente para acompanhar o caso e enviar documentos: ${location.origin}/portal/${c.processoId}`);
  }

  protected criarCaso(evento: Event, c: Conversa): void {
    evento.preventDefault();
    this.tentou.set(true);
    if (!this.nome().trim() || !this.telefone().trim()) {
      return;
    }
    const id = this.store.criarCasoDaConversa(c.id, {
      cliente: this.nome().trim(),
      telefone: this.telefone().trim(),
      email: '',
      pais: this.pais(),
      responsavel: this.responsavel(),
      consentimento: this.consentimento(),
    });
    this.tentou.set(false);
    if (id) {
      void this.router.navigate(['/dossies', id]);
    }
  }

  protected enviarProposta(evento: Event, c: Conversa): void {
    evento.preventDefault();
    const tipo = this.servico();
    const prazo = PRAZOS.find((p) => p.id === this.prazo());
    const rotulo = TIPOS_PEDIDO.find((t) => t.id === tipo)?.label ?? tipo;
    const proposta: Omit<Traducao, 'id' | 'status' | 'atualizadoEm'> = {
      tipo,
      cliente: this.store.porId(c.processoId)?.cliente ?? c.contato,
      processoId: c.processoId,
      descricao: tipo === 'traducao' ? `Tradução de ${this.quantidade()} pág. (${this.idioma()})` : `${rotulo} de ${this.quantidade()} doc.`,
      idioma: tipo === 'traducao' ? this.idioma() : undefined,
      sentido: tipo === 'traducao' ? 'para-pt' : undefined,
      paginas: this.quantidade(),
      juramentada: tipo === 'traducao' && this.juramentada(),
      prazoEntrega: new Date(Date.now() + (prazo?.dias ?? 14) * DIA_MS),
      valor: this.estimativa().total,
    };
    const id = this.store.gerarPropostaDaConversa(c.id, proposta);
    this.store.notificar(`Proposta ${id} enviada ao cliente.`);
  }

  protected trocarServico(tipo: TipoPedido): void {
    this.servico.set(tipo);
  }

  protected definirQuantidade(texto: string): void {
    const numero = Math.round(Number(texto));
    this.quantidade.set(Number.isFinite(numero) ? Math.min(200, Math.max(1, numero)) : 1);
  }

  protected iniciais(nome: string): string {
    return nome
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase();
  }

  protected ultima(c: Conversa): Conversa['mensagens'][number] {
    return c.mensagens[c.mensagens.length - 1];
  }

  protected previa(c: Conversa): string {
    const m = this.ultima(c);
    return m.texto || (m.anexos?.length ? `${m.anexos.length} anexo(s)` : '');
  }

  protected anexosDaConversa(c: Conversa): number {
    return c.mensagens.flatMap((m) => m.anexos ?? []).filter((a) => !a.anexado).length;
  }

  protected pendentesAnexar(c: Conversa): number {
    return this.anexosDaConversa(c);
  }

  private preencher(c: Conversa): void {
    const paginas = c.mensagens.flatMap((m) => m.anexos ?? []).reduce((soma, a) => soma + (a.paginas ?? 0), 0);
    this.nome.set(c.contato);
    this.telefone.set(c.telefone);
    this.tentou.set(false);
    this.quantidade.set(Math.max(1, paginas));
  }
}
