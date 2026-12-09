import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { SessionService } from './session';

/** Adds the Bearer token to /order calls and signs out if the gateway rejects it. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  const secured = req.url.startsWith('/order');
  const token = session.token;

  const outgoing =
    secured && token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (secured && err instanceof HttpErrorResponse && err.status === 401) {
        session.expire('rejected');
      }
      return throwError(() => err);
    }),
  );
};
