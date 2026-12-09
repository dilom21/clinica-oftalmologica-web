import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, filter, map, of, take } from 'rxjs';
import { MenuService } from '../../../core/services/menu.service';
import { tienePermisoTurnos } from '../models/turnos-permisos';

export const turnosPermissionGuard: CanActivateFn = (route) => {
  const menuService = inject(MenuService);
  const router = inject(Router);
  const permission = route.data['turnosPermission'] as string | undefined;
  const action = route.data['turnosAction'] as 'LECTURA' | 'ESCRITURA' | undefined;

  if (!permission || !action) return router.createUrlTree(['/']);

  menuService.cargar();
  return toObservable(menuService.estado).pipe(
    filter((estado) => estado === 'listo' || estado === 'error'),
    take(1),
    map((estado) =>
      estado === 'listo' && tienePermisoTurnos(menuService.modulos(), permission, action)
        ? true
        : router.createUrlTree(['/']),
    ),
    catchError(() => of(router.createUrlTree(['/']))),
  );
};
