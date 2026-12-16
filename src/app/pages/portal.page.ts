import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import { ItemChecklist, Traducao, etapaDoPedido, etapaDoProcesso, progresso, rotuloTipoPedido } from '../core/models';
import { IconComponent } from '../shared/icon.component';
import { TempoPipe } from '../shared/tempo.pipe';

const ARQUIVOS_ACEITOS = '.pdf,.jpg,.jpeg,.png';
const TAMANHO_MAXIMO_MB = 15;
const ATRASO_ENVIO_MS = 700;

@Component({
  selector: 'df-portal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, RouterLink, IconComponent, TempoPipe],
  template: `
    <div class="simulacao">
      <span>Visualização da área do cliente (simulação)</span>
      <a [routerLink]="['/dossies', id()]">Voltar ao sistema</a>
    </div>

    <header class="cab">
      <span class="cab__marca"><df-icon name="selo" [size]="14" /></span>
      <div>
        <strong>Meridiano Traduções</strong>
        <span class="muted">Área do cliente</span>
      </div>
    </header>

    @if (processo(); as p) {
      <main class="portal">
        <section class="boas">
          <h1>Olá, {{ primeiroNome() }}</h1>
          <p>{{ p.tipo }}</p>
        </section>

        <section class="card andamento">
          <div class="andamento__topo">
            <span class="rotulo">Andamento</span>
            <strong>{{ prog().pct }}%</strong>
          </div>
          <div class="progresso"><span [style.width.%]="prog().pct"></span></div>
          <p>
            {{ prog().feitos }} de {{ prog().total }} documentos aprovados · <strong>{{ etapa() }}</strong>
          </p>
        </section>

        @if (pendencias().length > 0) {
          <section>
            <h2>Pendências</h2>
            <ul class="cartoes">
              @for (item of pendencias(); track item.id) {
                <li class="cartao cartao--atencao">
                  <div>
                    <strong>{{ item.titulo }}</strong>
                    <span class="muted">{{ item.pessoa }}</span>
                    @if (item.motivoCorrecao) {
                      <p class="motivo">{{ item.motivoCorrecao }}</p>
                    }
                  </div>
                  <label class="enviar btn btn--primary" [class.is-enviando]="enviandoId() === item.id">
                    <df-icon name="upload" [size]="14" />
                    {{ enviandoId() === item.id ? 'Enviando…' : item.status === 'corrigir' || item.status === 'rejeitado' ? 'Reenviar' : 'Enviar' }}
                    <input type="file" [accept]="aceitos" (change)="aoEscolher($event, item)" [disabled]="enviandoId() !== null" [attr.aria-label]="'Enviar arquivo: ' + item.titulo" />
                  </label>
                </li>
              }
            </ul>
            <p class="muted dica">Aceitamos PDF, JPG e PNG de até {{ tamanhoMaximo }} MB. Fotografe com boa luz, sem cortar as bordas.</p>
          </section>
        }

        @if (emAnalise().length > 0) {
          <section>
            <h2>Em análise</h2>
            <ul class="cartoes">
              @for (item of emAnalise(); track item.id) {
                <li class="cartao">
                  <div>
                    <strong>{{ item.titulo }}</strong>
                    <span class="muted">{{ item.pessoa }}</span>
                  </div>
                  <span class="tag tag--warn">Recebido {{ item.atualizadoEm | tempo }}</span>
                </li>
              }
            </ul>
          </section>
        }

        @if (traducoes().length > 0) {
          <section>
            <h2>Serviços</h2>
            <ul class="cartoes">
              @for (t of traducoes(); track t.id) {
                <li class="cartao cartao--coluna">
                  <div class="cartao__linha">
                    <div>
                      <strong>{{ t.descricao }}</strong>
                      <span class="muted">{{ detalhe(t) }} · entrega até {{ t.prazoEntrega | date: 'dd/MM' }}</span>
                    </div>
                    <span class="tag" [class]="'tag ' + etapaPedido(t).classe">{{ etapaPedido(t).label }}</span>
                  </div>
                  <div class="cartao__linha">
                    <strong>{{ t.valor | currency: 'BRL' }}</strong>
                    @switch (t.status) {
                      @case ('orcamento') {
                        <button type="button" class="btn btn--sm btn--primary" (click)="aprovarOrcamento(t)">Aprovar orçamento</button>
                      }
                      @case ('aprovacao') {
                        <button type="button" class="btn btn--sm btn--primary" (click)="aprovarOrcamento(t)">Aprovar orçamento</button>
                      }
                      @case ('pagamento') {
                        <button type="button" class="btn btn--sm btn--primary" (click)="pagar(t)">Pagar com Pix</button>
                      }
                      @case ('concluido') {
                        <button type="button" class="btn btn--sm" (click)="baixar(t)">
                          Baixar arquivo
                        </button>
                      }
                    }
                  </div>
                </li>
              }
            </ul>
          </section>
        }

        @if (aprovados().length > 0) {
          <section>
            <h2>Documentos aprovados</h2>
            <ul class="aprovados">
              @for (item of aprovados(); track item.id) {
                <li><df-icon name="check" [size]="16" /><span>{{ item.titulo }} <span class="muted">· {{ item.pessoa }}</span></span></li>
              }
            </ul>
          </section>
        }

        <section>
          <h2>Atividade</h2>
          <ol class="avisos">
            @for (e of avisos(); track $index) {
              <li>
                <span>{{ e.texto }}</span>
                <span class="muted">{{ e.quando | date: 'dd/MM/yyyy HH:mm' }}</span>
              </li>
            }
          </ol>
        </section>

        <footer class="rodape">
          <df-icon name="escudo" [size]="14" />
          <span>Seus documentos são usados apenas para o seu processo. Você pode pedir a exclusão a qualquer momento.</span>
        </footer>
      </main>
    } @else {
      <main class="portal">
        <div class="card">Dossiê não encontrado.</div>
      </main>
    }

    @if (store.aviso()) {
      <div class="toast" role="status">{{ store.aviso() }}</div>
    }
  `,
  styleUrl: './portal.page.scss',
})
export class PortalPage {
  protected readonly store = inject(DocuStore);
  readonly id = input<string>();
  protected readonly enviandoId = signal<string | null>(null);
  protected readonly aceitos = ARQUIVOS_ACEITOS;
  protected readonly tamanhoMaximo = TAMANHO_MAXIMO_MB;

  protected readonly processo = computed(() => this.store.porId(this.id()));
  protected readonly primeiroNome = computed(() => this.processo()?.cliente.split(' ')[0] ?? '');
  protected readonly etapa = computed(() => {
    const p = this.processo();
    return p ? etapaDoProcesso(p) : '';
  });
  protected readonly prog = computed(() => {
    const p = this.processo();
    return p ? progresso(p) : { feitos: 0, total: 0, pct: 0 };
  });
  protected readonly pendencias = computed(() => this.processo()?.itens.filter((i) => i.status === 'pendente' || i.status === 'corrigir') ?? []);
  protected readonly emAnalise = computed(() => this.processo()?.itens.filter((i) => i.status === 'recebido' || i.status === 'conferencia') ?? []);
  protected readonly aprovados = computed(() => this.processo()?.itens.filter((i) => i.status === 'aprovado') ?? []);
  protected readonly traducoes = computed(() => this.store.traducoes().filter((t) => t.processoId === this.id()));
  protected readonly avisos = computed(() => (this.processo()?.historico ?? []).slice(0, 5));

  protected aoEscolher(evento: Event, item: ItemChecklist): void {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    const p = this.processo();
    if (!arquivo || !p) {
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO_MB * 1024 * 1024) {
      this.store.notificar(`O arquivo passa de ${TAMANHO_MAXIMO_MB} MB. Envie uma versão menor.`);
      entrada.value = '';
      return;
    }
    this.enviandoId.set(item.id);
    entrada.value = '';
    setTimeout(() => {
      this.store.receberArquivo(p.id, item.id, arquivo.name);
      this.store.notificar('Arquivo recebido. Avisaremos quando for conferido.');
      this.enviandoId.set(null);
    }, ATRASO_ENVIO_MS);
  }

  protected aprovarOrcamento(t: Traducao): void {
    this.store.definirStatusTraducao(t.id, 'pagamento');
    this.store.notificar('Orçamento aprovado. Falta apenas o pagamento.');
  }

  protected pagar(t: Traducao): void {
    this.store.definirStatusTraducao(t.id, 'execucao');
    this.store.notificar('Pagamento registrado (simulação). O serviço foi iniciado.');
  }

  protected baixar(t: Traducao): void {
    this.store.notificar(`Download de ${t.id} (simulação).`);
  }

  protected etapaPedido(t: Traducao): { label: string; classe: string } {
    return etapaDoPedido(t.tipo, t.status);
  }

  protected detalhe(t: Traducao): string {
    return t.idioma ? `${t.idioma} · ${rotuloTipoPedido(t.tipo)}` : rotuloTipoPedido(t.tipo);
  }
}
