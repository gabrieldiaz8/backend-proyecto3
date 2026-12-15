import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_PERMISO_ROL,
} from '../../../common/domain/mensajes-error';
import { Public } from '../decorators/public.decorator';
import { Roles } from '../decorators/roles.decorator';
import {
  CLAVE_USUARIO_AUTENTICADO,
  UsuarioAutenticado,
} from '../decorators/usuario-autenticado.decorator';
import { RolesGuard } from './roles.guard';

const USUARIO_ENTRENADOR: UsuarioAutenticado = {
  cuentaId: 1,
  rol: 'ENTRENADOR',
  entrenadorId: 10,
};
const USUARIO_ALUMNO: UsuarioAutenticado = {
  cuentaId: 2,
  rol: 'ALUMNO',
  alumnoId: 20,
};

type RequestPrueba = {
  [CLAVE_USUARIO_AUTENTICADO]?: UsuarioAutenticado;
};

interface OpcionesContexto {
  handler: () => void;
  clase: new () => object;
  request?: RequestPrueba;
}

const crearContexto = ({
  handler,
  clase,
  request,
}: OpcionesContexto): ExecutionContext => {
  const req = request ?? {};

  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => handler,
    getClass: () => clase,
  } as unknown as ExecutionContext;
};

const capturarError = (fn: () => unknown): DomainError => {
  try {
    fn();
  } catch (error) {
    return error as DomainError;
  }

  throw new Error('Se esperaba un error.');
};

class ControladorSinRoles {
  ruta(this: void) {}
}

class ControladorEntrenador {
  @Roles('ENTRENADOR')
  ruta(this: void) {}
}

class ControladorVariosRoles {
  @Roles('ENTRENADOR', 'ALUMNO')
  ruta(this: void) {}
}

class ControladorListaVacia {
  @Roles()
  ruta(this: void) {}
}

@Public()
class ControladorPublicoEnClase {
  ruta(this: void) {}
}

@Roles('ENTRENADOR')
class ControladorClaseEntrenador {
  ruta(this: void) {}

  @Roles('ALUMNO')
  rutaAlumno(this: void) {}
}

@Roles('ENTRENADOR')
class ControladorPublicoConRoles {
  @Public()
  ruta(this: void) {}
}

const crearGuard = (): RolesGuard => new RolesGuard(new Reflector());

describe('RolesGuard', () => {
  it('deja pasar una ruta pública', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorPublicoEnClase,
      handler: ControladorPublicoEnClase.prototype.ruta,
    });

    expect(guard.canActivate(contexto)).toBe(true);
  });

  it('deja pasar si no hay @Roles declarado', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorSinRoles,
      handler: ControladorSinRoles.prototype.ruta,
      request: { [CLAVE_USUARIO_AUTENTICADO]: USUARIO_ALUMNO },
    });

    expect(guard.canActivate(contexto)).toBe(true);
  });

  it('deja pasar si el rol del usuario está incluido', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorEntrenador,
      handler: ControladorEntrenador.prototype.ruta,
      request: { [CLAVE_USUARIO_AUTENTICADO]: USUARIO_ENTRENADOR },
    });

    expect(guard.canActivate(contexto)).toBe(true);
  });

  it('deniega si el rol del usuario no está incluido', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorEntrenador,
      handler: ControladorEntrenador.prototype.ruta,
      request: { [CLAVE_USUARIO_AUTENTICADO]: USUARIO_ALUMNO },
    });

    const error = capturarError(() => guard.canActivate(contexto));

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('SIN_PERMISO');
    expect(error.message).toBe(ERROR_SIN_PERMISO_ROL);
  });

  it('deja pasar si coincide cualquiera de varios roles', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorVariosRoles,
      handler: ControladorVariosRoles.prototype.ruta,
      request: { [CLAVE_USUARIO_AUTENTICADO]: USUARIO_ALUMNO },
    });

    expect(guard.canActivate(contexto)).toBe(true);
  });

  it('lanza NO_AUTENTICADO, no SIN_PERMISO, si no hay usuario', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorEntrenador,
      handler: ControladorEntrenador.prototype.ruta,
    });

    const error = capturarError(() => guard.canActivate(contexto));

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('NO_AUTENTICADO');
    expect(error.message).toBe(ERROR_SESION_REQUERIDA);
    expect(error.tipo).not.toBe('SIN_PERMISO');
  });

  it('deniega a todos si @Roles tiene la lista vacía', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorListaVacia,
      handler: ControladorListaVacia.prototype.ruta,
      request: { [CLAVE_USUARIO_AUTENTICADO]: USUARIO_ENTRENADOR },
    });

    const error = capturarError(() => guard.canActivate(contexto));

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('SIN_PERMISO');
    expect(error.message).toBe(ERROR_SIN_PERMISO_ROL);
  });

  it('usa el @Roles del método y reemplaza al de la clase', () => {
    const guard = crearGuard();

    const contextoMetodoAlumno = crearContexto({
      clase: ControladorClaseEntrenador,
      handler: ControladorClaseEntrenador.prototype.rutaAlumno,
      request: { [CLAVE_USUARIO_AUTENTICADO]: USUARIO_ALUMNO },
    });
    const contextoClaseEntrenador = crearContexto({
      clase: ControladorClaseEntrenador,
      handler: ControladorClaseEntrenador.prototype.ruta,
      request: { [CLAVE_USUARIO_AUTENTICADO]: USUARIO_ENTRENADOR },
    });
    const contextoMetodoAlumnoConEntrenador = crearContexto({
      clase: ControladorClaseEntrenador,
      handler: ControladorClaseEntrenador.prototype.rutaAlumno,
      request: { [CLAVE_USUARIO_AUTENTICADO]: USUARIO_ENTRENADOR },
    });

    expect(guard.canActivate(contextoMetodoAlumno)).toBe(true);
    expect(guard.canActivate(contextoClaseEntrenador)).toBe(true);

    const error = capturarError(() =>
      guard.canActivate(contextoMetodoAlumnoConEntrenador),
    );
    expect(error.tipo).toBe('SIN_PERMISO');
    expect(error.message).toBe(ERROR_SIN_PERMISO_ROL);
  });

  it('no evalúa @Roles en una ruta pública', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorPublicoConRoles,
      handler: ControladorPublicoConRoles.prototype.ruta,
    });

    expect(guard.canActivate(contexto)).toBe(true);
  });
});
