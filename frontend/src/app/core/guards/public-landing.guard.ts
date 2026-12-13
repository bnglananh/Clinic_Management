import { CanActivateFn } from '@angular/router';

/** Trang chủ hệ thống luôn mở công khai; không tự động chuyển hướng vào bất kỳ phân hệ vai trò nào. */
export const publicLandingGuard: CanActivateFn = () => true;
