import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DocuStore } from '../core/store';
import {
  DIA_MS,
  ETAPAS_TRADUCAO,
  Idioma,
  StatusTraducao,
  TIPOS_PEDIDO,
  Traducao,
  TipoPedido,
  etapaDoPedido,
  rotuloTipoPedido,
  unidadeDoPedido,
} from '../core/models';
import {
  EXTRAS,
  EXTRAS_SERVICO,
  IDIOMAS,
  PRAZOS,
  Prazo,
  SENTIDOS,
  SERVICOS_DOCUMENTAIS,
  Sentido,
  TIPOS_TEXTO,
  TipoTexto,
  calcularOrcamento,
  calcularServico,
} from '../core/pricing';
import { ConfirmService } from '../shared/confirm.service';
import { IconComponent } from '../shared/icon.component';

const MAX_UNIDADES = 200;
const MAX_NOME = 80;
const AVULSO = 'avulso';

type Filtro = StatusTraducao | 'todos' | 'sem-retorno';

@Component({
  selector: 'df-orcamentos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, IconComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Traduções</h1>
          <p>Propostas e pedidos de tradução, apostilamento, legalização e certificação.</p>
        </div>
      </div>

      <div class="topo">
        <section class="card calc">
          <div class="card-title">Nova proposta <small>valores de exemplo</small></div>

          <div class="chips rolavel tipos" role="group" aria-label="Tipo de serviço">
            @for (t of tipos; track t.id) {
              <button type="button" class="chip" [class.is-on]="tipoPedido() === t.id" (click)="trocarTipo(t.id)">{{ t.label }}</button>
            }
          </div>

          <div class="grade">
            <label class="campo">
              <span>Cliente</span>
              <select [value]="clienteId()" (change)="clienteId.set($any($event.target).value)">
                <option [value]="avulso" [selected]="clienteId() === avulso">Cliente avulso (novo)</option>
                @for (p of store.processos(); track p.id) {
                  <option [value]="p.id" [selected]="clienteId() === p.id">{{ p.cliente }} · dossiê {{ p.id }}</option>
                }
              </select>
            </label>

            @if (clienteId() === avulso) {
              <label class="campo">
                <span>Nome do cliente ou empresa</span>
                <input
                  type="text"
                  [attr.maxlength]="maxNome"
                  [class.is-invalid]="nomeInvalido()"
                  [value]="nomeAvulso()"
                  (input)="nomeAvulso.set($any($event.target).value.slice(0, maxNome))"
                  placeholder="Nome ou razão social"
                  aria-label="Nome do cliente ou empresa"
                  [attr.aria-invalid]="nomeInvalido()"
                />
                @if (nomeInvalido()) {
                  <p class="erro" role="alert">Informe o nome do cliente.</p>
                }
              </label>
            }

            @if (tipoPedido() === 'traducao') {
              <label class="campo">
                <span>Idioma</span>
                <select [value]="idioma()" (change)="idioma.set($any($event.target).value)">
                  @for (i of idiomas; track i) {
                    <option [value]="i">{{ i }}</option>
                  }
                </select>
              </label>

              <label class="campo">
                <span>Sentido</span>
                <select [value]="sentido()" (change)="sentido.set($any($event.target).value)">
                  @for (s of sentidos; track s.id) {
                    <option [value]="s.id">{{ s.label }}</option>
                  }
                </select>
              </label>

              <label class="campo">
                <span>Tipo de documento</span>
                <select [value]="tipoTexto()" (change)="tipoTexto.set($any($event.target).value)">
                  @for (t of tiposTexto; track t.id) {
                    <option [value]="t.id">{{ t.label }}</option>
                  }
                </select>
              </label>
            }

            <label class="campo">
              <span>{{ tipoPedido() === 'traducao' ? 'Páginas' : 'Documentos' }}</span>
              <input
                type="number"
                min="1"
                [max]="maxUnidades"
                [value]="quantidade()"
                (input)="definirQuantidade($any($event.target).value)"
                [attr.aria-label]="tipoPedido() === 'traducao' ? 'Quantidade de páginas' : 'Quantidade de documentos'"
              />
            </label>
          </div>

          <div class="campo">
            <span>Prazo</span>
            <div class="chips">
              @for (p of prazos; track p.id) {
                <button type="button" class="chip" [class.is-on]="prazo() === p.id" (click)="prazo.set(p.id)">
                  {{ p.label }} · {{ p.detalhe }}
                </button>
              }
            </div>
          </div>

          <div class="opcoes">
            @if (tipoPedido() === 'traducao') {
              <label class="opcao">
                <input type="checkbox" [checked]="juramentada()" (change)="juramentada.set($any($event.target).checked)" />
                Tradução juramentada
              </label>
            }
            @for (e of extrasDisponiveis(); track e.id) {
              <label class="opcao">
                <input type="checkbox" [checked]="extrasMarcados().includes(e.id)" (change)="alternarExtra(e.id)" />
                {{ e.label }} <span class="muted mono">+{{ e.preco | currency: 'BRL' : 'symbol' : '1.0-0' }}</span>
              </label>
            }
          </div>
        </section>

        <section class="card resultado">
          <div class="card-title">Estimativa</div>
          <ul class="linhas">
            @for (l of estimativa().linhas; track l.rotulo) {
              <li>
                <span>{{ l.rotulo }}</span>
                <span class="mono">{{ l.valor | currency: 'BRL' }}</span>
              </li>
            }
          </ul>
          <div class="total">
            <span>Estimado</span>
            <strong class="mono">{{ estimativa().total | currency: 'BRL' : 'symbol' : '1.0-0' }}</strong>
          </div>

          <label class="campo">
            <span>Valor final</span>
            <input
              type="number"
              min="0"
              max="1000000"
              [value]="valorFinal() ?? estimativa().total"
              (input)="valorFinal.set($any($event.target).value === '' ? null : +$any($event.target).value)"
              aria-label="Valor final da proposta"
            />
          </label>

          <button type="button" class="btn btn--primary enviar" [disabled]="!valorValido()" (click)="enviarProposta()">
            Enviar proposta
          </button>
          <span class="muted nota">A equipe revisa o valor antes do envio.</span>
        </section>
      </div>

      <div class="chips rolavel filtro" role="group" aria-label="Filtrar por etapa">
        <button type="button" class="chip" [class.is-on]="filtro() === 'todos'" (click)="filtro.set('todos')">Todos · {{ store.traducoes().length }}</button>
        <button type="button" class="chip chip--alerta" [class.is-on]="filtro() === 'sem-retorno'" (click)="filtro.set('sem-retorno')">
          Sem retorno · {{ store.semRetorno().lista.length }}
        </button>
        @for (e of contagem(); track e.id) {
          <button type="button" class="chip" [class.is-on]="filtro() === e.id" (click)="filtro.set(e.id)">{{ e.label }} · {{ e.qtd }}</button>
        }
      </div>

      <div class="card scroll-x">
        <table class="table">
          <thead>
            <tr>
              <th>Pedido</th>
              <th class="hide-sm">Prazo</th>
              <th>Etapa</th>
              <th class="num">Valor</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (t of lista(); track t.id) {
              <tr>
                <td>
                  <strong>{{ t.descricao }}</strong>
                  <div class="muted">{{ t.cliente }} · {{ detalhe(t) }}</div>
                </td>
                <td class="hide-sm">{{ t.prazoEntrega | date: 'dd/MM/yyyy' }}</td>
                <td>
                  <span class="tag" [class]="'tag ' + etapa(t).classe">{{ etapa(t).label }}</span>
                </td>
                <td class="num mono">{{ t.valor | currency: 'BRL' : 'symbol' : '1.0-0' }}</td>
                <td class="acao">
                  @if (proximo(t); as prox) {
                    <button type="button" class="btn btn--sm" [attr.title]="'Mover para: ' + prox" (click)="store.avancarTraducao(t.id)">
                      {{ prox }} <df-icon name="seta" [size]="12" />
                    </button>
                  }
                  @if (t.status !== 'concluido') {
                    <button type="button" class="btn btn--ghost btn--sm" [attr.aria-label]="'Cancelar pedido ' + t.id" (click)="cancelar(t)">Cancelar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="vazio">Nenhum pedido nesta etapa.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styleUrl: './orcamentos.page.scss',
})
export class OrcamentosPage {
  protected readonly store = inject(DocuStore);
  protected readonly tipos = TIPOS_PEDIDO;
  protected readonly idiomas = IDIOMAS;
  protected readonly sentidos = SENTIDOS;
  protected readonly tiposTexto = TIPOS_TEXTO;
  protected readonly prazos = PRAZOS;
  protected readonly maxUnidades = MAX_UNIDADES;
  protected readonly maxNome = MAX_NOME;
  protected readonly avulso = AVULSO;

  protected readonly tipoPedido = signal<TipoPedido>('traducao');
  protected readonly clienteId = signal<string>('P-2047');
  protected readonly nomeAvulso = signal('');
  protected readonly tentouEnviar = signal(false);
  private readonly confirmacao = inject(ConfirmService);
  protected readonly idioma = signal<Idioma>('Italiano');
  protected readonly sentido = signal<Sentido>('para-pt');
  protected readonly tipoTexto = signal<TipoTexto>('certidao');
  protected readonly quantidade = signal(2);
  protected readonly juramentada = signal(true);
  protected readonly prazo = signal<Prazo>('normal');
  protected readonly extrasMarcados = signal<string[]>([]);
  protected readonly valorFinal = signal<number | null>(null);
  protected readonly filtro = signal<Filtro>('todos');

  protected readonly extrasDisponiveis = computed(() => (this.tipoPedido() === 'traducao' ? EXTRAS : EXTRAS_SERVICO));

  protected readonly estimativa = computed(() => {
    const tipo = this.tipoPedido();
    if (tipo === 'traducao') {
      return calcularOrcamento({
        idioma: this.idioma(),
        sentido: this.sentido(),
        tipoTexto: this.tipoTexto(),
        paginas: this.quantidade(),
        juramentada: this.juramentada(),
        prazo: this.prazo(),
        extras: this.extrasMarcados(),
      });
    }
    return calcularServico({ servico: tipo, quantidade: this.quantidade(), prazo: this.prazo(), extras: this.extrasMarcados() });
  });

  protected readonly nomeInvalido = computed(() => this.tentouEnviar() && this.clienteId() === AVULSO && this.nomeAvulso().trim().length === 0);

  protected readonly valorValido = computed(() => (this.valorFinal() ?? this.estimativa().total) > 0 && this.quantidade() > 0);

  protected readonly podeEnviar = computed(
    () =>
      (this.valorFinal() ?? this.estimativa().total) > 0 &&
      this.quantidade() > 0 &&
      (this.clienteId() !== AVULSO || this.nomeAvulso().trim().length > 0),
  );

  protected readonly contagem = computed(() =>
    ETAPAS_TRADUCAO.map((e) => ({ ...e, qtd: this.store.traducoes().filter((t) => t.status === e.id).length })),
  );

  protected readonly lista = computed(() => {
    const filtro = this.filtro();
    const pedidos = this.store.traducoes();
    if (filtro === 'sem-retorno') {
      const ids = new Set(this.store.semRetorno().lista.map((t) => t.id));
      return pedidos.filter((t) => ids.has(t.id));
    }
    return pedidos.filter((t) => filtro === 'todos' || t.status === filtro);
  });

  protected trocarTipo(tipo: TipoPedido): void {
    this.tipoPedido.set(tipo);
    this.extrasMarcados.set([]);
    this.valorFinal.set(null);
  }

  protected definirQuantidade(texto: string): void {
    const numero = Math.round(Number(texto));
    this.quantidade.set(Number.isFinite(numero) ? Math.min(MAX_UNIDADES, Math.max(1, numero)) : 1);
    this.valorFinal.set(null);
  }

  protected alternarExtra(id: string): void {
    this.extrasMarcados.update((lista) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]));
    this.valorFinal.set(null);
  }

  protected enviarProposta(): void {
    this.tentouEnviar.set(true);
    if (!this.podeEnviar()) {
      return;
    }
    const tipo = this.tipoPedido();
    const prazo = PRAZOS.find((p) => p.id === this.prazo());
    const processo = this.clienteId() === AVULSO ? undefined : this.store.porId(this.clienteId());
    const cliente = processo?.cliente ?? this.nomeAvulso().trim();
    const descricao =
      tipo === 'traducao'
        ? `Tradução de ${this.quantidade()} pág. (${this.tiposTexto.find((t) => t.id === this.tipoTexto())?.label.toLowerCase()})`
        : `${rotuloTipoPedido(tipo)} de ${this.quantidade()} doc.`;
    const proposta: Omit<Traducao, 'id' | 'status' | 'atualizadoEm'> = {
      tipo,
      cliente,
      processoId: processo?.id,
      descricao,
      idioma: tipo === 'traducao' ? this.idioma() : undefined,
      sentido: tipo === 'traducao' ? this.sentido() : undefined,
      paginas: this.quantidade(),
      juramentada: tipo === 'traducao' && this.juramentada(),
      prazoEntrega: new Date(Date.now() + (prazo?.dias ?? 14) * DIA_MS),
      valor: this.valorFinal() ?? this.estimativa().total,
    };
    const id = this.store.criarProposta(proposta);
    this.filtro.set('todos');
    this.valorFinal.set(null);
    this.nomeAvulso.set('');
    this.tentouEnviar.set(false);
    this.store.notificar(`Proposta ${id} enviada ao cliente.`);
  }

  protected async cancelar(t: Traducao): Promise<void> {
    const resposta = await this.confirmacao.perguntar({
      titulo: `Cancelar pedido ${t.id}`,
      mensagem: `O pedido "${t.descricao}" de ${t.cliente} será removido da lista. A ação fica registrada no histórico do caso.`,
      confirmar: 'Cancelar pedido',
      perigo: true,
    });
    if (resposta) {
      this.store.cancelarPedido(t.id);
    }
  }

  protected etapa(t: Traducao): { label: string; classe: string } {
    return etapaDoPedido(t.tipo, t.status);
  }

  protected detalhe(t: Traducao): string {
    const base = t.idioma ? `${rotuloTipoPedido(t.tipo)} · ${t.idioma}` : rotuloTipoPedido(t.tipo);
    return `${base} · ${t.paginas} ${unidadeDoPedido(t.tipo)}`;
  }

  protected proximo(t: Traducao): string {
    const indice = ETAPAS_TRADUCAO.findIndex((e) => e.id === t.status);
    const seguinte = ETAPAS_TRADUCAO[indice + 1];
    return seguinte ? etapaDoPedido(t.tipo, seguinte.id).label : '';
  }
}
