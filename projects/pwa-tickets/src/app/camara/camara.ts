import { Component,
        computed,
        ElementRef,
        inject,
        isDevMode,
        OnDestroy,
        signal,
        viewChild} from '@angular/core';
import { SupabaseService } from '../services/supabase.service';
import { AuthService } from '../services/auth.service';
import { form, FormField, minLength, required } from '@angular/forms/signals';

interface FotoMetadata {
  fecha: string;
  descripcion: string;
}

@Component({
  selector: 'camara',
  imports: [FormField],
  templateUrl: './camara.html',
  styleUrl: './camara.css',
})
export class Camara implements OnDestroy {
  private supabaseService = inject(SupabaseService);
  readonly auth = inject(AuthService);

  protected readonly devMode = isDevMode();
  
  videoRef = viewChild.required<ElementRef<HTMLVideoElement>>('videoElement');
  canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvasElement');

  camaraActiva = signal(false);
  fotoPreview = signal<string | null>(null);
  subiendo = signal(false);
  urlSubida = signal<string | null>(null);
  errorMsg = signal<string | null>(null);
 
  private stream: MediaStream | null = null;
  private fotoBlob: Blob | null = null;

   // Modelo inicializado con la fecha de hoy (YYYY-MM-DD)
  fotoModel = signal<FotoMetadata>({
    fecha: new Date().toISOString().split('T')[0],
    descripcion: ''
  });

  fotoForm = form(this.fotoModel, (schema) => {
    required(schema.fecha, { message: 'La fecha es obligatoria.' });
    required(schema.descripcion, { message: 'Escribe una descripción antes de hacer la foto.' });
    minLength(schema.descripcion, 3, { message: 'Mínimo 3 caracteres.' });
  });

  // Computed signal que genera el nombre limpio en tiempo real
  nombreArchivoPreview = computed(() => {
    const { fecha, descripcion } = this.fotoModel();
    if (!fecha || !descripcion.trim()) 
      return '';

    const descLimpia = descripcion
      .trim()
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // Quita tildes y ñ -> n
      .replace(/[^a-z0-9]+/g, '_')                      // Sustituye espacios y símbolos por _
      .replace(/^_+|_+$/g, '');                         // Limpia guiones bajos al inicio/final

    return `${fecha}_${descLimpia}`;
  });


  async iniciarCamara(): Promise<void> {
    const { fecha, descripcion } = this.fotoModel();
    if (!descripcion.trim()) {
      this.fotoForm.descripcion().markAsTouched();  
      return;
    }
    if (isDevMode())
      this.mockCameraWithImage("img/ticket.jpg");
    
    this.errorMsg.set(null);
    this.urlSubida.set(null);

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          // Pedir resolución 4K ideal para obligar al navegador a salir de 640x480
          width: { ideal: 4096 },
          height: { ideal: 3072 }
        },
        audio: false
      });

      const videoTrack = this.stream.getVideoTracks()[0];
      
      // Opcional: Inspeccionar y forzar el máximo soportado por el sensor de video
      if (videoTrack.getCapabilities) {
        const caps = videoTrack.getCapabilities();
        if (caps.width?.max && caps.height?.max) {
          await videoTrack.applyConstraints({
            width: { exact: caps.width.max },
            height: { exact: caps.height.max }
          }).catch(() => {
            // Algunos sensores no soportan la combinación máxima exacta en modo video
          });
        }
      }

      const video = this.videoRef().nativeElement;
      video.srcObject = this.stream;
      this.camaraActiva.set(true);
    } 
    catch {
      this.errorMsg.set('No se pudo acceder a la cámara. Verifica los permisos o usa HTTPS.');
    }
  }
  async fixImageOrientation(blob: Blob): Promise<Blob> {
    // createImageBitmap lee el EXIF y rota la imagen automáticamente
    const bitmap = await createImageBitmap(blob, {
      imageOrientation: 'from-image' 
    });

    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const ctx = canvas.getContext('2d');
    ctx?.drawImage(bitmap, 0, 0);
    bitmap.close();

    return new Promise((resolve) => {
      canvas.toBlob((fixedBlob) => resolve(fixedBlob || blob), 'image/jpeg', 0.92);
    });
  }

  async tomarFoto(): Promise<void> {
    if (!this.stream) 
      return;

    const videoTrack = this.stream.getVideoTracks()[0];

    // Verificar si el navegador soporta ImageCapture (Chrome, Edge, Android)
    if ('ImageCapture' in window) {
      try {
        const imageCapture = new (window as any).ImageCapture(videoTrack);
        
        // Consultar las capacidades máximas reales del sensor
        const capabilities = await imageCapture.getPhotoCapabilities();
        
        // Tomar la foto forzando el ancho y alto máximos del hardware
        const blob = await imageCapture.takePhoto({
          imageWidth: capabilities.imageWidth?.max,
          imageHeight: capabilities.imageHeight?.max
        });
        this.fotoBlob = await this.fixImageOrientation(blob);
        this.fotoPreview.set(URL.createObjectURL(blob));
        this.detenerCamara();
      } 
      catch (e) {
        console.warn('Fallo ImageCapture, usando fallback de canvas:', e);
      }
   }
   else {
      const video = this.videoRef().nativeElement;
      const canvas = this.canvasRef().nativeElement;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) 
        return;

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
  }
  async subirFoto(): Promise<void> {
    if (!this.fotoBlob) 
      return;

    this.subiendo.set(true);
    this.errorMsg.set(null);

    const nuevoNombre = `${this.nombreArchivoPreview()}.jpg`;

    try {
      const publicUrl = await this.supabaseService.subirFoto(this.fotoBlob, nuevoNombre);
      this.urlSubida.set(publicUrl);
      this.descartarFoto();
    } 
    catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error desconocido al subir';
      this.errorMsg.set(msg);
    } 
    finally {
      this.subiendo.set(false);
    }
  }

  descartarFoto(): void {
    if (this.fotoPreview()) {
      URL.revokeObjectURL(this.fotoPreview()!);
    }
    this.fotoPreview.set(null);
    this.fotoBlob = null;
    this.iniciarCamara();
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
        // Run this in your browser console or dev setup BEFORE clicking "Start Camera"
   mockCameraWithImage(imageUrl: string) {
      const canvas = Object.assign(document.createElement("canvas"), {
        width: 1280,
        height: 720,
      });
      const ctx = canvas.getContext("2d");
      if (!ctx) {
         throw new Error("Could not get 2D canvas context");
      }
      const img = new Image();
      img.crossOrigin = "anonymous"; // Prevents SecurityError when exporting toBlob()
      img.src = imageUrl;

      // Keep drawing frames so the MediaStream stays active and includes a live timestamp
      setInterval(() => {
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        } 
        else {
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // Stamp current time so every uploaded photo is unique
        ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
        ctx.fillRect(20, 20, 320, 45);
        ctx.fillStyle = "#ffffff";
        ctx.font = "20px monospace";
        ctx.fillText(new Date().toISOString(), 32, 50);
      }, 100);

      const stream = canvas.captureStream(30);

      // Override getUserMedia safely
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          ...navigator.mediaDevices,
          getUserMedia: async () => stream,
        },
        configurable: true,
      });
  }

}