import { MenuModulo } from '../../../core/models/menu.models';
import { PERMISOS_TURNOS } from './turnos-digitales.models';
import { tienePermisoEnMenu, tienePermisoTurnos } from './turnos-permisos';

describe('permisos de turnos digitales', () => {
  const modulos: MenuModulo[] = [{
    id: 91,
    nombre: 'Turnos Digitales',
    funciones: [
      { id: 1, nombre: 'Consultar fila de atención', accion_id: 1, accion_nombre: 'LECTURA' },
      { id: 2, nombre: 'Iniciar atención de turno', accion_id: 2, accion_nombre: 'ESCRITURA' },
      { id: 3, nombre: 'Consultar pantalla de sala de espera', accion_id: 1, accion_nombre: 'AMBAS' },
    ],
  }];

  it('acepta solo permisos exactos del módulo y acción suficientes', () => {
    expect(tienePermisoTurnos(modulos, PERMISOS_TURNOS.consultarFila, 'LECTURA')).toBe(true);
    expect(tienePermisoTurnos(modulos, PERMISOS_TURNOS.iniciarAtencion, 'ESCRITURA')).toBe(true);
    expect(tienePermisoTurnos(modulos, PERMISOS_TURNOS.consultarPantalla, 'LECTURA')).toBe(true);
    expect(tienePermisoTurnos(modulos, 'Consultar fila de atención extra', 'LECTURA')).toBe(false);
    expect(tienePermisoTurnos(modulos, PERMISOS_TURNOS.iniciarAtencion, 'LECTURA')).toBe(false);
  });

  it('no habilita permisos artificiales cuando el módulo todavía no está instalado', () => {
    expect(tienePermisoTurnos([], PERMISOS_TURNOS.consultarFila, 'LECTURA')).toBe(false);
  });

  it('consulta CU15 en el módulo clínico correspondiente, no en Turnos Digitales', () => {
    const menuClinico: MenuModulo[] = [{
      id: 2, nombre: 'Pacientes e Historial Clínico',
      funciones: [{ id: 7, nombre: 'Registrar consulta clínica', accion_id: 2, accion_nombre: 'ESCRITURA' }],
    }];
    expect(tienePermisoEnMenu(menuClinico, PERMISOS_TURNOS.registrarConsulta, 'ESCRITURA')).toBe(true);
    expect(tienePermisoTurnos(modulos, PERMISOS_TURNOS.registrarConsulta, 'ESCRITURA')).toBe(false);
  });
});
