import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number; // seconds (auth-service sends 3600 for one hour)
  username: string;
}

export interface Order {
  id: number;
  orderId: string;
  userId: string;
  description: string;
  amount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Credentials {
  username: string;
  password: string;
}

export interface Registration extends Credentials {
  email?: string;
}

/** All calls are same-origin: the gateway serves /auth and /order. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  register(body: Registration): Observable<unknown> {
    return this.http.post('/auth/users/register', body);
  }

  login(body: Credentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/auth/token', body);
  }

  myOrders(): Observable<Order[]> {
    return this.http.get<Order[]>('/order/getOrder');
  }

  allOrders(): Observable<Order[]> {
    return this.http.get<Order[]>('/order');
  }

  createOrder(body: { description: string; amount: number }): Observable<Order> {
    return this.http.post<Order>('/order', body);
  }

  updateStatus(orderId: string, status: OrderStatus): Observable<Order> {
    return this.http.patch<Order>(`/order/${encodeURIComponent(orderId)}/status`, null, {
      params: new HttpParams().set('status', status),
    });
  }

  deleteOrder(orderId: string): Observable<void> {
    return this.http.delete<void>(`/order/${encodeURIComponent(orderId)}`);
  }

  /** True when the gateway reports itself UP. */
  gatewayUp(): Observable<boolean> {
    return this.http.get<{ status?: string }>('/actuator/health').pipe(
      map((h) => h?.status === 'UP'),
      // Spring answers 503 with a JSON body when a dependency is down.
      catchError(() => of(false)),
    );
  }
}

/** Turns the services' assorted error shapes into one readable sentence. */
export function describeError(err: unknown, fallback: string): string {
  if (!(err instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504) {
    return 'The service is unreachable or still starting. Try again in a moment.';
  }
  const body = err.error as { errors?: Record<string, string>; message?: string } | null;
  if (body && typeof body === 'object') {
    if (body.errors && typeof body.errors === 'object') {
      return Object.values(body.errors).join(' · ');
    }
    if (typeof body.message === 'string' && body.message.trim()) {
      return body.message;
    }
  }
  if (err.status === 401) {
    return 'Not authorised.';
  }
  if (err.status === 404) {
    return 'Not found.';
  }
  return fallback;
}
