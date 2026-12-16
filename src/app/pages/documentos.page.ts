import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import { CATEGORIAS_DOC, ItemChecklist, Processo, STATUS_ITEM, StatusItem } from '../core/models';
import { DocumentoPreviaComponent } from '../shared/documento-previa.component';
import { AnexarDocumentoComponent } from '../shared/anexar-documento.component';
import { IconComponent } from '../shared/icon.component';

const LIMITE_BUSCA = 60;

interface LinhaArquivo {
  processo: Processo;
  item: ItemChecklist;
  categoria: string;
}

@Component({
  selector: 'df-documentos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, IconComponent, DocumentoPreviaComponent, AnexarDocumentoComponent],
  styleUrl: './documentos.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Documentos</h1>
          <p>Arquivo de todos os documentos recebidos. {{ linhas().length }} de {{ todos().length }} arquivos.</p>
        </div>
        <div class="page-head__acoes">
          <a class="btn btn--primary" routerLink="/conferencia">Fila de validação ({{ store.fila().length }})</a>
        </div>
      </div>

      <df-anexar-documento />

      <div class="filtros">
        <label>
          <span>Busca</span>
          <span class="busca">
            <df-icon name="busca" [size]="14" />
            <input
              type="search"
              placeholder="Arquivo, cliente ou documento"
              [attr.maxlength]="limite"
              [value]="termo()"
              (input)="termo.set($any($event.target).value.slice(0, limite))"
              aria-label="Buscar documentos"
            />
          </span>
        </label>
        <label>
          <span>Status</span>
          <select (change)="situacao.set($any($event.target).value)" aria-label="Filtrar por status">
            <option value="" [selected]="situacao() === ''">Todos</option>
            @for (s of statusLista; track s) {
              <option [value]="s" [selected]="situacao() === s">{{ status[s].label }}</option>
            }
          </select>
        </label>
        <label>
          <span>Categoria</span>
          <select (change)="categoria.set($any($event.target).value)" aria-label="Filtrar por categoria">
            <option value="" [selected]="categoria() === ''">Todas</option>
            @for (c of categorias(); track c) {
              <option [value]="c" [selected]="categoria() === c">{{ c }}</option>
            }
          </select>
        </label>
      </div>

      <div class="arquivo">
        <div class="card scroll-x">
          <table class="table">
            <thead>
              <tr>
                <th>Arquivo</th>
               <th class="hide-sm">Categoria</th>
               <th>Status</th>
                <th class="hide-sm">Enviado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (l of linhas(); track l.item.id) {
                <tr class="clicavel" [class.is-ativa]="selecionado()?.item?.id === l.item.id" tabindex="0" (click)="selecionar(l.item.id)" (keydown.enter)="selecionar(l.item.id)">
                  <td>
                    <span class="arq"><span class="ext">PDF</span><strong class="code">{{ l.item.arquivo }}</strong></span>
                    <div class="muted">{{ l.processo.id }} · {{ l.processo.cliente }} · {{ l.item.titulo }} · v{{ l.item.versoes.length }}</div>
                  </td>
                 <td class="hide-sm">{{ l.categoria }}</td>
                 <td><span class="tag" [class]="'tag ' + status[l.item.status].classe">{{ status[l.item.status].label }}</span></td>
                  <td class="hide-sm muted">{{ l.item.atualizadoEm | date: 'dd/MM/yyyy' }}</td>
                  <td class="acao">
                    <label class="btn btn--sm btn--upload" (click)="$event.stopPropagation()">
                      <df-icon name="upload" [size]="12" /> Nova versão
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png" (change)="novaVersao($event, l)" [attr.aria-label]="'Enviar nova versão de ' + l.item.titulo" />
                    </label>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5">
                    <div class="vazio-bloco">
                      <strong>Nenhum documento encontrado.</strong>
                      <span class="muted">Ajuste a busca ou os filtros.</span>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <df-documento-previa class="previa" [processo]="selecionado()?.processo" [item]="selecionado()?.item" />
      </div>
    </div>
  `,
})
export class DocumentosPage {
  protected readonly store = inject(DocuStore);
  protected readonly limite = LIMITE_BUSCA;
  protected readonly status = STATUS_ITEM;
  protected readonly statusLista = Object.keys(STATUS_ITEM) as StatusItem[];

  protected readonly termo = signal('');
  protected readonly situacao = signal('');
  protected readonly categoria = signal('');
  protected readonly selecionadoId = signal<string | null>(null);

  protected readonly todos = computed<LinhaArquivo[]>(() =>
    this.store
      .processos()
      .flatMap((p) => p.itens.filter((i) => i.versoes.length > 0).map((i) => ({ processo: p, item: i, categoria: CATEGORIAS_DOC[i.tipoDoc] })))
      .sort((a, b) => b.item.atualizadoEm.getTime() - a.item.atualizadoEm.getTime()),
  );

  protected readonly categorias = computed(() => [...new Set(this.todos().map((l) => l.categoria))].sort());

  protected readonly linhas = computed(() => {
    const termo = this.termo().trim().toLowerCase();
    return this.todos()
      .filter((l) => !termo || `${l.item.arquivo} ${l.processo.cliente} ${l.item.titulo} ${l.item.pessoa}`.toLowerCase().includes(termo))
      .filter((l) => !this.situacao() || l.item.status === this.situacao())
      .filter((l) => !this.categoria() || l.categoria === this.categoria());
  });

  protected readonly selecionado = computed<LinhaArquivo | undefined>(() => {
    const linhas = this.linhas();
    return linhas.find((l) => l.item.id === this.selecionadoId()) ?? linhas[0];
  });

  protected selecionar(id: string): void {
    this.selecionadoId.set(id);
  }

  protected novaVersao(evento: Event, linha: LinhaArquivo): void {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    if (arquivo) {
      this.store.receberArquivo(linha.processo.id, linha.item.id, arquivo.name, 'Equipe');
      this.store.notificar(`Versão ${linha.item.versoes.length + 1} registrada.`);
      entrada.value = '';
    }
  }
}
