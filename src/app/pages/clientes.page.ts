import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import { IconComponent } from '../shared/icon.component';
import { TempoPipe } from '../shared/tempo.pipe';

const LIMITE_BUSCA = 60;

type Tipo = '' | 'com-caso' | 'avulso';

@Component({
  selector: 'df-clientes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, IconComponent, TempoPipe, RouterLink],
  styleUrl: './clientes.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Clientes</h1>
          <p>{{ lista().length }} de {{ store.clientes().length }} clientes.</p>
        </div>
        <div class="page-head__acoes">
          <a class="btn btn--primary" routerLink="/clientes/novo">Novo cliente</a>
        </div>
      </div>

      <div class="filtros">
        <label>
          <span>Busca</span>
          <span class="busca">
            <df-icon name="busca" [size]="14" />
            <input
              type="search"
              placeholder="Nome do cliente"
              [attr.maxlength]="limite"
              [value]="termo()"
              (input)="termo.set($any($event.target).value.slice(0, limite))"
              aria-label="Buscar clientes"
            />
          </span>
        </label>
        <label>
          <span>Tipo</span>
          <select (change)="tipo.set($any($event.target).value)" aria-label="Filtrar por tipo de cliente">
            <option value="" [selected]="tipo() === ''">Todos</option>
            <option value="com-caso" [selected]="tipo() === 'com-caso'">Com caso aberto</option>
            <option value="avulso" [selected]="tipo() === 'avulso'">Somente pedidos avulsos</option>
          </select>
        </label>
      </div>

      <div class="card scroll-x">
        <table class="table">
          <thead>
            <tr>
              <th>Cliente</th>
              <th class="hide-sm">Caso</th>
              <th class="hide-sm">País</th>
              <th class="hide-sm">Responsável</th>
              <th class="num">Pedidos</th>
              <th class="num">Em aberto</th>
              <th class="hide-sm">Mensagens</th>
              <th class="hide-sm">Último contato</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (c of lista(); track c.nome) {
              <tr [class.clicavel]="!!c.processoId" [attr.tabindex]="c.processoId ? 0 : null" (click)="abrir(c.processoId)" (keydown.enter)="abrir(c.processoId)">
                <td>
                  <strong>{{ c.nome }}</strong>
                  <div class="muted">{{ c.telefone ?? 'Cliente avulso' }}</div>
                </td>
                <td class="hide-sm code">{{ c.processoId ?? '—' }}</td>
                <td class="hide-sm">{{ c.pais ?? '—' }}</td>
                <td class="hide-sm">{{ c.responsavel ?? '—' }}</td>
                <td class="num">{{ c.pedidos || '—' }}</td>
                <td class="num">{{ c.valorAberto ? (c.valorAberto | currency: 'BRL' : 'symbol' : '1.0-0') : '—' }}</td>
                <td class="hide-sm">
                  @if (c.consentimento === undefined) {
                    <span class="muted">—</span>
                  } @else if (c.consentimento) {
                    <span class="tag tag--ok">Consentimento</span>
                  } @else {
                    <span class="tag tag--bad">Sem consentimento</span>
                  }
                </td>
                <td class="hide-sm muted">{{ c.ultimoContato | tempo }}</td>
                <td class="acao">@if (c.cadastrado && !c.processoId) {<a class="btn btn--sm" routerLink="/clientes/novo" [queryParams]="{ cliente: c.nome }" (click)="$event.stopPropagation()">Abrir caso</a>}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="9">
                  <div class="vazio-bloco">
                    <strong>Nenhum cliente encontrado.</strong>
                    <span class="muted">Ajuste a busca ou o filtro.</span>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class ClientesPage {
  protected readonly store = inject(DocuStore);
  private readonly router = inject(Router);
  protected readonly limite = LIMITE_BUSCA;
  protected readonly termo = signal('');
  protected readonly tipo = signal<Tipo>('');

  protected readonly lista = computed(() => {
    const termo = this.termo().trim().toLowerCase();
    return this.store
      .clientes()
      .filter((c) => !termo || c.nome.toLowerCase().includes(termo))
      .filter((c) => !this.tipo() || (this.tipo() === 'com-caso' ? !!c.processoId : !c.processoId));
  });

  protected abrir(id: string | undefined): void {
    if (id) {
      void this.router.navigate(['/dossies', id]);
    }
  }
}
