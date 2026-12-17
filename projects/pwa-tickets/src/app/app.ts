import { Component,
        ElementRef,
        inject,
        OnDestroy,
        signal,
        viewChild} from '@angular/core';
import { SupabaseService } from './services/supabase.service';

@Component({
  selector: 'app-root',
  standalone: true,
  template: `
    <main class="container">
      <h1>Cámara PWA + Supabase</h1>

      <div class="camera-box">
        <video
          #videoElement
          autoplay
          playsinline
          [hidden]="!camaraActiva() || fotoPreview()"
        ></video>

        @if (fotoPreview()) {
          <img [src]="fotoPreview()" alt="Vista previa de captura" />
        }

        <canvas #canvasElement hidden></canvas>
      </div>

      <div class="controls">
        @if (!camaraActiva() && !fotoPreview()) {
          <button (click)="iniciarCamara()">Activar Cámara</button>
        }

        @if (camaraActiva() && !fotoPreview()) {
          <button (click)="tomarFoto()">Tomar Foto</button>
          <button class="secondary" (click)="detenerCamara()">Cancelar</button>
        }

        @if (fotoPreview()) {
          <button (click)="guardarEnSupabase()" [disabled]="subiendo()">
            {{ subiendo() ? 'Subiendo...' : 'Guardar en Supabase' }}
          </button>
          <button class="secondary" (click)="descartarFoto()" [disabled]="subiendo()">
            Repetir
          </button>
        }
      </div>

      @if (errorMsg()) {
        <p class="error">{{ errorMsg() }}</p>
      }

      @if (urlSubida()) {
        <div class="success">
          <p>Foto guardada correctamente:</p>
          <a [href]="urlSubida()" target="_blank" rel="noopener">Ver imagen en Supabase</a>
        </div>
      }
    </main>
  `,
  styles: `
    .container {
      max-width: 480px;
      margin: 2rem auto;
      padding: 1rem;
      font-family: system-ui, sans-serif;
      text-align: center;
    }
    .camera-box {
      width: 100%;
      aspect-ratio: 3 / 4;
      background: #111;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 1rem;
    }
    video, img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .controls {
      display: flex;
      gap: 0.75rem;
      justify-content: center;
    }
    button {
      padding: 0.75rem 1.25rem;
      font-size: 1rem;
      border: none;
      border-radius: 8px;
      background: #3ecf8e;
      color: #000;
      font-weight: 600;
      cursor: pointer;
    }
    button.secondary {
      background: #e2e8f0;
    }
    button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .error { color: #dc2626; margin-top: 1rem; }
    .success { margin-top: 1rem; padding: 0.75rem; background: #ecfdf5; border-radius: 8px; }
  `,
})
export class AppComponent implements OnDestroy {
  private supabaseService = inject(SupabaseService);

  videoRef = viewChild.required<ElementRef<HTMLVideoElement>>('videoElement');
  canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvasElement');

  camaraActiva = signal(false);
  fotoPreview = signal<string | null>(null);
  subiendo = signal(false);
  urlSubida = signal<string | null>(null);
  errorMsg = signal<string | null>(null);
 
 
  private stream: MediaStream | null = null;
  private fotoBlob: Blob | null = null;

  async iniciarCamara(): Promise<void> {
    this.errorMsg.set(null);
    this.urlSubida.set(null);

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }, // Prioriza cámara trasera en móviles
        audio: false,
      });

      const video = this.videoRef().nativeElement;
      video.srcObject = this.stream;
      this.camaraActiva.set(true);
    } catch {
      this.errorMsg.set('No se pudo acceder a la cámara. Verifica los permisos o usa HTTPS.');
    }
  }

  tomarFoto(): void {
    const video = this.videoRef().nativeElement;
    const canvas = this.canvasRef().nativeElement;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (blob) {
          this.fotoBlob = blob;
          this.fotoPreview.set(URL.createObjectURL(blob));
          this.detenerCamara();
        }
      },
      'image/jpeg',
      0.85
    );
  }

  async guardarEnSupabase(): Promise<void> {
    if (!this.fotoBlob) return;

    this.subiendo.set(true);
    this.errorMsg.set(null);

    try {
      const publicUrl = await this.supabaseService.subirFoto(this.fotoBlob);
      this.urlSubida.set(publicUrl);
      this.descartarFoto();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error desconocido al subir';
      this.errorMsg.set(msg);
    } finally {
      this.subiendo.set(false);
    }
  }

  descartarFoto(): void {
    if (this.fotoPreview()) {
      URL.revokeObjectURL(this.fotoPreview()!);
    }
    this.fotoPreview.set(null);
    this.fotoBlob = null;
  }

  detenerCamara(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.camaraActiva.set(false);
  }

  ngOnDestroy(): void {
    this.detenerCamara();
    this.descartarFoto();
  }
}
