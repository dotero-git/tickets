import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from './services/auth.service';
import { form, FormField } from '@angular/forms/signals';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormField], 
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  private authService = inject(AuthService);
  usuarios = signal([
    { value: 'dositeo.otero@lavoz.es', label: 'Admin', imagen: 'img/User_01_16.png' },
    { value: 'pedro050528@gmail.com', label: 'Pedro', imagen: 'img/User_02_16.png' }
  ]);
  usuario = signal({ correo: 'dositeo.otero@lavoz.es' });
  usuarioForm = form(this.usuario);

  loading = signal(false);
  errorMessage = signal<string | null>(null);

  readonly digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  // Estado reactivo con Signals
  pin = signal<string>('');
  
  // Muestra puntos (••••) en lugar de los números reales
  maskedPin = computed(() => '•'.repeat(this.pin().length));
  
  addDigit(digit: string) {
    this.pin.update(current => current + digit);
  }
   deleteLast() {
    this.pin.update(current => current.slice(0, -1));
  }

  clearAll() {
    this.pin.set('');
  }
  async onLogin(event: Event, password: string) {
    event.preventDefault();
    this.loading.set(true);
    this.errorMessage.set(null);

    try {
      await this.authService.signIn(this.usuario().correo, password);
      // Redirigir al usuario o mostrar éxito
    } 
    catch (err: any) {
      this.errorMessage.set(err.message ?? 'Error al iniciar sesión');
    } 
    finally {
      this.loading.set(false);
    }
  }
}
