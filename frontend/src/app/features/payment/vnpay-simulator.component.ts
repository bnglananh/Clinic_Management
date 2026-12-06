import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-vnpay-simulator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-screen bg-slate-100 flex flex-col justify-between py-8 px-4">
      <div class="max-w-3xl w-full mx-auto">
        <!-- Header VNPay Sandbox -->
        <div class="bg-white rounded-t-2xl border border-slate-200 border-b-0 px-6 py-4 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="px-3 py-1.5 rounded-lg bg-[#005BAA] text-white font-extrabold tracking-tight text-lg">
              VNPAY<span class="text-[#ED1C24]">.</span>
            </div>
            <div>
              <div class="text-sm font-bold text-slate-900">Cổng thanh toán VNPay (Simulator Mode)</div>
              <div class="text-xs text-slate-500">Môi trường mô phỏng Sandbox 2.1.0 phục vụ kiểm thử nội bộ</div>
            </div>
          </div>
          <span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
            TEST SANDBOX
          </span>
        </div>

        <!-- Body -->
        <div class="bg-white rounded-b-2xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-5">
          <!-- Order info -->
          <div class="md:col-span-2 bg-slate-50 p-6 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
            <div class="space-y-4">
              <div class="text-xs font-semibold uppercase tracking-wider text-slate-500">Thông tin đơn hàng</div>
              <div>
                <div class="text-xs text-slate-500">Số tiền thanh toán</div>
                <div class="text-2xl font-extrabold text-[#005BAA] mt-0.5 tabular-nums">
                  {{ displayAmount() | number : '1.0-0' }} VND
                </div>
              </div>
              <div class="pt-3 border-t border-slate-200 space-y-2.5 text-sm">
                <div>
                  <div class="text-xs text-slate-500">Mã giao dịch (vnp_TxnRef)</div>
                  <div class="font-mono font-semibold text-slate-800 break-all">{{ txnRef() }}</div>
                </div>
                <div>
                  <div class="text-xs text-slate-500">Nội dung thanh toán</div>
                  <div class="font-medium text-slate-800">{{ orderInfo() }}</div>
                </div>
                <div>
                  <div class="text-xs text-slate-500">Đơn vị thụ hưởng</div>
                  <div class="font-medium text-slate-800">Phòng khám Smart Clinic EMR</div>
                </div>
              </div>
            </div>

            <div class="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500">
              Giao dịch mô phỏng không trừ tiền thật. Chọn ngân hàng bên cạnh để xác nhận kết quả thanh toán.
            </div>
          </div>

          <!-- Bank & Card Simulator -->
          <div class="md:col-span-3 p-6 space-y-5">
            <div>
              <div class="text-sm font-bold text-slate-900 mb-2">Chọn ngân hàng thanh toán (Demo)</div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                @for (bank of banks; track bank.code) {
                  <button
                    type="button"
                    (click)="selectedBank.set(bank.code)"
                    class="px-3 py-2.5 rounded-xl border text-left transition-all"
                    [class.border-[#005BAA]]="selectedBank() === bank.code"
                    [class.bg-blue-50/70]="selectedBank() === bank.code"
                    [class.ring-2]="selectedBank() === bank.code"
                    [class.ring-blue-200]="selectedBank() === bank.code"
                    [class.border-slate-200]="selectedBank() !== bank.code"
                  >
                    <div class="text-xs font-bold text-slate-900">{{ bank.code }}</div>
                    <div class="text-[11px] text-slate-500 truncate">{{ bank.name }}</div>
                  </button>
                }
              </div>
            </div>

            <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-sm">
              <div class="flex items-center justify-between">
                <span class="text-slate-600">Số thẻ test (NCB):</span>
                <span class="font-mono font-semibold text-slate-900">9704 1985 2619 1432 198</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-600">Chủ thẻ:</span>
                <span class="font-semibold text-slate-900">NGUYEN VAN A</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-600">Mã OTP test:</span>
                <input
                  type="text"
                  [(ngModel)]="otpCode"
                  maxlength="6"
                  class="w-28 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-mono text-center font-semibold text-slate-900 focus:outline-none focus:border-[#005BAA]"
                />
              </div>
            </div>

            <div class="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                (click)="cancelPayment()"
                class="sm:w-1/3 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
              >
                Hủy giao dịch
              </button>
              <button
                type="button"
                (click)="confirmPayment()"
                class="sm:w-2/3 px-4 py-2.5 rounded-xl bg-[#005BAA] text-white font-semibold text-sm hover:bg-[#004a8c] transition shadow-sm"
              >
                Xác nhận thanh toán ({{ displayAmount() | number : '1.0-0' }}đ)
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="text-center text-xs text-slate-400 mt-6">
        Smart Clinic EMR · VNPay Payment Gateway Simulator
      </div>
    </div>
  `,
})
export class VnPaySimulatorComponent implements OnInit {
  private route = inject(ActivatedRoute);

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
    const target = this.returnUrl();
    const url = new URL(target, window.location.origin);
    url.searchParams.set('vnp_TmnCode', this.tmnCode());
    url.searchParams.set('vnp_TxnRef', this.txnRef());
    url.searchParams.set('vnp_Amount', String(this.rawAmount()));
    url.searchParams.set('vnp_OrderInfo', this.orderInfo());
    url.searchParams.set('vnp_BankCode', this.selectedBank());
    url.searchParams.set('vnp_ResponseCode', responseCode);
    url.searchParams.set('vnp_TransactionStatus', responseCode);
    if (transactionNo) {
      url.searchParams.set('vnp_TransactionNo', transactionNo);
    }
    url.searchParams.set('vnp_PayDate', this.formatNow());
    window.location.href = url.toString();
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
