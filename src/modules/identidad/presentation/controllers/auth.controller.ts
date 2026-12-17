import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  LoginSalida,
  LoginUseCase,
} from '../../application/use-cases/login.use-case';
import { LoginDto } from '../../application/dto/login.dto';
import { Public } from '../decorators/public.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly loginUseCase: LoginUseCase) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto): Promise<LoginSalida> {
    return this.loginUseCase.ejecutar(dto);
  }
}
