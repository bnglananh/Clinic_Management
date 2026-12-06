import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BillingService } from '../../core/services/billing.service';
import { AuthService } from '../../core/services/auth.service';
import { Bill } from '../../core/models/billing.model';

@Component({
  selector: 'app-vnpay-return',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div class="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5 text-center">
        @if (loading()) {
          <div class="py-8 space-y-3">
            <div class="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <div class="text-sm font-semibold text-slate-700">Đang xác thực giao dịch VNPay...</div>
          </div>
        } @else if (bill() && bill()!.paymentStatus === 'PAID') {
          <div class="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-2xl font-bold">
            ✓
          </div>
          <div>
            <h1 class="text-lg font-bold text-slate-900">Thanh toán VNPay thành công</h1>
            <p class="text-sm text-slate-500 mt-1">Hóa đơn đã được cập nhật trạng thái đã thanh toán.</p>
          </div>
          <div class="bg-slate-50 rounded-xl border border-slate-200 p-4 text-left text-sm space-y-2">
            <div class="flex justify-between">
              <span class="text-slate-500">Mã hóa đơn:</span>
              <span class="font-mono font-semibold text-slate-900">{{ bill()!.billCode }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Số tiền:</span>
              <span class="font-bold text-emerald-700 tabular-nums">{{ bill()!.totalAmount | number : '1.0-0' }}đ</span>
            </div>
            @if (bill()!.vnpayTransactionNo) {
              <div class="flex justify-between">
                <span class="text-slate-500">Mã giao dịch VNPay:</span>
                <span class="font-mono font-semibold text-slate-900">{{ bill()!.vnpayTransactionNo }}</span>
              </div>
            }
            @if (bill()!.vnpayBankCode) {
              <div class="flex justify-between">
                <span class="text-slate-500">Ngân hàng:</span>
                <span class="font-semibold text-slate-900">{{ bill()!.vnpayBankCode }}</span>
              </div>
            }
          </div>
          <button
            type="button"
            (click)="goBackToBilling()"
            class="w-full py-2.5 px-4 rounded-xl bg-teal-600 text-white font-semibold text-sm hover:bg-teal-700 transition"
          >
            Quay lại trang hóa đơn
          </button>
        } @else {
          <div class="w-14 h-14 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center mx-auto text-2xl font-bold">
            ✕
          </div>
          <div>
            <h1 class="text-lg font-bold text-slate-900">Thanh toán VNPay chưa hoàn tất</h1>
            <p class="text-sm text-slate-500 mt-1">{{ errorMessage() || 'Giao dịch đã bị hủy hoặc không hợp lệ.' }}</p>
          </div>
          <button
            type="button"
            (click)="goBackToBilling()"
            class="w-full py-2.5 px-4 rounded-xl bg-slate-800 text-white font-semibold text-sm hover:bg-slate-900 transition"
          >
            Quay lại trang hóa đơn
          </button>
        }
      </div>
    </div>
  `,
})
export class VnPayReturnComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private billingService = inject(BillingService);
  private auth = inject(AuthService);

  loading = signal(true);
  bill = signal<Bill | null>(null);
  errorMessage = signal<string>('');

  ngOnInit(): void {
    const queryParams = this.route.snapshot.queryParams as Record<string, string>;
    if (!queryParams['vnp_TxnRef']) {
      this.loading.set(false);
      this.errorMessage.set('Thiếu thông tin giao dịch VNPay.');
      return;
    }

    this.billingService.submitVnPayReturn(queryParams).subscribe({
      next: (updatedBill) => {
        this.bill.set(updatedBill);
        this.loading.set(false);
        if (updatedBill.paymentStatus !== 'PAID') {
          this.errorMessage.set('Giao dịch đã bị hủy hoặc thanh toán không thành công.');
        }
      },
      error: (err: Error) => {
        this.loading.set(false);
        this.errorMessage.set(err.message || 'Không thể xác thực kết quả thanh toán.');
      },
    });
  }

  goBackToBilling(): void {
    const target = this.auth.currentRole() === 'PATIENT' ? '/patient/billing' : '/reception/billing';
    this.router.navigateByUrl(target);
  }
}
