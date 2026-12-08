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
    <div class="ret-page">
      <div class="ret-card">
        @if (loading()) {
          <div class="ret-loading">
            <div class="ret-spinner"></div>
            <div class="ret-loading-text">Đang xác thực giao dịch VNPay...</div>
          </div>
        } @else if (bill() && bill()!.paymentStatus === 'PAID') {
          <div class="ret-icon success">✓</div>
          <h1 class="ret-title">Thanh toán VNPay thành công</h1>
          <p class="ret-desc">Hóa đơn đã được cập nhật trạng thái đã thanh toán và tự động trừ kho thuốc.</p>

          <div class="ret-summary">
            <div class="ret-row">
              <span class="ret-label">Mã hóa đơn:</span>
              <span class="ret-val ret-mono">{{ bill()!.billCode }}</span>
            </div>
            <div class="ret-row">
              <span class="ret-label">Số tiền:</span>
              <span class="ret-val ret-amount">{{ bill()!.totalAmount | number : '1.0-0' }}đ</span>
            </div>
            @if (bill()!.vnpayTransactionNo) {
              <div class="ret-row">
                <span class="ret-label">Mã giao dịch VNPay:</span>
                <span class="ret-val ret-mono">{{ bill()!.vnpayTransactionNo }}</span>
              </div>
            }
            @if (bill()!.vnpayBankCode) {
              <div class="ret-row">
                <span class="ret-label">Ngân hàng:</span>
                <span class="ret-val">{{ bill()!.vnpayBankCode }}</span>
              </div>
            }
          </div>

          <button type="button" (click)="goBackToBilling()" class="ret-btn primary">
            Quay lại trang hóa đơn
          </button>
        } @else {
          <div class="ret-icon error">✕</div>
          <h1 class="ret-title">Thanh toán VNPay chưa hoàn tất</h1>
          <p class="ret-desc">{{ errorMessage() || 'Giao dịch đã bị hủy hoặc không hợp lệ.' }}</p>

          <button type="button" (click)="goBackToBilling()" class="ret-btn dark">
            Quay lại trang hóa đơn
          </button>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .ret-page {
        min-height: 100vh;
        background: #f6f3ec;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px 16px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }

      .ret-card {
        width: 100%;
        max-width: 440px;
        background: #ffffff;
        border-radius: 18px;
        border: 1px solid #e5dfd3;
        box-shadow: 0 18px 40px rgba(28, 39, 51, 0.08);
        padding: 32px 28px;
        text-align: center;
      }

      .ret-loading {
        padding: 28px 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
      }

      .ret-spinner {
        width: 42px;
        height: 42px;
        border: 4px solid #e2e8f0;
        border-top-color: #0e4a55;
        border-radius: 50%;
        animation: ret-spin 0.8s linear infinite;
      }

      @keyframes ret-spin {
        to {
          transform: rotate(360deg);
        }
      }

      .ret-loading-text {
        font-size: 0.92rem;
        font-weight: 600;
        color: #334155;
      }

      .ret-icon {
        width: 60px;
        height: 60px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 0 auto 16px;
        font-size: 1.7rem;
        font-weight: 800;
      }

      .ret-icon.success {
        background: rgba(94, 139, 126, 0.16);
        color: #2f6f5e;
      }

      .ret-icon.error {
        background: rgba(155, 61, 69, 0.14);
        color: #9b3d45;
      }

      .ret-title {
        font-size: 1.2rem;
        font-weight: 700;
        color: #1c2733;
        margin: 0 0 6px;
      }

      .ret-desc {
        font-size: 0.88rem;
        color: #64748b;
        margin: 0 0 22px;
        line-height: 1.5;
      }

      .ret-summary {
        background: #faf8f5;
        border: 1px solid #e8e2d8;
        border-radius: 12px;
        padding: 16px;
        text-align: left;
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 22px;
        font-size: 0.86rem;
      }

      .ret-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }

      .ret-label {
        color: #64748b;
      }

      .ret-val {
        font-weight: 700;
        color: #1c2733;
      }

      .ret-mono {
        font-family: 'Consolas', monospace;
      }

      .ret-amount {
        color: #0e4a55;
        font-size: 0.96rem;
      }

      .ret-btn {
        width: 100%;
        padding: 12px 18px;
        border-radius: 12px;
        border: none;
        font-size: 0.9rem;
        font-weight: 700;
        cursor: pointer;
        color: #ffffff;
        transition: opacity 0.15s ease;
      }

      .ret-btn:hover {
        opacity: 0.92;
      }

      .ret-btn.primary {
        background: #0e4a55;
      }

      .ret-btn.dark {
        background: #1c2733;
      }
    `,
  ],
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
