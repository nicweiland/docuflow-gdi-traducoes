import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import { CampoLido } from '../core/models';
import { ConfirmService } from '../shared/confirm.service';
import { DocPreviewComponent } from '../shared/doc-preview.component';
import { IconComponent } from '../shared/icon.component';

const MOTIVOS_REENVIO = [
  'A imagem está desfocada ou ilegível',
  'O documento está cortado ou incompleto',
  'Falta o carimbo ou a assinatura do cartório',
  'O documento enviado não é o solicitado',
];

const MOTIVOS_REJEICAO = [
  'Documento diferente do solicitado',
  'Documento adulterado ou com indício de fraude',
  'Documento de outra pessoa',
  'Documento fora do padrão exigido',
];

const LIMITE_CAMPO = 120;
const CONFIANCA_BOA = 0.9;
const CONFIANCA_MEDIA = 0.8;

@Component({
  selector: 'df-conferencia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, DocPreviewComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Validação de documentos</h1>
          <p>A leitura é uma sugestão. Confirme cada campo antes de aprovar.</p>
        </div>
      </div>

      @if (store.fila().length === 0) {
        <div class="card pronto">
          <strong>Fila vazia.</strong>
          <span class="muted">Documentos recebidos aparecem aqui depois da leitura.</span>
          <a class="btn" routerLink="/dossies">Ver dossiês</a>
        </div>
      } @else if (leitura(); as l) {
        <div class="chips rolavel fila" role="tablist" aria-label="Fila de conferência">
          @for (e of store.fila(); track e.item.id) {
            <a
              class="chip"
              role="tab"
              [class.is-on]="e.item.id === l.itemId"
              [attr.aria-selected]="e.item.id === l.itemId"
              [routerLink]="['/conferencia', e.item.id]"
            >
              {{ e.processo.cliente.split(' ')[0] }} · {{ e.item.pessoa.split(' (')[0] }}
            </a>
          }
        </div>

        <div class="mesa">
          <section class="doc" aria-label="Documento original">
            <div class="doc__barra">
              <span class="mono">{{ l.arquivo }}</span>
              <span class="tag" [class]="'tag ' + (l.legibilidade >= 0.85 ? 'tag--ok' : 'tag--warn')">
                Legibilidade {{ percentual(l.legibilidade) }}%
              </span>
            </div>
            <df-doc-preview [leitura]="l" [foco]="foco()" />
            <span class="muted doc__nota">Idioma do documento: {{ l.idioma }}</span>
          </section>

          <section class="painel" aria-label="Campos lidos">
            <div class="aviso-legal">
              <df-icon name="escudo" [size]="14" />
              <span>Nenhum campo é aplicado ao dossiê sem confirmação. A leitura nunca corrige nomes, datas ou números.</span>
            </div>

            <div class="painel__topo">
              <strong>{{ confirmados() }} de {{ l.campos.length }} confirmados</strong>
              <button type="button" class="btn btn--sm" [disabled]="!temAltaConfianca()" (click)="store.confirmarAltaConfianca(l.itemId)">
                Confirmar alta confiança
              </button>
            </div>
            <div class="progresso"><span [style.width.%]="(confirmados() / l.campos.length) * 100"></span></div>

            <ul class="campos">
              @for (c of l.campos; track c.chave) {
                <li
                  class="campo"
                  [class.is-ok]="c.confirmado"
                  [class.is-atencao]="!c.confirmado && c.alerta"
                  (mouseenter)="foco.set(c.chave)"
                  (focusin)="foco.set(c.chave)"
                >
                  <div class="campo__topo">
                    <span class="campo__rotulo">{{ c.rotulo }}</span>
                    <span class="conf" [class]="'conf ' + classeConfianca(c)">
                      <span class="conf__barra"><span [style.width.%]="c.confianca * 100"></span></span>
                      <span class="mono">{{ percentual(c.confianca) }}%</span>
                    </span>
                  </div>

                  @if (c.confirmado) {
                    <div class="campo__feito">
                      <df-icon name="check" [size]="14" />
                      <strong>{{ c.valor }}</strong>
                      <button type="button" class="btn btn--ghost btn--sm" (click)="store.desfazerCampo(l.itemId, c.chave)">
                        Desfazer
                      </button>
                    </div>
                  } @else if (editando() === c.chave) {
                    <div class="campo__edicao">
                      <input
                        type="text"
                        [attr.maxlength]="limite"
                        [value]="rascunho()"
                        (input)="rascunho.set($any($event.target).value)"
                        (keydown.enter)="salvarEdicao(l.itemId, c.chave)"
                        [attr.aria-label]="'Valor correto de ' + c.rotulo"
                      />
                      <button type="button" class="btn btn--sm btn--primary" [disabled]="!rascunho().trim()" (click)="salvarEdicao(l.itemId, c.chave)">
                        Salvar
                      </button>
                      <button type="button" class="btn btn--sm btn--ghost" (click)="editando.set(null)">Cancelar</button>
                    </div>
                  } @else {
                    <div class="campo__lido">
                      <span class="lido">{{ c.lido }}</span>
                      <div class="campo__acoes">
                        <button type="button" class="btn btn--sm" (click)="store.confirmarCampo(l.itemId, c.chave, c.lido)">
                          Confirmar
                        </button>
                        <button type="button" class="btn btn--sm btn--ghost" (click)="editar(c)">
                          Editar
                        </button>
                      </div>
                    </div>
                    @if (c.alerta) {
                      <p class="campo__alerta">{{ c.alerta }}</p>
                    }
                  }
                </li>
              }
            </ul>

            <div class="rodape">
              <button type="button" class="btn btn--primary rodape__aprovar" [disabled]="!todosConfirmados()" (click)="aprovar(l.itemId)">
                Aprovar validação
              </button>
              @if (!todosConfirmados()) {
                <span class="muted rodape__dica">Confirme ou edite todos os campos para aprovar.</span>
              }

              <div class="rodape__secundarias"><button type="button" class="btn" (click)="solicitarCorrecao(l.itemId)">Solicitar correção</button><button type="button" class="btn btn--danger" (click)="rejeitar(l.itemId)">Rejeitar documento</button></div>
            </div>
          </section>
        </div>
      }
    </div>
  `,
  styleUrl: './conferencia.page.scss',
})
export class ConferenciaPage {
  protected readonly store = inject(DocuStore);
  private readonly router = inject(Router);
  private readonly confirmacao = inject(ConfirmService);
  readonly itemId = input<string>();
  protected readonly foco = signal<string | null>(null);
  protected readonly editando = signal<string | null>(null);
  protected readonly rascunho = signal('');
  protected readonly limite = LIMITE_CAMPO;

  protected readonly leitura = computed(() => {
    const fila = this.store.fila();
    return (fila.find((e) => e.item.id === this.itemId()) ?? fila[0])?.leitura;
  });

  protected readonly confirmados = computed(() => this.leitura()?.campos.filter((c) => c.confirmado).length ?? 0);
  protected readonly todosConfirmados = computed(() => {
    const campos = this.leitura()?.campos ?? [];
    return campos.length > 0 && campos.every((c) => c.confirmado);
  });
  protected readonly temAltaConfianca = computed(() =>
    (this.leitura()?.campos ?? []).some((c) => !c.confirmado && c.confianca >= CONFIANCA_BOA && !c.alerta),
  );

  protected percentual(valor: number): number {
    return Math.round(valor * 100);
  }

  protected classeConfianca(campo: CampoLido): string {
    if (campo.confianca >= CONFIANCA_BOA) {
      return 'alta';
    }
    return campo.confianca >= CONFIANCA_MEDIA ? 'media' : 'baixa';
  }

  protected editar(campo: CampoLido): void {
    this.rascunho.set(campo.lido);
    this.editando.set(campo.chave);
  }

  protected salvarEdicao(itemId: string, chave: string): void {
    if (this.rascunho().trim()) {
      this.store.confirmarCampo(itemId, chave, this.rascunho());
      this.editando.set(null);
    }
  }

  protected aprovar(itemId: string): void {
    const proximo = this.store.fila().find((e) => e.item.id !== itemId);
    this.store.aprovarLeitura(itemId);
    this.irPara(proximo?.item.id);
  }

  protected async solicitarCorrecao(itemId: string): Promise<void> {
    const leitura = this.store.leituras()[itemId];
    const resposta = await this.confirmacao.perguntar({
      titulo: 'Solicitar correção ao cliente',
      mensagem: 'O documento volta para o cliente com o motivo informado e sai da fila de validação.',
      confirmar: 'Solicitar correção',
      motivo: { rotulo: 'Motivo', opcoes: MOTIVOS_REENVIO },
    });
    if (resposta && leitura) {
      const proximo = this.store.fila().find((e) => e.item.id !== itemId);
      this.store.solicitarReenvio(leitura.processoId, itemId, resposta.motivo);
      this.irPara(proximo?.item.id);
    }
  }

  protected async rejeitar(itemId: string): Promise<void> {
    const leitura = this.store.leituras()[itemId];
    const resposta = await this.confirmacao.perguntar({
      titulo: 'Rejeitar documento',
      mensagem: 'O documento será marcado como rejeitado e o cliente precisará enviar um novo arquivo. A ação fica registrada no histórico do caso.',
      confirmar: 'Rejeitar documento',
      perigo: true,
      motivo: { rotulo: 'Motivo da rejeição', opcoes: MOTIVOS_REJEICAO },
    });
    if (resposta && leitura) {
      const proximo = this.store.fila().find((e) => e.item.id !== itemId);
      this.store.rejeitarDocumento(leitura.processoId, itemId, resposta.motivo);
      this.irPara(proximo?.item.id);
    }
  }

  private irPara(itemId: string | undefined): void {
    this.editando.set(null);
    void this.router.navigate(itemId ? ['/conferencia', itemId] : ['/conferencia']);
  }
}
