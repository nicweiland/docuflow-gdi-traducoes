import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import {
  CATEGORIAS_DOC,
  ItemChecklist,
  STATUS_ITEM,
  Traducao,
  TipoDoc,
  classeEtapa,
  etapaDoPedido,
  etapaDoProcesso,
  progresso,
  rotuloTipoPedido,
  servicoDoProcesso,
  unidadeDoPedido,
} from '../core/models';
import { DocumentoPreviaComponent } from '../shared/documento-previa.component';
import { AnexarDocumentoComponent } from '../shared/anexar-documento.component';
import { IconComponent } from '../shared/icon.component';
import { TITULOS_DOC } from '../core/modelos-checklist';

const MAX_PESSOA = 80;

type Aba = 'visao' | 'documentos' | 'checklist' | 'traducoes' | 'tarefas' | 'historico' | 'financeiro';

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'visao', rotulo: 'Visão geral' },
  { id: 'documentos', rotulo: 'Documentos' },
  { id: 'checklist', rotulo: 'Checklist' },
  { id: 'traducoes', rotulo: 'Traduções' },
  { id: 'tarefas', rotulo: 'Tarefas' },
  { id: 'historico', rotulo: 'Histórico' },
  { id: 'financeiro', rotulo: 'Financeiro' },
];

@Component({
  selector: 'df-caso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, RouterLink, IconComponent, DocumentoPreviaComponent, AnexarDocumentoComponent],
  styleUrl: './dossie.page.scss',
  template: `
    <div class="page">
      @if (processo(); as p) {
        <header class="cab">
          <div class="cab__titulo">
            <div class="cab__linha">
              <h1>{{ p.cliente }}</h1>
              <span class="tag" [class]="'tag ' + classe()">{{ etapa() }}</span>
            </div>
            <p class="muted">
              <span class="code">{{ p.id }}</span> · {{ p.pais }} · {{ p.tipo }}
            </p>
          </div>
          <dl class="cab__meta">
            <div><dt>Responsável</dt><dd>{{ p.responsavel }}</dd></div>
            <div><dt>Criado em</dt><dd>{{ p.criadoEm | date: 'dd/MM/yyyy' }}</dd></div>
            <div><dt>Atualizado</dt><dd>{{ p.ultimoContato | date: 'dd/MM/yyyy HH:mm' }}</dd></div>
          </dl>
          <a class="btn" [routerLink]="['/portal', p.id]"><df-icon name="globo" [size]="14" /> Ver como cliente</a>
        </header>

        <div class="abas" role="tablist" aria-label="Seções do caso">
          @for (a of abas; track a.id) {
            <button type="button" role="tab" class="aba" [class.is-on]="aba() === a.id" [attr.aria-selected]="aba() === a.id" (click)="aba.set(a.id)">
              {{ a.rotulo }}
              @if (contagemAba(a.id); as n) {
                <span class="aba__n">{{ n }}</span>
              }
            </button>
          }
        </div>

        @switch (aba()) {
          @case ('visao') {
            <div class="duas">
              <section class="panel">
                <header class="panel__cab"><h2>Resumo</h2></header>
                <dl class="resumo">
                  <div><dt>Serviço</dt><dd>{{ servico() }}</dd></div>
                  <div><dt>País de destino</dt><dd>{{ p.pais }}</dd></div>
                  <div><dt>Contato</dt><dd>{{ p.telefone }}</dd></div>
                  <div><dt>E-mail</dt><dd>{{ p.email }}</dd></div>
                  <div>
                    <dt>Mensagens automáticas</dt>
                    <dd>
                      @if (p.consentimento) {
                        <span class="tag tag--ok">Consentimento registrado</span>
                      } @else {
                        <span class="tag tag--bad">Sem consentimento</span>
                      }
                    </dd>
                  </div>
                  <div>
                    <dt>Checklist</dt>
                    <dd class="prog-linha">
                      <span class="progresso"><span [style.width.%]="prog().pct"></span></span>
                      <span>{{ prog().feitos }}/{{ prog().total }}</span>
                    </dd>
                  </div>
                </dl>
              </section>

              <section class="panel">
                <header class="panel__cab"><h2>Pendências</h2><span class="muted">{{ pendencias().length }}</span></header>
                <ul class="lista">
                  @for (i of pendencias(); track i.id) {
                    <li class="linha">
                      <span class="linha__corpo">
                        <strong>{{ i.titulo }}</strong>
                        <span class="muted">{{ i.pessoa }}{{ i.motivoCorrecao ? ' · ' + i.motivoCorrecao : '' }}</span>
                      </span>
                      <span class="tag" [class]="'tag ' + status[i.status].classe">{{ status[i.status].label }}</span>
                    </li>
                  } @empty {
                    <li class="vazio-bloco"><strong>Nenhuma pendência.</strong><span class="muted">Todos os documentos foram recebidos.</span></li>
                  }
                </ul>
              </section>
            </div>
          }

          @case ('documentos') {
            <df-anexar-documento [processoId]="p.id" />
            <div class="arquivo">
              <section class="panel">
                <header class="panel__cab"><h2>Arquivos do caso</h2><span class="muted">{{ arquivos().length }} arquivos</span></header>
                <div class="scroll-x">
                  <table class="table">
                    <thead>
                      <tr>
                        <th>Arquivo</th>
                        <th class="hide-sm">Categoria</th>
                        <th class="hide-sm">Versão</th>
                        <th class="hide-sm">Enviado</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (i of arquivos(); track i.id) {
                        <tr class="clicavel" [class.is-ativa]="selecionado()?.id === i.id" tabindex="0" (click)="selecionar(i)" (keydown.enter)="selecionar(i)">
                          <td>
                            <strong class="code">{{ i.arquivo }}</strong>
                            <div class="muted">{{ i.titulo }} · {{ i.pessoa }}</div>
                          </td>
                          <td class="hide-sm">{{ categoria(i) }}</td>
                          <td class="hide-sm">v{{ i.versoes.length }}</td>
                          <td class="hide-sm muted">{{ i.atualizadoEm | date: 'dd/MM/yyyy' }}</td>
                          <td><span class="tag" [class]="'tag ' + status[i.status].classe">{{ status[i.status].label }}</span></td>
                          <td class="acao">
                            <label class="btn btn--sm btn--upload" (click)="$event.stopPropagation()">
                              <df-icon name="upload" [size]="12" /> Nova versão
                              <input type="file" accept=".pdf,.jpg,.jpeg,.png" (change)="novaVersao($event, i)" [attr.aria-label]="'Enviar nova versão de ' + i.titulo" />
                            </label>
                          </td>
                        </tr>
                      } @empty {
                        <tr><td colspan="6"><div class="vazio-bloco"><strong>Nenhum arquivo recebido.</strong><span class="muted">Os documentos enviados pelo cliente aparecem aqui.</span></div></td></tr>
                      }
                    </tbody>
                  </table>
                </div>
              </section>

              <df-documento-previa class="previa" [processo]="p" [item]="selecionado()" />
            </div>
          }

          @case ('checklist') {
            <div class="aviso-legal">
              <df-icon name="alerta" [size]="14" />
              <span>Checklist modelo da empresa. As exigências variam por país, modalidade e autoridade. A suficiência de cada documento é validada por um profissional.</span>
            </div>
            <div class="card scroll-x">
              <table class="table">
                <thead>
                  <tr>
                    <th>Documento</th>
                    <th class="hide-sm">Categoria</th>
                    <th class="hide-sm">Enviado</th>
                    <th>Status</th>
                    <th class="hide-sm">Revisor</th>
                    <th class="hide-sm">Observação</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (i of p.itens; track i.id) {
                    <tr>
                      <td>
                        <strong>{{ i.titulo }}</strong>
                        <div class="muted">{{ i.pessoa }}</div>
                        @if (i.apostila || i.traducao) {
                          <div class="marcas">
                            @if (i.apostila) {
                              <span class="tag">Apostila</span>
                            }
                            @if (i.traducao) {
                              <span class="tag">Tradução</span>
                            }
                          </div>
                        }
                      </td>
                      <td class="hide-sm">{{ categoria(i) }}</td>
                      <td class="hide-sm muted">{{ i.arquivo ? (i.atualizadoEm | date: 'dd/MM/yyyy') : '—' }}</td>
                      <td><span class="tag" [class]="'tag ' + status[i.status].classe">{{ status[i.status].label }}</span></td>
                      <td class="hide-sm">{{ i.revisor ?? '—' }}</td>
                      <td class="hide-sm obs">{{ i.motivoCorrecao ?? '—' }}</td>
                      <td class="acao">
                        @switch (i.status) {
                          @case ('pendente') {
                            <label class="btn btn--sm btn--upload" (click)="$event.stopPropagation()">
                              <df-icon name="upload" [size]="12" /> Anexar
                              <input type="file" accept=".pdf,.jpg,.jpeg,.png" (change)="anexarAoItem($event, i)" [attr.aria-label]="'Anexar arquivo a ' + i.titulo" />
                            </label>
                            <button type="button" class="btn btn--sm" (click)="store.solicitarDocumento(p.id, i.id)">Solicitar</button>
                          }
                          @case ('corrigir') {
                            <label class="btn btn--sm btn--upload" (click)="$event.stopPropagation()">
                              <df-icon name="upload" [size]="12" /> Anexar
                              <input type="file" accept=".pdf,.jpg,.jpeg,.png" (change)="anexarAoItem($event, i)" [attr.aria-label]="'Anexar arquivo a ' + i.titulo" />
                            </label>
                            <button type="button" class="btn btn--sm" (click)="store.solicitarDocumento(p.id, i.id)">Lembrar</button>
                          }
                          @case ('rejeitado') {
                            <label class="btn btn--sm btn--upload" (click)="$event.stopPropagation()">
                              <df-icon name="upload" [size]="12" /> Anexar
                              <input type="file" accept=".pdf,.jpg,.jpeg,.png" (change)="anexarAoItem($event, i)" [attr.aria-label]="'Anexar arquivo a ' + i.titulo" />
                            </label>
                            <button type="button" class="btn btn--sm" (click)="store.solicitarDocumento(p.id, i.id)">Solicitar novo</button>
                          }
                          @case ('recebido') {
                            <button type="button" class="btn btn--sm" (click)="store.enviarParaConferencia(p.id, i.id)">Iniciar revisão</button>
                          }
                          @case ('conferencia') {
                            <a class="btn btn--sm" [routerLink]="['/conferencia', i.id]">Validar</a>
                          }
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <form class="novo-item" (submit)="adicionarItem($event, p.id)" novalidate>
              <span class="rotulo">Adicionar item ao checklist</span>
              <label class="campo">
                <span>Documento</span>
                <select (change)="novoTipo.set($any($event.target).value)" aria-label="Tipo do documento">
                  @for (t of tiposDoc; track t.id) {
                    <option [value]="t.id" [selected]="novoTipo() === t.id">{{ t.titulo }}</option>
                  }
                </select>
              </label>
              <label class="campo">
                <span>Pessoa</span>
                <input
                  type="text"
                  placeholder="Ex.: Maria Souza (avó)"
                  [attr.maxlength]="maxPessoa"
                  [value]="novaPessoa()"
                  [class.is-invalid]="!!erroPessoa()"
                  (input)="novaPessoa.set($any($event.target).value)"
                  aria-label="Pessoa do documento"
                />
                @if (erroPessoa(); as e) {
                  <p class="erro" role="alert">{{ e }}</p>
                }
              </label>
              <button type="submit" class="btn">Adicionar item</button>
            </form>
          }

          @case ('traducoes') {
            <div class="card scroll-x">
              <table class="table">
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th class="hide-sm">Tipo</th>
                    <th class="hide-sm">Prazo</th>
                    <th>Etapa</th>
                    <th class="num">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  @for (t of pedidos(); track t.id) {
                    <tr>
                      <td>
                        <strong>{{ t.descricao }}</strong>
                        <div class="muted"><span class="code">{{ t.id }}</span> · {{ t.paginas }} {{ unidade(t) }}</div>
                      </td>
                      <td class="hide-sm">{{ tipo(t) }}</td>
                      <td class="hide-sm">{{ t.prazoEntrega | date: 'dd/MM/yyyy' }}</td>
                      <td><span class="tag" [class]="'tag ' + etapaPedido(t).classe">{{ etapaPedido(t).label }}</span></td>
                      <td class="num">{{ t.valor | currency: 'BRL' }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5"><div class="vazio-bloco"><strong>Nenhum pedido neste caso.</strong><a class="btn btn--sm" routerLink="/orcamentos">Criar proposta</a></div></td></tr>
                  }
                </tbody>
              </table>
            </div>
          }

          @case ('tarefas') {
            <section class="panel">
              <ul class="lista">
                @for (t of tarefasDoCaso(); track t.id) {
                  <li>
                    <a class="linha" [routerLink]="t.rota">
                      <span class="linha__corpo">
                        <strong>{{ t.titulo }}</strong>
                        <span class="muted">{{ t.detalhe }}</span>
                      </span>
                      <span class="prazo" [class.is-atrasado]="t.atrasada">{{ t.prazo | date: 'dd/MM' }}</span>
                    </a>
                  </li>
                } @empty {
                  <li class="vazio-bloco"><strong>Sem tarefas abertas.</strong><span class="muted">Tarefas são geradas a partir de pendências e pedidos.</span></li>
                }
              </ul>
            </section>
          }

          @case ('historico') {
            <ol class="linha-tempo">
              @for (e of p.historico; track $index) {
                <li [class]="'ev ev--' + e.autor">
                  <span class="ev__ponto"></span>
                  <div>
                    <span>{{ e.texto }}</span>
                    <span class="muted ev__meta">{{ autor[e.autor] }} · {{ e.quando | date: 'dd/MM/yyyy HH:mm' }}</span>
                  </div>
                </li>
              }
            </ol>
          }

          @case ('financeiro') {
            <section class="metricas-caso">
              <div><span class="rotulo">Propostas</span><strong>{{ totais().proposta | currency: 'BRL' : 'symbol' : '1.0-0' }}</strong></div>
              <div><span class="rotulo">Aguardando pagamento</span><strong>{{ totais().aguardando | currency: 'BRL' : 'symbol' : '1.0-0' }}</strong></div>
              <div><span class="rotulo">Pago</span><strong>{{ totais().pago | currency: 'BRL' : 'symbol' : '1.0-0' }}</strong></div>
            </section>
            <div class="card scroll-x">
              <table class="table">
                <thead>
                  <tr><th>Pedido</th><th>Situação</th><th class="num">Valor</th></tr>
                </thead>
                <tbody>
                  @for (l of financeiroDoCaso(); track l.pedido.id) {
                    <tr>
                      <td><strong>{{ l.pedido.descricao }}</strong><div class="muted code">{{ l.pedido.id }}</div></td>
                      <td>
                        <span class="tag" [class]="'tag ' + (l.situacao === 'pago' ? 'tag--ok' : l.situacao === 'aguardando' ? 'tag--warn' : 'tag--blue')">
                          {{ l.situacao === 'pago' ? 'Pago' : l.situacao === 'aguardando' ? 'Aguardando pagamento' : 'Proposta' }}
                        </span>
                      </td>
                      <td class="num">{{ l.pedido.valor | currency: 'BRL' }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="3"><div class="vazio-bloco"><strong>Sem lançamentos.</strong></div></td></tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }
      } @else {
        <div class="card vazio-bloco"><strong>Caso não encontrado.</strong><a class="btn btn--sm" routerLink="/dossies">Voltar aos casos</a></div>
      }
    </div>
  `,
})
export class DossiePage {
  protected readonly store = inject(DocuStore);
  readonly id = input<string>();

  protected readonly abas = ABAS;
  protected readonly status = STATUS_ITEM;
  protected readonly autor = { cliente: 'Cliente', equipe: 'Equipe', sistema: 'Sistema' };
  protected readonly aba = signal<Aba>('visao');
  protected readonly selecionadoId = signal<string | null>(null);
  protected readonly tiposDoc = (Object.keys(TITULOS_DOC) as TipoDoc[]).map((id) => ({ id, titulo: TITULOS_DOC[id] }));
  protected readonly maxPessoa = MAX_PESSOA;
  protected readonly novoTipo = signal<TipoDoc>('nascimento');
  protected readonly novaPessoa = signal('');
  protected readonly pessoaTentou = signal(false);
  protected readonly erroPessoa = computed(() => (this.pessoaTentou() && !this.novaPessoa().trim() ? 'Informe de quem é o documento.' : ''));

  protected readonly processo = computed(() => this.store.porId(this.id()));
  protected readonly etapa = computed(() => {
    const p = this.processo();
    return p ? etapaDoProcesso(p) : '';
  });
  protected readonly classe = computed(() => classeEtapa(this.etapa()));
  protected readonly servico = computed(() => {
    const p = this.processo();
    return p ? servicoDoProcesso(p) : '';
  });
  protected readonly prog = computed(() => {
    const p = this.processo();
    return p ? progresso(p) : { feitos: 0, total: 0, pct: 0 };
  });
  protected readonly pendencias = computed(() =>
    (this.processo()?.itens ?? []).filter((i) => i.status === 'pendente' || i.status === 'corrigir' || i.status === 'rejeitado'),
  );
  protected readonly arquivos = computed(() => (this.processo()?.itens ?? []).filter((i) => i.versoes.length > 0));
  protected readonly pedidos = computed(() => this.store.traducoes().filter((t) => t.processoId === this.id()));
  protected readonly tarefasDoCaso = computed(() => this.store.tarefas().filter((t) => t.processoId === this.id()));
  protected readonly financeiroDoCaso = computed(() => this.store.financeiro().filter((l) => l.pedido.processoId === this.id()));
  protected readonly totais = computed(() => {
    const soma = (situacao: string) =>
      this.financeiroDoCaso()
        .filter((l) => l.situacao === situacao)
        .reduce((acc, l) => acc + l.pedido.valor, 0);
    return { proposta: soma('proposta'), aguardando: soma('aguardando'), pago: soma('pago') };
  });

  protected readonly selecionado = computed<ItemChecklist | undefined>(() => {
    const itens = this.arquivos();
    return itens.find((i) => i.id === this.selecionadoId()) ?? itens[0];
  });

  protected contagemAba(aba: Aba): number {
    switch (aba) {
      case 'documentos':
        return this.arquivos().length;
      case 'tarefas':
        return this.tarefasDoCaso().length;
      case 'traducoes':
        return this.pedidos().length;
      default:
        return 0;
    }
  }

  protected categoria(item: ItemChecklist): string {
    return CATEGORIAS_DOC[item.tipoDoc];
  }

  protected selecionar(item: ItemChecklist): void {
    this.selecionadoId.set(item.id);
  }

  protected anexarAoItem(evento: Event, item: ItemChecklist): void {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    const p = this.processo();
    if (arquivo && p) {
      this.store.receberArquivo(p.id, item.id, arquivo.name, 'Equipe');
      this.store.notificar(`${arquivo.name} anexado a ${item.titulo}.`);
      entrada.value = '';
    }
  }

  protected adicionarItem(evento: Event, processoId: string): void {
    evento.preventDefault();
    if (!this.novaPessoa().trim()) {
      this.pessoaTentou.set(true);
      return;
    }
    this.store.adicionarItem(processoId, this.novoTipo(), this.novaPessoa());
    this.novaPessoa.set('');
    this.pessoaTentou.set(false);
  }

  protected novaVersao(evento: Event, item: ItemChecklist): void {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    const p = this.processo();
    if (arquivo && p) {
      this.store.receberArquivo(p.id, item.id, arquivo.name, 'Equipe');
      this.store.notificar(`Versão ${item.versoes.length + 1} registrada.`);
      entrada.value = '';
    }
  }

  protected etapaPedido(t: Traducao): { label: string; classe: string } {
    return etapaDoPedido(t.tipo, t.status);
  }

  protected tipo(t: Traducao): string {
    return t.idioma ? `${rotuloTipoPedido(t.tipo)} · ${t.idioma}` : rotuloTipoPedido(t.tipo);
  }

  protected unidade(t: Traducao): string {
    return unidadeDoPedido(t.tipo);
  }
}
