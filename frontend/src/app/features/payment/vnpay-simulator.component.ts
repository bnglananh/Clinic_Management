import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { ApiResponse, unwrap } from '../../core/services/api';

@Component({
  selector: 'app-vnpay-simulator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="vnp-page">
      <div class="vnp-shell">
        <!-- Header VNPay Sandbox -->
        <div class="vnp-header">
          <div class="vnp-brand">
            <div class="vnp-logo">VNPAY<span class="vnp-dot">.</span></div>
            <div class="vnp-brand-text">
              <div class="vnp-title">Cổng thanh toán VNPay (Simulator Mode)</div>
              <div class="vnp-subtitle">Môi trường mô phỏng Sandbox 2.1.0 phục vụ kiểm thử nội bộ</div>
            </div>
          </div>
          <span class="vnp-badge">TEST SANDBOX</span>
        </div>

        <!-- Body -->
        <div class="vnp-body">
          <!-- Order info -->
          <div class="vnp-order-col">
            <div class="vnp-order-top">
              <div class="vnp-section-label">THÔNG TIN ĐƠN HÀNG</div>
              <div class="vnp-amount-block">
                <div class="vnp-field-label">Số tiền thanh toán</div>
                <div class="vnp-amount tabular-nums">{{ displayAmount() | number : '1.0-0' }} VND</div>
              </div>

              <div class="vnp-divider"></div>

              <div class="vnp-meta-list">
                <div class="vnp-meta-item">
                  <div class="vnp-field-label">Mã giao dịch (vnp_TxnRef)</div>
                  <div class="vnp-field-value vnp-mono">{{ txnRef() }}</div>
                </div>
                <div class="vnp-meta-item">
                  <div class="vnp-field-label">Nội dung thanh toán</div>
                  <div class="vnp-field-value">{{ orderInfo() }}</div>
                </div>
                <div class="vnp-meta-item">
                  <div class="vnp-field-label">Đơn vị thụ hưởng</div>
                  <div class="vnp-field-value">Phòng khám Smart Clinic EMR</div>
                </div>
              </div>
            </div>

            <div class="vnp-order-note">
              Giao dịch mô phỏng không trừ tiền thật. Chọn ngân hàng bên cạnh để xác nhận kết quả thanh toán.
            </div>
          </div>

          <!-- Bank & Card Simulator -->
          <div class="vnp-form-col">
            <div>
              <div class="vnp-form-heading">Chọn ngân hàng thanh toán (Demo)</div>
              <div class="vnp-bank-grid">
                @for (bank of banks; track bank.code) {
                  <button
                    type="button"
                    (click)="selectedBank.set(bank.code)"
                    class="vnp-bank-btn"
                    [class.active]="selectedBank() === bank.code"
                  >
                    <span class="vnp-bank-code">{{ bank.code }}</span>
                    <span class="vnp-bank-name">{{ bank.name }}</span>
                  </button>
                }
              </div>
            </div>

            <div class="vnp-card-box">
              <div class="vnp-card-row">
                <span class="vnp-card-label">Số thẻ test (NCB):</span>
                <span class="vnp-card-val vnp-mono">9704 1985 2619 1432 198</span>
              </div>
              <div class="vnp-card-row">
                <span class="vnp-card-label">Chủ thẻ:</span>
                <span class="vnp-card-val">NGUYEN VAN A</span>
              </div>
              <div class="vnp-card-row">
                <span class="vnp-card-label">Mã OTP test:</span>
                <input
                  type="text"
                  [(ngModel)]="otpCode"
                  maxlength="6"
                  class="vnp-otp-input"
                />
              </div>
            </div>

            <div class="vnp-actions">
              <button type="button" (click)="cancelPayment()" class="vnp-btn-cancel">
                Hủy giao dịch
              </button>
              <button type="button" (click)="confirmPayment()" class="vnp-btn-confirm">
                Xác nhận thanh toán ({{ displayAmount() | number : '1.0-0' }}đ)
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="vnp-footer">Smart Clinic EMR · VNPay Payment Gateway Simulator</div>
    </div>
  `,
  styles: [
    `
      .vnp-page {
        min-height: 100vh;
        background: linear-gradient(135deg, #f1f5f9 0%, #e8eff5 100%);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 40px 16px 24px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #1e293b;
        box-sizing: border-box;
      }

      .vnp-shell {
        width: 100%;
        max-width: 820px;
        background: #ffffff;
        border-radius: 18px;
        border: 1px solid #dbe4ee;
        box-shadow: 0 18px 45px rgba(15, 23, 42, 0.08);
        overflow: hidden;
      }

      .vnp-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 20px 26px;
        border-bottom: 1px solid #e2e8f0;
        background: #ffffff;
        flex-wrap: wrap;
      }

      .vnp-brand {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .vnp-logo {
        padding: 8px 14px;
        border-radius: 10px;
        background: #005baa;
        color: #ffffff;
        font-weight: 800;
        font-size: 1.15rem;
        letter-spacing: -0.02em;
      }

      .vnp-dot {
        color: #ed1c24;
      }

      .vnp-title {
        font-size: 0.98rem;
        font-weight: 700;
        color: #0f172a;
      }

      .vnp-subtitle {
        font-size: 0.78rem;
        color: #64748b;
        margin-top: 2px;
      }

      .vnp-badge {
        padding: 5px 12px;
        border-radius: 999px;
        background: #fef3c7;
        color: #92400e;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.04em;
      }

      .vnp-body {
        display: grid;
        grid-template-columns: 2fr 3fr;
      }

      .vnp-order-col {
        background: #f8fafc;
        padding: 26px;
        border-right: 1px solid #e2e8f0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 24px;
      }

      .vnp-section-label {
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: #64748b;
        margin-bottom: 14px;
      }

      .vnp-field-label {
        font-size: 0.76rem;
        color: #64748b;
        margin-bottom: 3px;
      }

      .vnp-amount {
        font-size: 1.75rem;
        font-weight: 800;
        color: #005baa;
        line-height: 1.2;
      }

      .vnp-divider {
        height: 1px;
        background: #e2e8f0;
        margin: 18px 0;
      }

      .vnp-meta-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .vnp-field-value {
        font-size: 0.88rem;
        font-weight: 600;
        color: #1e293b;
        word-break: break-word;
      }

      .vnp-mono {
        font-family: 'Consolas', 'Courier New', monospace;
      }

      .vnp-order-note {
        padding-top: 14px;
        border-top: 1px solid #e2e8f0;
        font-size: 0.76rem;
        line-height: 1.5;
        color: #64748b;
      }

      .vnp-form-col {
        padding: 26px;
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .vnp-form-heading {
        font-size: 0.92rem;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 12px;
      }

      .vnp-bank-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }

      .vnp-bank-btn {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 3px;
        padding: 11px 12px;
        border-radius: 12px;
        border: 1.5px solid #e2e8f0;
        background: #ffffff;
        cursor: pointer;
        text-align: left;
        transition: all 0.16s ease;
      }

      .vnp-bank-btn:hover {
        border-color: #93c5fd;
        background: #f8fbff;
      }

      .vnp-bank-btn.active {
        border-color: #005baa;
        background: #eff6ff;
        box-shadow: 0 0 0 3px rgba(0, 91, 170, 0.14);
      }

      .vnp-bank-code {
        font-size: 0.8rem;
        font-weight: 700;
        color: #0f172a;
      }

      .vnp-bank-name {
        font-size: 0.72rem;
        color: #64748b;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        width: 100%;
      }

      .vnp-card-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        font-size: 0.86rem;
      }

      .vnp-card-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .vnp-card-label {
        color: #475569;
      }

      .vnp-card-val {
        font-weight: 700;
        color: #0f172a;
      }

      .vnp-otp-input {
        width: 116px;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1.5px solid #cbd5e1;
        background: #ffffff;
        font-family: 'Consolas', monospace;
        font-size: 0.92rem;
        font-weight: 700;
        text-align: center;
        color: #0f172a;
        outline: none;
      }

      .vnp-otp-input:focus {
        border-color: #005baa;
        box-shadow: 0 0 0 3px rgba(0, 91, 170, 0.14);
      }

      .vnp-actions {
        display: flex;
        gap: 12px;
        margin-top: 4px;
      }

      .vnp-btn-cancel {
        flex: 1;
        padding: 12px 16px;
        border-radius: 12px;
        border: 1.5px solid #cbd5e1;
        background: #ffffff;
        color: #334155;
        font-size: 0.88rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease;
      }

      .vnp-btn-cancel:hover {
        background: #f1f5f9;
      }

      .vnp-btn-confirm {
        flex: 2;
        padding: 12px 18px;
        border-radius: 12px;
        border: none;
        background: #005baa;
        color: #ffffff;
        font-size: 0.9rem;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 6px 16px rgba(0, 91, 170, 0.24);
        transition: background 0.15s ease, transform 0.1s ease;
      }

      .vnp-btn-confirm:hover {
        background: #00498a;
      }

      .vnp-btn-confirm:active {
        transform: translateY(1px);
      }

      .vnp-footer {
        margin-top: 24px;
        font-size: 0.78rem;
        color: #94a3b8;
        text-align: center;
      }

      @media (max-width: 720px) {
        .vnp-body {
          grid-template-columns: 1fr;
        }
        .vnp-order-col {
          border-right: none;
          border-bottom: 1px solid #e2e8f0;
        }
        .vnp-bank-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .vnp-actions {
          flex-direction: column-reverse;
        }
      }
    `,
  ],
})
export class VnPaySimulatorComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private http = inject(HttpClient);

  readonly banks = [
    { code: 'NCB', name: 'Ngân hàng NCB (Test)' },
    { code: 'VIETCOMBANK', name: 'Vietcombank' },
    { code: 'VIETINBANK', name: 'VietinBank' },
    { code: 'BIDV', name: 'BIDV' },
    { code: 'MBBANK', name: 'MB Bank' },
    { code: 'VNPAYQR', name: 'Ứng dụng VNPAY-QR' },
  ];

  selectedBank = signal<string>('NCB');
  otpCode = '123456';

  txnRef = signal<string>('');
  rawAmount = signal<number>(0);
  orderInfo = signal<string>('Thanh toán viện phí');
  returnUrl = signal<string>('/payment/vnpay-return');
  tmnCode = signal<string>('SMARTCLINIC');

  displayAmount = computed(() => Math.round(this.rawAmount() / 100));

  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap;
    this.txnRef.set(q.get('vnp_TxnRef') || `VNP${Date.now()}`);
    this.rawAmount.set(Number(q.get('vnp_Amount') || '0'));
    this.orderInfo.set(q.get('vnp_OrderInfo') || 'Thanh toán viện phí');
    this.returnUrl.set(q.get('vnp_ReturnUrl') || `${window.location.origin}/payment/vnpay-return`);
    this.tmnCode.set(q.get('vnp_TmnCode') || 'SMARTCLINIC');
  }

  confirmPayment(): void {
    this.redirectBack('00', `VNP${Date.now().toString().slice(-8)}`);
  }

  cancelPayment(): void {
    this.redirectBack('24', '');
  }

  private redirectBack(responseCode: string, transactionNo: string): void {
    const params: Record<string, string> = {
      vnp_TmnCode: this.tmnCode(),
      vnp_TxnRef: this.txnRef(),
      vnp_Amount: String(this.rawAmount()),
      vnp_OrderInfo: this.orderInfo(),
      vnp_BankCode: this.selectedBank(),
      vnp_ResponseCode: responseCode,
      vnp_TransactionStatus: responseCode,
      vnp_PayDate: this.formatNow(),
    };
    if (transactionNo) {
      params['vnp_TransactionNo'] = transactionNo;
    }

    const target = this.returnUrl();
    const base = new URL(target, window.location.origin);
    const cleanBase = `${base.origin}${base.pathname}`;

    // Yêu cầu backend ký HMAC-SHA512 cho callback simulator để kiểm chứng đầy đủ chữ ký ở /vnpay-return
    unwrap(
      this.http.post<ApiResponse<{ signedQuery: string }>>('/api/billing/vnpay-simulator/sign', params)
    ).subscribe({
      next: (res) => {
        window.location.href = `${cleanBase}?${res.signedQuery}`;
      },
      error: () => {
        Object.entries(params).forEach(([k, v]) => base.searchParams.set(k, v));
        window.location.href = base.toString();
      },
    });
  }

  private formatNow(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      d.getFullYear() +
      pad(d.getMonth() + 1) +
      pad(d.getDate()) +
      pad(d.getHours()) +
      pad(d.getMinutes()) +
      pad(d.getSeconds())
    );
  }
}
