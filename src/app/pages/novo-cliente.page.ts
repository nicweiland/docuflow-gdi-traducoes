import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DocuStore } from '../core/store';
import { EQUIPE, PAISES, Pais } from '../core/models';
import { TITULOS_DOC, modeloDoPais } from '../core/modelos-checklist';

const MAX_NOME = 80;
const MAX_TELEFONE = 20;
const MAX_EMAIL = 120;
const MIN_DIGITOS_TELEFONE = 10;
const PADRAO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'df-novo-cliente',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  styleUrl: './novo-cliente.page.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>{{ existente() ? 'Abrir caso' : 'Novo cliente' }}</h1>
          <p>
            {{ existente() ? 'Cliente já cadastrado. Defina o serviço para criar o checklist.' : 'Cadastre o cliente manualmente e, se quiser, abra o caso com o checklist do serviço.' }}
          </p>
        </div>
      </div>

      <form class="formulario" (submit)="salvar($event)" novalidate>
        <section class="panel">
          <header class="panel__cab"><h2>Dados do cliente</h2></header>
          <div class="grade">
            <label class="campo">
              <span>Nome completo</span>
              <input
                type="text"
                [attr.maxlength]="maxNome"
                [value]="nome()"
                [disabled]="existente()"
                [class.is-invalid]="!!erroNome()"
                (input)="nome.set($any($event.target).value)"
                aria-label="Nome completo"
                [attr.aria-invalid]="!!erroNome()"
              />
              @if (erroNome(); as e) {
                <p class="erro" role="alert">{{ e }}</p>
              }
            </label>
            <label class="campo">
              <span>Telefone / WhatsApp</span>
              <input
                type="text"
                inputmode="tel"
                placeholder="(21) 99999-9999"
                [attr.maxlength]="maxTelefone"
                [value]="telefone()"
                [class.is-invalid]="!!erroTelefone()"
                (input)="telefone.set($any($event.target).value)"
                aria-label="Telefone"
                [attr.aria-invalid]="!!erroTelefone()"
              />
              @if (erroTelefone(); as e) {
                <p class="erro" role="alert">{{ e }}</p>
              }
            </label>
            <label class="campo">
              <span>E-mail <small>(opcional)</small></span>
              <input
                type="text"
                inputmode="email"
                [attr.maxlength]="maxEmail"
                [value]="email()"
                [class.is-invalid]="!!erroEmail()"
                (input)="email.set($any($event.target).value)"
                aria-label="E-mail"
                [attr.aria-invalid]="!!erroEmail()"
              />
              @if (erroEmail(); as e) {
                <p class="erro" role="alert">{{ e }}</p>
              }
            </label>
          </div>
          <label class="opcao">
            <input type="checkbox" [checked]="consentimento()" (change)="consentimento.set($any($event.target).checked)" />
            O cliente autorizou o contato por WhatsApp e e-mail (LGPD). Sem isso, mensagens automáticas ficam retidas.
          </label>
        </section>

        <section class="panel">
          <header class="panel__cab"><h2>Caso</h2></header>
          @if (!existente()) {
            <label class="opcao opcao--topo">
              <input type="checkbox" [checked]="abrirCaso()" (change)="abrirCaso.set($any($event.target).checked)" />
              Abrir um caso agora (cidadania, imigração ou intercâmbio)
            </label>
          }
          @if (abrirCaso()) {
            <div class="grade grade--2">
              <label class="campo">
                <span>País de destino</span>
                <select (change)="pais.set($any($event.target).value)" aria-label="País de destino">
                  @for (p of paises; track p) {
                    <option [value]="p" [selected]="pais() === p">{{ p }}</option>
                  }
                </select>
              </label>
              <label class="campo">
                <span>Responsável</span>
                <select (change)="responsavel.set($any($event.target).value)" aria-label="Responsável">
                  @for (r of equipe; track r) {
                    <option [value]="r" [selected]="responsavel() === r">{{ r }}</option>
                  }
                </select>
              </label>
            </div>
            <div class="modelo">
              <span class="rotulo">Checklist do modelo · {{ modelo().tipo }}</span>
              <ul>
                @for (item of itensModelo(); track $index) {
                  <li>
                    <span>{{ item.titulo }}</span>
                    <span class="muted">{{ item.pessoa }}</span>
                  </li>
                }
              </ul>
              <p class="muted">Você poderá adicionar ou anexar documentos depois, no caso.</p>
            </div>
          } @else {
            <p class="vazio">Somente o cadastro do cliente será criado. Um caso pode ser aberto depois, na lista de clientes.</p>
          }
        </section>

        <div class="acoes">
          <a class="btn" routerLink="/clientes">Cancelar</a>
          <button type="submit" class="btn btn--primary">{{ abrirCaso() ? 'Cadastrar e abrir caso' : 'Cadastrar cliente' }}</button>
        </div>
      </form>
    </div>
  `,
})
export class NovoClientePage {
  private readonly store = inject(DocuStore);
  private readonly router = inject(Router);
  readonly cliente = input<string>();

  protected readonly paises = PAISES;
  protected readonly equipe = EQUIPE;
  protected readonly maxNome = MAX_NOME;
  protected readonly maxTelefone = MAX_TELEFONE;
  protected readonly maxEmail = MAX_EMAIL;

  protected readonly nome = signal('');
  protected readonly telefone = signal('');
  protected readonly email = signal('');
  protected readonly consentimento = signal(true);
  protected readonly abrirCaso = signal(true);
  protected readonly pais = signal<Pais>('Itália');
  protected readonly responsavel = signal(EQUIPE[0]);
  protected readonly tentou = signal(false);

  protected readonly existente = computed(() => !!this.cliente() && !!this.store.clienteCadastrado(this.cliente() ?? ''));
  protected readonly modelo = computed(() => modeloDoPais(this.pais()));
  protected readonly itensModelo = computed(() =>
    this.modelo()
      .itens(this.nome().trim() || 'Cliente')
      .map((i) => ({ titulo: TITULOS_DOC[i.d], pessoa: i.pessoa })),
  );

  protected readonly erroNome = computed(() => {
    if (!this.tentou()) {
      return '';
    }
    if (!this.nome().trim()) {
      return 'Informe o nome do cliente.';
    }
    return !this.existente() && this.store.nomeJaExiste(this.nome()) ? 'Já existe um cliente com este nome.' : '';
  });

  protected readonly erroTelefone = computed(() => {
    if (!this.tentou()) {
      return '';
    }
    const digitos = this.telefone().replace(/\D/g, '').length;
    if (!this.telefone().trim()) {
      return 'Informe o telefone.';
    }
    return digitos < MIN_DIGITOS_TELEFONE ? 'Telefone incompleto. Inclua o DDD.' : '';
  });

  protected readonly erroEmail = computed(() => {
    const valor = this.email().trim();
    return this.tentou() && valor && !PADRAO_EMAIL.test(valor) ? 'E-mail inválido.' : '';
  });

  constructor() {
    effect(() => {
      const alvo = this.store.clienteCadastrado(this.cliente() ?? '');
      if (alvo) {
        untracked(() => {
          this.nome.set(alvo.nome);
          this.telefone.set(alvo.telefone);
          this.email.set(alvo.email);
          this.consentimento.set(alvo.consentimento);
          this.abrirCaso.set(true);
        });
      }
    });
  }

  protected salvar(evento: Event): void {
    evento.preventDefault();
    this.tentou.set(true);
    if (this.erroNome() || this.erroTelefone() || this.erroEmail()) {
      return;
    }
    const dados = { nome: this.nome().trim(), telefone: this.telefone().trim(), email: this.email().trim(), consentimento: this.consentimento() };
    if (this.abrirCaso()) {
      const criado = this.store.abrirCaso({
        cliente: dados.nome,
        telefone: dados.telefone,
        email: dados.email,
        pais: this.pais(),
        responsavel: this.responsavel(),
        consentimento: dados.consentimento,
      });
      this.store.notificar(`Caso ${criado.id} criado para ${dados.nome}.`);
      void this.router.navigate(['/dossies', criado.id]);
    } else {
      this.store.cadastrarCliente(dados);
      void this.router.navigate(['/clientes']);
    }
  }
}
