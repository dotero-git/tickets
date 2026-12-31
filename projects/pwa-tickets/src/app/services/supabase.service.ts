import { inject, Injectable } from '@angular/core';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  private auth = inject(AuthService);
  private readonly bucketName = 'imagenes';

  async subirFoto(blob: Blob, nombreFichero: string): Promise<string> {

    const user = this.auth.currentUser();
    if (!user) {
      throw new Error('Debes iniciar sesión para subir fotos');
    }

    // Ruta organizada por ID de usuario: "uuid-del-usuario/1735112000.jpg"
    const nombreFicheroUsuario = `${user.id}/${nombreFichero}`;

    const { data, error } = await this.auth.supabase.storage
      .from(this.bucketName)
      .upload(nombreFicheroUsuario, blob, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      throw new Error(`Error subiendo imagen: ${error.message}`);
    }

    const { data: signedData, error: signedError } = await this.auth.supabase.storage
      .from(this.bucketName)
      .createSignedUrl(nombreFicheroUsuario, 3600); 

    if (signedError)
      throw new Error(`Error obteniendo URL: ${signedError.message}`);

    return signedData.signedUrl;
  }

  async getListaFotos() {
    const user = this.auth.currentUser();
    if (!user) throw new Error('Usuario no autenticado');

    // 1. Listar los archivos dentro de la carpeta del usuario
    const { data: files, error } = await this.auth.supabase.storage
      .from(this.bucketName)
      .list(user.id, {
        limit: 50,
        offset: 0,
        sortBy: { column: 'created_at', order: 'desc' }, // Las más recientes primero
      });

    if (error) throw error;

    // Filtrar marcadores internos de carpeta vacía si los hubiera
    const validFiles = files.filter((file) => file.name !== '.emptyFolderPlaceholder');

    if (validFiles.length === 0) return [];

    // 2. Generar URLs firmadas en lote (más rápido que hacerlo una por una)
    const paths = validFiles.map((file) => `${user.id}/${file.name}`);
    const { data: signedUrls, error: signError } = await this.auth.supabase.storage
      .from(this.bucketName)
      .createSignedUrls(paths, 3600); // Válidas por 1 hora

    if (signError) throw signError;

    // Combinar nombre, metadatos y URL lista para usar en <img>
    return validFiles.map((file, index) => ({
      name: file.name,
      path: `${user.id}/${file.name}`,
      createdAt: file.created_at,
      url: signedUrls[index]?.signedUrl ?? '',
    }));
  }
  async borrarFoto(filePath: string): Promise<void> {
    const { error } = await this.auth.supabase.storage
      .from(this.bucketName)
      .remove([filePath]);

    if (error) {
      throw error;
    }
  }

  async descargarFoto(filePath: string, fileName?: string): Promise<void> {
    const { data, error } = await this.auth.supabase.storage
      .from(this.bucketName)
      .download(filePath);

    if (error) {
      throw error;
    }

    if (data) {
      this.triggerBrowserDownload(data, fileName || filePath.split('/').pop() || 'archivo');
    }
  }


  private triggerBrowserDownload(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}


