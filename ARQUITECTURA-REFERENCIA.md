# Arquitectura de referencia (nota del profesor)

> **Cómo usar este archivo (agentes de código y equipo)**
>
> - Es una **referencia**, no un contrato. Los ejemplos vienen de otro proyecto (boletas de depósito, alertas, clientes, pedidos). No se copian nombres ni funcionalidades: se copian los **patrones**.
> - **Si algo contradice el contrato de la API (`ddd-cu-api-v6.md`) o el documento base (`mvp-v6.md`), gana el contrato.** Ejemplo: `GET /api/ejercicios` devuelve un array, no `{ data, total }`.
> - Aplican las secciones **1** (backend) y **3** (frontend). La sección **2** (sistema de alertas) **no está en el dominio del MVP: no se construye**.
> - Lo ya construido no se refactoriza solo para parecerse a la nota. Los patrones se aplican en lo que se construye de acá en adelante.
> - Las diferencias deliberadas con la nota se registran como decisión (decisión / alternativas / motivo / consecuencias).

---

## 1. Arquitectura Backend en NestJS (Enfoque DDD / Clean Architecture)

La estructura del backend busca desacoplar el dominio de las herramientas de infraestructura (como TypeORM o el framework HTTP), asignando una responsabilidad única a cada capa.

### Mapa de responsabilidades

| Concepto | Responsabilidad esperada |
| --- | --- |
| **Input / DTO + Validator** | Validar estructura, formato y restricciones de entrada. |
| **Use Case (UC)** | Coordinar una operación de negocio: obtener datos, invocar el dominio y gestionar la persistencia. |
| **Entity** | Proteger las invariantes y reglas propias del dominio. |
| **Domain Validator** | Encapsular reglas complejas que no corresponda ubicar directamente en una entidad. |
| **Query Object** | Encapsular criterios de búsqueda y filtros. |
| **QueryHelper** | Reutilizar la construcción de consultas cuando exista una necesidad real. |
| **Factory** | Centralizar la creación de objetos cuando haya decisiones o reglas de construcción que lo justifiquen. |
| **Mapper** | Transformar datos entre DTO, dominio y persistencia cuando corresponda. |
| **Repository** | Abstraer el acceso a la persistencia y evitar acoplar el dominio a TypeORM. |
| **Testing** | Verificar las reglas del dominio, los casos de uso y las consultas relevantes. |

### Implementación por capas (ejemplo: `BoletaDeposito`)

#### A. Controller (capa de entrada)

Orquesta las peticiones HTTP, delega comandos de escritura a los **Use Cases** y consultas de lectura a los **Query Services**.

```typescript
@Controller('boleta-deposito')
export class BoletaDepositoController {
  constructor(
    private readonly crearUseCase: CrearBoletaDepositoUseCase,
    private readonly queryService: BoletaDepositoQueryService,
  ) {}

  @Post()
  @Roles('Root', 'Administrador', 'Empleado')
  create(@Body() dto: CreateBoletaDepositoDto) {
    return this.crearUseCase.execute(dto);
  }

  @Get('search-by')
  @Roles('Root', 'Administrador', 'Empleado')
  @ApiOperation({
    summary: 'Buscar boletas de depósito por fecha, empresa y cuenta bancaria (operadorId)',
  })
  @ApiResponse({ status: 200, type: ListadoConTotalDto })
  findBy(
    @Query() dto: PaginationWithFechasEmpresaDto,
  ): Promise<ListadoConTotalDto<BoletaDepositoResultDto>> {
    const query = BuscarBoletasDepositoQueryFactory.toBuscarQueryDesdeCompleto(dto);
    return this.queryService.findBy(query);
  }

  @Get('cheques-depositables')
  @Roles('Root', 'Administrador', 'Empleado')
  @ApiOperation({
    summary: 'Cheques de terceros en cartera, confirmados, con fecha de pago entre 30 días atrás y la fecha del depósito',
  })
  findChequesDepositables(
    @Query() dto: ChequesDepositablesQueryDto,
  ): Promise<ChequeSelectDto[]> {
    return this.queryService.findChequesDepositables(
      dto.empresaId,
      UsuarioContexto.usuarioIdObligatorio(),
      dto.fecha,
    );
  }
}
```

#### B. Use Case (comando de escritura)

Coordina la validación de negocio, la instanciación mediante fábrica y la persistencia a través de una interfaz de repositorio.

```typescript
@Injectable()
export class CrearBoletaDepositoUseCase {
  constructor(
    @Inject(BOLETA_DEPOSITO_REPOSITORY)
    private readonly repository: IBoletaDepositoRepository,
    private readonly validator: BoletaDepositoValidator,
    private readonly factory: BoletaDepositoFactory,
  ) {}

  async execute(dto: CreateBoletaDepositoDto): Promise<void> {
    const { empresa, puntoVenta, usuario, cuentaBancaria, libroCaja } =
      await this.validator.validarCreacion(dto);

    const boleta = await this.factory.crear({
      dto,
      empresa,
      puntoVenta,
      cuentaBancaria,
      libroCaja,
      usuario,
    });

    await this.repository.save(boleta);
  }
}
```

#### C. Finder y QueryService (consultas / CQRS ligero)

- **Finder:** encapsula la búsqueda de una entidad o lanza `NotFoundException` si no existe.
- **QueryService:** resuelve consultas de lectura, coordina con otros servicios de consulta y mapea entidades a DTOs de respuesta.

```typescript
@Injectable()
export class BoletaDepositoFinder {
  constructor(
    @Inject(BOLETA_DEPOSITO_REPOSITORY)
    private readonly repository: IBoletaDepositoRepository,
  ) {}

  async obtenerConDetallesOrThrow(id: number): Promise<BoletaDeposito> {
    const entity = await this.repository.findOneWithDetails(id);
    if (!entity) {
      throw new NotFoundException(`Boleta de depósito con ID ${id} no encontrada.`);
    }
    return entity;
  }
}

@Injectable()
export class BoletaDepositoQueryService {
  constructor(
    @Inject(BOLETA_DEPOSITO_REPOSITORY)
    private readonly repository: IBoletaDepositoRepository,
    private readonly finder: BoletaDepositoFinder,
    private readonly cuentaBancariaQueryService: CuentaBancariaQueryService,
  ) {}

  /** Cuentas bancarias de la empresa para el combo del documento. */
  findCuentasBancarias(
    empresaId: number,
    denominacion = '',
  ): Promise<ListadoConTotalDto<CuentaBancariaSelectDto>> {
    return this.cuentaBancariaQueryService.findSelectByEmpresa(empresaId, denominacion);
  }

  async findDtoById(id: number) {
    const entity = await this.finder.obtenerConDetallesOrThrow(id);
    return BoletaDepositoMapper.toDto(entity);
  }

  async findBy(query: BuscarBoletaDepositoQuery): Promise<ListadoConTotalDto<BoletaDepositoResultDto>> {
    const result = await this.repository.findBy(query);
    return {
      data: result.data.map((doc) => BoletaDepositoMapper.toResultDto(doc)),
      total: PaginacionUtils.totalItems(result.total),
    };
  }
}
```

#### D. Configuración del módulo (inyección de dependencias y Unit of Work)

Se vinculan los tokens de interfaz (`BOLETA_DEPOSITO_REPOSITORY`) con sus implementaciones concretas (`BoletaDepositoPersistenceAdapter`) y se provee `UnitOfWork` mediante `useFactory`.

```typescript
@Module({
  imports: [
    TypeOrmModule.forFeature([BoletaDeposito, ItemBoletaDeposito]),
    forwardRef(() => ChequeModule),
    CuentaBancariaModule,
    MovimientoBancarioModule,
    TipoMovimientoBancarioModule,
    EmpresaModule,
    PuntoVentaModule,
    UsuarioModule,
    NumeroDocumentoModule,
    forwardRef(() => LibroCajaModule),
  ],
  controllers: [BoletaDepositoController],
  providers: [
    CrearBoletaDepositoUseCase,
    BoletaDepositoQueryService,
    BoletaDepositoFinder,
    BoletaDepositoFactory,
    BoletaDepositoValidator,
    SolicitudNumeracionFactory,
    DocumentoGenericoValidator,
    LibroCajaHelper,
    {
      provide: BOLETA_DEPOSITO_REPOSITORY,
      useClass: BoletaDepositoPersistenceAdapter,
    },
    {
      provide: 'UnitOfWork',
      useFactory: (dataSource: DataSource): IUnitOfWork => {
        return new TypeOrmUnitOfWork(dataSource);
      },
      inject: [DataSource],
    },
  ],
  exports: [TypeOrmModule, BoletaDepositoQueryService, BoletaDepositoFinder],
})
export class BoletaDepositoModule {}
```

---

## 2. Sistema de alertas en NestJS (arquitectura extensible)

> **No aplica al MVP de entrenamiento físico.** Las alertas no están en el documento base: no se construyen. Se conserva la sección solo como referencia del patrón (Strategy, inversión de dependencias, Scatter-Gather).

Este módulo resuelve la recolección de alertas de múltiples dominios sin acoplar el servicio central a la lógica de negocio de cada módulo.

### Fundamentos arquitectónicos

- **Patrón Strategy:** cada módulo implementa su propia estrategia para detectar alertas (`LibroCajaAlertaProvider`, `ChequeAlertaProvider`, `CuentaAlertaProvider`) bajo un mismo contrato.
- **Inversión de dependencias (D de SOLID):** `AlertaService` depende de la abstracción (`AlertaProvider`), no de las implementaciones concretas.
- **Abierto/Cerrado (O de SOLID):** agregar un nuevo tipo de alerta (por ejemplo, Stock) requiere crear un nuevo provider y registrarlo, sin modificar `AlertaService` ni `AlertaController`.
- **Arquitectura de plugins / Ports & Adapters:** `AlertaProvider` actúa como puerto y cada proveedor de negocio como adaptador. (Nota: no es un patrón Pub/Sub).
- **Patrón Scatter-Gather:** se envía la misma solicitud a múltiples proveedores en paralelo (`Promise.all`) y se unifican los resultados (`.flat()`).

### Paso a paso para implementar una nueva alerta

1. **Crear el provider en el módulo de negocio** implementando la interfaz `AlertaProvider`.
2. **Inyectar su repositorio** usando el token correspondiente (por ejemplo, `'ICuentaRepository'` o `'ILibroCajaRepository'`).
3. **Implementar la regla en `obtenerAlertas`:** evaluar los datos (recordando convertir tipos `decimal` de Postgres con `Number(...)`) y retornar `AlertaDto[]` (o `[]` si no hay alertas).
4. **Registrar y exportar** el provider en el módulo de negocio (`providers` y `exports`).
5. **Enchufarlo en `AlertaModule`:** importar el módulo de negocio y agregar el provider en el arreglo `inject` y en los parámetros de `useFactory`, en el mismo orden.

### Código de referencia

#### Interfaz común (`AlertaProvider`)

```typescript
export interface AlertaProvider {
  obtenerAlertas(empresaId: number, ahora: Date): Promise<AlertaDto[]>;
}
```

#### Provider concreto (`LibroCajaAlertaProvider`)

```typescript
@Injectable()
export class LibroCajaAlertaProvider implements AlertaProvider {
  private readonly logger = new Logger(LibroCajaAlertaProvider.name);

  constructor(
    @Inject('ILibroCajaRepository')
    private readonly libroCajaRepo: ILibroCajaRepository,
  ) {}

  async obtenerAlertas(empresaId: number, ahora: Date): Promise<AlertaDto[]> {
    const alertas: AlertaDto[] = [];
    let libroCaja: LibroCaja;

    try {
      // Se atrapa excepción si no hay libro abierto o hay conflicto para no tumbar las demás alertas
      libroCaja = await this.libroCajaRepo.findUnicoAbiertoPorEmpresaYUsuario({ empresaId });
    } catch (error) {
      this.logger.warn(`Sin alerta de libro caja para la empresa ${empresaId}: ${error}`);
      return alertas;
    }

    const dias = libroCaja.getDiasAbierto();
    const severidad = libroCaja.getSeveridad();

    if (dias >= 3) {
      alertas.push({
        tipo: TipoAlerta.LIBRO_CAJA,
        codigo: 'LIBRO_CAJA',
        mensaje: `Libro caja abierto por ${dias} dias.`,
        severidad: severidad,
        fecha: ahora,
        metadata: { dias },
      });
    }

    return alertas;
  }
}
```

#### Servicio orquestador y controller

Dado que las interfaces de TypeScript desaparecen en tiempo de ejecución, NestJS utiliza un token (`ALERTA_PROVIDERS`) y un `useFactory` para agrupar las instancias.

```typescript
@Controller('alertas')
export class AlertaController {
  private readonly logger = new Logger(AlertaController.name);

  constructor(private readonly alertaService: AlertaService) {}

  @Get(':empresaId/:usuarioId')
  async obtenerAlertas(@Param() params: ObtenerAlertasParamsDto): Promise<AlertaDto[]> {
    this.logger.log(`Obteniendo alertas para empresaId=${params.empresaId} y usuarioId=${params.usuarioId}`);
    return this.alertaService.obtenerAlertas(params.usuarioId, {
      empresaId: params.empresaId,
    });
  }
}

@Injectable()
export class AlertaService {
  private readonly logger = new Logger(AlertaService.name);

  constructor(
    @Inject(ALERTA_PROVIDERS)
    private readonly providers: AlertaProvider[],
  ) {}

  async obtenerAlertas(usuarioId: number, query: { empresaId: number }): Promise<AlertaDto[]> {
    const ahora = new Date();
    const results = await Promise.all(
      this.providers.map((p) => p.obtenerAlertas(query.empresaId, ahora)),
    );
    return results.flat();
  }
}
```

#### Registro en `AlertaModule`

```typescript
@Module({
  controllers: [AlertaController],
  imports: [
    LibroCajaModule,
    ChequeModule,
    ClienteModule,
    CuentaModule,
    ProductoModule,
    FacturaVentaModule,
    FacturaCompraModule,
  ],
  providers: [
    AlertaService,
    {
      provide: ALERTA_PROVIDERS,
      useFactory: (
        libro: LibroCajaAlertaProvider,
        cheque: ChequeAlertaProvider,
        cliente: ClienteAlertaProvider,
        cuenta: CuentaAlertaProvider,
        producto: ProductoAlertaProvider,
        facturaVenta: FacturaVentaAlertaProvider,
        facturaCompra: FacturaCompraAlertaProvider,
      ) => {
        return [libro, cheque, cliente, cuenta, producto, facturaVenta, facturaCompra];
      },
      inject: [
        LibroCajaAlertaProvider,
        ChequeAlertaProvider,
        ClienteAlertaProvider,
        CuentaAlertaProvider,
        ProductoAlertaProvider,
        FacturaVentaAlertaProvider,
        FacturaCompraAlertaProvider,
      ],
    },
  ],
  exports: [AlertaService],
})
export class AlertaModule {}
```

---

## 3. Frontend en React: `useContext` y capa de `Services`

El diseño frontend se divide en dos ejes: cómo comparten estado los componentes sin caer en *prop drilling* (`useContext`) y cómo se comunica la aplicación con el backend (`Services`).

### A. Gestión de estado y `useContext`

`useContext` crea un canal directo entre un componente `Provider` y cualquier descendiente en el árbol, evitando pasar props por componentes intermedios que no las utilizan.

#### Flujo de uso en 3 pasos

1. **Crear el canal:** `const SesionContext = createContext<Usuario | null>(null)` (`null` sirve como valor por defecto si no hay Provider arriba).
2. **Proveer el valor:** `<SesionContext.Provider value={usuario}><App /></SesionContext.Provider>`.
3. **Consumir el valor:** `const usuario = useContext(SesionContext)` (React busca hacia arriba el Provider más cercano; si el valor cambia según `Object.is`, re-renderiza a todos los consumidores).

#### Matriz de decisión: ¿dónde va cada estado?

| Tipo de estado | Ejemplo | Herramienta recomendada |
| --- | --- | --- |
| **Local de la pantalla** | Un input, un modal abierto | `useState` |
| **Compartido por una rama** | Tema, sesión, carrito, flujo de alta | `Context` (+ `useReducer`) |
| **Global del cliente** | Mucho estado en muchas pantallas | `Jotai`, `Zustand` |
| **Del servidor** | Clientes, productos, pedidos | `Services` (+ `TanStack Query`) |
| **En la URL** | Filtros, página, ID seleccionado | Parámetros del router |

> **Criterio clave:** como cada cambio en un contexto re-renderiza a todos sus consumidores, es preferible crear **varios contextos pequeños y específicos** (uno para sesión, otro para tema, etc.) en lugar de un único contexto gigante.

---

### B. Capa de Services (comunicación con el backend)

> *"El componente orquesta. El service comunica."*

Un **Service** es un archivo `.ts` con funciones tipadas que encapsula el acceso a datos y traduce los formatos del backend (por ejemplo, `snake_case` a `camelCase`). **No** es un componente JSX, **no** es un hook (no usa `useState` ni `useEffect`) y **no** guarda estado de pantalla.

#### Principios de diseño

- **Separación de responsabilidades:** la pantalla muestra; el service comunica.
- **Una sola razón para cambiar:** el componente cambia si cambia la UI; el service cambia si cambia la API.
- **Encapsulamiento:** el componente llama a `clienteService.listar()` sin saber si por debajo se usa `fetch` o `axios`.
- **Dependencias hacia abajo:** `Componente → Service → httpClient → Red` (nunca al revés).

#### Evolución del diseño: del anti-patrón a la cohesión por dominio

1. **Lo malo (fetch directo en el componente):** repite URLs, headers, tokens, manejo de errores (`!res.ok`) y mapeo de propiedades (`razon_social` → `razonSocial`) en cada pantalla.
2. **Intermedio (un "God Service" `apiService.ts`):** centraliza HTTP y errores, pero mezcla todos los dominios en un solo archivo gigante que todo el equipo modifica constantemente.
3. **Lo bueno (un service por dominio sobre un `httpClient.ts`):**
   - `httpClient.ts` (infraestructura): maneja URL base, inyección de token y errores HTTP.
   - `clienteService.ts`, `productoService.ts`, `pedidoService.ts` (dominio): exponen métodos específicos del negocio.
   - **Segregación por motivo de cambio:** si un service crece demasiado (como `PedidoVentaService`), se divide según *quién pide el cambio y por qué* (por ejemplo, `pedidoVentaApi` para CRUD, `pedidoVentaCalculosApi` para montos/IVA, `pedidoVentaFlujoApi` para cambios de estado, `pedidoVentaItemsApi` para ítems y `pedidoVentaReportesApi` para impresión de PDFs).

---

## 4. Estructura del proyecto práctico (`ejemplomenu.zip`)

El proyecto adjunto demuestra de forma incremental todos los conceptos anteriores en React + Vite:

- **`src/auth/` y `src/config/`:** control de acceso por roles (`roles.js`, `accesos.jsx`) y configuración dinámica del menú (`menu.jsx`, `menuUtils.js`).
- **`src/data/`:** capa de acceso a datos simulada (`api.js`) y catálogos (`productos.js`, `usuarios.js`).
- **`src/components/efecto/`:** uso de `useEffect` para ciclos de vida, relojes, carga de datos y tablas dependientes.
- **`src/components/formulario/`:** componentes controlados reutilizables (`CampoTexto`, `CampoCheck`, `CampoRango`, `GrupoRadios`) y manejo de estado unificado (`FormularioJunto.jsx`).
- **`src/components/contexto/`:** progresión de 5 niveles de `useContext`:
  1. `ContextoBasico.jsx` (valor estático).
  2. `ContextoTema.jsx` (estado dinámico con `useState`).
  3. `ContextoSesion.jsx` (autenticación y permisos por rol).
  4. `ContextoCarrito.jsx` (`useContext` + `useReducer` para lógica de carrito).
  5. `alta/` (`AltaProvider.jsx`, `FormularioAlta.jsx`, `esquema.js`): flujo completo combinando contexto, efectos y validación con Yup.
- **`src/components/jotai/`:** alternativa para estado global atómico (`atomos.js`, `JotaiCarga.jsx`) y formularios con React Hook Form (`FormularioAltaRHF.jsx`).
