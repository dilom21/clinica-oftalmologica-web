import { Injectable } from '@angular/core';
import { BrowserCodeReader, BrowserQRCodeReader, IScannerControls } from '@zxing/browser';

@Injectable({ providedIn: 'root' })
export class CamaraQrService {
  async solicitarCamaras(): Promise<MediaDeviceInfo[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('CAMARA_NO_DISPONIBLE');
    }

    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach((track) => track.stop());
    return BrowserCodeReader.listVideoInputDevices();
  }

  iniciar(
    elemento: HTMLVideoElement,
    deviceId: string | undefined,
    alLeer: (codigo: string) => void,
  ): Promise<IScannerControls> {
    const lector = new BrowserQRCodeReader();
    return lector.decodeFromVideoDevice(deviceId, elemento, (resultado) => {
      if (resultado) alLeer(resultado.getText());
    });
  }
}
