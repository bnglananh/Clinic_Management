import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Gắn JWT vào mọi request tới /api.
 * Nếu backend trả 401 (token hết hạn) và còn refreshToken thì tự động gọi POST /api/auth/refresh
 * để xoay vòng token và thực hiện lại request gốc; nếu refresh thất bại mới đăng xuất về /auth/login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const isApi = req.url.startsWith('/api');
  const isAuthPublic =
    req.url.startsWith('/api/auth/login') ||
    req.url.startsWith('/api/auth/register') ||
    req.url.startsWith('/api/auth/refresh') ||
    req.url.startsWith('/api/auth/logout');

  const authReq = isApi && token && !isAuthPublic
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && isApi && !isAuthPublic && token) {
        if (auth.refreshToken()) {
          return auth.refreshAccessToken().pipe(
            switchMap((newToken) =>
              next(req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } }))
            ),
            catchError((refreshErr) => {
              auth.handleSessionExpired();
              return throwError(() => refreshErr);
            })
          );
        }
        auth.handleSessionExpired();
      }
      return throwError(() => err);
    })
  );
};
