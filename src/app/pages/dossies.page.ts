import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import {
  DIA_MS,
  EQUIPE,
  PAISES,
  classeEtapa,
  diasDesde,
  etapaDoProcesso,
  pendentesDoProcesso,
  progresso,
  servicoDoProcesso,
  ultimaAtividade,
} from '../core/models';
import { IconComponent } from '../shared/icon.component';
import { TempoPipe } from '../shared/tempo.pipe';

const LIMITE_BUSCA = 60;
const ETAPAS = ['Aguardando cliente', 'Em conferência', 'Documentação completa'];
const PERIODOS = [
  { dias: 0, rotulo: 'Qualquer data' },
  { dias: 7, rotulo: 'Últimos 7 dias' },
  { dias: 30, rotulo: 'Últimos 30 dias' },
  { dias: 90, rotulo: 'Últimos 90 dias' },
];

@Component({
  selector: 'df-casos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TempoPipe, RouterLink],
  styleUrl: './dossies.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Casos</h1>
          <p>Cidadania, imigração e intercâmbio. {{ linhas().length }} de {{ store.processos().length }} casos.</p>
        </div>
        <div class="page-head__acoes">
          <a class="btn btn--primary" routerLink="/clientes/novo">Novo caso</a>
        </div>
      </div>

      <div class="filtros">
        <label class="busca-campo">
          <span>Busca</span>
          <span class="busca">
            <df-icon name="busca" [size]="14" />
            <input
              type="search"
              placeholder="Cliente ou número"
              [attr.maxlength]="limite"
              [value]="termo()"
              (input)="termo.set($any($event.target).value.slice(0, limite))"
              aria-label="Buscar casos"
            />
          </span>
        </label>
        <label>
          <span>Situação</span>
          <select (change)="etapa.set($any($event.target).value)" aria-label="Filtrar por situação">
            <option value="" [selected]="etapa() === ''">Todas</option>
            @for (e of etapas; track e) {
              <option [value]="e" [selected]="etapa() === e">{{ e }}</option>
            }
          </select>
        </label>
        <label>
          <span>País</span>
          <select (change)="pais.set($any($event.target).value)" aria-label="Filtrar por país">
            <option value="" [selected]="pais() === ''">Todos</option>
            @for (p of paises; track p) {
              <option [value]="p" [selected]="pais() === p">{{ p }}</option>
            }
          </select>
        </label>
        <label>
          <span>Serviço</span>
          <select (change)="servico.set($any($event.target).value)" aria-label="Filtrar por serviço">
            <option value="" [selected]="servico() === ''">Todos</option>
            @for (s of servicos(); track s) {
              <option [value]="s" [selected]="servico() === s">{{ s }}</option>
            }
          </select>
        </label>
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
          <span>Criação</span>
          <select (change)="periodo.set(+$any($event.target).value)" aria-label="Filtrar por data de criação">
            @for (p of periodos; track p.dias) {
              <option [value]="p.dias" [selected]="periodo() === p.dias">{{ p.rotulo }}</option>
            }
          </select>
        </label>
        @if (filtrando()) {
          <button type="button" class="btn btn--ghost btn--sm" (click)="limpar()">Limpar filtros</button>
        }
      </div>

      <div class="card scroll-x">
        <table class="table">
          <thead>
            <tr>
              <th>Caso</th>
              <th>Cliente</th>
              <th class="hide-sm">País</th>
              <th class="hide-sm">Serviço</th>
              <th class="hide-sm">Responsável</th>
              <th>Etapa</th>
              <th class="num">Pendentes</th>
              <th class="hide-sm">Última atividade</th>
              <th class="hide-sm">Atualizado</th>
            </tr>
          </thead>
          <tbody>
            @for (l of linhas(); track l.p.id) {
              <tr class="clicavel" tabindex="0" (click)="abrir(l.p.id)" (keydown.enter)="abrir(l.p.id)">
                <td class="code">{{ l.p.id }}</td>
                <td>
                  <strong>{{ l.p.cliente }}</strong>
                  <div class="muted only-sm">{{ l.p.pais }}</div>
                </td>
                <td class="hide-sm">{{ l.p.pais }}</td>
                <td class="hide-sm">{{ l.servico }}</td>
                <td class="hide-sm">{{ l.p.responsavel }}</td>
                <td>
                  <span class="tag" [class]="'tag ' + l.classe">{{ l.etapa }}</span>
                  @if (l.parado) {
                    <span class="parado">Parado</span>
                  }
                  <div class="prog">
                    <div class="progresso"><span [style.width.%]="l.prog.pct"></span></div>
                    <span class="muted">{{ l.prog.feitos }}/{{ l.prog.total }}</span>
                  </div>
                </td>
                <td class="num">{{ l.pendentes || '—' }}</td>
                <td class="hide-sm atividade muted" [title]="l.atividade">{{ l.atividade }}</td>
                <td class="hide-sm muted">{{ l.p.ultimoContato | tempo }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="9">
                  <div class="vazio-bloco">
                    <strong>Nenhum caso encontrado.</strong>
                    <span class="muted">Ajuste ou limpe os filtros para ver outros casos.</span>
                    <button type="button" class="btn btn--sm" (click)="limpar()">Limpar filtros</button>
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
export class DossiesPage {
  protected readonly store = inject(DocuStore);
  private readonly router = inject(Router);

  protected readonly limite = LIMITE_BUSCA;
  protected readonly etapas = ETAPAS;
  protected readonly paises = PAISES;
  protected readonly equipe = EQUIPE;
  protected readonly periodos = PERIODOS;

  protected readonly termo = signal('');
  protected readonly etapa = signal('');
  protected readonly pais = signal('');
  protected readonly servico = signal('');
  protected readonly responsavel = signal('');
  protected readonly periodo = signal(0);

  protected readonly servicos = computed(() => [...new Set(this.store.processos().map(servicoDoProcesso))].sort());

  protected readonly filtrando = computed(
    () => !!(this.termo() || this.etapa() || this.pais() || this.servico() || this.responsavel() || this.periodo()),
  );

  protected readonly linhas = computed(() => {
    const termo = this.termo().trim().toLowerCase();
    const limite = this.periodo() ? Date.now() - this.periodo() * DIA_MS : 0;
    return this.store
      .processos()
      .filter((p) => !termo || `${p.cliente} ${p.id}`.toLowerCase().includes(termo))
      .filter((p) => !this.etapa() || etapaDoProcesso(p) === this.etapa())
      .filter((p) => !this.pais() || p.pais === this.pais())
      .filter((p) => !this.servico() || servicoDoProcesso(p) === this.servico())
      .filter((p) => !this.responsavel() || p.responsavel === this.responsavel())
      .filter((p) => !limite || p.criadoEm.getTime() >= limite)
      .map((p) => {
        const etapa = etapaDoProcesso(p);
        const pendentes = pendentesDoProcesso(p);
        return {
          p,
          etapa,
          classe: classeEtapa(etapa),
          servico: servicoDoProcesso(p),
          prog: progresso(p),
          pendentes,
          atividade: ultimaAtividade(p),
          parado: pendentes > 0 && diasDesde(p.ultimoContato) >= 7,
        };
      })
      .sort((a, b) => b.p.ultimoContato.getTime() - a.p.ultimoContato.getTime());
  });

  protected abrir(id: string): void {
    void this.router.navigate(['/dossies', id]);
  }

  protected limpar(): void {
    this.termo.set('');
    this.etapa.set('');
    this.pais.set('');
    this.servico.set('');
    this.responsavel.set('');
    this.periodo.set(0);
  }
}
