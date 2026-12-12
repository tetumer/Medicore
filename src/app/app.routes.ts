
import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard').then(m => m.Dashboard)
  },
  {
    path: 'sales',
    loadComponent: () =>
      import('./features/sales/sales').then(m => m.Sales)
  },
  {
    path: 'inventory',
    loadComponent: () =>
      import('./features/inventory/inventory').then(m => m.Inventory)
  },
  {
    path: 'predictions',
    loadComponent: () =>
      import('./features/predictions/predictions').then(m => m.Predictions)
  }
];
