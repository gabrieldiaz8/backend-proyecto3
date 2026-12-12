import { SetMetadata } from '@nestjs/common';

export const CLAVE_METADATA_PUBLICO = 'esPublico';

export const Public = () => SetMetadata(CLAVE_METADATA_PUBLICO, true);
