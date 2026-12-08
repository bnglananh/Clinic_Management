import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApiResponse, unwrap } from '../../../core/services/api';
import { AuthService } from '../../../core/services/auth.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ClinicIconComponent } from '../../../shared/components/clinic-icon/clinic-icon.component';

export interface ClinicalRoomOrder {
  recordId: string;
  visitId: string;
  visitCode: string;
  ticketNumber: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  patientGender: string;
  patientDob: string;
  orderingDoctorName: string;
  orderingRoomName: string;
  serviceIndex: number;
  category: string;
  serviceName: string;
  roomName: string;
  status: 'PENDING' | 'COMPLETED';
  result?: string;
  performedBy?: string;
  completedAt?: string;
  visitDate?: string;
}

@Component({
  selector: 'app-doctor-clinical-room',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ClinicIconComponent],
  template: `
    <app-page-header
      badgeText="PHÒNG TIẾP NHẬN CẬN LÂM SÀNG"
      title="Tiếp Nhận & Trả Kết Quả Cận Lâm Sàng"
      subtitle="Danh sách bệnh nhân được bác sĩ khám chỉ định chuyển tới phòng xét nghiệm, siêu âm, chẩn đoán hình ảnh."
    >
      <div actions>
        <button type="button" class="cls-refresh-btn" (click)="loadOrders()" [disabled]="loading()">
          <app-clinic-icon name="activity" [size]="15"></app-clinic-icon>
          <span>{{ loading() ? 'Đang tải...' : 'Làm mới danh sách' }}</span>
        </button>
      </div>
    </app-page-header>

    <!-- Bộ lọc theo phòng chức năng & trạng thái -->
    <div class="clinic-card cls-filter-card">
      <div class="cls-filter-grid">
        <div class="cls-field">
          <label>Phòng tiếp nhận CLS</label>
          <select [(ngModel)]="selectedRoom" (ngModelChange)="loadOrders()" class="cls-input">
            <option value="">Tất cả phòng cận lâm sàng</option>
            <option value="Phòng Xét Nghiệm">Phòng Xét Nghiệm</option>
            <option value="Phòng Chẩn Đoán Hình Ảnh">Phòng Chẩn Đoán Hình Ảnh</option>
            <option value="Phòng Thăm Dò Chức Năng">Phòng Thăm Dò Chức Năng</option>
            @for (r of extraRooms(); track r) {
              <option [value]="r">{{ r }}</option>
            }
          </select>
        </div>

        <div class="cls-field">
          <label>Trạng thái thực hiện</label>
          <div class="cls-status-tabs">
            <button
              type="button"
              class="cls-tab"
              [class.active]="selectedStatus() === 'PENDING'"
              (click)="setStatus('PENDING')"
            >
              Chờ thực hiện
            </button>
            <button
              type="button"
              class="cls-tab"
              [class.active]="selectedStatus() === 'COMPLETED'"
              (click)="setStatus('COMPLETED')"
            >
              Đã trả kết quả
            </button>
            <button
              type="button"
              class="cls-tab"
              [class.active]="selectedStatus() === 'ALL'"
              (click)="setStatus('ALL')"
            >
              Tất cả
            </button>
          </div>
        </div>
      </div>

      @if (feedbackMsg()) {
        <div class="cls-feedback">{{ feedbackMsg() }}</div>
      }
    </div>

    <!-- Danh sách bệnh nhân được chuyển tới -->
    <div class="clinic-card cls-table-card">
      <div class="cls-table-bar">
        <span class="cls-count">Phiếu chỉ định nhận tại phòng ({{ orders().length }} lượt)</span>
        <span class="cls-hint">Khi tất cả dịch vụ của bệnh nhân hoàn tất, hệ thống tự động báo Kết quả sẵn sàng về bác sĩ chỉ định.</span>
      </div>

      <div class="cls-table-wrap">
        <table class="cls-table">
          <thead>
            <tr>
              <th>STT / Mã lượt</th>
              <th>Bệnh nhân</th>
              <th>Chỉ định từ</th>
              <th>Dịch vụ CLS & Phòng nhận</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            @for (ord of orders(); track ord.recordId + '-' + ord.serviceIndex) {
              <tr>
                <td>
                  <div class="cls-ticket">{{ ord.ticketNumber || '--' }}</div>
                  <div class="cls-sub mono">{{ ord.visitCode }}</div>
                </td>
                <td>
                  <div class="cls-patient">{{ ord.patientName }}</div>
                  <div class="cls-sub">{{ ord.patientCode }} · {{ ord.patientGender }}</div>
                </td>
                <td>
                  <div class="cls-doc">{{ ord.orderingDoctorName }}</div>
                  <div class="cls-sub">{{ ord.orderingRoomName }}</div>
                </td>
                <td>
                  <div class="cls-svc">{{ ord.serviceName }}</div>
                  <div class="cls-room-tag">{{ ord.roomName }} · {{ ord.category }}</div>
                  @if (ord.result) {
                    <div class="cls-result-preview">KQ: {{ ord.result }}</div>
                  }
                </td>
                <td>
                  <span class="cls-pill" [class.done]="ord.status === 'COMPLETED'">
                    {{ ord.status === 'COMPLETED' ? 'Đã trả kết quả' : 'Chờ thực hiện' }}
                  </span>
                </td>
                <td>
                  @if (ord.status === 'PENDING') {
                    <button type="button" class="cls-btn-enter" (click)="openResultModal(ord)">
                      Nhập & Trả kết quả
                    </button>
                  } @else {
                    <span class="cls-done-meta">{{ ord.completedAt || 'Hoàn tất' }}</span>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="cls-empty">
                  Hiện chưa có bệnh nhân nào được chuyển tới phòng cận lâm sàng theo bộ lọc này.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal nhập kết quả CLS -->
    @if (activeOrder(); as ord) {
      <div class="cls-modal-backdrop" (click)="activeOrder.set(null)">
        <div class="cls-modal" (click)="$event.stopPropagation()">
          <div class="cls-modal-head">
            <div>
              <h3 class="cls-modal-title">Nhập Kết Quả Cận Lâm Sàng</h3>
              <div class="cls-modal-sub">
                {{ ord.patientName }} ({{ ord.patientCode }}) · {{ ord.serviceName }}
              </div>
            </div>
            <button type="button" class="cls-close" (click)="activeOrder.set(null)">✕</button>
          </div>

          <div class="cls-modal-body">
            <label>Kết luận / Chỉ số xét nghiệm - CĐHA (*)</label>
            <textarea
              [(ngModel)]="resultInput"
              rows="4"
              placeholder="Nhập kết quả chi tiết (ví dụ: Nhịp xoang đều 76 l/p, không thấy bất thường ST-T...)"
              class="cls-textarea"
            ></textarea>
          </div>

          <div class="cls-modal-foot">
            <button type="button" class="cls-btn-cancel" (click)="activeOrder.set(null)">Hủy</button>
            <button
              type="button"
              class="cls-btn-submit"
              [disabled]="submitting() || !resultInput.trim()"
              (click)="submitResult()"
            >
              {{ submitting() ? 'Đang lưu...' : 'Xác nhận trả kết quả về Bác sĩ' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .cls-refresh-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 9px 16px;
        border-radius: 10px;
        border: 1.5px solid #0e4a55;
        background: #ffffff;
        color: #0e4a55;
        font-size: 0.85rem;
        font-weight: 700;
        cursor: pointer;
      }

      .cls-filter-card {
        padding: 18px 20px;
        margin-bottom: 18px;
      }

      .cls-filter-grid {
        display: grid;
        grid-template-columns: 1fr 1.2fr;
        gap: 16px;
        align-items: end;
      }

      .cls-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .cls-field label {
        font-size: 0.78rem;
        font-weight: 600;
        color: #475569;
      }

      .cls-input {
        padding: 9px 12px;
        border-radius: 10px;
        border: 1.5px solid #cbd5e1;
        background: #ffffff;
        font-size: 0.86rem;
        color: #1c2733;
      }

      .cls-status-tabs {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }

      .cls-tab {
        padding: 8px 14px;
        border-radius: 10px;
        border: 1.5px solid #d7dee6;
        background: #ffffff;
        color: #334155;
        font-size: 0.84rem;
        font-weight: 600;
        cursor: pointer;
      }

      .cls-tab.active {
        background: #0e4a55;
        border-color: #0e4a55;
        color: #ffffff;
      }

      .cls-feedback {
        margin-top: 12px;
        padding: 10px 14px;
        border-radius: 10px;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        color: #065f46;
        font-size: 0.85rem;
        font-weight: 600;
      }

      .cls-table-card {
        overflow: hidden;
      }

      .cls-table-bar {
        padding: 14px 20px;
        border-bottom: 1px solid #e8e2d8;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }

      .cls-count {
        font-size: 0.92rem;
        font-weight: 700;
        color: #1c2733;
      }

      .cls-hint {
        font-size: 0.78rem;
        color: #64748b;
      }

      .cls-table-wrap {
        overflow-x: auto;
      }

      .cls-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.86rem;
      }

      .cls-table th {
        text-align: left;
        padding: 12px 16px;
        background: #faf8f5;
        border-bottom: 1px solid #e8e2d8;
        font-size: 0.74rem;
        text-transform: uppercase;
        color: #64748b;
      }

      .cls-table td {
        padding: 12px 16px;
        border-bottom: 1px solid #f1ede6;
        vertical-align: top;
        color: #1c2733;
      }

      .cls-ticket,
      .cls-patient,
      .cls-doc,
      .cls-svc {
        font-weight: 700;
        color: #1c2733;
      }

      .cls-sub {
        font-size: 0.76rem;
        color: #64748b;
        margin-top: 2px;
      }

      .mono {
        font-family: 'Consolas', monospace;
      }

      .cls-room-tag {
        display: inline-block;
        margin-top: 4px;
        padding: 2px 8px;
        border-radius: 6px;
        background: rgba(14, 74, 85, 0.08);
        color: #0e4a55;
        font-size: 0.74rem;
        font-weight: 600;
      }

      .cls-result-preview {
        margin-top: 6px;
        font-size: 0.8rem;
        color: #2f6f5e;
        background: #f0fdf4;
        padding: 5px 8px;
        border-radius: 6px;
      }

      .cls-pill {
        display: inline-block;
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 700;
        background: rgba(184, 149, 90, 0.18);
        color: #7a571b;
      }

      .cls-pill.done {
        background: rgba(94, 139, 126, 0.16);
        color: #2f6f5e;
      }

      .cls-btn-enter {
        padding: 7px 12px;
        border-radius: 8px;
        border: none;
        background: #0e4a55;
        color: #ffffff;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
      }

      .cls-done-meta {
        font-size: 0.78rem;
        color: #64748b;
      }

      .cls-empty {
        text-align: center;
        padding: 38px 16px;
        color: #94a3b8;
      }

      .cls-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.55);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1200;
        padding: 16px;
      }

      .cls-modal {
        width: 100%;
        max-width: 520px;
        background: #ffffff;
        border-radius: 16px;
        overflow: hidden;
        box-shadow: 0 24px 50px rgba(15, 23, 42, 0.25);
      }

      .cls-modal-head {
        padding: 18px 22px;
        background: #0e4a55;
        color: #ffffff;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
      }

      .cls-modal-title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
        color: #ffffff;
      }

      .cls-modal-sub {
        font-size: 0.8rem;
        color: rgba(255, 255, 255, 0.85);
        margin-top: 3px;
      }

      .cls-close {
        background: transparent;
        border: none;
        color: #ffffff;
        font-size: 1.1rem;
        cursor: pointer;
      }

      .cls-modal-body {
        padding: 20px 22px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .cls-modal-body label {
        font-size: 0.84rem;
        font-weight: 600;
        color: #334155;
      }

      .cls-textarea {
        width: 100%;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1.5px solid #cbd5e1;
        font-size: 0.88rem;
        font-family: inherit;
        box-sizing: border-box;
      }

      .cls-modal-foot {
        padding: 14px 22px;
        background: #faf8f5;
        border-top: 1px solid #e8e2d8;
        display: flex;
        justify-content: flex-end;
        gap: 10px;
      }

      .cls-btn-cancel {
        padding: 8px 16px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #334155;
        font-weight: 600;
        cursor: pointer;
      }

      .cls-btn-submit {
        padding: 8px 18px;
        border-radius: 8px;
        border: none;
        background: #0e4a55;
        color: #ffffff;
        font-weight: 700;
        cursor: pointer;
      }

      .cls-btn-submit:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      @media (max-width: 720px) {
        .cls-filter-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class DoctorClinicalRoomComponent implements OnInit {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  selectedRoom = '';
  selectedStatus = signal<'PENDING' | 'COMPLETED' | 'ALL'>('PENDING');
  loading = signal(false);
  submitting = signal(false);
  feedbackMsg = signal('');
  orders = signal<ClinicalRoomOrder[]>([]);
  activeOrder = signal<ClinicalRoomOrder | null>(null);
  resultInput = '';

  private readonly defaultRooms = new Set([
    'Phòng Xét Nghiệm',
    'Phòng Chẩn Đoán Hình Ảnh',
    'Phòng Thăm Dò Chức Năng',
  ]);

  extraRooms = computed(() => {
    const rooms = new Set<string>();
    for (const o of this.orders()) {
      if (o.roomName && !this.defaultRooms.has(o.roomName)) {
        rooms.add(o.roomName);
      }
    }
    return Array.from(rooms);
  });

  ngOnInit(): void {
    this.loadOrders();
  }

  setStatus(status: 'PENDING' | 'COMPLETED' | 'ALL'): void {
    this.selectedStatus.set(status);
    this.loadOrders();
  }

  loadOrders(): void {
    this.loading.set(true);
    let params = new HttpParams().set('status', this.selectedStatus());
    if (this.selectedRoom) {
      params = params.set('roomName', this.selectedRoom);
    }

    unwrap(this.http.get<ApiResponse<ClinicalRoomOrder[]>>('/api/records/clinical-orders', { params })).subscribe({
      next: (list) => {
        this.orders.set(list || []);
        this.loading.set(false);
      },
      error: () => {
        this.orders.set([]);
        this.loading.set(false);
      },
    });
  }

  openResultModal(ord: ClinicalRoomOrder): void {
    this.activeOrder.set(ord);
    this.resultInput = ord.result || '';
    this.feedbackMsg.set('');
  }

  submitResult(): void {
    const ord = this.activeOrder();
    if (!ord || !this.resultInput.trim()) return;
    this.submitting.set(true);

    const performer = this.auth.currentUser()?.fullName || 'BS. Phòng Cận Lâm Sàng';
    unwrap(
      this.http.patch<ApiResponse<unknown>>(`/api/records/${ord.recordId}/services/${ord.serviceIndex}/result`, {
        result: this.resultInput.trim(),
        performedBy: performer,
      })
    ).subscribe({
      next: () => {
        this.submitting.set(false);
        this.activeOrder.set(null);
        this.feedbackMsg.set(`Đã trả kết quả "${ord.serviceName}" cho bệnh nhân ${ord.patientName}.`);
        this.loadOrders();
      },
      error: () => {
        this.submitting.set(false);
      },
    });
  }
}
