import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApiResponse, unwrap } from '../../../core/services/api';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ClinicIconComponent } from '../../../shared/components/clinic-icon/clinic-icon.component';

export interface AuditEventDto {
  entityType: string;
  entityId: string;
  actionType: string;
  actorId: string;
  actorRole: string;
  actionTime: string;
  summary: string;
  clientIp: string;
}

@Component({
  selector: 'app-admin-audit-logs',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ClinicIconComponent],
  template: `
    <app-page-header
      badgeText="KIỂM TOÁN HỆ THỐNG Y TẾ"
      title="Tra Cứu Nhật Ký Kiểm Toán Y Tế"
      subtitle="Theo dõi và đối soát toàn bộ lịch sử thao tác trọng yếu trên hồ sơ bệnh án, hóa đơn viện phí và kho dược."
    ></app-page-header>

    <div class="clinic-card audit-filter-card">
      <div class="audit-tabs">
        <button
          type="button"
          (click)="setMode('ACTION')"
          class="audit-tab-btn"
          [class.active]="mode() === 'ACTION'"
        >
          Theo hành động rủi ro + ngày
        </button>
        <button
          type="button"
          (click)="setMode('ACTOR')"
          class="audit-tab-btn"
          [class.active]="mode() === 'ACTOR'"
        >
          Theo nhân viên + ngày
        </button>
        <button
          type="button"
          (click)="setMode('ENTITY')"
          class="audit-tab-btn"
          [class.active]="mode() === 'ENTITY'"
        >
          Theo bản ghi (EMR / Hóa đơn / Thuốc)
        </button>
      </div>

      <div class="audit-form-grid">
        @if (mode() === 'ACTION') {
          <div class="audit-field">
            <label>Loại hành động</label>
            <select [(ngModel)]="actionType" class="audit-input">
              <option value="LOCK">LOCK (Khóa bệnh án EMR)</option>
              <option value="PAY_CASH">PAY_CASH (Thu tiền mặt)</option>
              <option value="PAY_VIETQR">PAY_VIETQR (Thanh toán VietQR)</option>
              <option value="PAY_VNPAY">PAY_VNPAY (Thanh toán VNPay)</option>
              <option value="DEDUCT_STOCK">DEDUCT_STOCK (Trừ kho thuốc)</option>
              <option value="ADJUST_STOCK">ADJUST_STOCK (Điều chỉnh kho)</option>
              <option value="CANCEL">CANCEL (Hủy lịch / hóa đơn)</option>
              <option value="CREATE">CREATE (Tạo mới)</option>
              <option value="TOGGLE_STATUS">TOGGLE_STATUS (Khóa/mở tài khoản)</option>
            </select>
          </div>
          <div class="audit-field">
            <label>Ngày ghi nhận</label>
            <input type="date" [(ngModel)]="logDate" class="audit-input" />
          </div>
        } @else if (mode() === 'ACTOR') {
          <div class="audit-field">
            <label>Tài khoản thực hiện</label>
            <input type="text" [(ngModel)]="actorId" placeholder="vd: bacsi, letan, admin" class="audit-input" />
          </div>
          <div class="audit-field">
            <label>Ngày ghi nhận</label>
            <input type="date" [(ngModel)]="logDate" class="audit-input" />
          </div>
        } @else {
          <div class="audit-field">
            <label>Loại bản ghi</label>
            <select [(ngModel)]="entityType" class="audit-input">
              <option value="EMR">EMR (Bệnh án)</option>
              <option value="BILL">BILL (Hóa đơn)</option>
              <option value="PHARMACY">PHARMACY (Kho dược)</option>
              <option value="QUEUE">QUEUE (Hàng đợi)</option>
              <option value="APPOINTMENT">APPOINTMENT (Lịch hẹn)</option>
              <option value="ACCOUNT">ACCOUNT (Tài khoản)</option>
            </select>
          </div>
          <div class="audit-field">
            <label>Mã bản ghi</label>
            <input type="text" [(ngModel)]="entityId" placeholder="vd: REC-01, bill-001, DRUG-04" class="audit-input" />
          </div>
        }

        <div class="audit-field">
          <label>Giới hạn kết quả</label>
          <input type="number" [(ngModel)]="limit" min="1" max="500" class="audit-input" />
        </div>

        <div class="audit-field">
          <button type="button" (click)="search()" [disabled]="loading()" class="audit-search-btn">
            <app-clinic-icon name="search" [size]="15" color="#FFFFFF"></app-clinic-icon>
            <span>{{ loading() ? 'Đang tra cứu...' : 'Tra cứu nhật ký' }}</span>
          </button>
        </div>
      </div>

      @if (errorMsg()) {
        <div class="audit-error">{{ errorMsg() }}</div>
      }
    </div>

    <div class="clinic-card audit-table-card">
      <div class="audit-table-bar">
        <span class="audit-count">Kết quả kiểm toán ({{ events().length }} bản ghi)</span>
        <span class="audit-readonly-tag">Lịch sử kiểm toán chỉ đọc · Không cho phép sửa/xóa</span>
      </div>

      <div class="audit-table-wrap">
        <table class="audit-table">
          <thead>
            <tr>
              <th>Thời điểm</th>
              <th>Hành động</th>
              <th>Đối tượng</th>
              <th>Người thực hiện</th>
              <th>IP</th>
              <th>Nội dung chi tiết</th>
            </tr>
          </thead>
          <tbody>
            @for (ev of events(); track $index) {
              <tr>
                <td class="mono muted nowrap">{{ ev.actionTime | date : 'dd/MM/yyyy HH:mm:ss' }}</td>
                <td><span class="action-pill">{{ ev.actionType }}</span></td>
                <td class="mono"><strong>{{ ev.entityType }}</strong> · {{ ev.entityId }}</td>
                <td>
                  <strong>{{ ev.actorId }}</strong>
                  <span class="role-sub">({{ ev.actorRole }})</span>
                </td>
                <td class="mono muted">{{ ev.clientIp || '--' }}</td>
                <td>{{ ev.summary }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="audit-empty">Không có bản ghi kiểm toán nào khớp điều kiện lọc.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [
    `
      .audit-filter-card {
        padding: 20px;
        margin-bottom: 20px;
      }

      .audit-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 16px;
      }

      .audit-tab-btn {
        padding: 8px 15px;
        border-radius: 10px;
        border: 1.5px solid #d7dee6;
        background: #ffffff;
        color: #334155;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .audit-tab-btn.active {
        background: #0e4a55;
        border-color: #0e4a55;
        color: #ffffff;
      }

      .audit-form-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 14px;
        align-items: end;
      }

      .audit-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .audit-field label {
        font-size: 0.78rem;
        font-weight: 600;
        color: #475569;
      }

      .audit-input {
        width: 100%;
        padding: 9px 12px;
        border-radius: 10px;
        border: 1.5px solid #cbd5e1;
        background: #ffffff;
        font-size: 0.86rem;
        color: #1c2733;
        box-sizing: border-box;
      }

      .audit-input:focus {
        outline: none;
        border-color: #0e4a55;
      }

      .audit-search-btn {
        width: 100%;
        padding: 10px 16px;
        border-radius: 10px;
        border: none;
        background: #0e4a55;
        color: #ffffff;
        font-size: 0.86rem;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }

      .audit-search-btn:hover:not(:disabled) {
        opacity: 0.92;
      }

      .audit-error {
        margin-top: 12px;
        padding: 10px 14px;
        border-radius: 10px;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #9b3d45;
        font-size: 0.85rem;
      }

      .audit-table-card {
        overflow: hidden;
      }

      .audit-table-bar {
        padding: 14px 20px;
        border-bottom: 1px solid #e8e2d8;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }

      .audit-count {
        font-size: 0.9rem;
        font-weight: 700;
        color: #1c2733;
      }

      .audit-readonly-tag {
        font-size: 0.78rem;
        color: #64748b;
      }

      .audit-table-wrap {
        overflow-x: auto;
      }

      .audit-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.86rem;
      }

      .audit-table th {
        text-align: left;
        padding: 12px 16px;
        background: #faf8f5;
        border-bottom: 1px solid #e8e2d8;
        font-size: 0.74rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #64748b;
      }

      .audit-table td {
        padding: 12px 16px;
        border-bottom: 1px solid #f1ede6;
        color: #1c2733;
        vertical-align: middle;
      }

      .audit-table tbody tr:hover {
        background: #fcfbf9;
      }

      .mono {
        font-family: 'Consolas', monospace;
        font-size: 0.82rem;
      }

      .muted {
        color: #64748b;
      }

      .nowrap {
        white-space: nowrap;
      }

      .action-pill {
        display: inline-block;
        padding: 3px 9px;
        border-radius: 6px;
        font-size: 0.74rem;
        font-weight: 700;
        background: rgba(14, 74, 85, 0.1);
        color: #0e4a55;
        border: 1px solid rgba(14, 74, 85, 0.22);
      }

      .role-sub {
        margin-left: 6px;
        font-size: 0.76rem;
        color: #64748b;
      }

      .audit-empty {
        text-align: center;
        padding: 40px 16px;
        color: #94a3b8;
      }

      @media (max-width: 900px) {
        .audit-form-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 560px) {
        .audit-form-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class AdminAuditLogsComponent implements OnInit {
  private http = inject(HttpClient);

  mode = signal<'ACTION' | 'ACTOR' | 'ENTITY'>('ACTION');
  actionType = 'LOCK';
  actorId = 'bacsi';
  entityType = 'EMR';
  entityId = 'REC-01';
  logDate = new Date().toISOString().slice(0, 10);
  limit = 50;

  loading = signal(false);
  errorMsg = signal('');
  events = signal<AuditEventDto[]>([]);

  ngOnInit(): void {
    this.search();
  }

  setMode(m: 'ACTION' | 'ACTOR' | 'ENTITY'): void {
    this.mode.set(m);
    this.search();
  }

  search(): void {
    this.loading.set(true);
    this.errorMsg.set('');

    let params = new HttpParams().set('limit', String(this.limit || 50));
    if (this.mode() === 'ACTION') {
      params = params.set('action', this.actionType).set('date', this.logDate);
    } else if (this.mode() === 'ACTOR') {
      params = params.set('actorId', this.actorId.trim()).set('date', this.logDate);
    } else {
      params = params.set('entityType', this.entityType).set('entityId', this.entityId.trim());
    }

    unwrap(this.http.get<ApiResponse<AuditEventDto[]>>('/api/admin/audit-logs', { params })).subscribe({
      next: (list) => {
        this.events.set(list || []);
        this.loading.set(false);
      },
      error: (err) => {
        this.events.set([]);
        this.errorMsg.set(err?.error?.message || 'Không thể tải nhật ký kiểm toán.');
        this.loading.set(false);
      },
    });
  }
}
