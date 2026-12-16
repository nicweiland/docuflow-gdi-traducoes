import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DocuStore } from '../core/store';
import { etapaDoPedido, rotuloTipoPedido } from '../core/models';

type Situacao = '' | 'proposta' | 'aguardando' | 'pago';

const ROTULOS: Record<Exclude<Situacao, ''>, { label: string; classe: string }> = {
  proposta: { label: 'Proposta', classe: 'tag--blue' },
  aguardando: { label: 'Aguardando pagamento', classe: 'tag--warn' },
  pago: { label: 'Pago', classe: 'tag--ok' },
};

@Component({
  selector: 'df-financeiro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe],
  styleUrl: './financeiro.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Financeiro</h1>
          <p>Propostas, cobranças e valores recebidos por pedido.</p>
        </div>
      </div>

      <section class="metricas" aria-label="Totais">
        <div>
          <span class="rotulo">Propostas em aberto</span>
          <strong>{{ totais().proposta | currency: 'BRL' : 'symbol' : '1.0-0' }}</strong>
          <span class="muted">{{ contagem().proposta }} pedidos</span>
        </div>
        <div>
          <span class="rotulo">Aguardando pagamento</span>
          <strong>{{ totais().aguardando | currency: 'BRL' : 'symbol' : '1.0-0' }}</strong>
          <span class="muted">{{ contagem().aguardando }} pedidos</span>
        </div>
        <div>
          <span class="rotulo">Recebido</span>
          <strong>{{ totais().pago | currency: 'BRL' : 'symbol' : '1.0-0' }}</strong>
          <span class="muted">{{ contagem().pago }} pedidos</span>
        </div>
      </section>

      <div class="chips rolavel filtro" role="group" aria-label="Filtrar por situação">
        <button type="button" class="chip" [class.is-on]="situacao() === ''" (click)="situacao.set('')">Todos</button>
        @for (s of situacoes; track s.id) {
          <button type="button" class="chip" [class.is-on]="situacao() === s.id" (click)="situacao.set(s.id)">{{ s.label }}</button>
        }
      </div>

      <div class="card scroll-x">
        <table class="table">
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Cliente</th>
              <th class="hide-sm">Tipo</th>
              <th class="hide-sm">Entrega</th>
              <th>Situação</th>
              <th class="num">Valor</th>
            </tr>
          </thead>
          <tbody>
            @for (l of linhas(); track l.pedido.id) {
              <tr>
                <td>
                  <strong>{{ l.pedido.descricao }}</strong>
                  <div class="muted"><span class="code">{{ l.pedido.id }}</span> · {{ etapa(l.pedido.tipo, l.pedido.status) }}</div>
                </td>
                <td>{{ l.pedido.cliente }}</td>
                <td class="hide-sm">{{ tipo(l.pedido.tipo) }}</td>
                <td class="hide-sm">{{ l.pedido.prazoEntrega | date: 'dd/MM/yyyy' }}</td>
                <td><span class="tag" [class]="'tag ' + rotulos[l.situacao].classe">{{ rotulos[l.situacao].label }}</span></td>
                <td class="num">{{ l.pedido.valor | currency: 'BRL' }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6">
                  <div class="vazio-bloco"><strong>Nenhum lançamento nesta situação.</strong></div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class FinanceiroPage {
  private readonly store = inject(DocuStore);
  protected readonly rotulos = ROTULOS;
  protected readonly situacoes = (Object.keys(ROTULOS) as Exclude<Situacao, ''>[]).map((id) => ({ id, label: ROTULOS[id].label }));
  protected readonly situacao = signal<Situacao>('');

  protected readonly linhas = computed(() => this.store.financeiro().filter((l) => !this.situacao() || l.situacao === this.situacao()));

  protected readonly totais = computed(() => this.somar((l) => l.pedido.valor));
  protected readonly contagem = computed(() => this.somar(() => 1));

  protected tipo(tipo: Parameters<typeof rotuloTipoPedido>[0]): string {
    return rotuloTipoPedido(tipo);
  }

  protected etapa(tipo: Parameters<typeof etapaDoPedido>[0], status: Parameters<typeof etapaDoPedido>[1]): string {
    return etapaDoPedido(tipo, status).label;
  }

  private somar(valor: (l: ReturnType<DocuStore['financeiro']>[number]) => number): Record<'proposta' | 'aguardando' | 'pago', number> {
    const total = { proposta: 0, aguardando: 0, pago: 0 };
    for (const l of this.store.financeiro()) {
      total[l.situacao] += valor(l);
    }
    return total;
  }
}
