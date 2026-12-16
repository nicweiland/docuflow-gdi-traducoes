import { CurrencyPipe, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DocuStore } from '../core/store';
import { EQUIPE, PAISES, etapaDoProcesso, pendentesDoProcesso, servicoDoProcesso } from '../core/models';

const SITUACOES = ['Aguardando cliente', 'Em conferência', 'Documentação completa'];

@Component({
  selector: 'df-relatorios',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe],
  styleUrl: './relatorios.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Relatórios</h1>
          <p>Indicadores operacionais calculados a partir dos casos e pedidos atuais.</p>
        </div>
        <div class="page-head__acoes">
          <button type="button" class="btn" (click)="exportarCasos()">Exportar casos (CSV)</button>
        </div>
      </div>

      <div class="grade">
        <section class="panel">
          <header class="panel__cab"><h2>Casos por situação</h2></header>
          <table class="table">
            <thead>
              <tr><th>Situação</th><th class="num">Casos</th><th class="num">Participação</th></tr>
            </thead>
            <tbody>
              @for (l of porSituacao(); track l.rotulo) {
                <tr>
                  <td>{{ l.rotulo }}</td>
                  <td class="num">{{ l.qtd }}</td>
                  <td class="num">{{ l.pct }}%</td>
                </tr>
              }
            </tbody>
          </table>
        </section>

        <section class="panel">
          <header class="panel__cab"><h2>Carga por responsável</h2></header>
          <div class="scroll-x">
            <table class="table">
              <thead>
                <tr><th>Responsável</th><th class="num">Casos ativos</th><th class="num">Pendências</th><th class="num">A validar</th><th class="num">Atrasadas</th></tr>
              </thead>
              <tbody>
                @for (l of porResponsavel(); track l.nome) {
                  <tr>
                    <td>{{ l.nome }}</td>
                    <td class="num">{{ l.ativos }}</td>
                    <td class="num">{{ l.pendencias }}</td>
                    <td class="num">{{ l.validar }}</td>
                    <td class="num" [class.alerta]="l.atrasadas > 0">{{ l.atrasadas }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel">
          <header class="panel__cab"><h2>Casos por país</h2></header>
          <table class="table">
            <thead>
              <tr><th>País</th><th class="num">Em andamento</th><th class="num">Completos</th><th class="num">Total</th></tr>
            </thead>
            <tbody>
              @for (l of porPais(); track l.pais) {
                <tr>
                  <td>{{ l.pais }}</td>
                  <td class="num">{{ l.ativos }}</td>
                  <td class="num">{{ l.completos }}</td>
                  <td class="num">{{ l.ativos + l.completos }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>

        <section class="panel">
          <header class="panel__cab"><h2>Propostas e pedidos</h2></header>
          <dl class="resumo">
            <div><dt>Propostas enviadas</dt><dd>{{ propostas().total }}</dd></div>
            <div><dt>Aprovadas pelo cliente</dt><dd>{{ propostas().aprovadas }} ({{ propostas().taxa }}%)</dd></div>
            <div><dt>Sem retorno há mais de 48 h</dt><dd>{{ store.semRetorno().lista.length }}</dd></div>
            <div><dt>Valor médio por pedido</dt><dd>{{ propostas().medio | currency: 'BRL' : 'symbol' : '1.0-0' }}</dd></div>
            <div><dt>Serviço mais frequente</dt><dd>{{ servicoTop() }}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  `,
})
export class RelatoriosPage {
  protected readonly store = inject(DocuStore);
  private readonly documento = inject(DOCUMENT);

  protected readonly porSituacao = computed(() => {
    const processos = this.store.processos();
    return SITUACOES.map((rotulo) => {
      const qtd = processos.filter((p) => etapaDoProcesso(p) === rotulo).length;
      return { rotulo, qtd, pct: processos.length ? Math.round((qtd / processos.length) * 100) : 0 };
    });
  });

  protected readonly porResponsavel = computed(() =>
    EQUIPE.map((nome) => {
      const casos = this.store.processos().filter((p) => p.responsavel === nome);
      return {
        nome,
        ativos: casos.filter((p) => etapaDoProcesso(p) !== 'Documentação completa').length,
        pendencias: casos.reduce((soma, p) => soma + pendentesDoProcesso(p), 0),
        validar: this.store.fila().filter((f) => f.processo.responsavel === nome).length,
        atrasadas: this.store.tarefas().filter((t) => t.responsavel === nome && t.atrasada).length,
      };
    }),
  );

  protected readonly porPais = computed(() =>
    PAISES.map((pais) => {
      const casos = this.store.processos().filter((p) => p.pais === pais);
      const completos = casos.filter((p) => etapaDoProcesso(p) === 'Documentação completa').length;
      return { pais, ativos: casos.length - completos, completos };
    }),
  );

  protected readonly propostas = computed(() => {
    const pedidos = this.store.traducoes();
    const aprovadas = pedidos.filter((t) => t.status !== 'orcamento' && t.status !== 'aprovacao').length;
    const soma = pedidos.reduce((acc, t) => acc + t.valor, 0);
    return {
      total: pedidos.length,
      aprovadas,
      taxa: pedidos.length ? Math.round((aprovadas / pedidos.length) * 100) : 0,
      medio: pedidos.length ? soma / pedidos.length : 0,
    };
  });

  protected readonly servicoTop = computed(() => {
    const contagem = new Map<string, number>();
    for (const p of this.store.processos()) {
      const servico = servicoDoProcesso(p);
      contagem.set(servico, (contagem.get(servico) ?? 0) + 1);
    }
    return [...contagem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
  });

  protected exportarCasos(): void {
    const linhas = [
      ['Caso', 'Cliente', 'País', 'Serviço', 'Responsável', 'Situação', 'Pendências', 'Atualizado'],
      ...this.store
        .processos()
        .map((p) => [
          p.id,
          p.cliente,
          p.pais,
          servicoDoProcesso(p),
          p.responsavel,
          etapaDoProcesso(p),
          String(pendentesDoProcesso(p)),
          p.ultimoContato.toISOString().slice(0, 10),
        ]),
    ];
    const csv = linhas.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = this.documento.createElement('a');
    link.href = url;
    link.download = 'casos.csv';
    link.click();
    URL.revokeObjectURL(url);
    this.store.notificar('Arquivo casos.csv gerado.');
  }
}
