# DocuFlow

Plataforma de gestão de casos, documentos e traduções para escritórios de tradução juramentada, assessorias de cidadania e imigração. Esta versão é uma demonstração: dados fictícios (empresa "Meridiano Traduções"), sem backend e com leitura de documentos simulada.

## Rodar

```bash
npm install --before=2026-11-25   # o registry curation atrasa versões novas
npm start -- --port 4201          # http://localhost:4201
```

Os dados ficam em memória. Recarregar a página volta tudo ao estado inicial.

## Estrutura do produto

| Seção | Rota | Conteúdo |
|---|---|---|
| Visão geral | `/painel` | Indicadores, casos que exigem atenção, prazos, atividade e envios recentes |
| Caixa de entrada | `/caixa` | Conversas de WhatsApp (simuladas): triagem, criação de cliente e caso a partir de modelo de checklist, vínculo automático de anexos, anexar a caso existente e proposta |
| Clientes | `/clientes` | Clientes com caso aberto e pedidos avulsos; botão "Novo cliente" e ação "Abrir caso" para cadastrados sem caso |
| Novo cliente / caso | `/clientes/novo` | Cadastro manual (sem WhatsApp): dados, consentimento e, opcionalmente, abertura de caso com checklist do modelo do país |
| Anexo manual | Casos › Documentos / Checklist, `/documentos` | Anexar arquivo a um item do checklist, adicionar itens extras e registrar nova versão |
| Casos | `/dossies`, `/dossies/:id` | Tabela com filtros e espaço de trabalho do caso (visão geral, documentos, checklist, traduções, tarefas, histórico, financeiro) |
| Documentos | `/documentos`, `/conferencia` | Arquivo de documentos com versões e pré-visualização; fila de validação com conferência campo a campo |
| Traduções | `/orcamentos` | Calculadora, propostas e pedidos (tradução, apostila, legalização, certificação) |
| Tarefas | `/tarefas` | Geradas a partir de pendências, validações e pedidos |
| Financeiro | `/financeiro` | Propostas, cobranças e valores recebidos |
| Relatórios | `/relatorios` | Indicadores operacionais e exportação de casos em CSV |
| Configurações | `/configuracoes`, `/automacoes` | Escritório, privacidade, equipe, tabela de preços e regras automáticas |
| Área do cliente | `/portal/:id` | Pendências, envio de arquivos, serviços e pagamento (simulado) |

## Design system

Tokens em `src/styles/_tokens.scss` (cores, tipografia, espaçamento, raios, elevação, layout). Estilos globais e componentes base (botões, tags de status, tabelas, filtros, estados vazios) em `src/styles.scss`.

- Cor de destaque única (`--accent`, verde-petróleo), usada só na ação principal e no estado ativo.
- Status são comunicados por um ponto colorido e texto; cores semânticas só para status.
- Inter, pesos 400/500/600, números tabulares.
- Componentes compartilhados: `df-doc-preview`, `df-documento-previa`, `df-confirm-dialog` (`ConfirmService`).

## Cuidados

- O checklist é um modelo da empresa. Exigências variam por país, modalidade e autoridade; a validação final é sempre humana.
- A leitura automática nunca corrige dados: cada campo exige confirmação.
- Preços e prazos são exemplos.
- Dados reais de clientes exigem consentimento, base legal (LGPD), controle de acesso e armazenamento seguro.
- Não usar nome, logo ou contatos de empresas reais na demo sem autorização.
