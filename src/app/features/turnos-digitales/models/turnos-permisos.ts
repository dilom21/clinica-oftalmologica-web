import { MenuModulo } from '../../../core/models/menu.models';
import { MODULO_TURNOS } from './turnos-digitales.models';

function normalizar(valor: string): string {
  return (valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function tienePermisoTurnos(
  modulos: ReadonlyArray<MenuModulo> | null | undefined,
  nombrePermiso: string,
  accionRequerida: 'LECTURA' | 'ESCRITURA',
): boolean {
  const modulo = modulos?.find((item) => item.nombre === MODULO_TURNOS);
  return tienePermisoEnMenu(modulo ? [modulo] : [], nombrePermiso, accionRequerida);
}

export function tienePermisoEnMenu(
  modulos: ReadonlyArray<MenuModulo> | null | undefined,
  nombrePermiso: string,
  accionRequerida: 'LECTURA' | 'ESCRITURA',
): boolean {
  const permiso = modulos?.flatMap((item) => item.funciones ?? []).find(
    (item) => normalizar(item.nombre) === normalizar(nombrePermiso),
  );
  const accion = normalizar(permiso?.accion_nombre ?? '').toUpperCase();
  return accion === accionRequerida || accion === 'AMBAS';
}
