import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Api, describeError } from './api';
import { SessionService } from './session';

type Mode = 'login' | 'register';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  template: `
    <section class="wrap">
      <div class="intro">
        <h1>Manage orders across your microservices.</h1>
        <p class="muted">
          Sign in to create, track and update orders. Everything here talks to the API gateway,
          which checks your token before reaching the order service.
        </p>
      </div>

      <div class="card panel">
        <div class="tabs" role="tablist" aria-label="Account">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="mode() === 'login'"
            [class.on]="mode() === 'login'"
            (click)="switchTo('login')"
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="mode() === 'register'"
            [class.on]="mode() === 'register'"
            (click)="switchTo('register')"
          >
            Create account
          </button>
        </div>

        @if (expired === 'rejected') {
          <p class="alert error" role="alert">
            The API gateway rejected your token (HTTP 401), so you were signed out. If this happens
            right after signing in, the gateway and auth-service are probably using different JWT
            secrets.
          </p>
        } @else if (expired) {
          <p class="alert info" role="status">Your session expired. Please sign in again.</p>
        }
        @if (error(); as message) {
          <p class="alert error" role="alert">{{ message }}</p>
        }

        @if (mode() === 'login') {
          <form [formGroup]="loginForm" (ngSubmit)="signIn()" novalidate>
            <label class="field">
              Username
              <input type="text" formControlName="username" autocomplete="username" />
            </label>
            <label class="field">
              Password
              <input type="password" formControlName="password" autocomplete="current-password" />
            </label>
            <button class="btn" type="submit" [disabled]="busy() || loginForm.invalid">
              {{ busy() ? 'Signing in…' : 'Sign in' }}
            </button>
          </form>
        } @else {
          <form [formGroup]="registerForm" (ngSubmit)="createAccount()" novalidate>
            <label class="field">
              Username <span class="hint">3 to 50 characters</span>
              <input type="text" formControlName="username" autocomplete="username" />
              @if (registerForm.controls.username.touched && registerForm.controls.username.invalid) {
                <span class="field-error">Use between 3 and 50 characters.</span>
              }
            </label>
            <label class="field">
              Email <span class="hint">optional</span>
              <input type="email" formControlName="email" autocomplete="email" />
              @if (registerForm.controls.email.touched && registerForm.controls.email.invalid) {
                <span class="field-error">That doesn't look like an email address.</span>
              }
            </label>
            <label class="field">
              Password <span class="hint">at least 6 characters</span>
              <input type="password" formControlName="password" autocomplete="new-password" />
              @if (registerForm.controls.password.touched && registerForm.controls.password.invalid) {
                <span class="field-error">Use at least 6 characters.</span>
              }
            </label>
            <button class="btn" type="submit" [disabled]="busy() || registerForm.invalid">
              {{ busy() ? 'Creating account…' : 'Create account' }}
            </button>
          </form>
        }
      </div>
    </section>
  `,
  styles: `
    .wrap {
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 3rem;
      align-items: center;
      min-height: 60vh;
    }
    h1 {
      font-size: clamp(1.7rem, 3.4vw, 2.5rem);
      margin-bottom: 0.9rem;
    }
    .intro p {
      max-width: 34rem;
      font-size: 1.02rem;
    }
    .panel {
      padding: 1.25rem;
      display: grid;
      gap: 1rem;
    }
    .tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.25rem;
      padding: 0.25rem;
      background: #eef0f4;
      border-radius: 10px;
    }
    .tabs button {
      min-height: 2.25rem;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--muted);
      font-weight: 600;
      cursor: pointer;
    }
    .tabs button.on {
      background: var(--surface);
      color: var(--ink);
      box-shadow: 0 1px 2px rgb(15 23 42 / 12%);
    }
    form {
      display: grid;
      gap: 0.9rem;
    }
    .alert {
      margin: 0;
    }
    @media (max-width: 800px) {
      .wrap {
        grid-template-columns: 1fr;
        gap: 1.5rem;
        min-height: 0;
      }
    }
  `,
})
export class LoginPage {
  private readonly api = inject(Api);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly expired = inject(ActivatedRoute).snapshot.queryParamMap.get('expired');
  protected readonly mode = signal<Mode>('login');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly loginForm = this.fb.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected readonly registerForm = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    email: ['', Validators.email],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected switchTo(mode: Mode): void {
    this.mode.set(mode);
    this.error.set(null);
  }

  protected signIn(): void {
    if (this.loginForm.invalid || this.busy()) {
      return;
    }
    this.login(this.loginForm.getRawValue().username, this.loginForm.getRawValue().password);
  }

  protected createAccount(): void {
    if (this.registerForm.invalid || this.busy()) {
      return;
    }
    const { username, email, password } = this.registerForm.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    this.api.register({ username, password, email: email.trim() || undefined }).subscribe({
      // Registered: sign straight in with the same credentials.
      next: () => this.login(username, password),
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(describeError(err, 'Could not create the account. The username may already be taken.'));
      },
    });
  }

  private login(username: string, password: string): void {
    this.busy.set(true);
    this.error.set(null);
    this.api.login({ username, password }).subscribe({
      next: (res) => {
        this.session.start(res.accessToken, res.username ?? username, res.expiresIn);
        void this.router.navigate(['/dashboard']);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(describeError(err, 'Sign in failed. Check your username and password.'));
      },
    });
  }
}
