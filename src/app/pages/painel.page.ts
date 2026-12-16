import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import {
  DIA_MS,
  LIMITE_PARADO_DIAS,
  STATUS_ITEM,
  Processo,
  Traducao,
  diasDesde,
  etapaDoPedido,
  pendentesDoProcesso,
} from '../core/models';
import { TempoPipe } from '../shared/tempo.pipe';

interface CasoAtencao {
  processo: Processo;
  motivo: string;
  gravidade: number;
}

const MAX_LINHAS = 6;
const PRAZO_CURTO_DIAS = 7;

@Component({
  selector: 'df-painel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, RouterLink, TempoPipe],
  styleUrl: './painel.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Visão geral</h1>
          <p>{{ hoje | date: 'fullDate' }}</p>
        </div>
        @if (store.semRetorno().lista.length > 0) {
          <a class="aviso-inline" routerLink="/orcamentos">
            <span class="tag tag--warn">{{ store.semRetorno().lista.length }} orçamentos sem retorno</span>
            <span class="muted">{{ store.semRetorno().valor | currency: 'BRL' : 'symbol' : '1.0-0' }}</span>
          </a>
        }
      </div>

      <section class="metricas" aria-label="Indicadores">
        <a class="metrica" routerLink="/dossies">
          <span class="rotulo">Casos ativos</span>
          <strong>{{ store.kpis().ativos }}</strong>
          <span class="muted">{{ store.kpis().completos }} com documentação completa</span>
        </a>
        <a class="metrica" routerLink="/tarefas">
          <span class="rotulo">Documentos pendentes</span>
          <strong>{{ store.kpis().documentosPendentes }}</strong>
          <span class="muted">ausentes ou com correção</span>
        </a>
        <a class="metrica" routerLink="/conferencia">
          <span class="rotulo">Aguardando validação</span>
          <strong>{{ store.kpis().conferencia }}</strong>
          <span class="muted">leitura concluída</span>
        </a>
        <a class="metrica" routerLink="/orcamentos">
          <span class="rotulo">Traduções em andamento</span>
          <strong>{{ store.kpis().traducoesEmAndamento }}</strong>
          <span class="muted">{{ store.kpis().aguardandoCliente }} propostas aguardando o cliente</span>
        </a>
        <a class="metrica" routerLink="/tarefas">
          <span class="rotulo">Prazos em 7 dias</span>
          <strong>{{ prazosCurtos() }}</strong>
          <span class="muted">{{ atrasados() }} em atraso</span>
        </a>
      </section>

      <div class="grade">
        <section class="panel">
          <header class="panel__cab">
            <h2>Casos que exigem atenção</h2>
            <a routerLink="/dossies" class="link">Todos os casos</a>
          </header>
          <ul class="lista">
            @for (c of atencao(); track c.processo.id) {
              <li>
                <a class="linha" [routerLink]="['/dossies', c.processo.id]">
                  <span class="linha__corpo">
                    <strong>{{ c.processo.cliente }}</strong>
                    <span class="muted">{{ c.processo.id }} · {{ c.motivo }}</span>
                  </span>
                  <span class="muted">{{ c.processo.responsavel }}</span>
                </a>
              </li>
            } @empty {
              <li class="vazio-bloco"><strong>Nenhum caso exige atenção.</strong><span class="muted">Casos parados ou com correção aparecem aqui.</span></li>
            }
          </ul>
        </section>

        <section class="panel">
          <header class="panel__cab">
            <h2>Prazos próximos</h2>
            <a routerLink="/orcamentos" class="link">Traduções</a>
          </header>
          <ul class="lista">
            @for (t of prazos(); track t.id) {
              <li>
                <a class="linha" routerLink="/orcamentos">
                  <span class="linha__corpo">
                    <strong>{{ t.descricao }}</strong>
                    <span class="muted">{{ t.cliente }} · {{ etapa(t) }}</span>
                  </span>
                  <span class="prazo" [class.is-atrasado]="atrasado(t)">{{ t.prazoEntrega | date: 'dd/MM' }}<small>{{ t.prazoEntrega | tempo }}</small></span>
                </a>
              </li>
            } @empty {
              <li class="vazio-bloco"><strong>Sem prazos nas próximas duas semanas.</strong></li>
            }
          </ul>
        </section>

        <section class="panel">
          <header class="panel__cab">
            <h2>Atividade recente</h2>
          </header>
          <ul class="atividade">
            @for (a of atividade(); track $index) {
              <li>
                <span class="atividade__ponto" [class]="'atividade__ponto is-' + a.autor"></span>
                <div>
                  <span>{{ a.texto }}</span>
                  <span class="muted atividade__meta">{{ a.cliente }} · {{ a.quando | tempo }}</span>
                </div>
              </li>
            }
          </ul>
        </section>

        <section class="panel">
          <header class="panel__cab">
            <h2>Envios recentes de documentos</h2>
            <a routerLink="/documentos" class="link">Arquivo</a>
          </header>
          <ul class="lista">
            @for (e of envios(); track e.item.id) {
              <li>
                <a class="linha" [routerLink]="['/dossies', e.processo.id]">
                  <span class="linha__corpo">
                    <strong class="code">{{ e.versao.arquivo }}</strong>
                    <span class="muted">{{ e.processo.cliente }} · v{{ e.versao.numero }} · {{ e.versao.quando | tempo }}</span>
                  </span>
                  <span class="tag" [class]="'tag ' + status[e.item.status].classe">{{ status[e.item.status].label }}</span>
                </a>
              </li>
            }
          </ul>
        </section>
      </div>
    </div>
  `,
})
export class PainelPage {
  protected readonly store = inject(DocuStore);
  protected readonly hoje = new Date();
  protected readonly status = STATUS_ITEM;

  protected readonly prazos = computed(() => this.store.prazos().slice(0, MAX_LINHAS));
  protected readonly envios = computed(() => this.store.envios().slice(0, MAX_LINHAS));
  protected readonly atividade = computed(() => this.store.atividade().slice(0, 8));
  protected readonly prazosCurtos = computed(
    () => this.store.prazos().filter((t) => t.prazoEntrega.getTime() <= Date.now() + PRAZO_CURTO_DIAS * DIA_MS).length,
  );
  protected readonly atrasados = computed(() => this.store.prazos().filter((t) => this.atrasado(t)).length);

  protected readonly atencao = computed<CasoAtencao[]>(() => {
    const lista: CasoAtencao[] = [];
    for (const p of this.store.processos()) {
      const dias = diasDesde(p.ultimoContato);
      const pendencias = pendentesDoProcesso(p);
      if (pendencias > 0 && dias >= LIMITE_PARADO_DIAS) {
        lista.push({ processo: p, motivo: `Sem contato há ${dias} dias, ${pendencias} pendências`, gravidade: 3 });
      } else if (p.itens.some((i) => i.status === 'corrigir' || i.status === 'rejeitado')) {
        lista.push({ processo: p, motivo: 'Correção solicitada ao cliente', gravidade: 2 });
      } else if (!p.consentimento) {
        lista.push({ processo: p, motivo: 'Sem consentimento para mensagens', gravidade: 1 });
      }
    }
    return lista.sort((a, b) => b.gravidade - a.gravidade).slice(0, MAX_LINHAS);
  });

  protected atrasado(t: Traducao): boolean {
    return t.prazoEntrega.getTime() < Date.now();
  }

  protected etapa(t: Traducao): string {
    return etapaDoPedido(t.tipo, t.status).label;
  }
}
