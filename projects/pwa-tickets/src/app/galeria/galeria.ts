import { Component,
        computed,
        inject,
        resource,
        signal} from '@angular/core';
import { SupabaseService } from '../services/supabase.service';
import { AuthService } from '../services/auth.service';


@Component({
  selector: 'galeria',
  imports: [],
  templateUrl: './galeria.html',
  styleUrl: './galeria.css',
})
export class Galeria {

  private supabaseService = inject(SupabaseService);
  readonly auth = inject(AuthService);

  selectedFile = signal<File | Blob | null>(null);
  isUploading = signal(false);
  uploadSuccess = signal(false);
  errorMessage = signal<string | null>(null);
  
  photos = signal<{ name: string; path: string; url: string }[]>([]);
  deletingPath = signal<string | null>(null);

  // Automatically runs once when you navigate to this component
  fotosResource = resource({
    loader: () => this.cargarFotos()
  });

   async cargarFotos() {
    try {
      const list = await this.supabaseService.getListaFotos();
      this.photos.set(list);
    } catch (err) {
      console.error('Error al listar fotos:', err);
    }
  }
  
  // Índice de la foto actual
  currentIndex = signal(0);

  // Foto visible actualmente (se ajusta si borras la última de la lista)
  currentPhoto = computed(() => {
    const list = this.photos();
    if (list.length === 0) return null;
    const safeIndex = Math.min(this.currentIndex(), list.length - 1);
    return list[safeIndex];
  });

  prevPhoto() {
    this.currentIndex.update((i) => Math.max(0, i - 1));
  }

  nextPhoto() {
    const maxIndex = this.photos().length - 1;
    this.currentIndex.update((i) => Math.min(maxIndex, i + 1));
  }

  async onDelete(filePath: string) {
    if (!confirm('¿Seguro que deseas eliminar esta foto?')) return;

    this.deletingPath.set(filePath);
    try {
      await this.supabaseService.borrarFoto(filePath);
      // Quita la foto del signal inmediatamente
      this.photos.update((current) => current.filter((p) => p.path !== filePath));
    } 
    catch (err) {
      console.error('Error al borrar la foto:', err);
      alert('No se pudo eliminar la foto. Verifica los permisos.');
    } 
    finally {
        this.deletingPath.set(null);
        if (this.currentIndex() >= this.photos().length - 1) {
          this.currentIndex.update((i) => Math.max(0, i - 1));
        }
    }
  }
  async onDownload(filePath: string) {
    try {
      await this.supabaseService.descargarFoto(filePath, 'comprobante.jpg');
    } 
    catch (err) {
      console.error('Error al descargar la foto:', err);
      alert('No se pudo descargar la foto.');
    } 
  }  


  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile.set(input.files[0]);
      this.uploadSuccess.set(false);
    }
  }

  async subirArchivo(): Promise<void> {
    const file = this.selectedFile();
    if (!file) return;

    this.isUploading.set(true);
    this.errorMessage.set(null);
    this.uploadSuccess.set(false);

    try {
        // 1. Obtener el nombre real del archivo en disco (o un nombre por defecto si es un Blob de cámara)
        const originalName = file instanceof File ? file.name : `captura-${Date.now()}.jpg`;
        // 2. Limpiar acentos, espacios y caracteres especiales que dan error en Supabase Storage
        const safeFileName = this.sanitizeFileName(originalName);
        await this.supabaseService.subirFoto(file, safeFileName);
        this.uploadSuccess.set(true);
        this.cargarFotos();
    } 
    catch (err: any) {
      this.errorMessage.set(err.message || 'Error al subir el archivo.');
    } 
    finally {
      this.isUploading.set(false);
    }
  }
  // Función para evitar el error "Invalid key" de Supabase por tildes, ñ o símbolos
  private sanitizeFileName(fileName: string): string {
    return fileName
      .normalize('NFD')                   // Separa letras de sus tildes (ej: 'á' -> 'a' + '´')
      .replace(/[\u0300-\u036f]/g, '')    // Elimina las tildes
      .replace(/\s+/g, '_')               // Cambia espacios por guiones bajos
      .replace(/[^a-zA-Z0-9._-]/g, '');   // Elimina cualquier símbolo no válido
  }
}

