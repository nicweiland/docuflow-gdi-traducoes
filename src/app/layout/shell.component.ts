import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { NavegacaoService } from '../core/navegacao.service';
import { DocuStore } from '../core/store';
import { ConfirmDialogComponent } from '../shared/confirm-dialog.component';
import { IconComponent } from '../shared/icon.component';
import { TopoComponent } from './topo.component';

interface ItemMenu {
  rota: string;
  rotulo: string;
  icone: string;
  secoes: string[];
}

const PRINCIPAL: ItemMenu[] = [
  { rota: 'painel', rotulo: 'Visão geral', icone: 'painel', secoes: ['painel'] },
  { rota: 'caixa', rotulo: 'Caixa de entrada', icone: 'conversa', secoes: ['caixa'] },
  { rota: 'clientes', rotulo: 'Clientes', icone: 'clientes', secoes: ['clientes'] },
  { rota: 'dossies', rotulo: 'Casos', icone: 'processos', secoes: ['dossies'] },
  { rota: 'documentos', rotulo: 'Documentos', icone: 'arquivo', secoes: ['documentos', 'conferencia'] },
  { rota: 'orcamentos', rotulo: 'Traduções', icone: 'traducoes', secoes: ['orcamentos'] },
  { rota: 'tarefas', rotulo: 'Tarefas', icone: 'tarefas', secoes: ['tarefas'] },
];

const GESTAO: ItemMenu[] = [
  { rota: 'financeiro', rotulo: 'Financeiro', icone: 'financeiro', secoes: ['financeiro'] },
  { rota: 'relatorios', rotulo: 'Relatórios', icone: 'relatorios', secoes: ['relatorios'] },
  { rota: 'configuracoes', rotulo: 'Configurações', icone: 'configuracoes', secoes: ['configuracoes', 'automacoes'] },
];

@Component({
  selector: 'df-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, IconComponent, TopoComponent, ConfirmDialogComponent],
  styleUrl: './shell.component.scss',
  template: `
    <div class="app">
      <aside class="side">
        <a class="brand" routerLink="/painel" aria-label="DocuFlow">
          <span class="brand__mark"><df-icon name="selo" [size]="14" /></span>
          <span class="brand__name">DocuFlow</span>
        </a>

        <nav class="nav" aria-label="Principal">
          @for (item of principal; track item.rota) {
            <a class="nav__item" [routerLink]="['/', item.rota]" [class.is-active]="ativo(item)" [attr.aria-current]="ativo(item) ? 'page' : null">
              <df-icon [name]="item.icone" [size]="16" />
              <span class="nav__label">{{ item.rotulo }}</span>
              @if (contagem(item.rota); as n) {
                <span class="nav__badge">{{ n }}</span>
              }
            </a>
          }
          <span class="nav__sep" role="separator"></span>
          @for (item of gestao; track item.rota) {
            <a class="nav__item" [routerLink]="['/', item.rota]" [class.is-active]="ativo(item)" [attr.aria-current]="ativo(item) ? 'page' : null">
              <df-icon [name]="item.icone" [size]="16" />
              <span class="nav__label">{{ item.rotulo }}</span>
            </a>
          }
        </nav>

        <div class="empresa">
          <span class="empresa__nome">Meridiano Traduções</span>
          <span class="empresa__sub">Ambiente de demonstração</span>
        </div>
      </aside>

      <div class="main">
        <df-topo />
        <router-outlet />
      </div>
    </div>

    @if (store.aviso()) {
      <div class="toast" role="status">{{ store.aviso() }}</div>
    }
    <df-confirm-dialog />
  `,
})
export class ShellComponent {
  protected readonly store = inject(DocuStore);
  private readonly nav = inject(NavegacaoService);
  protected readonly principal = PRINCIPAL;
  protected readonly gestao = GESTAO;

  protected ativo(item: ItemMenu): boolean {
    return item.secoes.includes(this.nav.secao());
  }

  protected contagem(rota: string): number {
    if (rota === 'caixa') {
      return this.store.naoLidas();
    }
    if (rota === 'documentos') {
      return this.store.fila().length;
    }
    if (rota === 'tarefas') {
      return this.store.tarefas().filter((t) => t.atrasada).length;
    }
    return 0;
  }
}
