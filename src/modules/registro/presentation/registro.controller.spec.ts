import { HttpStatus, ValidationPipe } from '@nestjs/common';
import type { ArgumentsHost, INestApplication } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { configurarApp } from '../../common/http/configurar-app';
import { DomainExceptionFilter } from '../../common/http/domain-exception.filter';
import { CLAVE_METADATA_ROLES } from '../../identidad/presentation/decorators/roles.decorator';
import type { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import type { RegistroAbiertoDto } from '../application/dto/abrir-registro.dto';
import type { AbrirRegistroUseCase } from '../application/use-cases/abrir-registro.use-case';
import type { GuardarRegistroUseCase } from '../application/use-cases/guardar-registro.use-case';
import { AbrirRegistroQueryDto } from './dto/abrir-registro-query.dto';
import { GuardarRegistroBodyDto } from './dto/guardar-registro-body.dto';
import { RegistroController } from './registro.controller';

const USUARIO: UsuarioAutenticado = {
  cuentaId: 99,
  alumnoId: 3,
  rol: 'ALUMNO',
};
const FECHA = '2026-12-04';
const CONSULTA = { dia_id: '5', fecha: FECHA, alumno_id: '999' };
const CUERPO = {
  dia_id: 5,
  fecha: FECHA,
  alumno_id: 999,
  ejercicios: [
    {
      ejercicio_rutina_id: 31,
      observacion: null,
      series: [
        { numero: 1, peso: 0 },
        { numero: 2, repeticiones: null },
      ],
    },
    { ejercicio_rutina_id: 32, series: [] },
  ],
};
const CARGA = {
  fecha: '2026-11-27',
  series: [{ numero: 1, peso: 0, repeticiones: null }],
};

describe(RegistroController.name, () => {
  const abrir: jest.Mocked<Pick<AbrirRegistroUseCase, 'ejecutar'>> = {
    ejecutar: jest.fn(),
  };
  const guardar: jest.Mocked<Pick<GuardarRegistroUseCase, 'ejecutar'>> = {
    ejecutar: jest.fn(),
  };
  const controlador = new RegistroController(abrir, guardar);
  const respuesta = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const app = {
    setGlobalPrefix: jest.fn(),
    useGlobalFilters: jest.fn(),
    useGlobalPipes: jest.fn<void, [ValidationPipe]>(),
  };
  configurarApp(app as unknown as INestApplication);
  const [pipe] = app.useGlobalPipes.mock.calls[0];
  const validarConsulta = (valor: unknown): Promise<AbrirRegistroQueryDto> =>
    pipe.transform(valor, {
      type: 'query',
      metatype: AbrirRegistroQueryDto,
    }) as Promise<AbrirRegistroQueryDto>;
  const validarCuerpo = (valor: unknown): Promise<GuardarRegistroBodyDto> =>
    pipe.transform(valor, {
      type: 'body',
      metatype: GuardarRegistroBodyDto,
    }) as Promise<GuardarRegistroBodyDto>;

  beforeEach(() => {
    abrir.ejecutar.mockReset();
    guardar.ejecutar.mockReset();
    respuesta.status.mockClear();
    respuesta.json.mockClear();
  });

  it('requiere el rol alumno mediante el decorador de Identidad', () => {
    expect(
      Reflect.getMetadata(CLAVE_METADATA_ROLES, RegistroController),
    ).toEqual(['ALUMNO']);
  });

  it.each([null, 90])(
    'abre y transforma el registro %s con y sin última carga',
    async (id) => {
      const registro: RegistroAbiertoDto = {
        registroId: id,
        dia: { id: 5, nombre: 'Pierna' },
        fecha: FECHA,
        observacionGeneral: id === null ? null : 'Observación general',
        ejercicios: [
          {
            ejercicioRutinaId: 31,
            ejercicio: { id: 8, nombre: 'Sentadilla' },
            plan: {
              semana: 2,
              rir: null,
              series: [{ numero: 1, repeticiones: 10 }],
            },
            ultimaCarga: CARGA,
            observacion: null,
            series: [],
          },
          {
            ejercicioRutinaId: 32,
            ejercicio: { id: 9, nombre: 'Prensa' },
            plan: null,
            ultimaCarga: null,
            observacion: id === null ? null : 'Observación particular',
            series:
              id === null ? [] : [{ numero: 2, peso: 0, repeticiones: null }],
          },
        ],
      };
      abrir.ejecutar.mockResolvedValue(registro);
      await expect(
        controlador.abrir(USUARIO, await validarConsulta(CONSULTA)),
      ).resolves.toEqual({
        registro_id: id,
        dia: registro.dia,
        fecha: FECHA,
        observacion_general: registro.observacionGeneral,
        ejercicios: [
          {
            ejercicio_rutina_id: 31,
            ejercicio: registro.ejercicios[0].ejercicio,
            plan: registro.ejercicios[0].plan,
            ultima_carga: CARGA,
            observacion: null,
            series: [],
          },
          {
            ejercicio_rutina_id: 32,
            ejercicio: registro.ejercicios[1].ejercicio,
            plan: null,
            ultima_carga: null,
            observacion: registro.ejercicios[1].observacion,
            series: registro.ejercicios[1].series,
          },
        ],
      });
      expect(abrir.ejecutar).toHaveBeenCalledWith(USUARIO, {
        diaId: 5,
        fecha: FECHA,
      });
      expect(guardar.ejecutar).not.toHaveBeenCalled();
    },
  );

  it.each([
    [true, HttpStatus.CREATED],
    [false, HttpStatus.OK],
  ] as const)(
    'transforma el guardado con creado %s y responde %s',
    async (creado, estado) => {
      guardar.ejecutar.mockResolvedValue({
        registroId: 90,
        creado,
        ejerciciosOmitidos: [32],
      });
      const cuerpo = creado ? CUERPO : { ...CUERPO, observacion_general: null };

      await expect(
        controlador.guardar(USUARIO, await validarCuerpo(cuerpo), respuesta),
      ).resolves.toEqual({
        registro_id: 90,
        creado,
        ejercicios_omitidos: [32],
      });
      expect(respuesta.status).toHaveBeenCalledWith(estado);
      expect(guardar.ejecutar.mock.calls[0]).toStrictEqual([
        USUARIO,
        {
          diaId: 5,
          fecha: FECHA,
          ...(creado ? {} : { observacionGeneral: null }),
          ejercicios: [
            {
              ejercicioRutinaId: 31,
              observacion: null,
              series: [
                { numero: 1, peso: 0 },
                { numero: 2, repeticiones: null },
              ],
            },
            { ejercicioRutinaId: 32, series: [] },
          ],
        },
      ]);
    },
  );

  it.each([
    { fecha: FECHA },
    { dia_id: '1e2', fecha: FECHA },
    { dia_id: ['5', '6'], fecha: FECHA },
    { dia_id: '5' },
  ])(
    'rechaza una query inválida con la validación global: %j',
    async (consulta) => {
      await expect(validarConsulta(consulta)).rejects.toMatchObject({
        tipo: 'VALIDACION',
      });
    },
  );

  it.each([
    { dia_id: '5' },
    { ejercicios: null },
    { ejercicios: [null] },
    {
      ejercicios: [{ ejercicio_rutina_id: 31, observacion: false, series: [] }],
    },
    { ejercicios: [{ ejercicio_rutina_id: 31, series: [[{ numero: 1 }]] }] },
  ])(
    'rechaza un cuerpo inválido con la validación global: %j',
    async (cambios) => {
      await expect(
        validarCuerpo({ ...CUERPO, ...cambios }),
      ).rejects.toMatchObject({ tipo: 'VALIDACION' });
    },
  );

  it.each([
    ['SIN_PERMISO', 403],
    ['VALIDACION', 422],
  ] as const)(
    'propaga %s y el filtro común responde %s',
    async (tipo, estado) => {
      const error = new DomainError(tipo, 'Mensaje de Registro');
      abrir.ejecutar.mockRejectedValue(error);
      guardar.ejecutar.mockRejectedValue(error);
      await expect(
        controlador.abrir(USUARIO, await validarConsulta(CONSULTA)),
      ).rejects.toBe(error);
      await expect(
        controlador.guardar(USUARIO, await validarCuerpo(CUERPO), respuesta),
      ).rejects.toBe(error);
      expect(respuesta.status).not.toHaveBeenCalled();

      const host = { switchToHttp: () => ({ getResponse: () => respuesta }) };
      new DomainExceptionFilter().catch(error, host as ArgumentsHost);
      expect(respuesta.status).toHaveBeenCalledWith(estado);
      expect(respuesta.json).toHaveBeenCalledWith({ error: error.message });
    },
  );
});
