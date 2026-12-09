import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  Adherencia,
  AgrupacionAdherencia,
  EstadoSeguimiento,
  HorariosActualizar,
  Pagina,
  PaginaAplicaciones,
  Seguimiento,
  SeguimientoCrear,
  SeguimientoElegible,
} from '../models/seguimiento.models';

@Injectable({ providedIn: 'root' })
export class SeguimientoTratamientosService {
  private readonly baseUrl = `${environment.apiUrl}/seguimiento-tratamientos`;

  constructor(private readonly http: HttpClient) {}

  elegibles(pagina = 1, tamanoPagina = 100, pacienteId?: number): Observable<Pagina<SeguimientoElegible>> {
    let params = new HttpParams().set('pagina', pagina).set('tamano_pagina', tamanoPagina);
    if (pacienteId !== undefined) params = params.set('paciente_id', pacienteId);
    return this.http.get<Pagina<SeguimientoElegible>>(`${this.baseUrl}/elegibles`, { params });
  }

  crear(datos: SeguimientoCrear): Observable<Seguimiento> {
    return this.http.post<Seguimiento>(this.baseUrl, datos);
  }

  listar(
    pagina = 1,
    tamanoPagina = 100,
    filtros: { pacienteId?: number; estado?: EstadoSeguimiento } = {},
  ): Observable<Pagina<Seguimiento>> {
    let params = new HttpParams().set('pagina', pagina).set('tamano_pagina', tamanoPagina);
    if (filtros.pacienteId !== undefined) params = params.set('paciente_id', filtros.pacienteId);
    if (filtros.estado) params = params.set('estado', filtros.estado);
    return this.http.get<Pagina<Seguimiento>>(this.baseUrl, { params });
  }

  aplicaciones(
    seguimientoId: number,
    fechaDesde: string,
    fechaHasta: string,
    pagina = 1,
    tamanoPagina = 100,
  ): Observable<PaginaAplicaciones> {
    const params = new HttpParams()
      .set('fecha_desde', fechaDesde)
      .set('fecha_hasta', fechaHasta)
      .set('pagina', pagina)
      .set('tamano_pagina', tamanoPagina);
    return this.http.get<PaginaAplicaciones>(`${this.baseUrl}/${seguimientoId}/aplicaciones`, { params });
  }

  adherencia(
    seguimientoId: number,
    fechaDesde: string,
    fechaHasta: string,
    agrupacion: AgrupacionAdherencia,
  ): Observable<Adherencia> {
    const params = new HttpParams()
      .set('fecha_desde', fechaDesde)
      .set('fecha_hasta', fechaHasta)
      .set('agrupacion', agrupacion);
    return this.http.get<Adherencia>(`${this.baseUrl}/${seguimientoId}/adherencia`, { params });
  }

  actualizarHorarios(seguimientoId: number, datos: HorariosActualizar): Observable<Seguimiento> {
    return this.http.put<Seguimiento>(`${this.baseUrl}/${seguimientoId}/horarios`, datos);
  }

  actualizarEstado(
    seguimientoId: number,
    estado: 'SUSPENDIDO' | 'FINALIZADO',
    version: number,
  ): Observable<Seguimiento> {
    return this.http.patch<Seguimiento>(`${this.baseUrl}/${seguimientoId}/estado`, { estado, version });
  }

  mensajeError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) return 'No se pudo completar la operación. Intenta nuevamente.';
    switch (error.status) {
      case 0: return 'No se pudo conectar con el servidor. Revisa tu conexión.';
      case 401: return 'Tu sesión venció. Inicia sesión nuevamente.';
      case 403: return 'No tienes permiso para esta operación.';
      case 404: return 'El tratamiento o recurso solicitado ya no está disponible.';
      case 409: return 'Los datos cambiaron o la aplicación ya no admite esta operación. Actualiza la información.';
      case 422: return this.detalleError(error) ?? 'Revisa las fechas y horarios ingresados.';
      default: return this.detalleError(error) ?? 'No se pudo completar la operación. Intenta nuevamente.';
    }
  }

  private detalleError(error: HttpErrorResponse): string | null {
    const detalle = (error.error as { detail?: unknown } | null)?.detail;
    return typeof detalle === 'string' && detalle.trim() ? detalle.trim() : null;
  }
}
