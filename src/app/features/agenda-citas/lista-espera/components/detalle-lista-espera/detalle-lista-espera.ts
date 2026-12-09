import {
  AfterViewInit,
  Component,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import {
  esSolicitud,
  ETIQUETAS,
  fechaAgenda,
  instanteLocal,
  RegistroEspera,
} from '../../models/lista-espera.models';

@Component({
  selector: 'app-detalle-lista-espera',
  templateUrl: './detalle-lista-espera.html',
  styleUrl: './detalle-lista-espera.css',
})
export class DetalleListaEspera implements AfterViewInit, OnDestroy {
  readonly registro = input.required<RegistroEspera>();
  readonly modo = input<'detalle' | 'cancelar'>('detalle');
  readonly medico = input('');
  readonly procesando = input(false);
  readonly error = input<string | null>(null);
  readonly cerrar = output<void>();
  readonly confirmar = output<void>();
  readonly esSolicitud = esSolicitud;
  readonly etiquetas = ETIQUETAS;
  readonly fecha = fechaAgenda;
  readonly instante = instanteLocal;
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly documento = inject(DOCUMENT);
  private readonly anterior = this.documento.activeElement;

  ngAfterViewInit(): void {
    const dialog = this.dialogo().nativeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    dialog.querySelector<HTMLButtonElement>('[autofocus]')?.focus();
  }
  salir(event?: Event): void {
    event?.preventDefault();
    if (!this.procesando()) this.cerrar.emit();
  }
  fondo(event: MouseEvent): void {
    if (event.target === this.dialogo().nativeElement) this.salir();
  }
  ngOnDestroy(): void {
    if (this.anterior instanceof HTMLElement && this.anterior.isConnected) this.anterior.focus();
  }
}
