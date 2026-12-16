import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { gerarLeitura } from '../core/demo-data';
import { ItemChecklist, Processo, STATUS_ITEM } from '../core/models';
import { DocuStore } from '../core/store';
import { DocPreviewComponent } from './doc-preview.component';

const ATRASO_PREVIA_MS = 260;

@Component({
  selector: 'df-documento-previa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DocPreviewComponent],
  styleUrl: './documento-previa.component.scss',
  template: `
    <section class="panel">
      <header class="panel__cab">
        <h2>Pré-visualização</h2>
        @if (item(); as i) {
          <span class="tag" [class]="'tag ' + status[i.status].classe">{{ status[i.status].label }}</span>
        }
      </header>
      <div class="corpo">
        @if (carregando()) {
          <div class="carregando" aria-busy="true" aria-label="Carregando pré-visualização">
            <span class="skeleton"></span><span class="skeleton"></span><span class="skeleton"></span><span class="skeleton"></span>
          </div>
        } @else if (leitura(); as l) {
          <p class="arquivo code">{{ item()?.arquivo }}</p>
          <df-doc-preview [leitura]="l" />
          <h3 class="subtitulo">Histórico de versões</h3>
          <ul class="versoes">
            @for (v of versoes(); track v.numero) {
              <li>
                <span class="code">v{{ v.numero }}</span>
                <span>{{ v.autor }} · {{ v.quando | date: 'dd/MM/yyyy HH:mm' }}</span>
                @if (v.nota) {
                  <span class="muted nota">{{ v.nota }}</span>
                }
              </li>
            }
          </ul>
        } @else {
          <div class="vazio-bloco">
            <strong>Selecione um arquivo.</strong>
            <span class="muted">A pré-visualização e as versões aparecem aqui.</span>
          </div>
        }
      </div>
    </section>
  `,
})
export class DocumentoPreviaComponent {
  private readonly store = inject(DocuStore);
  readonly processo = input<Processo>();
  readonly item = input<ItemChecklist>();

  protected readonly status = STATUS_ITEM;
  protected readonly carregando = signal(false);

  protected readonly leitura = computed(() => {
    const item = this.item();
    const processo = this.processo();
    return item && processo ? (this.store.leituras()[item.id] ?? gerarLeitura(processo, item)) : undefined;
  });

  protected readonly versoes = computed(() => [...(this.item()?.versoes ?? [])].reverse());

  constructor() {
    effect((onCleanup) => {
      const id = this.item()?.id;
      if (!id) {
        return;
      }
      untracked(() => this.carregando.set(true));
      const temporizador = setTimeout(() => this.carregando.set(false), ATRASO_PREVIA_MS);
      onCleanup(() => clearTimeout(temporizador));
    });
  }
}
