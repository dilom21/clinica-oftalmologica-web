import { authGuard } from './core/guards/auth.guard';
import { routes } from './app.routes';
import { GestionProveedores } from './features/gestion-inventario-proveedores/casos-uso/casos-uso/cu25_gestionar_proveedores/gestion-proveedores';
import { RegistrarCompras } from './features/gestion-inventario-proveedores/casos-uso/cu29-registrar-compras-proveedores/registrar-compras';
import { seguimientoPermissionGuard } from './features/seguimiento-tratamientos/guards/seguimiento-permission.guard';

describe('app.routes — CU30', () => {
  it('expone inventario y alertas con authGuard antes del comodín', () => {
    const indice = routes.findIndex((ruta) => ruta.path === 'inventario-alertas');
    expect(indice).toBeGreaterThanOrEqual(0);
    expect(indice).toBeLessThan(routes.findIndex((ruta) => ruta.path === '**'));
    expect(routes[indice].canActivate).toContain(authGuard);
    expect(typeof routes[indice].loadComponent).toBe('function');
  });
});

describe('app.routes — turnos digitales', () => {
  it('protege las pantallas con autenticación y permisos RBAC exactos', () => {
    const gestion = routes.find((route) => route.path === 'turnos');
    const pantalla = routes.find((route) => route.path === 'turnos/pantalla');
    expect(gestion?.canActivate?.length).toBe(2);
    expect(pantalla?.canActivate?.length).toBe(2);
    expect(gestion?.data?.['turnosPermission']).toBe('Consultar fila de atención');
    expect(pantalla?.data?.['turnosPermission']).toBe('Consultar pantalla de sala de espera');
  });
});

describe('app.routes — CU28', () => {
  it('carga la implementación Austin en la única ruta /proveedores protegida', async () => {
    const rutasProveedores = routes.filter((ruta) => ruta.path === 'proveedores');
    const indice = routes.findIndex((ruta) => ruta.path === 'proveedores');
    const indiceComodin = routes.findIndex((ruta) => ruta.path === '**');

    expect(rutasProveedores).toHaveLength(1);
    expect(indice).toBeGreaterThanOrEqual(0);
    expect(indice).toBeLessThan(indiceComodin);
    expect(rutasProveedores[0].canActivate).toContain(authGuard);
    expect(typeof rutasProveedores[0].loadComponent).toBe('function');
    await expect(rutasProveedores[0].loadComponent?.()).resolves.toBe(GestionProveedores);
  });
});

describe('app.routes — CU29', () => {
  it('carga compras una sola vez, protegida y antes del comodín', async () => {
    const rutasCompras = routes.filter((ruta) => ruta.path === 'compras');
    const indice = routes.findIndex((ruta) => ruta.path === 'compras');

    expect(rutasCompras).toHaveLength(1);
    expect(indice).toBeGreaterThanOrEqual(0);
    expect(indice).toBeLessThan(routes.findIndex((ruta) => ruta.path === '**'));
    expect(rutasCompras[0].canActivate).toContain(authGuard);
    await expect(rutasCompras[0].loadComponent?.()).resolves.toBe(RegistrarCompras);
  });
});

describe('J2 navigation', () => {
  it('keeps public clinical login separate from guarded SaaS companies', () => {
    const login = routes.find((route) => route.path === 'login');
    const saas = routes.find((route) => route.path === 'saas');
    const companies = saas?.children?.find((route) => route.path === 'empresas');
    expect(login?.canActivate).toBeUndefined();
    expect(saas?.canActivate).toHaveLength(1);
    expect(companies?.data?.['kind']).toBe('empresas');
    expect(typeof companies?.loadComponent).toBe('function');
  });
});

describe('app.routes — CU15', () => {
  it('expone /registrar-consulta-clinica protegida por authGuard', () => {
    const ruta = routes.find((r) => r.path === 'registrar-consulta-clinica');

    expect(ruta).toBeTruthy();
    expect(ruta?.canActivate).toContain(authGuard);
    expect(typeof ruta?.loadComponent).toBe('function');
  });
});

describe('app.routes — CU16', () => {
  it('expone /registrar-diagnostico protegida por authGuard', () => {
    const ruta = routes.find((r) => r.path === 'registrar-diagnostico');

    expect(ruta).toBeTruthy();
    expect(ruta?.canActivate).toContain(authGuard);
    expect(typeof ruta?.loadComponent).toBe('function');
  });
});

describe('app.routes — CU17', () => {
  it('expone /tratamientos-recetas protegida por authGuard', () => {
    const ruta = routes.find((r) => r.path === 'tratamientos-recetas');

    expect(ruta).toBeTruthy();
    expect(ruta?.canActivate).toContain(authGuard);
    expect(typeof ruta?.loadComponent).toBe('function');
  });
});

describe('app.routes — seguimiento de tratamientos', () => {
  it('protege la pantalla mediante sesión y consulta RBAC', () => {
    const route = routes.find((item) => item.path === 'seguimiento-tratamientos');
    expect(route?.canActivate).toContain(authGuard);
    expect(route?.canActivate).toContain(seguimientoPermissionGuard);
    expect(route?.data?.['seguimientoPermission']).toBe('Consultar adherencia de pacientes');
    expect(route?.data?.['seguimientoAction']).toBe('LECTURA');
    expect(typeof route?.loadComponent).toBe('function');
  });
});

describe('app.routes — CU21', () => {
  it('expone CU21 y CU22 antes del comodín y protegidas por authGuard', () => {
    const indiceComodin = routes.findIndex((route) => route.path === '**');

    for (const path of ['gestion-servicios', 'registrar-servicios-realizados']) {
      const indice = routes.findIndex((route) => route.path === path);
      const ruta = routes[indice];

      expect(indice).toBeGreaterThanOrEqual(0);
      expect(indice).toBeLessThan(indiceComodin);
      expect(ruta.canActivate).toContain(authGuard);
      expect(typeof ruta.loadComponent).toBe('function');
    }
  });
});

describe('app.routes — SaaS backups', () => {
  it('expone /saas/backups, /saas/backup-policies y /saas/restores sin romper rutas previas', () => {
    const saas = routes.find((route) => route.path === 'saas');
    const paths = (saas?.children ?? []).map((route) => route.path);
    expect(paths).toContain('backups');
    expect(paths).toContain('backup-policies');
    expect(paths).toContain('restores');
    for (const path of ['backups', 'backup-policies', 'restores']) {
      const child = saas?.children?.find((route) => route.path === path);
      expect(typeof child?.loadComponent).toBe('function');
      expect(child?.canActivate).toBeUndefined();
    }
    expect(saas?.canActivate).toHaveLength(1);
  });
});

describe('app.routes — CU31', () => {
  it('expone /pagos con registro, historial y confirmaciones antes del comodín', () => {
    const indiceComodin = routes.findIndex((route) => route.path === '**');
    const indicePagos = routes.findIndex((route) => route.path === 'pagos');
    const pagos = routes[indicePagos];

    expect(indicePagos).toBeGreaterThanOrEqual(0);
    expect(indicePagos).toBeLessThan(indiceComodin);
    expect(pagos?.canActivate).toContain(authGuard);

    const hijos = pagos?.children ?? [];
    expect(hijos.map((hijo) => hijo.path)).toEqual([
      '',
      'historial',
      'confirmaciones',
      'estado-cuenta',
      'conciliaciones',
      'planes',
      'planes/nuevo',
      'planes/:id',
    ]);
    expect(hijos.slice(0, 3).map((hijo) => hijo.data?.['vista'])).toEqual([
      'registro',
      'historial',
      'confirmaciones',
    ]);
    for (const hijo of hijos) {
      expect(typeof hijo.loadComponent).toBe('function');
    }
    const conciliaciones = hijos.find((hijo) => hijo.path === 'conciliaciones');
    expect(conciliaciones?.canActivate).toContain(authGuard);
    expect(typeof conciliaciones?.loadComponent).toBe('function');
  });
});

describe('app.routes — CU32/CU33', () => {
  it('expone /pagos/planes, /pagos/planes/nuevo y /pagos/planes/:id antes del comodín', () => {
    const indiceComodin = routes.findIndex((route) => route.path === '**');
    const pagos = routes.find((route) => route.path === 'pagos');
    const paths = (pagos?.children ?? []).map((hijo) => hijo.path);

    expect(paths).toEqual(expect.arrayContaining(['planes', 'planes/nuevo', 'planes/:id']));
    // La ruta literal debe ir antes que la paramétrica para que «nuevo» no se
    // interprete como un identificador de plan.
    expect(paths.indexOf('planes/nuevo')).toBeLessThan(paths.indexOf('planes/:id'));
    expect(routes.findIndex((route) => route.path === 'pagos')).toBeLessThan(indiceComodin);
  });
});
