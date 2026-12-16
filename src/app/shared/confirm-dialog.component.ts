import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { ConfirmService } from './confirm.service';

@Component({
  selector: 'df-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancelar()' },
  template: `
    @if (servico.pendente(); as p) {
      <div class="fundo" (click)="cancelar()"></div>
      <div class="dialogo" role="alertdialog" aria-modal="true" aria-labelledby="dlg-titulo" aria-describedby="dlg-msg">
        <h2 id="dlg-titulo">{{ p.opcoes.titulo }}</h2>
        <p id="dlg-msg">{{ p.opcoes.mensagem }}</p>
        @if (p.opcoes.motivo; as m) {
          <label class="motivo">
            <span>{{ m.rotulo }}</span>
            <select [value]="motivo()" (change)="motivo.set($any($event.target).value)">
              <option value="">Selecione</option>
              @for (o of m.opcoes; track o) {
                <option [value]="o">{{ o }}</option>
              }
            </select>
          </label>
        }
        <div class="acoes">
          <button #cancelarBtn type="button" class="btn" (click)="cancelar()">Cancelar</button>
          <button
            type="button"
            class="btn"
            [class.btn--danger-solid]="p.opcoes.perigo"
            [class.btn--primary]="!p.opcoes.perigo"
            [disabled]="!!p.opcoes.motivo && !motivo()"
            (click)="confirmar()"
          >
            {{ p.opcoes.confirmar }}
          </button>
        </div>
      </div>
    }
  `,
  styles: `
    .fundo {
      position: fixed;
      inset: 0;
      background: rgb(32 43 54 / 0.4);
      z-index: 80;
    }

    .dialogo {
      position: fixed;
      z-index: 81;
      top: 28%;
      left: 50%;
      transform: translateX(-50%);
      width: min(400px, calc(100vw - 24px));
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-pop);
      padding: var(--space-4);
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    h2 {
      font-size: var(--fs-md);
    }

    p {
      margin: 0;
      color: var(--text-2);
    }

    .motivo {
      display: flex;
      flex-direction: column;
      gap: 4px;

      span {
        font-size: var(--fs-xs);
        font-weight: var(--fw-semibold);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-2);
      }
    }

    .acoes {
      display: flex;
      justify-content: flex-end;
      gap: var(--space-2);
      margin-top: var(--space-1);
    }
  `,
})
export class ConfirmDialogComponent {
  protected readonly servico = inject(ConfirmService);
  protected readonly motivo = signal('');
  private readonly botaoCancelar = viewChild<ElementRef<HTMLButtonElement>>('cancelarBtn');

  constructor() {
    effect(() => {
      const botao = this.botaoCancelar();
      if (botao) {
        queueMicrotask(() => botao.nativeElement.focus());
      }
    });
  }

  cancelar(): void {
    if (this.servico.pendente()) {
      this.motivo.set('');
      this.servico.responder(null);
    }
  }

  protected confirmar(): void {
    this.servico.responder({ motivo: this.motivo() });
    this.motivo.set('');
  }
}
