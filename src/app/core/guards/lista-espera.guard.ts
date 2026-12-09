import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, filter, map, of, take, timeout } from 'rxjs';
import { MenuService } from '../services/menu.service';
import { AuthService } from '../../features/autenticacion-seguridad/Auth/services/auth.service';
import { ListaEsperaAcceso } from '../../features/agenda-citas/lista-espera/services/lista-espera-acceso.service';

export const listaEsperaGuard: CanActivateFn = () => {
  const auth = inject(AuthService),
    menu = inject(MenuService),
    acceso = inject(ListaEsperaAcceso),
    router = inject(Router);
  auth.sincronizarSesion();
  if (!auth.tenantCode()) return router.createUrlTree(['/login']);
  const revision = auth.revisionSesion();
  menu.cargar();
  return toObservable(menu.estado).pipe(
    filter((estado) => estado === 'listo' || estado === 'error'),
    take(1),
    timeout(15000),
    map(() =>
      auth.esSesionActual(revision) && acceso.lectura()
        ? true
        : router.createUrlTree(['/inicio'], { queryParams: { acceso: 'lista-espera-denegado' } }),
    ),
    catchError(() =>
      of(
        router.createUrlTree(['/inicio'], {
          queryParams: { acceso: 'lista-espera-no-disponible' },
        }),
      ),
    ),
  );
};
