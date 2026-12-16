import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'portal/:id', title: 'Área do cliente · DocuFlow', loadComponent: () => import('./pages/portal.page').then((m) => m.PortalPage) },
  {
    path: '',
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'painel' },
      { path: 'painel', title: 'Visão geral · DocuFlow', loadComponent: () => import('./pages/painel.page').then((m) => m.PainelPage) },
      { path: 'caixa', title: 'Caixa de entrada · DocuFlow', loadComponent: () => import('./pages/caixa.page').then((m) => m.CaixaPage) },
      { path: 'clientes/novo', title: 'Novo cliente · DocuFlow', loadComponent: () => import('./pages/novo-cliente.page').then((m) => m.NovoClientePage) },
      { path: 'clientes', title: 'Clientes · DocuFlow', loadComponent: () => import('./pages/clientes.page').then((m) => m.ClientesPage) },
      { path: 'dossies', title: 'Casos · DocuFlow', loadComponent: () => import('./pages/dossies.page').then((m) => m.DossiesPage) },
      { path: 'dossies/:id', title: 'Caso · DocuFlow', loadComponent: () => import('./pages/dossie.page').then((m) => m.DossiePage) },
      { path: 'documentos', title: 'Documentos · DocuFlow', loadComponent: () => import('./pages/documentos.page').then((m) => m.DocumentosPage) },
      { path: 'conferencia', title: 'Validação · DocuFlow', loadComponent: () => import('./pages/conferencia.page').then((m) => m.ConferenciaPage) },
      { path: 'conferencia/:itemId', title: 'Validação · DocuFlow', loadComponent: () => import('./pages/conferencia.page').then((m) => m.ConferenciaPage) },
      { path: 'orcamentos', title: 'Traduções · DocuFlow', loadComponent: () => import('./pages/orcamentos.page').then((m) => m.OrcamentosPage) },
      { path: 'tarefas', title: 'Tarefas · DocuFlow', loadComponent: () => import('./pages/tarefas.page').then((m) => m.TarefasPage) },
      { path: 'financeiro', title: 'Financeiro · DocuFlow', loadComponent: () => import('./pages/financeiro.page').then((m) => m.FinanceiroPage) },
      { path: 'relatorios', title: 'Relatórios · DocuFlow', loadComponent: () => import('./pages/relatorios.page').then((m) => m.RelatoriosPage) },
      { path: 'configuracoes', title: 'Configurações · DocuFlow', loadComponent: () => import('./pages/configuracoes.page').then((m) => m.ConfiguracoesPage) },
      { path: 'automacoes', title: 'Automações · DocuFlow', loadComponent: () => import('./pages/automacoes.page').then((m) => m.AutomacoesPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
