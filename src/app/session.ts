import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

interface Stored {
  token: string;
  username: string;
  expiresAt: number; // epoch ms
}

const KEY = 'orderly.session';

/** Holds the JWT for this tab only (sessionStorage) and signs out when it expires. */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly router = inject(Router);
  private readonly state = signal<Stored | null>(this.restore());
  private timer: ReturnType<typeof setTimeout> | undefined;

  readonly isLoggedIn = computed(() => this.state() !== null);
  readonly username = computed(() => this.state()?.username ?? null);

  constructor() {
    this.schedule();
  }

  get token(): string | null {
    return this.state()?.token ?? null;
  }

  start(token: string, username: string, expiresInMs: number): void {
    const stored: Stored = { token, username, expiresAt: Date.now() + expiresInMs };
    this.state.set(stored);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(stored));
    } catch {
      /* storage unavailable: session lives in memory only */
    }
    this.schedule();
  }

  signOut(): void {
    this.clear();
    void this.router.navigate(['/login']);
  }

  /** Called when the token is rejected or runs out. */
  expire(): void {
    if (!this.isLoggedIn()) {
      return;
    }
    this.clear();
    void this.router.navigate(['/login'], { queryParams: { expired: 1 } });
  }

  private clear(): void {
    clearTimeout(this.timer);
    this.state.set(null);
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }

  private schedule(): void {
    clearTimeout(this.timer);
    const current = this.state();
    if (!current) {
      return;
    }
    // setTimeout caps at ~24.8 days; tokens here last an hour.
    const wait = Math.max(0, Math.min(current.expiresAt - Date.now(), 2_000_000_000));
    this.timer = setTimeout(() => this.expire(), wait);
  }

  private restore(): Stored | null {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as Stored;
      return parsed.expiresAt > Date.now() ? parsed : null;
    } catch {
      return null;
    }
  }
}
