import { Injectable } from '@angular/core';
import { MenuFuncion, MenuModulo } from '../models/menu.models';

/**
 * Resolución compartida entre el sidebar y el inicio:
 * traduce los nombres de funciones que devuelve el backend (`/seguridad/menu`)
 * a rutas web, y asigna iconografía coherente.
 *
 * Se centraliza aquí para no duplicar el mapeo en cada consumidor.
 */
@Injectable({ providedIn: 'root' })
export class NavegacionService {
  private readonly nombresGestionServicios = new Set([
    'gestionar servicio oftalmologico',
    'gestionar servicio oftalmologicos',
    'gestionar servicios oftalmologico',
    'gestionar servicios oftalmologicos',
  ]);

  private readonly nombresRegistroServicios = new Set([
    'registrar servicio realizado',
    'registrar servicios realizados',
  ]);

  /** Funciones que no deben aparecer en la navegación web. */
  private readonly funcionesOcultasWeb: ReadonlyArray<RegExp> = [
    /perfil\s+propio/i,
    /^gestionar\s+perfil$/i,
    /^registrar llegada de turno$/i,
    /^llamar siguiente turno$/i,
    /^iniciar atención de turno$/i,
    /^cancelar turno digital$/i,
  ];

  private readonly rutasFunciones: ReadonlyMap<string, string> = new Map([
    ['consultar adherencia de pacientes', '/seguimiento-tratamientos'],
    ['gestionar usuarios', '/usuarios'],
    ['gestionar roles y permisos', '/roles'],
    ['gestionar pacientes', '/pacientes'],
    ['gestionar proveedores', '/proveedores'],
    ['registrar compras a proveedor', '/compras'],
    ['consultar historial clínico', '/historial-clinico'],
    ['registrar consulta clínica', '/registrar-consulta-clinica'],
    ['registrar diagnóstico', '/registrar-diagnostico'],
    ['registrar diagnostico', '/registrar-diagnostico'],
    ['programar controles médicos', '/programar-controles-medicos'],
    ['programar controles medicos', '/programar-controles-medicos'],
    ['registrar tratamiento', '/tratamientos-recetas'],
    ['registrar tratamientos', '/tratamientos-recetas'],
    ['registrar indicación', '/tratamientos-recetas'],
    ['registrar indicacion', '/tratamientos-recetas'],
    ['registrar indicaciones', '/tratamientos-recetas'],
    ['registrar receta', '/tratamientos-recetas'],
    ['registrar recetas', '/tratamientos-recetas'],
    ['tratamientos y recetas', '/tratamientos-recetas'],
    ['tratamientos, indicaciones y recetas', '/tratamientos-recetas'],
    ['registrar examen', '/examenes-oftalmologicos'],
    ['registrar exámenes', '/examenes-oftalmologicos'],
    ['registrar examen oftalmológico', '/examenes-oftalmologicos'],
    ['registrar examen oftalmologico', '/examenes-oftalmologicos'],
    ['exámenes oftalmológicos', '/examenes-oftalmologicos'],
    ['examenes oftalmologicos', '/examenes-oftalmologicos'],
    ['registrar resultados de exámenes', '/examenes-oftalmologicos'],
    ['resultados de exámenes', '/examenes-oftalmologicos'],
    ['consultar bitácora', '/bitacora'],
    ['consultar agenda y disponibilidad médica', '/agenda-disponibilidad'],
    ['configurar disponibilidad del oftalmólogo', '/configurar-disponibilidad'],
    ['gestionar citas médicas', '/gestionar-citas'],
    ['consultar historial de citas', '/historial-citas'],
    ['gestionar pagos', '/pagos'],
    ['gestionar planes de pago', '/pagos/planes'],
    ['gestionar plan de pago', '/pagos/planes'],
    ['gestionar cuotas', '/pagos/planes'],
    ['gestionar cuotas de pago', '/pagos/planes'],
    ['confirmar pagos bancarios', '/pagos/confirmaciones'],
    ['generar reportes', '/reportes'],
    ['gestionar productos, categorías y lotes', '/gestion-inventario-proveedores'],
    ['gestionar productos, categorias y lotes', '/gestion-inventario-proveedores'],
    ['gestionar movimientos de inventario', '/gestion-movimientos-inventario'],
  ]);

  private readonly iconosModulo: ReadonlyArray<{
    icono: string;
    claves: ReadonlyArray<string>;
  }> = [
    { icono: 'seguridad', claves: ['seguridad', 'autenticacion', 'autenticación'] },
    { icono: 'pacientes', claves: ['paciente', 'historial'] },
    { icono: 'agenda', claves: ['agenda', 'cita'] },
    { icono: 'inventario', claves: ['inventario', 'proveedor'] },
    { icono: 'pagos', claves: ['pago'] },
    { icono: 'reportes', claves: ['reporte'] },
    { icono: 'servicios', claves: ['servicio oftalmol', 'servicios oftalmol'] },
    { icono: 'agenda', claves: ['turno'] },
    { icono: 'tratamiento', claves: ['seguimiento de tratamientos'] },
  ];

  /** Icono por función; el orden importa (primero las coincidencias específicas). */
  private readonly iconosFuncion: ReadonlyArray<{
    icono: string;
    claves: ReadonlyArray<string>;
  }> = [
    { icono: 'servicios', claves: ['servicio oftalmol', 'servicios oftalmol'] },
    { icono: 'citas', claves: ['historial de citas'] },
    { icono: 'examen', claves: ['examen', 'exámen'] },
    { icono: 'antecedentes', claves: ['antecedente'] },
    { icono: 'diagnostico', claves: ['diagnostico', 'diagnóstico'] },
    { icono: 'agenda', claves: ['control'] },
    { icono: 'tratamiento', claves: ['tratamiento'] },
    { icono: 'receta', claves: ['receta', 'medicamento'] },
    { icono: 'indicacion', claves: ['indicacion', 'indicación'] },
    { icono: 'disponibilidad', claves: ['disponibilidad'] },
    { icono: 'agenda', claves: ['agenda'] },
    { icono: 'citas', claves: ['cita'] },
    { icono: 'historial', claves: ['historial'] },
    { icono: 'pacientes', claves: ['paciente'] },
    { icono: 'consulta', claves: ['consulta'] },
    { icono: 'perfil', claves: ['perfil'] },
    { icono: 'usuarios', claves: ['usuario'] },
    { icono: 'roles', claves: ['rol', 'permiso'] },
    { icono: 'bitacora', claves: ['bitacora', 'bitácora'] },
    { icono: 'ia', claves: ['asistencia', 'inteligencia', ' ia'] },
    { icono: 'pagos', claves: ['pago'] },
    { icono: 'reportes', claves: ['reporte'] },
    { icono: 'inventario', claves: ['inventario', 'proveedor'] },
    { icono: 'ajustes', claves: ['configurar'] },
  ];

  /** Ruta web asociada a una función del backend, o `null` si no aplica. */
  rutaDeFuncion(nombre: string): string | null {
    const clave = (nombre ?? '').toLowerCase().trim();
    const nombreNormalizado = this.normalizarNombre(clave);

    if (nombreNormalizado === 'consultar fila de atencion') return '/turnos';
    if (nombreNormalizado === 'consultar pantalla de sala de espera') return '/turnos/pantalla';

    if (nombre === 'Consultar inventario y alertas') {
      return '/inventario-alertas';
    }

    if (this.nombresGestionServicios.has(this.normalizarNombre(clave))) {
      return '/gestion-servicios';
    }

    if (this.nombresRegistroServicios.has(this.normalizarNombre(clave))) {
      return '/registrar-servicios-realizados';
    }

    if (this.rutasFunciones.has(clave)) {
      return this.rutasFunciones.get(clave)!;
    }

    if (clave.includes('roles') && clave.includes('permisos')) {
      return '/roles';
    }

    if (clave.includes('usuario')) {
      return '/usuarios';
    }

    if (clave.includes('pacientes')) {
      return '/pacientes';
    }

    if (clave.includes('historial') && clave.includes('clínico')) {
      return '/historial-clinico';
    }

    if (clave.includes('historial') && clave.includes('clinico')) {
      return '/historial-clinico';
    }

    if (clave.includes('bitácora') || clave.includes('bitacora')) {
      return '/bitacora';
    }

    if (clave.includes('agenda') && clave.includes('disponibilidad')) {
      return '/agenda-disponibilidad';
    }

    if (clave.includes('disponibilidad') && clave.includes('configurar')) {
      return '/configurar-disponibilidad';
    }

    if (clave.includes('historial') && clave.includes('cita')) {
      return '/historial-citas';
    }

    if (clave.includes('cita') && clave.includes('gestionar')) {
      return '/gestionar-citas';
    }

    if (clave.includes('plan') && clave.includes('pago')) {
      return '/pagos/planes';
    }

    if (clave.includes('cuota')) {
      return '/pagos/planes';
    }

    if (clave.includes('reporte')) {
      return '/reportes';
    }

    if (
      clave.includes('registrar') &&
      (clave.includes('diagnóstico') || clave.includes('diagnostico'))
    ) {
      return '/registrar-diagnostico';
    }

    if (clave.includes('programar') && clave.includes('control')) {
      return '/programar-controles-medicos';
    }

    if (
      clave.includes('tratamiento') ||
      clave.includes('receta') ||
      clave.includes('indicacion') ||
      clave.includes('indicación')
    ) {
      return '/tratamientos-recetas';
    }

    if (clave.includes('examen') || clave.includes('exámen')) {
      return '/examenes-oftalmologicos';
    }

    if (clave.includes('registrar') && clave.includes('consulta')) {
      return '/registrar-consulta-clinica';
    }

    return null;
  }

  private normalizarNombre(valor: string): string {
    return valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  iconoDeModulo(nombre: string): string {
    const clave = this.normalizarNombre(nombre ?? '');
    const coincidencia = this.iconosModulo.find((grupo) =>
      grupo.claves.some((texto) => clave.includes(this.normalizarNombre(texto))),
    );
    return coincidencia?.icono ?? 'modulo';
  }

  iconoDeFuncion(nombre: string): string {
    const clave = this.normalizarNombre(nombre ?? '');
    const coincidencia = this.iconosFuncion.find((grupo) =>
      grupo.claves.some((texto) => clave.includes(this.normalizarNombre(texto))),
    );
    return coincidencia?.icono ?? 'documento';
  }

  /** CU30 exige el módulo, nombre y lectura exactos; conserva las demás reglas web. */
  puedeMostrarFuncion(modulo: MenuModulo, funcion: MenuFuncion): boolean {
    const nombre = this.normalizarNombre(funcion.nombre ?? '');
    const nombreInventario = 'consultar inventario y alertas';
    const esInventario =
      nombre === nombreInventario || nombre.startsWith(`${nombreInventario} `);

    if (esInventario) {
      const accion = (funcion.accion_nombre ?? '').trim().toUpperCase();
      return (
        modulo.nombre === 'Inventario y Proveedores' &&
        funcion.nombre === 'Consultar inventario y alertas' &&
        (accion === 'LECTURA' || accion === 'AMBAS')
      );
    }

    return !this.estaOcultaEnWeb(funcion.nombre);
  }

  /** CU34 is a derived web capability, not a persisted backend function. */
  puedeConsultarEstadoCuenta(modulos: ReadonlyArray<MenuModulo> | null | undefined): boolean {
    if (!Array.isArray(modulos)) return false;
    const funciones = modulos.flatMap((modulo) => Array.isArray(modulo?.funciones) ? modulo.funciones : []);
    const lectura = (nombre: string) => funciones.some((funcion) =>
      this.normalizarNombre(funcion?.nombre ?? '') === nombre &&
      ['LECTURA', 'AMBAS'].includes((funcion?.accion_nombre ?? '').trim().toUpperCase()),
    );
    return lectura('gestionar pagos') && lectura('gestionar planes de pago') && lectura('gestionar cuotas');
  }

  /** Indica si una función debe ocultarse en la navegación web. */
  estaOcultaEnWeb(nombre: string): boolean {
    const valor = (nombre ?? '').trim();
    return this.funcionesOcultasWeb.some((patron) => patron.test(valor));
  }
}
