# Sprint 5: interfaz administrativa de lista de espera

Validación local: 8 de diciembre de 2026 (America/La_Paz).

## Uso y contratos

Ruta `/lista-espera`, carga diferida, componentes standalone y sidebar existente.
Se implementaron una página, tarjetas de indicadores y un diálogo de detalle o
confirmación. Los filtros y las tres tablas permanecen en la página para evitar
componentes que solo trasladarían unas pocas propiedades.

Fuente de verdad: `schemas/lista_espera.py`, router y servicios de API,
`docs/LISTA_ESPERA_BACKEND.md` y `docs/lista_espera_contratos.json` del backend.
Los contratos administrativos no incluyen nombres de pacientes ni vacantes
completas: se presentan códigos de paciente y trazabilidad autorizada. No hay
búsqueda global de pacientes ni enlace a una cita con parámetros no soportados.

Prefijo `/agenda-citas/lista-espera`:

| Método y recurso                   | Uso                                                 |
| ---------------------------------- | --------------------------------------------------- |
| GET `/solicitudes`                 | Tabla, estado, médico y fecha preferida             |
| GET `/ofertas`                     | Tabla, estado, médico, fecha ofrecida y contador    |
| GET `/reasignaciones`              | Ofertas aceptadas, médico y rango de fechas de cita |
| GET `/indicadores`                 | Médico y período; no admite estado ni paginación    |
| PATCH `/solicitudes/{id}/cancelar` | Cancelación confirmada, cuerpo nulo                 |

El catálogo reutiliza `AgendaService.listarOftalmologos()`. Si la sesión no puede
consultarlo, se muestran los identificadores y un filtro por identificador.
No se amplían permisos para obtener nombres. HttpClient reutiliza la URL de
entorno y el interceptor JWT existente.

Paginación del servidor: `items`, `total`, `page`, `page_size`, `total_pages`,
`servidor_ahora`; tamaños 10, 20, 50 o 100. Aplicar filtros o cambiar tamaño
vuelve a página 1. Una página que deja de existir se ajusta con otra consulta.
No se filtra localmente una sola página como si fuera una búsqueda global.

Se muestran seis métricas reales: solicitudes activas, ofertas pendientes,
citas recuperadas (`ofertas_aceptadas`), rechazadas, expiradas y vacantes
liberadas sin asignación. No se calcula una tasa. La fecha puntual de la tabla
se convierte en un rango de un día para indicadores; el estado solo afecta
la tabla. La interfaz lo indica expresamente.

## Seguridad y actualización

`authGuard` y `listaEsperaGuard` protegen también la URL directa. El guard
espera la resolución del menú y exige tenant válido, módulo `Agenda y Citas`,
función `Gestionar lista de espera` y acción LECTURA o AMBAS. Permisos ausentes,
ambiguos, error o espera agotada deniegan el acceso. La cancelación necesita
además ESCRITURA, por lo que un usuario que entra con LECTURA no puede ejecutarla.
ESCRITURA sola no habilita una página que exige lectura. FastAPI vuelve a
validar JWT y RBAC para cada operación.

Se cancela HTTP pendiente y se vacían tablas, indicadores, catálogo y diálogos
cuando cambia la revisión de sesión o se pierden permisos. Cada respuesta se
verifica contra la sesión y generación vigentes. No se guardan datos de esta
pantalla en almacenamiento del navegador. HTTP 401 limpia sesión y lleva al
login; 403 borra información y detiene nuevas consultas hasta verificar permisos.
Los mensajes de error son seguros y contemplan conexión, 404, 409, 422 y 503
(tenant no disponible o sin migración habilitada). Existen carga, reintento,
vacío y confirmación exitosa.

Actualización manual y cada 30 segundos mientras la página está visible.
Una consulta automática no se superpone a otra ni a una escritura. Cambiar
filtros cancela la consulta anterior. Al destruir la página se retiran el
temporizador, listener y suscripciones.

El contador parte de `servidor_ahora`, compensa media latencia con tope de cinco
segundos y avanza con `performance.now()`, sin depender del reloj civil del
navegador. Nunca muestra tiempo negativo. Al llegar a cero pide actualización
una vez por oferta y fecha de expiración; no cambia el estado persistido.

La cancelación identifica solicitud y paciente, requiere confirmación, bloquea
doble envío y refresca tabla e indicadores. Las otras pestañas consultan de nuevo
al abrirse. Un 409 cierra la confirmación, explica el cambio y refresca. Ante
conexión interrumpida se pide comprobar el estado, sin repetir PATCH a ciegas.
FIFO, cancelación de oferta y reasignación permanecen exclusivamente en backend.
No existen botones administrativos para aceptar o rechazar ofertas.

## Cambios y coordinación

Archivos compartidos modificados, exclusivamente:

- `src/app/app.routes.ts`: ruta diferida y guard.
- `src/app/core/services/navegacion.service.ts`: mapeo y visibilidad por lectura.

No se modificaron MenuService, AuthService, interceptor ni sidebar. El sidebar
se reutiliza con su drawer móvil y empresa dentro del drawer para evitar una
etiqueta flotante sobre la tabla. Se usan variables de tema, tablas con scroll
horizontal, foco visible y diálogo nativo con Escape y devolución de foco.

Archivos nuevos: guard, directorio
`src/app/features/agenda-citas/lista-espera/` (modelos, dos servicios, página,
dos componentes, tres suites spec y fixtures), esta documentación, seis PNG en
`docs/evidencias/`, dos archivos E2E y `playwright.lista-espera.config.ts`.
No se cambiaron dependencias ni funcionalidades de Salet. Coordinar con Salet
solamente la integración de las dos adiciones compartidas de navegación.

## Ejecución y resultados

Usar las herramientas ya instaladas. PowerShell puede bloquear `npm.ps1`;
`npm.cmd` o el CLI con Node evitan ese problema.

```powershell
npm.cmd start
npm.cmd run build
$env:NODE_OPTIONS='--no-experimental-webstorage'
node node_modules/@angular/cli/bin/ng.js test --watch=false
node node_modules/@angular/cli/bin/ng.js test --watch=false --include='src/app/features/agenda-citas/lista-espera/**/*.spec.ts'
```

En Node 26 la opción debe propagarse mediante NODE_OPTIONS a los workers.
La ejecución inicial sin ella falló por la colisión de Web Storage de Node y
jsdom; no se modificaron ni eliminaron pruebas para resolverla.

| Comprobación final                                     | Aprobadas | Fallidas | Omitidas |
| ------------------------------------------------------ | --------: | -------: | -------: |
| Angular completo, 92 archivos                          |       907 |        0 |        0 |
| Nuevas de lista de espera, incluidas en las anteriores |        46 |        0 |        0 |
| Playwright + FastAPI + PostgreSQL temporal             |         4 |        0 |        0 |
| Backend: comprobación previa al commit en esta fase    |       103 |        0 |        0 |

Build production correcto, TypeScript estricto y plantillas compiladas, sin
advertencias de presupuesto. Se repitió al terminar los cambios visuales con:

```powershell
node node_modules/@angular/cli/bin/ng.js build --configuration production --output-path .angular/cache/sprint5-production
```

El cambio de salida evita un archivo antiguo de dist con permisos distintos;
también se completó previamente el build de producción en dist.

Las pruebas nuevas cubren contratos HTTP, errores, seis métricas, tablas,
filtros, paginación, pestañas, detalle, cancelación y doble envío, 409, 401/403,
respuestas canceladas, cambio de clínica, contador y liberación de temporizador.
La suite general incluye las regresiones existentes de citas, formularios,
horarios, rutas, navegación, sidebar, menú, autenticación e interceptor.

## Integración real reproducible

Se utilizó Edge headless con Angular local, FastAPI real y PostgreSQL en
127.0.0.1:55439, base desechable `si2_sprint5_test`. El adaptador
`e2e/lista_espera_backend.py` bloquea conexiones externas, no carga `.env`,
ejecuta los SQL reales de las pruebas del backend y siembra datos sintéticos
usando sus servicios. Sustituye únicamente la resolución SaaS de conexiones;
JWT firmado, RBAC, consultas, escritura, transacciones y reasignación son reales.
No prueba el login ni el aprovisionamiento SaaS de producción. La identidad
sintética de la clínica se carga en sessionStorage por la prueba.

**El adaptador recrea el esquema de esa base temporal.** Requiere disponer del
cluster aislado de la fase anterior, usuario local `sprint5_test`, puerto 55439,
base `si2_sprint5_test` y dependencias Python del backend ya instaladas. No es
un servidor para desplegar. No usar otra base ni producción.

Con PostgreSQL temporal iniciado, ejecutar en terminales separadas desde web:

```powershell
& '..\clinica-oftalmologica-api\venv\Scripts\python.exe' -B e2e/lista_espera_backend.py
node node_modules/@angular/cli/bin/ng.js serve --host 127.0.0.1 --port 4200
node node_modules/@playwright/test/cli.js test --config playwright.lista-espera.config.ts
```

Reiniciar el adaptador antes de repetir la suite: la última prueba modifica los
datos temporales. El navegador bloquea orígenes externos. Los cuatro casos
validan lectura/filtros/contador/trazabilidad/diseño móvil, LECTURA sin escritura
(incluido PATCH denegado por API), acceso directo sin permiso y cancelación
con actualización de indicadores y nueva oferta pendiente al siguiente paciente.
No se simularon respuestas HTTP de lista de espera.

Capturas reales inspeccionadas: [solicitudes](evidencias/lista-espera-solicitudes.png),
[ofertas](evidencias/lista-espera-ofertas.png),
[detalle](evidencias/lista-espera-detalle.png),
[confirmación](evidencias/lista-espera-confirmacion.png),
[vista pequeña](evidencias/lista-espera-movil.png) y
[tabla en vista pequeña](evidencias/lista-espera-movil-tabla.png).
Los datos pertenecen exclusivamente a la base temporal.

## Estado y límites

Backend protegido en commit `261dd06985e0f77e273e52ea836c6452bf771d05`,
mensaje `feat(sprint5): implementar backend de lista de espera automatica`.
Se verificaron SQL históricos sin cambios lógicos y hashes del manifiesto.
El hash SHA-256 del nuevo SQL normalizado es
`8f5a521b1544a9ddccf2990228ec2753ecc2c38d9b282a2b101f02b409531376`.

Pendiente fuera de esta fase: validar en un entorno integrado del equipo tras
aprobar migración y despliegue; login y resolución SaaS reales; expiración por
worker y recepción de notificaciones extremo a extremo. El contador y sus
límites sí están cubiertos por pruebas de componente, y el backend ya tenía
pruebas PostgreSQL de expiración/concurrencia de la fase anterior.

Supabase, producción, main, dev-salet, stashes y respaldos se preservaron. No
se realizaron pushes ni pulls, despliegues o instalaciones. Flutter no se tocó.
Los contratos y la interfaz administrativa quedan preparados para continuar
con Flutter; publicar y migrar los entornos compartidos sigue siendo otra fase.
