
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="forbidden-page">
      <div class="forbidden-card">
        <h1>403</h1>
        <h2>Access Forbidden</h2>
        <p>You don't have permission to access this page.</p>
        <a routerLink="/dashboard">Return to Dashboard</a>
      </div>
    </main>
  `,
  styles: `
    .forbidden-page {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: #f8fafc;
      font-family: Inter, sans-serif;
    }

    .forbidden-card {
      max-width: 420px;
      text-align: center;
    }

    h1 {
      color: #4f46e5;
      font-size: 64px;
      font-weight: 800;
    }

    h2 {
      margin: 8px 0;
      color: #0f172a;
    }

    p {
      margin-bottom: 24px;
      color: #64748b;
    }

    a {
      display: inline-block;
      padding: 11px 18px;
      color: white;
      background: #4f46e5;
      border-radius: 9px;
      text-decoration: none;
    }
  `
})
export class Forbidden {}
