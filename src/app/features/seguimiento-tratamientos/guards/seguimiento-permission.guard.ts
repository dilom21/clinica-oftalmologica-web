import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, filter, map, of, take } from 'rxjs';
import { MenuService } from '../../../core/services/menu.service';
import { tienePermisoSeguimiento } from '../models/seguimiento-permisos';

export const seguimientoPermissionGuard: CanActivateFn = (route) => {
  const menu = inject(MenuService);
  const router = inject(Router);
  const permission = route.data['seguimientoPermission'] as string | undefined;
  const action = route.data['seguimientoAction'] as 'LECTURA' | 'ESCRITURA' | undefined;
  if (!permission || !action) return router.createUrlTree(['/']);

  menu.cargar();
  return toObservable(menu.estado).pipe(
    filter((estado) => estado === 'listo' || estado === 'error'),
    take(1),
    map((estado) =>
      estado === 'listo' && tienePermisoSeguimiento(menu.modulos(), permission, action)
        ? true
        : router.createUrlTree(['/']),
    ),
    catchError(() => of(router.createUrlTree(['/']))),
  );
};
