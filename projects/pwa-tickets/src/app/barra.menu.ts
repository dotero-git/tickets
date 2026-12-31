import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from './services/auth.service';

export interface MenuItem {
  label: string;
  route?: string;
  action?: () => void;
}

@Component({
  selector: 'barra-menu',
  imports: [RouterLink],
  standalone: true,
  host: {
    '(document:click)': 'closeAll()',
    '(document:keydown.escape)': 'closeAll()',
  },
  template: `
    <header class="topbar">
      <!-- Columna 1: Menú Izquierdo -->
      <div class="slot-left">
        <div class="dropdown dropdown-left" (click)="$event.stopPropagation()">
          <button
            type="button"
            class="menu-btn"
            [attr.aria-expanded]="openMenu() === 'left'"
            (click)="toggleMenu('left')"
          >
            ☰
          </button>

          @if (openMenu() === 'left') {
            <ul class="dropdown-menu" role="menu">
              @for (item of leftItems; track item.label) {
                <li role="none">
                  <button type="button" role="menuitem" (click)="selectItem(item)">
                    {{ item.label }}
                  </button>
                </li>
              }
            </ul>
          }
        </div>
      </div>

      <!-- Columna 2: Nombre de la aplicación perfectamente centrado -->
      <div class="slot-center">
        <span class="app-title">{{ nombreAplicacion() }}</span>
      </div>

      <!-- Columna 3: Menú Derecho -->
      <div class="slot-right">
        <div class="dropdown dropdown-right" (click)="$event.stopPropagation()">
          <button
            type="button"
            class="menu-btn"
            [attr.aria-expanded]="openMenu() === 'right'"
            (click)="toggleMenu('right')"
          >
            ▾
          </button>

          @if (openMenu() === 'right') {
            <ul class="dropdown-menu" role="menu">
              @for (item of rightItems; track item.label) {
                <li role="none">
                  <button type="button" role="menuitem" (click)="selectItem(item)">
                    {{ item.label }}
                  </button>
                </li>
              }
            </ul>
          }
        </div>
      </div>
    </header>
  `,
  styles: `
    .topbar {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      padding: 8px 10px;
      background: #111827;
      color: #fff;
      gap: 12px;
      margin-bottom:4px;
    }

    .slot-left {
      justify-self: start;
    }

    .slot-center {
      justify-self: center;
      text-align: center;
    }

    .slot-right {
      justify-self: end;
    }

    .app-title {
      font-size: 1rem;
      font-weight: 600;
      letter-spacing: 0.02em;
      white-space: nowrap;
    }

    .dropdown {
      position: relative;
      display: inline-block;
    }

    .menu-btn {
      background: #2563eb;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 15px;
      cursor: pointer;
    }

    .menu-btn:hover {
      background: #1d4ed8;
    }

    .dropdown-menu {
      position: absolute;
      top: calc(100% + 6px);
      min-width: 180px;
      margin: 0;
      padding: 6px 0;
      list-style: none;
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      box-shadow: 0 10px 20px rgba(0, 0, 0, 0.12);
      z-index: 100;
    }

    .dropdown-left .dropdown-menu {
      left: 0;
    }

    .dropdown-right .dropdown-menu {
      right: 0;
    }

    .dropdown-menu button {
      width: 100%;
      text-align: left;
      background: none;
      border: none;
      padding: 10px 16px;
      color: #111827;
      font-size: 14px;
      cursor: pointer;
    }

    .dropdown-menu button:hover {
      background: #f3f4f6;
    }
  `,
})
export class BarraMenuComponent {
  private router = inject(Router);
  readonly auth = inject(AuthService);
  

  readonly nombreAplicacion = input<string>('Mi Aplicación');
  readonly openMenu = signal<'left' | 'right' | null>(null);

  readonly leftItems: MenuItem[] = [
    { label: 'Cámara', action: () =>  this.router.navigate(['/camara']) },
    { label: 'Galería', action: () => this.router.navigate(['/galeria']) }
  ];

  readonly rightItems: MenuItem[] = [
    { label: 'Mi perfil', action: () => console.log('Mi perfil') },
    { label: 'Configuración', action: () => console.log('Configuración') },
    { label: 'Cerrar sesión', action: () => this.logout() },
  ];

  toggleMenu(side: 'left' | 'right'): void {
    this.openMenu.update((current) => (current === side ? null : side));
  }

  closeAll(): void {
    this.openMenu.set(null);
  }

  selectItem(item: MenuItem): void {
    item.action?.();
    this.closeAll();
  }
   async logout() {
    try {
      await this.auth.signOut();
    } finally {
    }
  }  

}
