export class RegistroYaCreadoError extends Error {
  constructor(cause: unknown) {
    super(
      'Ya existe un registro para el alumno, día de entrenamiento y fecha.',
      {
        cause,
      },
    );
    this.name = 'RegistroYaCreadoError';
  }
}
