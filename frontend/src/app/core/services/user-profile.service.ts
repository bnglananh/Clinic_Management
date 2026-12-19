import { Injectable, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { UserProfile, UpdateProfilePayload, ChangePasswordPayload } from '../models/user-profile.model';
import { ApiResponse, unwrap } from './api';
import { AuthService, apiErrorMessage } from './auth.service';

/**
 * Hồ sơ cá nhân của bệnh nhân đang đăng nhập, đọc/ghi MongoDB qua /api/profile.
 * Backend tự xác định người dùng từ JWT nên không truyền userId.
 */
@Injectable({
  providedIn: 'root',
})
export class UserProfileService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  private profileSignal = signal<UserProfile | null>(null);
  public readonly profile = this.profileSignal.asReadonly();

  constructor() {
    // Tải lại khi đăng nhập / đổi tài khoản
    effect(() => {
      const user = this.authService.currentUser();
      if (user?.role === 'PATIENT') {
        this.getProfile().subscribe();
      } else {
        this.profileSignal.set(null);
      }
    });
  }

  getProfile(): Observable<UserProfile | null> {
    if (!this.authService.isAuthenticated()) return of(null);
    return unwrap(this.http.get<ApiResponse<UserProfile>>('/api/profile')).pipe(
      tap((p) => this.profileSignal.set(p)),
      catchError(() => of(this.profileSignal()))
    );
  }

  updateProfile(payload: UpdateProfilePayload): Observable<UserProfile> {
    const email = (payload.email ?? '').trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return throwError(() => new Error('Địa chỉ email không đúng định dạng hợp lệ.'));
    }
    const phoneClean = (payload.phone ?? '').replace(/\s+/g, '');
    if (!/^(0|84)(3|5|7|8|9)[0-9]{8}$/.test(phoneClean)) {
      return throwError(() => new Error('Số điện thoại không đúng định dạng di động Việt Nam.'));
    }

    const body: UpdateProfilePayload = {
      ...payload,
      fullName: (payload.fullName ?? '').trim(),
      phone: phoneClean,
      email: email.toLowerCase(),
      address: (payload.address ?? '').trim(),
      identityCardNumber: (payload.identityCardNumber ?? '').trim(),
      healthInsuranceNumber: (payload.healthInsuranceNumber ?? '').trim(),
      allergies: (payload.allergies ?? '').trim(),
      medicalNotes: (payload.medicalNotes ?? '').trim(),
      emergencyContactName: (payload.emergencyContactName ?? '').trim(),
      emergencyContactPhone: (payload.emergencyContactPhone ?? '').trim(),
    };
    return unwrap(this.http.put<ApiResponse<UserProfile>>('/api/profile', body)).pipe(
      tap((saved) => this.applySaved(saved)),
      catchError((err) => throwError(() => new Error(apiErrorMessage(err, 'Không cập nhật được hồ sơ.'))))
    );
  }

  changePassword(payload: ChangePasswordPayload): Observable<void> {
    if (payload.newPassword !== payload.confirmPassword) {
      return throwError(() => new Error('Mật khẩu mới và xác nhận mật khẩu không trùng khớp.'));
    }
    if (payload.newPassword === payload.currentPassword) {
      return throwError(() => new Error('Mật khẩu mới không được trùng với mật khẩu hiện tại.'));
    }
    // Cùng chính sách với backend (ChangePasswordRequest): >= 8 ký tự, có hoa, thường, số và ký tự đặc biệt
    if (payload.newPassword.length < 8 || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/.test(payload.newPassword)) {
      return throwError(() => new Error('Mật khẩu mới tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.'));
    }
    // Backend kiểm tra mật khẩu hiện tại bằng BCrypt rồi lưu hash mới vào MongoDB
    return this.http.put<ApiResponse<null>>('/api/profile/change-password', payload).pipe(
      map(() => void 0),
      catchError((err) => throwError(() => new Error(apiErrorMessage(err, 'Đổi mật khẩu thất bại.'))))
    );
  }

  updateAvatar(avatarUrl: string): Observable<UserProfile> {
    return unwrap(this.http.post<ApiResponse<UserProfile>>('/api/profile/avatar', { avatarUrl })).pipe(
      tap((saved) => this.applySaved(saved)),
      catchError((err) => throwError(() => new Error(apiErrorMessage(err, 'Không cập nhật được ảnh đại diện.'))))
    );
  }

  private applySaved(profile: UserProfile): void {
    this.profileSignal.set(profile);
    const currentUser = this.authService.currentUser();
    if (currentUser && currentUser.role === 'PATIENT') {
      this.authService.updateCurrentUser({
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        avatarUrl: profile.avatarUrl,
      });
    }
  }
}
