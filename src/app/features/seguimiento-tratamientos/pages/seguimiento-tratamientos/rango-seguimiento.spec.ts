import { rangoSeguimientoValido } from './seguimiento-tratamientos';

describe('rangoSeguimientoValido', () => {
  it('acepta el máximo de 90 días calendario inclusivos', () => {
    expect(rangoSeguimientoValido('2026-12-01', '2027-02-28')).toBe(true);
  });

  it('rechaza rangos de más de 90 días calendario', () => {
    expect(rangoSeguimientoValido('2026-12-01', '2027-03-01')).toBe(false);
  });

  it('rechaza fechas inválidas, formato incorrecto o final anterior', () => {
    expect(rangoSeguimientoValido('2026-02-29', '2026-03-01')).toBe(false);
    expect(rangoSeguimientoValido('01-12-2026', '2026-12-02')).toBe(false);
    expect(rangoSeguimientoValido('2026-12-02', '2026-12-01')).toBe(false);
  });

  it('cuenta correctamente rangos que cruzan el cambio de año', () => {
    expect(rangoSeguimientoValido('2026-12-31', '2027-01-01')).toBe(true);
  });
});
