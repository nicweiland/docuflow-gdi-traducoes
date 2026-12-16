import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Leitura } from '../core/models';

@Component({
  selector: 'df-doc-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './doc-preview.component.scss',
  template: `
    <article class="papel" aria-label="Pré-visualização do documento">
      <header class="papel__cab">
        @for (linha of leitura().cabecalho; track $index) {
          <span>{{ linha }}</span>
        }
        <h2>{{ leitura().titulo }}</h2>
      </header>
      <dl class="papel__campos">
        @for (c of leitura().campos; track c.chave) {
          <div class="papel__linha" [class.is-foco]="foco() === c.chave">
            <dt>{{ c.rotulo }}</dt>
            <dd [class.borrado]="c.ilegivel">{{ c.original }}</dd>
          </div>
        }
      </dl>
      <span class="papel__marca" aria-hidden="true">MODELO FICTÍCIO</span>
    </article>
  `,
})
export class DocPreviewComponent {
  readonly leitura = input.required<Leitura>();
  readonly foco = input<string | null>(null);
}
