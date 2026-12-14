import { SetMetadata } from '@nestjs/common';
import { RolCuenta } from '../../domain/cuenta';

export const CLAVE_METADATA_ROLES = 'roles';

export const Roles = (...roles: RolCuenta[]) =>
  SetMetadata(CLAVE_METADATA_ROLES, roles);
