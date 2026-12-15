import {
  DomainError,
  TipoErrorDominio,
} from '../../../common/domain/domain.error';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import type { RelacionEntrenadorAlumnoPort } from '../ports/relacion-entrenador-alumno.port';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';
import type { UsuarioConsultante } from '../usuario-consultante.type';

const ALUMNO: UsuarioConsultante = { rol: 'ALUMNO', alumnoId: 20 };
const ENTRENADOR: UsuarioConsultante = { rol: 'ENTRENADOR', entrenadorId: 7 };
const IDS_INVALIDOS = [
  0,
  -1,
  1.5,
  NaN,
  Infinity,
  2_147_483_648,
  Number.MAX_SAFE_INTEGER,
];

async function esperarErrorDominio(
  resultado: Promise<number>,
  tipo: TipoErrorDominio,
  message: string,
): Promise<void> {
  await expect(resultado).rejects.toBeInstanceOf(DomainError);
  await expect(resultado).rejects.toMatchObject({ tipo, message });
}

describe('ValidarAccesoAlumnoService', () => {
  let esAlumnoDe: jest.MockedFunction<
    RelacionEntrenadorAlumnoPort['esAlumnoDe']
  >;
  let servicio: ValidarAccesoAlumnoService;

  beforeEach(() => {
    esAlumnoDe = jest.fn();
    servicio = new ValidarAccesoAlumnoService({ esAlumnoDe });
  });

  it.each([undefined, 99, ...IDS_INVALIDOS])(
    'usa el id autenticado del alumno con id solicitado %s',
    async (solicitado) => {
      await expect(servicio.resolverAlumnoId(ALUMNO, solicitado)).resolves.toBe(
        20,
      );
      expect(esAlumnoDe).not.toHaveBeenCalled();
    },
  );

  it.each([20, 2_147_483_647])(
    'autoriza al entrenador y consulta primero el id del alumno %d',
    async (alumnoId) => {
      esAlumnoDe.mockResolvedValue(true);

      await expect(
        servicio.resolverAlumnoId(ENTRENADOR, alumnoId),
      ).resolves.toBe(alumnoId);
      expect(esAlumnoDe).toHaveBeenCalledTimes(1);
      expect(esAlumnoDe).toHaveBeenCalledWith(alumnoId, 7);
    },
  );

  it.each(['ajeno', 'inexistente'])(
    'rechaza al entrenador cuando el alumno es %s',
    async () => {
      esAlumnoDe.mockResolvedValue(false);

      await esperarErrorDominio(
        servicio.resolverAlumnoId(ENTRENADOR, 20),
        'SIN_PERMISO',
        ERROR_SIN_ACCESO_AL_ALUMNO,
      );
      expect(esAlumnoDe).toHaveBeenCalledWith(20, 7);
    },
  );

  it('exige al entrenador que indique el id del alumno', async () => {
    await esperarErrorDominio(
      servicio.resolverAlumnoId(ENTRENADOR),
      'VALIDACION',
      ERROR_ALUMNO_REQUERIDO,
    );
    expect(esAlumnoDe).not.toHaveBeenCalled();
  });

  it.each(IDS_INVALIDOS)(
    'rechaza el id de alumno solicitado inválido %s',
    async (solicitado) => {
      await esperarErrorDominio(
        servicio.resolverAlumnoId(ENTRENADOR, solicitado),
        'VALIDACION',
        ERROR_VALIDACION_POR_DEFECTO,
      );
      expect(esAlumnoDe).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, ...IDS_INVALIDOS])(
    'rechaza la identidad de alumno con id %s',
    async (alumnoId) => {
      await esperarErrorDominio(
        servicio.resolverAlumnoId({ rol: 'ALUMNO', alumnoId }, 20),
        'SIN_PERMISO',
        ERROR_SIN_PERMISO_ROL,
      );
      expect(esAlumnoDe).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, ...IDS_INVALIDOS])(
    'rechaza la identidad de entrenador con id %s',
    async (entrenadorId) => {
      await esperarErrorDominio(
        servicio.resolverAlumnoId({ rol: 'ENTRENADOR', entrenadorId }, 20),
        'SIN_PERMISO',
        ERROR_SIN_PERMISO_ROL,
      );
      expect(esAlumnoDe).not.toHaveBeenCalled();
    },
  );

  it('propaga el error inesperado del puerto', async () => {
    const error = new Error('falló la consulta de pertenencia');
    esAlumnoDe.mockRejectedValue(error);

    await expect(servicio.resolverAlumnoId(ENTRENADOR, 20)).rejects.toBe(error);
  });
});
