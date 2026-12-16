import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import { EQUIPE, EXPEDIENTE, etapaDoProcesso } from '../core/models';
import { FATOR_JURAMENTADA, IDIOMAS, PRECO_PAGINA, PRAZOS } from '../core/pricing';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

@Component({
  selector: 'df-configuracoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, RouterLink],
  styleUrl: './configuracoes.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Configurações</h1>
          <p>Parâmetros do escritório, mensagens e tabela de preços.</p>
        </div>
      </div>

      <div class="secoes">
        <section class="panel">
          <header class="panel__cab"><h2>Escritório</h2></header>
          <dl class="linhas">
            <div><dt>Razão social</dt><dd>Meridiano Traduções</dd></div>
            <div><dt>Atendimento</dt><dd>{{ atendimento }}</dd></div>
            <div><dt>Idioma da interface</dt><dd>Português (Brasil)</dd></div>
          </dl>
        </section>

        <section class="panel">
          <header class="panel__cab"><h2>Privacidade e mensagens</h2></header>
          <div class="opcao">
            <div>
              <strong>Exigir consentimento para mensagens automáticas</strong>
              <span class="muted">Clientes sem consentimento registrado não recebem mensagens. O envio fica retido para revisão manual.</span>
            </div>
            <button
              type="button"
              class="chave"
              role="switch"
              [attr.aria-checked]="store.config().exigirConsentimento"
              aria-label="Exigir consentimento para mensagens automáticas"
              [class.is-on]="store.config().exigirConsentimento"
              (click)="store.alternarConfig('exigirConsentimento')"
            >
              <span></span>
            </button>
          </div>
          <div class="opcao">
            <div>
              <strong>Regras de envio automático</strong>
              <span class="muted">{{ ativas() }} de {{ store.automacoes().length }} regras ativas.</span>
            </div>
            <a class="btn btn--sm" routerLink="/automacoes">Gerenciar automações</a>
          </div>
        </section>

        <section class="panel">
          <header class="panel__cab"><h2>Equipe</h2></header>
          <table class="table">
            <thead>
              <tr><th>Nome</th><th>Função</th><th class="num">Casos ativos</th></tr>
            </thead>
            <tbody>
              @for (m of equipe(); track m.nome) {
                <tr>
                  <td>{{ m.nome }}</td>
                  <td class="muted">{{ m.funcao }}</td>
                  <td class="num">{{ m.ativos }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>

        <section class="panel">
          <header class="panel__cab"><h2>Tabela de preços</h2><small>por página, tradução simples</small></header>
          <table class="table">
            <thead>
              <tr><th>Idioma</th><th class="num">Valor</th></tr>
            </thead>
            <tbody>
              @for (i of idiomas; track i) {
                <tr>
                  <td>{{ i }}</td>
                  <td class="num">{{ precos[i] | currency: 'BRL' }}</td>
                </tr>
              }
            </tbody>
          </table>
          <p class="nota muted">
            Juramentada: +{{ acrescimoJuramentada }}%. Prazo prioritário: +{{ acrescimo(1) }}%. Urgente: +{{ acrescimo(2) }}%.
          </p>
        </section>
      </div>
    </div>
  `,
})
export class ConfiguracoesPage {
  protected readonly store = inject(DocuStore);
  protected readonly idiomas = IDIOMAS;
  protected readonly precos = PRECO_PAGINA;
  protected readonly acrescimoJuramentada = Math.round((FATOR_JURAMENTADA - 1) * 100);
  protected readonly atendimento = `${DIAS[EXPEDIENTE.dias[0]]} a ${DIAS[EXPEDIENTE.dias[EXPEDIENTE.dias.length - 1]]}, ${EXPEDIENTE.inicio}h às ${EXPEDIENTE.fim}h`;

  protected readonly ativas = computed(() => this.store.automacoes().filter((a) => a.ativa).length);

  protected readonly equipe = computed(() =>
    EQUIPE.map((nome) => ({
      nome,
      funcao: nome === EQUIPE[0] ? 'Coordenação' : 'Atendimento e conferência',
      ativos: this.store.processos().filter((p) => p.responsavel === nome && etapaDoProcesso(p) !== 'Documentação completa').length,
    })),
  );

  protected acrescimo(indice: number): number {
    return Math.round((PRAZOS[indice].fator - 1) * 100);
  }
}
