import {
  IndicadoresEspera,
  OfertaEspera,
  PaginaEspera,
  SolicitudEspera,
} from './models/lista-espera.models';

export const ahora = '2026-12-08T14:00:00Z';
export const solicitud: SolicitudEspera = {
  id: 12,
  paciente_id: 8,
  oftalmologo_id: 3,
  fecha_preferida: '2026-12-10',
  hora_inicio_preferida: '09:00:00',
  hora_fin_preferida: '12:00:00',
  motivo: 'Control',
  estado: 'ACTIVA',
  fecha_solicitud: ahora,
  fecha_actualizacion: ahora,
  fecha_expiracion: '2026-12-11T04:00:00Z',
};
export const oferta: OfertaEspera = {
  id: 22,
  lista_espera_id: 12,
  paciente_id: 8,
  oftalmologo_id: 3,
  vacante_cita_id: 4,
  fecha: '2026-12-10',
  hora_inicio: '09:00:00',
  hora_fin: '09:30:00',
  fecha_generacion: ahora,
  fecha_expiracion: '2026-12-08T14:05:00Z',
  fecha_respuesta: null,
  fecha_cierre: null,
  estado: 'PENDIENTE',
  cita_generada_id: null,
};
export const indicadores: IndicadoresEspera = {
  solicitudes_activas: 7,
  ofertas_pendientes: 2,
  ofertas_aceptadas: 4,
  ofertas_rechazadas: 1,
  ofertas_expiradas: 3,
  vacantes_liberadas: 6,
  servidor_ahora: ahora,
};
export function pagina<T>(items: T[], total = items.length, page = 1): PaginaEspera<T> {
  return {
    items,
    total,
    page,
    page_size: 20,
    total_pages: Math.ceil(total / 20),
    servidor_ahora: ahora,
  };
}
