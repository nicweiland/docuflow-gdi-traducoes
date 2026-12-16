import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DocuStore } from '../core/store';
import { STATUS_ITEM } from '../core/models';
import { IconComponent } from './icon.component';

@Component({
  selector: 'df-anexar-documento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  styleUrl: './anexar-documento.component.scss',
  template: `
    <section class="anexar panel">
      <header class="panel__cab">
        <h2>Anexar documento manualmente</h2>
        <span class="muted">PDF, JPG ou PNG recebido fora do WhatsApp</span>
      </header>
      <div class="anexar__corpo">
        @if (!processoFixo()) {
          <label class="campo">
            <span>Caso</span>
            <select (change)="escolherCaso($any($event.target).value)" aria-label="Caso">
              <option value="" [selected]="!casoEscolhido()">Selecione o caso</option>
              @for (p of store.processos(); track p.id) {
                <option [value]="p.id" [selected]="casoEscolhido() === p.id">{{ p.id }} · {{ p.cliente }}</option>
              }
            </select>
          </label>
        }
        <label class="campo campo--item">
          <span>Item do checklist</span>
          <select (change)="itemEscolhido.set($any($event.target).value)" [disabled]="!processo()" aria-label="Item do checklist">
            <option value="" [selected]="!itemEscolhido()">Selecione o documento</option>
            @for (i of itens(); track i.id) {
              <option [value]="i.id" [selected]="itemEscolhido() === i.id">{{ i.titulo }} · {{ i.pessoa }} ({{ status[i.status].label }})</option>
            }
          </select>
        </label>
        <label class="btn btn--primary btn--upload" [class.is-off]="!itemEscolhido()">
          <df-icon name="upload" [size]="14" /> Escolher arquivo
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            [disabled]="!itemEscolhido()"
            (change)="anexar($event)"
            aria-label="Escolher arquivo para anexar"
          />
        </label>
      </div>
      @if (processo() && itens().length === 0) {
        <p class="muted anexar__nota">Este caso não tem itens no checklist. Adicione um item na aba Checklist.</p>
      }
    </section>
  `,
})
export class AnexarDocumentoComponent {
  protected readonly store = inject(DocuStore);
  readonly processoId = input<string>();

  protected readonly status = STATUS_ITEM;
  protected readonly casoEscolhido = signal('');
  protected readonly itemEscolhido = signal('');

  protected readonly processoFixo = computed(() => !!this.processoId());
  protected readonly processo = computed(() => this.store.porId(this.processoId() || this.casoEscolhido()));
  protected readonly itens = computed(() => this.processo()?.itens ?? []);

  protected escolherCaso(id: string): void {
    this.casoEscolhido.set(id);
    this.itemEscolhido.set('');
  }

  protected anexar(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    const p = this.processo();
    const item = this.itens().find((i) => i.id === this.itemEscolhido());
    if (!arquivo || !p || !item) {
      return;
    }
    this.store.receberArquivo(p.id, item.id, arquivo.name, 'Equipe');
    this.store.notificar(`${arquivo.name} anexado a ${item.titulo}.`);
    entrada.value = '';
    this.itemEscolhido.set('');
  }
}
