import { Allow } from 'class-validator';

// { series: [{ repeticiones }] }. La estructura la valida el caso de uso y las
// repeticiones el dominio, con los mensajes del contrato. De cada serie solo se
// lee repeticiones: un peso u otro campo se ignora.
export class ConfigurarSeriesDto {
  @Allow()
  series: unknown;
}
