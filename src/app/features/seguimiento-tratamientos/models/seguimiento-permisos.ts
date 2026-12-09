import { MenuModulo } from '../../../core/models/menu.models';

export const MODULO_SEGUIMIENTO = 'Seguimiento de Tratamientos';
export const PERMISOS_SEGUIMIENTO = {
  consultar: 'Consultar adherencia de pacientes',
  configurar: 'Configurar seguimiento de tratamientos',
  horarios: 'Modificar horarios de seguimiento',
  estado: 'Suspender o finalizar seguimiento',
} as const;

function normalizar(valor: string): string {
  return (valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

export function tienePermisoSeguimiento(
  modulos: ReadonlyArray<MenuModulo> | null | undefined,
  permiso: string,
  accion: 'LECTURA' | 'ESCRITURA',
): boolean {
  const modulo = modulos?.find((item) => item.nombre === MODULO_SEGUIMIENTO);
  const funcion = modulo?.funciones?.find((item) => normalizar(item.nombre) === normalizar(permiso));
  const accionMenu = (funcion?.accion_nombre ?? '').trim().toUpperCase();
  return accionMenu === accion || accionMenu === 'AMBAS';
}
