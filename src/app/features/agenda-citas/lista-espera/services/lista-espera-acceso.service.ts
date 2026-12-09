import { computed, inject, Injectable } from '@angular/core';
import { MenuModulo } from '../../../../core/models/menu.models';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../autenticacion-seguridad/Auth/services/auth.service';

export const FUNCION_LISTA_ESPERA = 'Gestionar lista de espera';
export function accionListaEspera(modulos: readonly MenuModulo[]): string | null {
  const coincidencias = modulos.flatMap((m) =>
    m.funciones.filter((f) => f.nombre === FUNCION_LISTA_ESPERA).map((f) => ({ m, f })),
  );
  if (coincidencias.length !== 1 || coincidencias[0].m.nombre !== 'Agenda y Citas') return null;
  return coincidencias[0].f.accion_nombre.trim().toUpperCase();
}
@Injectable({ providedIn: 'root' })
export class ListaEsperaAcceso {
  private readonly menu = inject(MenuService);
  private readonly auth = inject(AuthService);
  readonly lectura = computed(() => {
    this.auth.revisionSesion();
    return (
      !!this.auth.tenantCode() &&
      this.menu.estado() === 'listo' &&
      ['LECTURA', 'AMBAS'].includes(accionListaEspera(this.menu.modulos()) ?? '')
    );
  });
  readonly escritura = computed(
    () =>
      this.lectura() &&
      ['ESCRITURA', 'AMBAS'].includes(accionListaEspera(this.menu.modulos()) ?? ''),
  );
}
