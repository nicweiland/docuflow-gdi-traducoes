import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { DocuStore } from './store';

export interface Migalha {
  rotulo: string;
  rota?: string[];
}

const SECOES: Record<string, string> = {
  painel: 'Visão geral',
  caixa: 'Caixa de entrada',
  clientes: 'Clientes',
  dossies: 'Casos',
  documentos: 'Documentos',
  conferencia: 'Validação',
  orcamentos: 'Traduções',
  tarefas: 'Tarefas',
  financeiro: 'Financeiro',
  relatorios: 'Relatórios',
  configuracoes: 'Configurações',
  automacoes: 'Automações',
};

@Injectable({ providedIn: 'root' })
export class NavegacaoService {
  private readonly router = inject(Router);
  private readonly store = inject(DocuStore);

  readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects.split('?')[0]),
    ),
    { initialValue: this.router.url.split('?')[0] },
  );

  readonly secao = computed(() => this.url().split('/').filter(Boolean)[0] ?? 'painel');

  readonly migalhas = computed<Migalha[]>(() => {
    const [secao, parametro] = this.url().split('/').filter(Boolean);
    const lista: Migalha[] = [];
    if (secao === 'conferencia') {
      lista.push({ rotulo: 'Documentos', rota: ['/documentos'] }, { rotulo: 'Validação', rota: ['/conferencia'] });
    } else if (secao === 'automacoes') {
      lista.push({ rotulo: 'Configurações', rota: ['/configuracoes'] }, { rotulo: 'Automações' });
    } else {
      lista.push({ rotulo: SECOES[secao] ?? 'Visão geral', rota: ['/', secao] });
    }
    if (secao === 'clientes' && parametro === 'novo') {
      lista.push({ rotulo: 'Novo cliente' });
    }
    if (secao === 'dossies' && parametro) {
      lista.push({ rotulo: `${parametro} · ${this.store.porId(parametro)?.cliente ?? ''}`.replace(/ · $/, '') });
    }
    if (secao === 'conferencia' && parametro) {
      const alvo = this.store.itemPorId(parametro);
      lista.push({ rotulo: alvo ? alvo.processo.cliente : parametro });
    }
    return lista;
  });
}
