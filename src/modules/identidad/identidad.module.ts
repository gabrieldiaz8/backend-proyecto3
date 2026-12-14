import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrearCuentaFactory } from './application/crear-cuenta.factory';
import { CrearCuentaUseCase } from './application/use-cases/crear-cuenta.use-case';
import { CrearCuentaValidator } from './application/crear-cuenta.validator';
import { AlumnosQueryService } from './application/services/alumnos-query.service';
import { LoginUseCase } from './application/use-cases/login.use-case';
import { PertenenciaService } from './application/services/pertenencia.service';
import { AlumnoRepository } from './domain/alumno.repository';
import { CuentaRepository } from './domain/cuenta.repository';
import { LoginRepository } from './domain/login.repository';
import { Alumno } from './infrastructure/entities/alumno.entity';
import { Cuenta } from './infrastructure/entities/cuenta.entity';
import { Entrenador } from './infrastructure/entities/entrenador.entity';
import { TypeOrmAlumnoRepository } from './infrastructure/repositories/typeorm-alumno.repository';
import { TypeOrmCuentaRepository } from './infrastructure/repositories/typeorm-cuenta.repository';
import { TypeOrmLoginRepository } from './infrastructure/repositories/typeorm-login.repository';
import { HashService } from './infrastructure/security/hash.service';
import {
  leerOpcionesJwt,
  TokenService,
} from './infrastructure/security/token.service';
import { AlumnosController } from './presentation/controllers/alumnos.controller';
import { AuthController } from './presentation/controllers/auth.controller';
import { CuentasController } from './presentation/controllers/cuentas.controller';
import { RolesGuard } from './presentation/guards/roles.guard';
import { TokenGuard } from './presentation/guards/token.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([Entrenador, Alumno, Cuenta]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        leerOpcionesJwt((clave) => configService.get<string>(clave)),
    }),
  ],
  controllers: [AuthController, CuentasController, AlumnosController],
  providers: [
    HashService,
    TokenService,
    { provide: LoginRepository, useClass: TypeOrmLoginRepository },
    { provide: AlumnoRepository, useClass: TypeOrmAlumnoRepository },
    { provide: CuentaRepository, useClass: TypeOrmCuentaRepository },
    LoginUseCase,
    CrearCuentaValidator,
    CrearCuentaFactory,
    CrearCuentaUseCase,
    AlumnosQueryService,
    PertenenciaService,
    // El orden importa: TokenGuard carga el usuario antes de que RolesGuard lo lea.
    {
      provide: APP_GUARD,
      useClass: TokenGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
  exports: [HashService, TokenService, PertenenciaService],
})
export class IdentidadModule {}
