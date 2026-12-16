import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EXPEDIENTE, dentroDoExpediente } from '../core/models';
import { DocuStore } from '../core/store';
import { IconComponent } from '../shared/icon.component';
import { TempoPipe } from '../shared/tempo.pipe';

@Component({
  selector: 'df-automacoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, IconComponent, TempoPipe],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Automações</h1>
          <p>Respostas e avisos enviados sem intervenção manual.</p>
        </div>
      </div>

      <div class="aviso-legal"><df-icon name="escudo" [size]="14" /><span>Mensagens só saem para clientes com consentimento registrado. Sem consentimento, ficam retidas para revisão manual.</span></div>

      <section class="card expediente">
        <div class="card-title">
          Horário de atendimento
          <small>segunda a sexta, {{ inicio }}h às {{ fim }}h</small>
        </div>
        <div class="expediente__corpo">
          <div class="expediente__campos">
            <label class="campo">
              <span>Pedido recebido em</span>
              <select [value]="dia()" (change)="dia.set(+$any($event.target).value)" aria-label="Dia da semana">
                @for (d of dias; track d.valor) {
                  <option [value]="d.valor" [selected]="dia() === d.valor">{{ d.rotulo }}</option>
                }
              </select>
            </label>
            <label class="campo">
              <span>às</span>
              <select [value]="hora()" (change)="hora.set(+$any($event.target).value)" aria-label="Hora do dia">
                @for (h of horas; track h) {
                  <option [value]="h" [selected]="hora() === h">{{ h }}h</option>
                }
              </select>
            </label>
          </div>
          @if (aberto()) {
            <p class="expediente__res expediente__res--ok">
              Dentro do expediente. O pedido vai direto para a fila da equipe.
            </p>
          } @else {
            <p class="expediente__res">
              Fora do expediente. O pedido é registrado, o cliente recebe a resposta automática e a equipe vê tudo no próximo dia útil, às {{ inicio }}h.
            </p>
          }
        </div>
      </section>

      <div class="grade">
        <section class="regras">
          @for (a of store.automacoes(); track a.id) {
            <article class="regra" [class.is-off]="!a.ativa">
              <div class="regra__topo">
                <div class="regra__fluxo">
                  <strong>{{ a.gatilho }}</strong>
                  <df-icon name="seta" [size]="14" />
                  <span>{{ a.acao }}</span>
                </div>
                <button
                  type="button"
                  class="chave"
                  role="switch"
                  [attr.aria-checked]="a.ativa"
                  [attr.aria-label]="'Ativar automação: ' + a.gatilho"
                  [class.is-on]="a.ativa"
                  (click)="store.alternarAutomacao(a.id)"
                >
                  <span></span>
                </button>
              </div>
              <p class="regra__msg">{{ a.mensagem }}</p>
              <div class="regra__rodape">
                <span class="tag">{{ a.canal }}</span>
                <span class="muted">{{ a.execucoes }} execuções em 30 dias</span>
              </div>
            </article>
          }
        </section>

        <section class="card registro">
          <div class="card-title">Registro recente <small>{{ store.log().length }} eventos</small></div>
          <ul class="log">
            @for (l of store.log(); track $index) {
              <li class="log__item">
                <span class="log__ponto" [class]="'log__ponto is-' + l.resultado"></span>
                <div>
                  <strong>{{ l.destino }}</strong>
                  <span class="muted"> · {{ l.automacao }}</span>
                  <div class="log__detalhe" [class.is-bloqueado]="l.resultado === 'bloqueado'">{{ l.detalhe }}</div>
                  <span class="muted log__quando">{{ l.quando | tempo }} · {{ l.quando | date: 'dd/MM HH:mm' }}</span>
                </div>
              </li>
            }
          </ul>
        </section>
      </div>
    </div>
  `,
  styleUrl: './automacoes.page.scss',
})
export class AutomacoesPage {
  protected readonly store = inject(DocuStore);
  protected readonly inicio = EXPEDIENTE.inicio;
  protected readonly fim = EXPEDIENTE.fim;
  protected readonly dias = [
    { valor: 1, rotulo: 'Segunda-feira' },
    { valor: 2, rotulo: 'Terça-feira' },
    { valor: 3, rotulo: 'Quarta-feira' },
    { valor: 4, rotulo: 'Quinta-feira' },
    { valor: 5, rotulo: 'Sexta-feira' },
    { valor: 6, rotulo: 'Sábado' },
    { valor: 0, rotulo: 'Domingo' },
  ];
  protected readonly horas = Array.from({ length: 24 }, (_, hora) => hora);
  protected readonly dia = signal(5);
  protected readonly hora = signal(21);
  protected readonly aberto = computed(() => dentroDoExpediente(this.dia(), this.hora()));
}
