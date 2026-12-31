import { Routes } from '@angular/router';
import { Camara } from './camara/camara';
import { Galeria } from './galeria/galeria';


export const routes: Routes = [
  { path: 'camara', component: Camara },
  { path: 'galeria', component: Galeria },

];