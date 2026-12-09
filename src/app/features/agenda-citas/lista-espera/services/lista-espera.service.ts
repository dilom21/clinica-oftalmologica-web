import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { AgendaService } from '../../casos-uso/cu09-consultar-agenda-disponibilidad/services/agenda.service';
import {
  FiltrosEspera,
  IndicadoresEspera,
  OfertaEspera,
  PaginaEspera,
  SolicitudCancelada,
  SolicitudEspera,
} from '../models/lista-espera.models';

@Injectable({ providedIn: 'root' })
export class ListaEsperaService {
  private readonly http = inject(HttpClient);
  private readonly agenda = inject(AgendaService);
  private readonly base = `${environment.apiUrl}/agenda-citas/lista-espera`;

  solicitudes(filtros: FiltrosEspera): Observable<PaginaEspera<SolicitudEspera>> {
    return this.http.get<PaginaEspera<SolicitudEspera>>(`${this.base}/solicitudes`, {
      params: this.parametros(filtros),
    });
  }
  ofertas(filtros: FiltrosEspera): Observable<PaginaEspera<OfertaEspera>> {
    return this.http.get<PaginaEspera<OfertaEspera>>(`${this.base}/ofertas`, {
      params: this.parametros(filtros),
    });
  }
  reasignaciones(filtros: FiltrosEspera): Observable<PaginaEspera<OfertaEspera>> {
    return this.http.get<PaginaEspera<OfertaEspera>>(`${this.base}/reasignaciones`, {
      params: this.parametros(filtros, [
        'oftalmologo_id',
        'fecha_desde',
        'fecha_hasta',
        'page',
        'page_size',
      ]),
    });
  }
  indicadores(filtros: FiltrosEspera): Observable<IndicadoresEspera> {
    return this.http.get<IndicadoresEspera>(`${this.base}/indicadores`, {
      params: this.parametros(filtros, ['oftalmologo_id', 'fecha_desde', 'fecha_hasta']),
    });
  }
  cancelar(id: number): Observable<SolicitudCancelada> {
    return this.http.patch<SolicitudCancelada>(`${this.base}/solicitudes/${id}/cancelar`, null);
  }
  oftalmologos() {
    return this.agenda.listarOftalmologos();
  }

  private parametros(
    filtros: FiltrosEspera,
    permitidos: readonly (keyof FiltrosEspera)[] = [
      'oftalmologo_id',
      'fecha',
      'fecha_desde',
      'fecha_hasta',
      'estado',
      'page',
      'page_size',
    ],
  ): HttpParams {
    let params = new HttpParams();
    for (const key of permitidos) {
      const value = filtros[key];
      if (value !== undefined && value !== '') params = params.set(key, String(value));
    }
    return params;
  }
}
