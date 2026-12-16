import { Injectable, signal } from '@angular/core';

export interface OpcoesConfirmacao {
  titulo: string;
  mensagem: string;
  confirmar: string;
  perigo?: boolean;
  motivo?: { rotulo: string; opcoes: string[] };
}

export interface RespostaConfirmacao {
  motivo: string;
}

interface Pendente {
  opcoes: OpcoesConfirmacao;
  resolver: (resposta: RespostaConfirmacao | null) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly pendente = signal<Pendente | null>(null);

  perguntar(opcoes: OpcoesConfirmacao): Promise<RespostaConfirmacao | null> {
    return new Promise((resolver) => this.pendente.set({ opcoes, resolver }));
  }

  responder(resposta: RespostaConfirmacao | null): void {
    this.pendente()?.resolver(resposta);
    this.pendente.set(null);
  }
}
