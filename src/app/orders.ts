import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api, ORDER_STATUSES, Order, OrderStatus, describeError } from './api';

type Scope = 'mine' | 'all';

@Component({
  selector: 'app-orders',
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe],
  template: `
    <div class="layout">
      <aside class="card create">
        <h2>New order</h2>
        <form [formGroup]="form" (ngSubmit)="create()" novalidate>
          <label class="field">
            Description
            <input type="text" formControlName="description" placeholder="e.g. 10 × USB-C cables" />
          </label>
          <label class="field">
            Amount
            <input type="number" formControlName="amount" min="0.01" step="0.01" inputmode="decimal" />
            @if (form.controls.amount.touched && form.controls.amount.invalid) {
              <span class="field-error">Enter an amount greater than zero.</span>
            }
          </label>
          <button class="btn" type="submit" [disabled]="creating() || form.invalid">
            {{ creating() ? 'Adding…' : 'Add order' }}
          </button>
        </form>
      </aside>

      <section class="main">
        <div class="stats">
          <div class="card stat">
            <span class="label">Orders</span>
            <strong>{{ orders().length }}</strong>
          </div>
          <div class="card stat">
            <span class="label">Total value</span>
            <strong>{{ total() | number: '1.2-2' }}</strong>
          </div>
          <div class="card stat">
            <span class="label">Open</span>
            <strong>{{ open() }}</strong>
          </div>
        </div>

        <div class="card list">
          <div class="list-head">
            <div class="seg" role="group" aria-label="Which orders to show">
              <button type="button" [class.on]="scope() === 'mine'" (click)="setScope('mine')">
                My orders
              </button>
              <button type="button" [class.on]="scope() === 'all'" (click)="setScope('all')">
                All orders
              </button>
            </div>
            <button type="button" class="btn ghost small" (click)="load()" [disabled]="loading()">
              {{ loading() ? 'Refreshing…' : 'Refresh' }}
            </button>
          </div>

          @if (error(); as message) {
            <p class="alert error" role="alert">{{ message }}</p>
          }

          @if (orders().length) {
            <div class="table" role="table" aria-label="Orders">
              <div class="row head" role="row">
                <span role="columnheader">Order</span>
                <span role="columnheader">Description</span>
                <span role="columnheader" class="num">Amount</span>
                <span role="columnheader">Status</span>
                <span role="columnheader"></span>
              </div>
              @for (o of orders(); track o.orderId) {
                <div class="row" role="row">
                  <span role="cell" class="id">
                    <span class="mono">{{ o.orderId }}</span>
                    <small class="muted">{{ o.createdAt | date: 'd MMM, HH:mm' }}</small>
                  </span>
                  <span role="cell" class="desc">
                    {{ o.description }}
                    @if (scope() === 'all') {
                      <small class="muted">by {{ o.userId }}</small>
                    }
                  </span>
                  <span role="cell" class="num">{{ o.amount | number: '1.2-2' }}</span>
                  <span role="cell">
                    <select
                      class="status"
                      [class]="o.status"
                      [value]="o.status"
                      [disabled]="busyId() === o.orderId"
                      [attr.aria-label]="'Status of ' + o.orderId"
                      (change)="changeStatus(o, $any($event.target).value)"
                    >
                      @for (s of statuses; track s) {
                        <option [value]="s" [selected]="s === o.status">{{ s }}</option>
                      }
                    </select>
                  </span>
                  <span role="cell" class="actions">
                    @if (confirming() === o.orderId) {
                      <button type="button" class="btn danger small" (click)="remove(o)">Confirm</button>
                      <button type="button" class="btn ghost small" (click)="confirming.set(null)">
                        Keep
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="btn ghost small"
                        [disabled]="busyId() === o.orderId"
                        (click)="confirming.set(o.orderId)"
                      >
                        Delete
                      </button>
                    }
                  </span>
                </div>
              }
            </div>
          } @else if (!loading() && !error()) {
            <div class="empty">
              <strong>No orders yet</strong>
              <p class="muted">
                @if (scope() === 'mine') {
                  Add your first order using the form.
                } @else {
                  Nobody has created an order yet.
                }
              </p>
            </div>
          }
        </div>
      </section>
    </div>
  `,
  styles: `
    .layout {
      display: grid;
      grid-template-columns: 300px 1fr;
      gap: 1.25rem;
      align-items: start;
    }
    .create {
      padding: 1.1rem;
      display: grid;
      gap: 0.9rem;
      position: sticky;
      top: 4.5rem;
    }
    .create h2 {
      font-size: 1.05rem;
    }
    form {
      display: grid;
      gap: 0.85rem;
    }
    .main {
      display: grid;
      gap: 1.25rem;
      min-width: 0;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.75rem;
    }
    .stat {
      padding: 0.8rem 1rem;
      display: grid;
      gap: 0.15rem;
    }
    .stat .label {
      color: var(--muted);
      font-size: 0.78rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .stat strong {
      font-size: 1.45rem;
      letter-spacing: -0.02em;
    }
    .list {
      padding: 0.75rem;
      display: grid;
      gap: 0.75rem;
    }
    .list-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .seg {
      display: inline-flex;
      padding: 0.2rem;
      gap: 0.2rem;
      background: #eef0f4;
      border-radius: 10px;
    }
    .seg button {
      min-height: 2rem;
      padding: 0.2rem 0.85rem;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--muted);
      font-weight: 600;
      cursor: pointer;
    }
    .seg button.on {
      background: var(--surface);
      color: var(--ink);
      box-shadow: 0 1px 2px rgb(15 23 42 / 12%);
    }
    .table {
      display: grid;
    }
    .row {
      display: grid;
      grid-template-columns: 9rem 1fr 7rem 9.5rem 9rem;
      gap: 0.75rem;
      align-items: center;
      padding: 0.65rem 0.4rem;
      border-top: 1px solid var(--line);
    }
    .row.head {
      border-top: 0;
      padding-top: 0.2rem;
      padding-bottom: 0.4rem;
      color: var(--muted);
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .id,
    .desc {
      display: grid;
      gap: 0.1rem;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .actions {
      display: flex;
      gap: 0.35rem;
      justify-content: flex-end;
    }
    .empty {
      padding: 2.5rem 1rem;
      text-align: center;
    }
    .empty p {
      margin: 0.3rem 0 0;
    }
    .alert {
      margin: 0;
    }
    @media (max-width: 900px) {
      .layout {
        grid-template-columns: 1fr;
      }
      .create {
        position: static;
      }
    }
    @media (max-width: 680px) {
      .row.head {
        display: none;
      }
      .row {
        grid-template-columns: 1fr auto;
        gap: 0.4rem 0.75rem;
      }
      .desc {
        grid-column: 1 / -1;
        order: 2;
      }
      .id {
        order: 1;
      }
      .num {
        order: 1;
      }
      [role='cell']:nth-child(4) {
        order: 3;
      }
      .actions {
        order: 3;
      }
      .stats {
        grid-template-columns: 1fr 1fr 1fr;
      }
      .stat strong {
        font-size: 1.1rem;
      }
    }
  `,
})
export class OrdersPage implements OnInit {
  private readonly api = inject(Api);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly statuses = ORDER_STATUSES;
  protected readonly orders = signal<Order[]>([]);
  protected readonly scope = signal<Scope>('mine');
  protected readonly loading = signal(false);
  protected readonly creating = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly confirming = signal<string | null>(null);

  protected readonly total = computed(() => this.orders().reduce((sum, o) => sum + Number(o.amount), 0));
  protected readonly open = computed(
    () => this.orders().filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length,
  );

  protected readonly form = this.fb.group({
    description: ['', [Validators.required, Validators.maxLength(255)]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
  });

  ngOnInit(): void {
    this.load();
  }

  protected setScope(scope: Scope): void {
    if (scope !== this.scope()) {
      this.scope.set(scope);
      this.load();
    }
  }

  protected load(): void {
    this.loading.set(true);
    const request = this.scope() === 'mine' ? this.api.myOrders() : this.api.allOrders();
    request.subscribe({
      next: (rows) => {
        this.orders.set([...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        this.error.set(null);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(describeError(err, 'Could not load orders.'));
      },
    });
  }

  protected create(): void {
    if (this.form.invalid || this.creating()) {
      return;
    }
    const { description, amount } = this.form.getRawValue();
    this.creating.set(true);
    this.api.createOrder({ description: description.trim(), amount: Number(amount) }).subscribe({
      next: () => {
        this.creating.set(false);
        this.form.reset({ description: '', amount: null });
        // New orders belong to the signed-in user, so show them.
        this.scope.set('mine');
        this.load();
      },
      error: (err: unknown) => {
        this.creating.set(false);
        this.error.set(describeError(err, 'Could not create the order.'));
      },
    });
  }

  protected changeStatus(order: Order, value: string): void {
    const status = value as OrderStatus;
    if (status === order.status) {
      return;
    }
    this.busyId.set(order.orderId);
    this.api.updateStatus(order.orderId, status).subscribe({
      next: (updated) => {
        this.orders.update((rows) => rows.map((r) => (r.orderId === updated.orderId ? updated : r)));
        this.busyId.set(null);
        this.error.set(null);
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.error.set(describeError(err, 'Could not update the status.'));
        this.load(); // put the select back to the stored value
      },
    });
  }

  protected remove(order: Order): void {
    this.confirming.set(null);
    this.busyId.set(order.orderId);
    this.api.deleteOrder(order.orderId).subscribe({
      next: () => {
        this.orders.update((rows) => rows.filter((r) => r.orderId !== order.orderId));
        this.busyId.set(null);
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.error.set(describeError(err, 'Could not delete the order.'));
      },
    });
  }
}
