import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../../environments/environment';
import {
  Correccion,
  Evolucion,
  Filtros,
  Lote,
  Medicion,
  Operacion,
  Pagina,
  Visibilidad,
} from '../models/mediciones.models';
@Injectable({ providedIn: 'root' })
export class MedicionesService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl + '/historial-clinico';
  private params(f: Filtros) {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(f))
      if (v !== undefined && v !== '')
        params = params.set(
          k,
          (k === 'desde' || k === 'hasta') && !/(Z|[+-]\d{2}:\d{2})$/.test(String(v))
            ? new Date(String(v)).toISOString()
            : String(v),
        );
    return params;
  }
  registrar(id: number, body: Lote, key: string) {
    return this.http.post<Operacion>(`${this.base}/consultas/${id}/mediciones`, body, {
      headers: { 'Idempotency-Key': key },
    });
  }
  consulta(id: number, f: Filtros = {}) {
    return this.http.get<Pagina<Medicion>>(`${this.base}/consultas/${id}/mediciones`, {
      params: this.params(f),
    });
  }
  historial(id: number, f: Filtros = {}) {
    return this.http.get<Pagina<Medicion>>(`${this.base}/pacientes/${id}/mediciones`, {
      params: this.params(f),
    });
  }
  evolucion(id: number, f: Filtros) {
    return this.http.get<Evolucion>(`${this.base}/pacientes/${id}/evolucion-visual`, {
      params: this.params(f),
    });
  }
  corregir(id: number, body: Correccion, key: string) {
    return this.http.post<Operacion>(`${this.base}/mediciones/${id}/correcciones`, body, {
      headers: { 'Idempotency-Key': key },
    });
  }
  versiones(id: number, f: Filtros = {}) {
    return this.http.get<Pagina<Medicion>>(`${this.base}/mediciones/${id}/versiones`, {
      params: this.params(f),
    });
  }
  visibilidad(id: number, body: Visibilidad) {
    return this.http.patch<
      Pick<
        Medicion,
        'id' | 'revision' | 'visible_paciente' | 'autorizado_por' | 'fecha_autorizacion'
      >
    >(`${this.base}/mediciones/${id}/visibilidad`, body);
  }
}
