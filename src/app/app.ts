import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Api } from './api';
import { SessionService } from './session';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <header class="bar">
      <div class="bar-inner">
        <div class="brand">
          <span class="logo" aria-hidden="true">O</span>
          <span class="name">Orderly</span>
        </div>

        <div class="right">
          <span
            class="health"
            [class.up]="gateway() === true"
            [class.down]="gateway() === false"
            [attr.title]="healthTitle()"
          >
            <span class="dot" aria-hidden="true"></span>
            {{ healthLabel() }}
          </span>

          @if (session.username(); as user) {
            <span class="user" aria-label="Signed in user">{{ user }}</span>
            <button type="button" class="btn ghost small" (click)="session.signOut()">Sign out</button>
          }
        </div>
      </div>
    </header>

    <main class="page">
      <router-outlet />
    </main>
    <footer class="foot">UI build {{ build }}</footer>
  `,
  styles: `
    .bar {
      position: sticky;
      top: 0;
      z-index: 5;
      background: rgb(255 255 255 / 88%);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--line);
    }
    .bar-inner {
      max-width: 1080px;
      margin: 0 auto;
      padding: 0.65rem 1.25rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      font-size: 1.1rem;
    }
    .logo {
      display: grid;
      place-items: center;
      width: 1.9rem;
      height: 1.9rem;
      border-radius: 9px;
      background: var(--accent);
      color: #fff;
      font-weight: 800;
    }
    .right {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .user {
      font-weight: 600;
      max-width: 12rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .health {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      background: #eef0f4;
      color: var(--muted);
      font-size: 0.78rem;
      font-weight: 600;
    }
    .health .dot {
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
      background: #98a2b3;
    }
    .health.up {
      background: var(--ok-soft);
      color: var(--ok);
    }
    .health.up .dot {
      background: #12b76a;
    }
    .health.down {
      background: var(--danger-soft);
      color: var(--danger);
    }
    .health.down .dot {
      background: #f04438;
    }
    .foot {
      max-width: 1080px;
      margin: 0 auto;
      padding: 0 1.25rem 2rem;
      color: var(--muted);
      font-size: 0.75rem;
    }
    .page {
      max-width: 1080px;
      margin: 0 auto;
      padding: 1.5rem 1.25rem 4rem;
    }
    @media (max-width: 560px) {
      .user {
        display: none;
      }
    }
  `,
})
export class App implements OnInit {
  protected readonly session = inject(SessionService);
  /** Shown in the footer so you can tell which UI version the browser is running. */
  protected readonly build = '2026-12-09 b';
  private readonly api = inject(Api);
  private readonly destroyRef = inject(DestroyRef);

  /** null = checking, true = up, false = down */
  protected readonly gateway = signal<boolean | null>(null);

  ngOnInit(): void {
    this.check();
    const timer = setInterval(() => this.check(), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  protected healthLabel(): string {
    const g = this.gateway();
    return g === null ? 'Checking' : g ? 'API online' : 'API unreachable';
  }

  protected healthTitle(): string {
    return 'Gateway health, refreshed every 30 seconds';
  }

  private check(): void {
    this.api.gatewayUp().subscribe((up) => this.gateway.set(up));
  }
}
