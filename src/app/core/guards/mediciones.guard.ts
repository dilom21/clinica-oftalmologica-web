import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { filter, take, timeout, map, catchError, of } from 'rxjs';
import { MedicionesAcceso } from '../../features/gestion-historial-clinico/mediciones/services/mediciones-acceso.service';
export const medicionesGuard: CanActivateFn = () => {
  const a = inject(MedicionesAcceso),
    r = inject(Router);
  a.auth.sincronizarSesion();
  if (!a.auth.tenantCode()) return r.createUrlTree(['/login']);
  const revision = a.auth.revisionSesion();
  a.menu.cargar();
  return toObservable(a.menu.estado).pipe(
    filter((e) => e === 'listo' || e === 'error'),
    take(1),
    timeout(15000),
    map(() =>
      a.auth.esSesionActual(revision) && (a.lectura() || a.evolucion())
        ? true
        : r.createUrlTree(['/inicio']),
    ),
    catchError(() => of(r.createUrlTree(['/inicio']))),
  );
};
