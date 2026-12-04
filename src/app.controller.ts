import { Controller, Get } from '@nestjs/common';
import { Public } from './modules/identidad/presentation/decorators/public.decorator';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // Temporal: starter de Nest; deja de ser público cuando esta ruta tenga auth.
  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
