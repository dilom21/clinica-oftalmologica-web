import { MenuModulo } from '../../../core/models/menu.models';
import { PERMISOS_SEGUIMIENTO, tienePermisoSeguimiento } from './seguimiento-permisos';

describe('Permisos de seguimiento de tratamientos', () => {
  const modulo: MenuModulo = {
    id: 71,
    nombre: 'Seguimiento de Tratamientos',
    funciones: [
      { id: 1, nombre: PERMISOS_SEGUIMIENTO.consultar, accion_id: 1, accion_nombre: 'LECTURA' },
      { id: 2, nombre: PERMISOS_SEGUIMIENTO.configurar, accion_id: 2, accion_nombre: 'ESCRITURA' },
    ],
  };

  it('exige módulo y nombre de función del RBAC real', () => {
    expect(tienePermisoSeguimiento([modulo], PERMISOS_SEGUIMIENTO.consultar, 'LECTURA')).toBe(true);
    expect(tienePermisoSeguimiento([modulo], PERMISOS_SEGUIMIENTO.configurar, 'ESCRITURA')).toBe(true);
    expect(tienePermisoSeguimiento([modulo], 'Ver todos los tratamientos', 'LECTURA')).toBe(false);
    expect(tienePermisoSeguimiento([{ ...modulo, nombre: 'Otro módulo' }], PERMISOS_SEGUIMIENTO.consultar, 'LECTURA')).toBe(false);
  });

  it('no convierte lectura en escritura y acepta AMBAS cuando así lo devuelve el backend', () => {
    expect(tienePermisoSeguimiento([modulo], PERMISOS_SEGUIMIENTO.consultar, 'ESCRITURA')).toBe(false);
    const ambas = { ...modulo, funciones: [{ ...modulo.funciones[0], accion_nombre: 'AMBAS' }] };
    expect(tienePermisoSeguimiento([ambas], PERMISOS_SEGUIMIENTO.consultar, 'ESCRITURA')).toBe(true);
  });
});
