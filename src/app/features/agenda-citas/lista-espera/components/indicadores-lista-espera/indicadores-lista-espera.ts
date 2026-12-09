import { Component, input } from '@angular/core';
import { IndicadoresEspera } from '../../models/lista-espera.models';

@Component({
  selector: 'app-indicadores-lista-espera',
  template: ` <div class="indicadores" aria-label="Indicadores de lista de espera">
    @for (metrica of metricas; track metrica.key) {
      <article class="indicador" [class.principal]="metrica.key === 'ofertas_aceptadas'">
        <span>{{ metrica.nombre }}</span>
        <strong>{{ datos()?.[metrica.key] ?? '—' }}</strong>
        <small>{{ metrica.detalle }}</small>
      </article>
    }
  </div>`,
  styles: [
    `
      .indicadores {
        display: grid;
        grid-template-columns: repeat(6, minmax(0, 1fr));
        gap: 12px;
      }
      .indicador {
        background: var(--color-surface);
        border: 1px solid var(--color-border-soft);
        border-radius: var(--radius-md);
        padding: 18px 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
      }
      span {
        color: var(--color-text-soft);
        font-size: 0.78rem;
        font-weight: 600;
      }
      strong {
        color: var(--color-heading);
        font-size: 1.9rem;
        line-height: 1.1;
        font-variant-numeric: tabular-nums;
      }
      small {
        color: var(--color-text-soft);
        font-size: 0.7rem;
        line-height: 1.4;
      }
      .principal {
        background: var(--color-success-bg);
        border-color: var(--color-success-border);
      }
      .principal strong {
        color: var(--color-success-text);
      }
      @media (max-width: 1250px) {
        .indicadores {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
      }
      @media (max-width: 560px) {
        .indicadores {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .indicador {
          padding: 14px;
        }
      }
    `,
  ],
})
export class IndicadoresListaEspera {
  readonly datos = input<IndicadoresEspera | null>(null);
  readonly metricas: readonly {
    key: Exclude<keyof IndicadoresEspera, 'servidor_ahora'>;
    nombre: string;
    detalle: string;
  }[] = [
    {
      key: 'solicitudes_activas',
      nombre: 'Solicitudes activas',
      detalle: 'A la espera de una oportunidad',
    },
    { key: 'ofertas_pendientes', nombre: 'Ofertas pendientes', detalle: 'Con respuesta pendiente' },
    {
      key: 'ofertas_aceptadas',
      nombre: 'Citas recuperadas',
      detalle: 'Ofertas aceptadas por pacientes',
    },
    { key: 'ofertas_rechazadas', nombre: 'Ofertas rechazadas', detalle: 'Decisión del paciente' },
    {
      key: 'ofertas_expiradas',
      nombre: 'Ofertas expiradas',
      detalle: 'Finalizaron sin aceptación',
    },
    {
      key: 'vacantes_liberadas',
      nombre: 'Sin asignación',
      detalle: 'Disponibles para agenda habitual',
    },
  ];
}
