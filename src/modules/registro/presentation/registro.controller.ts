import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Inject,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import { AbrirRegistroUseCase } from '../application/abrir-registro.use-case';
import { GuardarRegistroUseCase } from '../application/guardar-registro.use-case';
import { AbrirRegistroQueryDto } from './dto/abrir-registro-query.dto';
import { GuardarRegistroBodyDto } from './dto/guardar-registro-body.dto';

@Controller('registros')
@Roles('ALUMNO')
export class RegistroController {
  constructor(
    @Inject(AbrirRegistroUseCase)
    private readonly abrirRegistro: Pick<AbrirRegistroUseCase, 'ejecutar'>,
    @Inject(GuardarRegistroUseCase)
    private readonly guardarRegistro: Pick<GuardarRegistroUseCase, 'ejecutar'>,
  ) {}

  @Get('abrir')
  async abrir(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Query() consulta: AbrirRegistroQueryDto,
  ) {
    const registro = await this.abrirRegistro.ejecutar(usuario, {
      diaId: Number(consulta.dia_id),
      fecha: consulta.fecha,
    });

    return {
      registro_id: registro.registroId,
      dia: registro.dia,
      fecha: registro.fecha,
      observacion_general: registro.observacionGeneral,
      ejercicios: registro.ejercicios.map(
        ({
          ejercicioRutinaId,
          ejercicio,
          plan,
          ultimaCarga,
          observacion,
          series,
        }) => ({
          ejercicio_rutina_id: ejercicioRutinaId,
          ejercicio,
          plan,
          ultima_carga: ultimaCarga,
          observacion,
          series,
        }),
      ),
    };
  }

  @Put()
  async guardar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Body() cuerpo: GuardarRegistroBodyDto,
    @Res({ passthrough: true }) respuesta: Pick<Response, 'status'>,
  ) {
    const guardado = await this.guardarRegistro.ejecutar(usuario, {
      diaId: cuerpo.dia_id,
      fecha: cuerpo.fecha,
      ...(cuerpo.observacion_general !== undefined && {
        observacionGeneral: cuerpo.observacion_general,
      }),
      ejercicios: cuerpo.ejercicios.map(
        ({ ejercicio_rutina_id, observacion, series }) => ({
          ejercicioRutinaId: ejercicio_rutina_id,
          ...(observacion !== undefined && { observacion }),
          series: series.map(({ numero, peso, repeticiones }) => ({
            numero,
            ...(peso !== undefined && { peso }),
            ...(repeticiones !== undefined && { repeticiones }),
          })),
        }),
      ),
    });

    respuesta.status(guardado.creado ? HttpStatus.CREATED : HttpStatus.OK);
    return {
      registro_id: guardado.registroId,
      creado: guardado.creado,
      ejercicios_omitidos: guardado.ejerciciosOmitidos,
    };
  }
}
