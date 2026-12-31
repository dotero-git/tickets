import { Component, effect, inject, signal} from '@angular/core';
import { LoginComponent } from './login.component';
import { AuthService } from './services/auth.service';
import { Router, RouterOutlet } from '@angular/router';
import { BarraMenuComponent } from './barra.menu';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [LoginComponent, RouterOutlet, BarraMenuComponent], 
  templateUrl: './app.html',
  styleUrl: './app.css'

})
export class AppComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      if (this.auth.currentUser()) {
        this.router.navigate(['/camara']);
      }
    });
  }
 
}
