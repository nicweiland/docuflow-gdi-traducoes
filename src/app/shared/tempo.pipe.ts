import { Pipe, PipeTransform } from '@angular/core';

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

@Pipe({ name: 'tempo' })
export class TempoPipe implements PipeTransform {
  transform(data: Date | undefined): string {
    if (!data) {
      return '—';
    }
    const diff = Date.now() - data.getTime();
    const futuro = diff < 0;
    const abs = Math.abs(diff);
    let texto: string;
    if (abs < MINUTO * 2) {
      return 'agora';
    } else if (abs < HORA) {
      texto = `${Math.round(abs / MINUTO)} min`;
    } else if (abs < DIA) {
      texto = `${Math.round(abs / HORA)} h`;
    } else {
      texto = `${Math.round(abs / DIA)} d`;
    }
    return futuro ? `em ${texto}` : `há ${texto}`;
  }
}
