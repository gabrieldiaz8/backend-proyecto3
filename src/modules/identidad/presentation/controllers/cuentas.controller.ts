import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CrearCuentaDto } from '../../application/dto/crear-cuenta.dto';
import {
  CrearCuentaSalida,
  CrearCuentaUseCase,
} from '../../application/use-cases/crear-cuenta.use-case';
import { Public } from '../decorators/public.decorator';

@Controller('cuentas')
export class CuentasController {
  constructor(private readonly crearCuentaUseCase: CrearCuentaUseCase) {}

  @Public()
  @Post()
  @HttpCode(201)
  crear(@Body() dto: CrearCuentaDto): Promise<CrearCuentaSalida> {
    return this.crearCuentaUseCase.ejecutar(dto);
  }
}
