# Mediciones oftalmológicas en Angular

La interfaz profesional integra registro, historial y evolución desde CU13.
El backend quedó protegido en `bbe2b7eda5936a26b359120e7903e71c3684d267`.
Las fuentes de contrato son schemas/mediciones.py y los ejemplos JSON de la API.

## Acceso y arquitectura

El enlace Mediciones oftalmológicas de la tarjeta de consulta conserva paciente
y consulta. Las funciones del menú llevan al historial clínico para seleccionar
el contexto asistencial. Las rutas dedicadas usan authGuard y medicionesGuard.

| Ruta | Vista |
| --- | --- |
| /mediciones/:paciente/consultas/:consulta | Contexto de consulta, registros y formulario |
| /mediciones/:paciente | Historial paginado del paciente |
| /mediciones/:paciente/evolucion | Evolución y contextos separados |

La carpeta src/app/features/gestion-historial-clinico/mediciones contiene modelos,
servicio HTTP, acceso por menú, formulario, gráfica, página y pruebas.
Se modificaron app.routes.ts, NavegacionService, la tarjeta de consulta y su
enlace desde CU13. .gitignore excluye el entorno local .angular.
Los scripts de integración se ejecutan exclusivamente en localhost.
Flutter permanece en su commit anterior.

La página carga el contexto existente y valida las mediciones mediante la API.
La propiedad de la consulta procede del indicador es_consulta_propia que la API
calcula para el usuario autenticado. Se combina con el permiso de escritura
de mediciones. La pantalla no consulta agenda. El backend vuelve a comprobar
perfil, permisos y ámbito asistencial en cada operación.

## Contratos y comportamiento

MedicionesService consume las siete operaciones profesionales bajo
/historial-clinico. El interceptor existente añade JWT. Los GET envían filtros
y paginación al servidor. Los decimales se conservan como cadenas y únicamente
la gráfica convierte sus coordenadas a números.

El formulario admite Snellen y resultados cualitativos, PIO positiva y
refracción parcial por OD/OI. Cero y ausencia se distinguen. Método,
condición, unidad y originales respetan el contrato. La refracción exige eje
1–180 cuando el cilindro es distinto de cero y conserva la convención.
Las notas privadas y publicables se capturan por medición.

Cada medición se añade a un resumen OD/OI antes de confirmar el lote.
El POST crea un UUID como Idempotency-Key y conserva una copia del payload.
Ante timeout, red o respuesta 5xx se bloquea la edición y se ofrece reintentar
la misma clave y contenido. Una respuesta confirmada permite continuar.
Las correcciones usan el mismo mecanismo y revision_esperada.

El diálogo de corrección muestra versión y valor original, exige motivo y
avisa que la nueva versión será privada. El historial de versiones recupera
las versiones del backend, incluyendo estado y responsable por ID.
La autorización y revocación requieren confirmación y motivo, y recargan
las mediciones después de la respuesta. Las notas profesionales se muestran
únicamente en el contexto profesional.

La evolución separa paneles por cada contexto devuelto por FastAPI.
Usa fechas reales para el eje temporal, unidades, leyenda OD/OI, marcadores
seleccionables con teclado y tabla equivalente. Los valores último/anterior
son los del servidor. El eje se presenta mediante registros no graficables.
Los registros cualitativos y componentes ausentes conservan su motivo.
Una respuesta truncada pide reducir el rango de fechas.

La página cancela suscripciones y limpia contexto, diálogos, formularios,
registros y gráficas al cambiar sesión o clínica. Los datos clínicos viven
en memoria. Los guards usan las funciones reales del menú y la API
conserva la autoridad sobre los accesos.

## Verificación

La corrida general final aprobó 921 pruebas, incluidas 14 nuevas.
La primera corrida con Node 26 falló por Web Storage experimental.
La opción documentada previamente por el proyecto resuelve el entorno
de los workers. Las nuevas pruebas verifican los siete endpoints, precisión,
refracción parcial, cualitativos, coordenadas temporales, doble envío,
reintento con la misma clave, limpieza de sesión y consulta ajena.

```powershell
$env:NODE_OPTIONS='--no-experimental-webstorage'
npm.cmd test -- --watch=false
npm.cmd run build -- --output-path=.angular/mediciones-final-dist
```

El build de producción pasó con salida local alternativa. Windows bloqueó
la eliminación de un archivo preexistente de dist en el primer intento.

Para la integración, iniciar un clúster PostgreSQL desechable con usuario
sprint5_test, host 127.0.0.1, puerto 55439 y base si2_sprint5_test.
El adaptador crea dos bases sintéticas propias y aplica v11 con el fixture
del backend. La resolución tenant se adapta para las pruebas. Se usan JWT
firmados sintéticos. El catálogo público de empresas es la única respuesta
simulada por Playwright. Mediciones, contexto clínico y permisos usan HTTP real.

```powershell
& '..\clinica-oftalmologica-api\venv\Scripts\python.exe' -B scripts/mediciones_backend_local.py
node node_modules/@angular/cli/bin/ng.js serve --host 127.0.0.1 --port 4200
node scripts/mediciones_integracion.cjs
```

El ensayo visual requiere bases recién preparadas. Repetirlo sobre los mismos
datos produce conflictos de unicidad esperados. Las ejecuciones de esta fase
limpiaron únicamente las tablas sintéticas creadas para el ensayo.

El recorrido real pasó registro privado, corrección con dos versiones,
publicación, consulta HTTP del paciente sin notas privadas, revocación,
historial de versiones, evolución en dos consultas y OD/OI. Administrador
y recepción recibieron 403. El paciente de la otra base recibió lista vacía.
La captura responsive espera que concluya la transición del menú lateral.
Los datos persistidos se guardaron en evidencias/mediciones/postgresql.json.

## Evidencias y límites

Las capturas reales están en [evidencias/mediciones](evidencias/mediciones).
Incluyen formulario, registro, autorización, versiones, evolución y responsive.
La captura OD-OI-dos-consultas.png comprueba los tres puntos de dos fechas.

El recorrido visual cubre PIO. Agudeza, cualitativos y refracción cuentan con
pruebas de componentes y contratos, además de la verificación previa del backend.
No se presenta la ejecución como validación del login SaaS desplegado.
Quedan para staging la resolución SaaS y los roles reales de cada clínica.

Deben coordinarse con Salet los enlaces de CU13, rutas y nombres del menú.
La numeración de la migración v11 continúa provisional hasta integrar el equipo.

## Cierre integral

Se retiró la dependencia accidental de AgendaService. El médico sintético
conservó sus permisos clínicos y perdió el permiso de agenda durante el ensayo.
Pudo registrar, corregir y autorizar desde la UI. Una prueba comprueba la
consulta propia y otra mantiene la denegación de escrituras sobre consulta ajena.
La regresión focalizada de mediciones, CU13 y lista de espera aprobó 95 pruebas.
El build de producción pasó. Las evidencias coordinadas con Flutter se
conservan en el repositorio móvil, docs/evidencias/mediciones-integral.
