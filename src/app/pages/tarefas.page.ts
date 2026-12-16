import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import { DIA_MS, EQUIPE } from '../core/models';
import { TempoPipe } from '../shared/tempo.pipe';

type Janela = '' | 'atrasadas' | 'semana';

const SEMANA = 7;

@Component({
  selector: 'df-tarefas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, TempoPipe],
  styleUrl: './tarefas.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Tarefas</h1>
          <p>Geradas a partir de documentos, validações e pedidos em aberto. {{ lista().length }} de {{ store.tarefas().length }}.</p>
        </div>
      </div>

      <div class="filtros">
        <label>
          <span>Responsável</span>
          <select (change)="responsavel.set($any($event.target).value)" aria-label="Filtrar por responsável">
            <option value="" [selected]="responsavel() === ''">Todos</option>
            @for (r of equipe; track r) {
              <option [value]="r" [selected]="responsavel() === r">{{ r }}</option>
            }
          </select>
        </label>
        <label>
          <span>Prazo</span>
          <select (change)="janela.set($any($event.target).value)" aria-label="Filtrar por prazo">
            <option value="" [selected]="janela() === ''">Todos</option>
            <option value="atrasadas" [selected]="janela() === 'atrasadas'">Atrasadas</option>
            <option value="semana" [selected]="janela() === 'semana'">Próximos 7 dias</option>
          </select>
        </label>
      </div>

      <div class="card scroll-x">
        <table class="table">
          <thead>
            <tr>
              <th>Prioridade</th>
              <th>Tarefa</th>
              <th class="hide-sm">Responsável</th>
              <th>Prazo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (t of lista(); track t.id) {
              <tr>
                <td>
                  <span class="tag" [class]="t.prioridade === 'alta' ? 'tag tag--bad' : t.prioridade === 'media' ? 'tag tag--warn' : 'tag'">
                    {{ t.prioridade === 'alta' ? 'Alta' : t.prioridade === 'media' ? 'Média' : 'Baixa' }}
                  </span>
                </td>
                <td>
                  <strong>{{ t.titulo }}</strong>
                  <div class="muted">{{ t.detalhe }}</div>
                </td>
                <td class="hide-sm">{{ t.responsavel }}</td>
                <td>
                  <span [class.atrasada]="t.atrasada">{{ t.prazo | date: 'dd/MM' }}</span>
                  <div class="muted">{{ t.prazo | tempo }}</div>
                </td>
                <td class="acao"><a class="btn btn--sm" [routerLink]="t.rota">Abrir</a></td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5">
                  <div class="vazio-bloco">
                    <strong>Nenhuma tarefa neste filtro.</strong>
                    <span class="muted">As tarefas surgem de pendências, validações e pedidos em aberto.</span>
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
export class TarefasPage {
  protected readonly store = inject(DocuStore);
  protected readonly equipe = EQUIPE;
  protected readonly responsavel = signal('');
  protected readonly janela = signal<Janela>('');

  protected readonly lista = computed(() => {
    const limite = Date.now() + SEMANA * DIA_MS;
    return this.store
      .tarefas()
      .filter((t) => !this.responsavel() || t.responsavel === this.responsavel())
      .filter((t) => {
        if (this.janela() === 'atrasadas') {
          return t.atrasada;
        }
        return this.janela() === 'semana' ? t.prazo.getTime() <= limite : true;
      });
  });
}
