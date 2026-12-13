import { Injectable, signal, computed, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, ReplaySubject, of, catchError, map, switchMap, tap, throwError } from 'rxjs';
import { Bill, PaymentMethod, PaymentStatus, VnPayUrlResponse, VietQrResponse } from '../models/billing.model';
import { ApiResponse, unwrap } from './api';
import { AuthService, apiErrorMessage } from './auth.service';

/** Hóa đơn viện phí (MongoDB collection bills); mỗi lần thu tiền được ghi audit log ở Cassandra. */
@Injectable({
  providedIn: 'root',
})
export class BillingService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private billsSignal = signal<Bill[]>([]);
  public readonly bills = this.billsSignal.asReadonly();

  public readonly pendingCount = computed(
    () => this.billsSignal().filter((b) => b.paymentStatus === 'UNPAID').length
  );
  public readonly paidTodayTotal = computed(() =>
    this.billsSignal()
      .filter((b) => b.paymentStatus === 'PAID')
      .reduce((sum, b) => sum + b.totalAmount, 0)
  );

  constructor() {
    effect(() => {
      this.auth.currentUser();
      this.getBills().subscribe();
    });
  }

  getBills(statusFilter?: PaymentStatus): Observable<Bill[]> {
    const user = this.auth.currentUser();
    if (!user || !this.auth.isAuthenticated()) {
      this.billsSignal.set([]);
      return of([]);
    }
    // Bệnh nhân chỉ xem hóa đơn của chính mình
    const url = user.role === 'PATIENT' ? `/api/billing/patient/${user.id}` : '/api/billing';
    return unwrap(this.http.get<ApiResponse<Bill[]>>(url)).pipe(
      tap((list) => this.billsSignal.set(list)),
      map((list) => (statusFilter ? list.filter((b) => b.paymentStatus === statusFilter) : list)),
      catchError(() => of(this.billsSignal()))
    );
  }

  getBillById(id: string): Observable<Bill | undefined> {
    return unwrap(this.http.get<ApiResponse<Bill>>(`/api/billing/${id}`)).pipe(
      map((b) => b ?? undefined),
      catchError(() => of(this.billsSignal().find((b) => b.id === id)))
    );
  }

  /**
   * Thu tiền mặt tại quầy.
   */
  processPayment(params: {
    billId: string;
    paymentMethod: PaymentMethod;
    cashReceived?: number;
    cashChange?: number;
    cashierName?: string;
  }): Observable<Bill> {
    const cashierName = params.cashierName || this.auth.currentUser()?.fullName;

    const request: Observable<Bill> = unwrap(
      this.http.post<ApiResponse<Bill>>(`/api/billing/${params.billId}/pay-cash`, {
        paymentMethod: 'CASH',
        cashReceived: params.cashReceived,
        cashierName,
      })
    );

    const result = new ReplaySubject<Bill>(1);
    request
      .pipe(
        tap((bill) => this.billsSignal.update((list) => list.map((b) => (b.id === bill.id ? bill : b)))),
        catchError((err) => throwError(() => new Error(apiErrorMessage(err, 'Thanh toán thất bại.'))))
      )
      .subscribe(result);
    return result.asObservable();
  }

  /**
   * Khởi tạo URL thanh toán VNPay cho hóa đơn.
   */
  createVnPayUrl(billId: string): Observable<VnPayUrlResponse> {
    return unwrap(this.http.post<ApiResponse<VnPayUrlResponse>>(`/api/billing/${billId}/vnpay`, {})).pipe(
      catchError((err) => throwError(() => new Error(apiErrorMessage(err, 'Không thể tạo liên kết VNPay.'))))
    );
  }

  createVietQr(billId: string): Observable<VietQrResponse> {
    return unwrap(this.http.post<ApiResponse<VietQrResponse>>(`/api/billing/${billId}/vietqr`, {})).pipe(
      catchError((err) => throwError(() => new Error(apiErrorMessage(err, 'Không thể tạo mã QR VietQR.'))))
    );
  }

  confirmVietQrPayment(billId: string, reference?: string): Observable<Bill> {
    return unwrap(this.http.post<ApiResponse<Bill>>(`/api/billing/${billId}/vietqr/confirm`, {
      vietQrReference: reference,
      cashierName: this.auth.currentUser()?.fullName,
    })).pipe(
      tap((bill) => this.billsSignal.update((list) => list.map((item) => item.id === bill.id ? bill : item))),
      catchError((err) => throwError(() => new Error(apiErrorMessage(err, 'Không thể xác nhận thanh toán VietQR.'))))
    );
  }

  /**
   * Gửi toàn bộ tham số callback từ VNPay về backend để xác thực chữ ký và cập nhật hóa đơn.
   */
  submitVnPayReturn(params: Record<string, string>): Observable<Bill> {
    return unwrap(this.http.post<ApiResponse<Bill>>('/api/billing/vnpay-return', params)).pipe(
      tap((bill) => {
        this.billsSignal.update((list) => {
          const exists = list.some((b) => b.id === bill.id);
          return exists ? list.map((b) => (b.id === bill.id ? bill : b)) : [bill, ...list];
        });
      }),
      catchError((err) => throwError(() => new Error(apiErrorMessage(err, 'Xác nhận thanh toán VNPay thất bại.'))))
    );
  }
}
