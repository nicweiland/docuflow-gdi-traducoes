import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NavegacaoService } from '../core/navegacao.service';
import { DocuStore } from '../core/store';
import { IconComponent } from '../shared/icon.component';

const MIN_BUSCA = 2;
const MAX_RESULTADOS = 4;
const MAX_TEXTO_BUSCA = 60;

interface Resultado {
  grupo: string;
  titulo: string;
  detalhe: string;
  rota: string[];
}

@Component({
  selector: 'df-topo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  styleUrl: './topo.component.scss',
  host: { '(document:click)': 'fecharMenus($event)', '(document:keydown.escape)': 'fecharTudo()' },
  template: `
    <header class="topo">
      <nav class="migalhas" aria-label="Você está em">
        <span class="migalhas__raiz">DocuFlow</span>
        @for (m of nav.migalhas(); track $index; let ultimo = $last) {
          <df-icon name="direita" [size]="12" />
          @if (m.rota && !ultimo) {
            <a [routerLink]="m.rota">{{ m.rotulo }}</a>
          } @else {
            <strong [attr.aria-current]="ultimo ? 'page' : null">{{ m.rotulo }}</strong>
          }
        }
      </nav>

      <div class="topo__acoes">
        <div class="busca-global" [class.is-aberta]="buscaAberta()">
          <label class="busca">
            <df-icon name="busca" [size]="14" />
            <input
              type="search"
              placeholder="Buscar casos, clientes e documentos"
              [attr.maxlength]="limite"
              [value]="termo()"
              (input)="termo.set($any($event.target).value.slice(0, limite))"
              (focus)="resultadosAbertos.set(true)"
              (keydown.enter)="abrirPrimeiro()"
              aria-label="Busca global"
            />
          </label>
          @if (resultadosAbertos() && termo().trim().length >= minimo) {
            <div class="menu menu--busca" role="listbox">
              @for (r of resultados(); track r.rota.join('/') + r.titulo) {
                <a class="menu__item" [routerLink]="r.rota" (click)="fecharTudo()">
                  <span class="menu__grupo">{{ r.grupo }}</span>
                  <span class="menu__corpo">
                    <strong>{{ r.titulo }}</strong>
                    <span class="muted">{{ r.detalhe }}</span>
                  </span>
                </a>
              } @empty {
                <div class="menu__vazio muted">Nada encontrado para "{{ termo() }}".</div>
              }
            </div>
          }
        </div>

        <button type="button" class="btn btn--ghost btn--icon busca-icone" aria-label="Buscar" (click)="buscaAberta.set(!buscaAberta())">
          <df-icon name="busca" [size]="16" />
        </button>

        <div class="menu-wrap">
          <button type="button" class="btn btn--ghost btn--icon" aria-label="Notificações" [attr.aria-expanded]="menu() === 'notificacoes'" (click)="alternar('notificacoes', $event)">
            <df-icon name="sino" [size]="16" />
            @if (notificacoes().length > 0) {
              <span class="contador">{{ notificacoes().length }}</span>
            }
          </button>
          @if (menu() === 'notificacoes') {
            <div class="menu menu--direita">
              <div class="menu__cab">Notificações</div>
              @for (n of notificacoes(); track n.titulo) {
                <a class="menu__item" [routerLink]="n.rota" (click)="fecharTudo()">
                  <span class="menu__corpo">
                    <strong>{{ n.titulo }}</strong>
                    <span class="muted">{{ n.detalhe }}</span>
                  </span>
                </a>
              } @empty {
                <div class="menu__vazio muted">Nenhuma pendência.</div>
              }
            </div>
          }
        </div>

        <div class="menu-wrap">
          <button type="button" class="perfil" aria-label="Menu do usuário" [attr.aria-expanded]="menu() === 'perfil'" (click)="alternar('perfil', $event)">
            <span class="perfil__avatar">CD</span>
            <df-icon name="abaixo" [size]="12" />
          </button>
          @if (menu() === 'perfil') {
            <div class="menu menu--direita">
              <div class="menu__cab perfil__cab">
                <strong>Camila Duarte</strong>
                <span class="muted">Coordenação · Meridiano Traduções</span>
              </div>
              <a class="menu__item" routerLink="/configuracoes" (click)="fecharTudo()">Configurações</a>
              <a class="menu__item" [routerLink]="['/portal', demo]" (click)="fecharTudo()">Ver área do cliente</a>
              <button type="button" class="menu__item menu__item--botao" (click)="sair()">Sair</button>
            </div>
          }
        </div>
      </div>
    </header>
  `,
})
export class TopoComponent {
  protected readonly nav = inject(NavegacaoService);
  private readonly store = inject(DocuStore);
  private readonly router = inject(Router);

  protected readonly minimo = MIN_BUSCA;
  protected readonly limite = MAX_TEXTO_BUSCA;
  protected readonly demo = 'P-2041';
  protected readonly termo = signal('');
  protected readonly resultadosAbertos = signal(false);
  protected readonly buscaAberta = signal(false);
  protected readonly menu = signal<'notificacoes' | 'perfil' | null>(null);

  protected readonly resultados = computed<Resultado[]>(() => {
    const termo = this.termo().trim().toLowerCase();
    if (termo.length < MIN_BUSCA) {
      return [];
    }
    const casos = this.store
      .processos()
      .filter((p) => `${p.id} ${p.cliente} ${p.tipo}`.toLowerCase().includes(termo))
      .slice(0, MAX_RESULTADOS)
      .map((p) => ({ grupo: 'Caso', titulo: p.cliente, detalhe: `${p.id} · ${p.tipo}`, rota: ['/dossies', p.id] }));
    const clientes = this.store
      .clientes()
      .filter((c) => !c.processoId && c.nome.toLowerCase().includes(termo))
      .slice(0, MAX_RESULTADOS)
      .map((c) => ({ grupo: 'Cliente', titulo: c.nome, detalhe: `${c.pedidos} pedido(s)`, rota: ['/clientes'] }));
    const documentos = this.store
      .processos()
      .flatMap((p) => p.itens.filter((i) => i.arquivo).map((i) => ({ p, i })))
      .filter(({ i }) => i.arquivo?.toLowerCase().includes(termo))
      .slice(0, MAX_RESULTADOS)
      .map(({ p, i }) => ({ grupo: 'Documento', titulo: i.arquivo ?? '', detalhe: `${p.cliente} · ${i.titulo}`, rota: ['/documentos'] }));
    return [...casos, ...clientes, ...documentos];
  });

  protected readonly notificacoes = computed(() => {
    const lista: { titulo: string; detalhe: string; rota: string[] }[] = [];
    if (this.store.naoLidas() > 0) {
      lista.push({ titulo: `${this.store.naoLidas()} mensagens não lidas`, detalhe: 'Conversas aguardando resposta no WhatsApp.', rota: ['/caixa'] });
    }
    const sem = this.store.semRetorno();
    if (sem.lista.length > 0) {
      lista.push({ titulo: `${sem.lista.length} orçamentos sem retorno`, detalhe: 'Mais de 48 horas sem resposta do cliente.', rota: ['/orcamentos'] });
    }
    if (this.store.fila().length > 0) {
      lista.push({ titulo: `${this.store.fila().length} documentos para validar`, detalhe: 'Leitura concluída, aguardando conferência.', rota: ['/conferencia'] });
    }
    const atrasadas = this.store.tarefas().filter((t) => t.atrasada).length;
    if (atrasadas > 0) {
      lista.push({ titulo: `${atrasadas} tarefas atrasadas`, detalhe: 'Prazo vencido.', rota: ['/tarefas'] });
    }
    if (this.store.parados().length > 0) {
      lista.push({ titulo: `${this.store.parados().length} casos parados`, detalhe: 'Sem contato há mais de 7 dias.', rota: ['/dossies'] });
    }
    const retidas = this.store.log().filter((l) => l.resultado === 'bloqueado').length;
    if (retidas > 0) {
      lista.push({ titulo: `${retidas} mensagens retidas`, detalhe: 'Cliente sem consentimento registrado.', rota: ['/automacoes'] });
    }
    return lista;
  });

  protected alternar(menu: 'notificacoes' | 'perfil', evento: Event): void {
    evento.stopPropagation();
    this.resultadosAbertos.set(false);
    this.menu.update((atual) => (atual === menu ? null : menu));
  }

  protected abrirPrimeiro(): void {
    const primeiro = this.resultados()[0];
    if (primeiro) {
      void this.router.navigate(primeiro.rota);
      this.fecharTudo();
    }
  }

  protected sair(): void {
    this.fecharTudo();
    this.store.notificar('Sessão encerrada (demonstração).');
  }

  fecharMenus(evento: Event): void {
    const alvo = evento.target as HTMLElement;
    if (!alvo.closest('.menu-wrap') && !alvo.closest('.busca-global')) {
      this.menu.set(null);
      this.resultadosAbertos.set(false);
    }
  }

  fecharTudo(): void {
    this.menu.set(null);
    this.resultadosAbertos.set(false);
    this.buscaAberta.set(false);
    this.termo.set('');
  }
}
