import { computed, inject, Injectable } from '@angular/core';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../autenticacion-seguridad/Auth/services/auth.service';
@Injectable({ providedIn: 'root' })
export class MedicionesAcceso {
  readonly auth = inject(AuthService);
  readonly menu = inject(MenuService);
  private permite(nombre: string, accion: string) {
    this.auth.revisionSesion();
    const funciones = this.menu
      .modulos()
      .flatMap((m) => m.funciones.filter((f) => f.nombre === nombre));
    return (
      !!this.auth.tenantCode() &&
      this.menu.estado() === 'listo' &&
      funciones.length === 1 &&
      [accion, 'AMBAS'].includes(funciones[0].accion_nombre.toUpperCase())
    );
  }
  readonly lectura = computed(() => this.permite('Gestionar mediciones oftalmológicas', 'LECTURA'));
  readonly escritura = computed(() =>
    this.permite('Gestionar mediciones oftalmológicas', 'ESCRITURA'),
  );
  readonly evolucion = computed(() => this.permite('Consultar evolución oftalmológica', 'LECTURA'));
}
