import { Component, inject, signal, computed, OnInit, AfterViewInit, ElementRef, ViewChild, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzEmptyModule } from 'ng-zorro-antd/empty';
import { NzSkeletonModule } from 'ng-zorro-antd/skeleton';
import { NzSegmentedModule } from 'ng-zorro-antd/segmented';
import { AuthService } from '../../../core/services/auth.service';
import { ClinicIconComponent, ClinicIconName } from '../../../shared/components/clinic-icon/clinic-icon.component';

interface PublicService {
  code: string;
  name: string;
  category: 'KHÁM BỆNH' | 'CẬN LÂM SÀNG' | 'CHẨN ĐOÁN HÌNH ẢNH' | 'XÉT NGHIỆM';
  price: number;
  duration: string;
  room: string;
  icon: ClinicIconName;
  description: string;
  isPopular?: boolean;
}

interface PublicDoctor {
  id: string;
  name: string;
  title: string;
  specialty: string;
  room: string;
  scheduleDays: string;
  experience: string;
}

@Component({
  selector: 'app-landing-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    ClinicIconComponent,
    NzInputModule,
    NzEmptyModule,
    NzSkeletonModule,
    NzSegmentedModule,
  ],
  template: `
    <div class="landing-container">
      <!-- 1. Sticky Transparent Glass Header -->
      <header class="public-header glass-header" [class.scrolled]="isScrolled()">
        <div class="header-inner">
          <a routerLink="/" class="logo-group">
            <span class="logo-symbol">
              <app-clinic-icon name="medical-cross" [size]="20" color="#ECC880"></app-clinic-icon>
            </span>
            <div class="logo-text">
              <span class="logo-title font-serif">SMART CLINIC</span>
              <span class="logo-sub">PHÒNG KHÁM ĐA KHOA QUỐC TẾ</span>
            </div>
          </a>

          <!-- Anchor Navigation Links -->
          <nav class="nav-links">
            <a
              href="#services"
              (click)="scrollToSection($event, 'services')"
              class="nav-link"
              [class.active]="activeSection() === 'services'"
            >
              Dịch Vụ & Giá
            </a>
            <a
              href="#doctors"
              (click)="scrollToSection($event, 'doctors')"
              class="nav-link"
              [class.active]="activeSection() === 'doctors'"
            >
              Bác Sĩ
            </a>
            <a
              href="#process"
              (click)="scrollToSection($event, 'process')"
              class="nav-link"
              [class.active]="activeSection() === 'process'"
            >
              Quy Trình Khám
            </a>
            <a
              href="#benefits"
              (click)="scrollToSection($event, 'benefits')"
              class="nav-link"
              [class.active]="activeSection() === 'benefits'"
            >
              Lợi Ích
            </a>
            <a
              href="#contact"
              (click)="scrollToSection($event, 'contact')"
              class="nav-link"
              [class.active]="activeSection() === 'contact'"
            >
              Liên Hệ
            </a>
            @if (!currentUser()) {
              <a routerLink="/lobby-display" class="nav-link highlight-lobby" title="Màn hình gọi số sảnh chờ phòng khám">
                <span class="pulse-dot"></span> Bảng gọi số sảnh chờ
              </a>
            }
          </nav>

          <!-- Action Buttons -->
          <div class="header-actions">
            @if (currentUser()) {
              <div class="user-menu-wrapper" (click)="$event.stopPropagation()">
                <button
                  type="button"
                  class="user-profile-trigger"
                  [class.active]="isUserMenuOpen()"
                  (click)="toggleUserMenu($event)"
                  title="Tài khoản cá nhân"
                >
                  <div class="avatar-ring font-serif">
                    @if (currentUser()?.avatarUrl) {
                      <img [src]="currentUser()?.avatarUrl" [alt]="currentUser()?.fullName" class="user-avatar-img" />
                    } @else {
                      <span class="avatar-monogram">{{ userMonogram() }}</span>
                    }
                  </div>
                  <div class="user-info-text">
                    <span class="user-name">{{ currentUser()?.fullName || 'Bệnh nhân' }}</span>
                    <span class="user-badge">
                      <app-clinic-icon name="sparkle" [size]="10" color="#B8955A"></app-clinic-icon>
                      <span>{{ currentUser()?.role === 'PATIENT' ? 'Bệnh nhân' : 'Nhân viên y tế' }}</span>
                    </span>
                  </div>
                  <app-clinic-icon
                    name="chevron-down"
                    [size]="13"
                    class="menu-arrow"
                    [class.rotated]="isUserMenuOpen()"
                  ></app-clinic-icon>
                </button>

                <!-- Luxury Dropdown Panel -->
                @if (isUserMenuOpen()) {
                  <div class="user-dropdown-panel animate-fade-in-up">
                    <div class="dropdown-header">
                      <div class="header-avatar-circle font-serif">
                        {{ userMonogram() }}
                      </div>
                      <div class="header-details">
                        <span class="header-name">{{ currentUser()?.fullName }}</span>
                        <span class="header-email">{{ currentUser()?.email || 'Tài khoản Smart Clinic' }}</span>
                        <span class="header-rank-pill">
                          <app-clinic-icon name="sparkle" [size]="10" color="#B8955A"></app-clinic-icon>
                          <span>{{ currentUser()?.title || (currentUser()?.role === 'PATIENT' ? 'Bệnh nhân thân thiết' : 'Cán bộ y tế') }}</span>
                        </span>
                      </div>
                    </div>

                    <div class="dropdown-divider"></div>

                    @if (currentUser()?.role === 'PATIENT') {
                      <div class="dropdown-nav-group">
                        <a routerLink="/patient/dashboard" (click)="closeUserMenu()" class="dropdown-item">
                          <span class="item-icon"><app-clinic-icon name="activity" [size]="15"></app-clinic-icon></span>
                          <div class="item-text">
                            <span class="item-title">Tiến trình khám</span>
                            <span class="item-sub">Theo dõi các phòng khám hôm nay</span>
                          </div>
                        </a>
                        <a routerLink="/patient/queue" (click)="closeUserMenu()" class="dropdown-item">
                          <span class="item-icon"><app-clinic-icon name="clock" [size]="15"></app-clinic-icon></span>
                          <div class="item-text">
                            <span class="item-title">Số thứ tự khám</span>
                            <span class="item-sub">Xem lượt gọi tại phòng khám</span>
                          </div>
                        </a>
                        <a routerLink="/patient/records" (click)="closeUserMenu()" class="dropdown-item">
                          <span class="item-icon"><app-clinic-icon name="clipboard" [size]="15"></app-clinic-icon></span>
                          <div class="item-text">
                            <span class="item-title">Hồ sơ sức khỏe EMR</span>
                            <span class="item-sub">Kết quả cận lâm sàng & đơn thuốc</span>
                          </div>
                        </a>
                        <a routerLink="/patient/billing" (click)="closeUserMenu()" class="dropdown-item">
                          <span class="item-icon"><app-clinic-icon name="credit-card" [size]="15"></app-clinic-icon></span>
                          <div class="item-text">
                            <span class="item-title">Hóa đơn & Viện phí</span>
                            <span class="item-sub">Tra cứu lịch sử thanh toán</span>
                          </div>
                        </a>
                        <a routerLink="/patient/profile" (click)="closeUserMenu()" class="dropdown-item">
                          <span class="item-icon"><app-clinic-icon name="user" [size]="15"></app-clinic-icon></span>
                          <div class="item-text">
                            <span class="item-title">Thông tin tài khoản</span>
                            <span class="item-sub">Cài đặt cá nhân & bảo mật</span>
                          </div>
                        </a>
                      </div>
                    } @else {
                      <div class="dropdown-nav-group">
                        <a
                          [routerLink]="currentUser()?.role === 'DOCTOR' ? '/doctor' : currentUser()?.role === 'ADMIN' ? '/admin' : '/reception'"
                          (click)="closeUserMenu()"
                          class="dropdown-item"
                        >
                          <span class="item-icon"><app-clinic-icon name="user" [size]="15"></app-clinic-icon></span>
                          <div class="item-text">
                            <span class="item-title">Khu vực làm việc</span>
                            <span class="item-sub">Bảng điều khiển nghiệp vụ y tế</span>
                          </div>
                        </a>
                      </div>
                    }

                    <div class="dropdown-divider"></div>

                    <div class="dropdown-footer">
                      <button type="button" class="btn-dropdown-logout" (click)="logout()">
                        <app-clinic-icon name="logout" [size]="15"></app-clinic-icon>
                        <span>Đăng xuất tài khoản</span>
                      </button>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <a routerLink="/auth/login" class="nav-account-btn" title="Cổng đăng nhập và đăng ký tài khoản">
                <span class="account-avatar-badge">
                  <app-clinic-icon name="user" [size]="14"></app-clinic-icon>
                </span>
                <span class="account-text-group">
                  <span class="acc-main">Đăng nhập</span>
                  <span class="acc-slash">/</span>
                  <span class="acc-sub">Đăng ký</span>
                </span>
              </a>
            }
            <button (click)="goToBooking()" class="btn-primary-teal">
              <app-clinic-icon name="calendar" [size]="15"></app-clinic-icon>
              <span>Đặt lịch khám</span>
            </button>
          </div>
        </div>
      </header>

      <!-- 2. Hero Section -->
      <section class="hero-section">
        <div class="hero-inner">
          <div class="hero-content">
            <div class="hero-badge">
              <app-clinic-icon name="sparkle" [size]="14" color="#B8955A"></app-clinic-icon>
              <span>TIÊU CHUẨN Y KHOA HIỆN ĐẠI • HỒ SƠ EMR THÔNG MINH</span>
            </div>

            <h1 class="hero-title font-serif">
              Chăm sóc tận tâm,<br />
              <span class="text-gold">quy trình minh bạch.</span>
            </h1>

            <p class="hero-desc">
              Hệ thống EMR thông minh kết nối bác sĩ chuyên khoa đầu ngành, theo dõi số thứ tự khám bệnh thời gian thực và quản lý hồ sơ sức khỏe trọn đời hoàn toàn trực tuyến.
            </p>

            <div class="hero-cta-group">
              <button (click)="goToBooking()" class="btn-hero-booking">
                <span class="btn-title-with-icon">
                  <app-clinic-icon name="calendar" [size]="18" color="#FFFFFF"></app-clinic-icon>
                  <span>Đặt lịch khám ngay</span>
                </span>
                <span class="btn-subtext">Chỉ mất 2 phút • Không cần chờ đợi</span>
              </button>

              <a routerLink="/auth/login" class="btn-hero-staff">
                <span class="btn-title-with-icon">
                  <app-clinic-icon name="shield-check" [size]="18" color="#0E4A55"></app-clinic-icon>
                  <span>Cổng nhân viên nội bộ</span>
                </span>
                <span class="btn-subtext">Bác sĩ • Lễ tân • Quản trị</span>
              </a>
            </div>

            <!-- Micro feature pills -->
            <div class="hero-pills">
              <span class="pill-item">
                <app-clinic-icon name="check" [size]="14" color="#5E8B7E"></app-clinic-icon>
                <span>Không chen lấn xếp hàng</span>
              </span>
              <span class="pill-item">
                <app-clinic-icon name="check" [size]="14" color="#5E8B7E"></app-clinic-icon>
                <span>Tra cứu đơn thuốc & xét nghiệm online</span>
              </span>
              <span class="pill-item">
                <app-clinic-icon name="check" [size]="14" color="#5E8B7E"></app-clinic-icon>
                <span>Thanh toán VietQR tức thì</span>
              </span>
            </div>
          </div>

          <!-- Hero Right Visual Graphic -->
          <div class="hero-visual">
            <div class="visual-art-card">
              <div class="visual-glow-circle"></div>
              
              <!-- Floating Multi-Room Live Queue Monitor Card -->
              <div class="floating-ticket-card">
                <div class="ticket-header">
                  <span class="ticket-badge">ĐIỀU PHỐI KHÁM CÁC BUỒNG</span>
                  <span class="live-tag"><span class="live-dot"></span> LIVE REAL-TIME</span>
                </div>

                <div class="rooms-queue-list">
                  @for (st of liveStations; track st.room) {
                    <div class="room-queue-row" [class.is-calling]="st.status === 'CALLING'">
                      <div class="room-col-info">
                        <div class="r-top">
                          <span class="r-name">{{ st.room }}</span>
                          <span class="r-spec">{{ st.specialty }}</span>
                        </div>
                        <span class="r-doc">{{ st.doc }}</span>
                      </div>
                      <div class="room-col-ticket">
                        <div class="r-ticket-box">
                          <span class="r-stt-label">Đang gọi</span>
                          <span class="r-ticket font-serif font-bold">{{ st.ticket }}</span>
                        </div>
                        <span class="r-status-pill" [class.calling]="st.status === 'CALLING'">
                          {{ st.status === 'CALLING' ? 'Mời vào' : 'Đang khám' }}
                        </span>
                      </div>
                    </div>
                  }
                </div>

                <div class="ticket-card-footer">
                  <a routerLink="/lobby-display" class="link-full-lobby">
                    <span>Màn hình sảnh chờ</span>
                    <app-clinic-icon name="arrow-right" [size]="14"></app-clinic-icon>
                  </a>
                  <a routerLink="/patient/queue" class="link-my-ticket" title="Tra cứu số thứ tự của bạn">
                    <app-clinic-icon name="ticket" [size]="14"></app-clinic-icon>
                    <span>Tra cứu lượt khám</span>
                  </a>
                </div>
              </div>

              <!-- Secondary Floating Badge -->
              <div class="floating-mini-badge">
                <app-clinic-icon name="file-text" [size]="20" color="#E6CE9F"></app-clinic-icon>
                <div class="badge-text">
                  <span class="b-title">Bệnh án điện tử EMR</span>
                  <span class="b-desc">Bảo mật chuẩn Bộ Y Tế</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Trust Counter Strip -->
      <section class="trust-strip">
        <div class="trust-inner">
          <div class="trust-item">
            <span class="trust-num font-serif text-teal">15+</span>
            <span class="trust-label">Bác sĩ chuyên khoa & Tiến sĩ đầu ngành</span>
          </div>
          <div class="trust-divider"></div>
          <div class="trust-item">
            <span class="trust-num font-serif text-gold">100%</span>
            <span class="trust-label">Hồ sơ bệnh án điện tử số hóa minh bạch</span>
          </div>
          <div class="trust-divider"></div>
          <div class="trust-item">
            <span class="trust-num font-serif text-teal">07:00 - 20:30</span>
            <span class="trust-label">Phục vụ liên tục cả tuần (kể cả Thứ 7, CN)</span>
          </div>
          <div class="trust-divider"></div>
          <div class="trust-item">
            <span class="trust-num font-serif text-burgundy">&lt; 15 phút</span>
            <span class="trust-label">Thời gian chờ khám trung bình tối ưu</span>
          </div>
        </div>
      </section>

      <!-- 4. Services & Specialties Section -->
      <section id="services" class="section-container services-luxury-section" [class.services-visible]="servicesInView()">
        <!-- 1. Tiêu đề khu vực (Eyebrow Gold, Serif title, mô tả, gạch Gold 48px) -->
        <div class="services-header-zone">
          <span class="services-eyebrow">DỊCH VỤ Y TẾ</span>
          <h2 class="services-main-title font-serif">Dịch Vụ Khám Bệnh & Bảng Giá Công Khai</h2>
          <p class="services-lead-desc">
            Bệnh nhân hoàn toàn chủ động tra cứu chi tiết giá khám, xét nghiệm và kỹ thuật cận lâm sàng trước khi đến phòng khám.
          </p>
          <div class="services-gold-divider" aria-hidden="true"></div>
        </div>

        <!-- Thanh lọc danh mục & Tìm kiếm -->
        <div class="services-filter-toolbar">
          <div class="category-pill-nav" role="tablist" aria-label="Lọc theo danh mục dịch vụ">
            @for (cat of serviceCategories; track cat.key) {
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="selectedServiceCategory() === cat.key"
                class="category-pill-btn"
                [class.active]="selectedServiceCategory() === cat.key"
                (click)="setCategory(cat.key)"
              >
                @if (cat.key !== 'ALL') {
                  <span class="pill-dot" [class]="getCategoryDotClass(cat.key)"></span>
                }
                <span class="pill-label">{{ cat.label }}</span>
                <span class="pill-badge">({{ getCategoryCount(cat.key) }})</span>
              </button>
            }
          </div>

          <div class="service-search-box">
            <div class="luxury-search-input-wrapper">
              <span class="search-prefix-icon">
                <app-clinic-icon name="search" [size]="16"></app-clinic-icon>
              </span>
              <input
                type="text"
                class="luxury-search-native-input"
                [ngModel]="serviceSearchQuery()"
                (ngModelChange)="onSearchChange($event)"
                placeholder="Tìm tên dịch vụ, kỹ thuật (tim mạch, ECG, siêu âm)..."
                aria-label="Tìm kiếm dịch vụ y tế"
              />
              @if (serviceSearchQuery()) {
                <button
                  type="button"
                  class="search-clear-inline-btn"
                  (click)="clearSearch()"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <app-clinic-icon name="x" [size]="14"></app-clinic-icon>
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Skeleton Loading State (nz-skeleton) -->
        @if (isLoadingServices()) {
          <div class="services-grid">
            @for (sk of [1, 2, 3]; track sk) {
              <article class="service-luxury-card skeleton-card">
                <div class="card-header-row">
                  <nz-skeleton-element nzType="avatar" [nzActive]="true" [nzSize]="52" [nzShape]="'square'"></nz-skeleton-element>
                  <nz-skeleton-element nzType="button" [nzActive]="true" [nzSize]="'small'" [nzShape]="'round'"></nz-skeleton-element>
                </div>
                <div style="margin: 18px 0;">
                  <nz-skeleton [nzActive]="true" [nzParagraph]="{ rows: 2 }" [nzTitle]="true"></nz-skeleton>
                </div>
                <div class="svc-card-divider"></div>
                <div class="svc-meta-chips">
                  <nz-skeleton-element nzType="button" [nzActive]="true" [nzSize]="'small'"></nz-skeleton-element>
                  <nz-skeleton-element nzType="button" [nzActive]="true" [nzSize]="'small'"></nz-skeleton-element>
                </div>
                <div class="card-footer-row">
                  <nz-skeleton-element nzType="input" [nzActive]="true" style="width: 110px; height: 32px;"></nz-skeleton-element>
                  <nz-skeleton-element nzType="button" [nzActive]="true" [nzSize]="'default'" style="width: 120px; height: 44px;"></nz-skeleton-element>
                </div>
              </article>
            }
          </div>
        }

        <!-- Empty State (nz-empty tối giản với câu tiếng Việt thân thiện) -->
        @if (!isLoadingServices() && filteredPublicServices().length === 0) {
          <div class="services-empty-state">
            <nz-empty
              [nzNotFoundImage]="'simple'"
              [nzNotFoundContent]="emptyContentTpl"
            >
              <ng-template #emptyContentTpl>
                <div class="empty-inner-msg">
                  <p class="empty-title font-serif">Không tìm thấy dịch vụ y tế phù hợp</p>
                  <p class="empty-desc">
                    Không có kết quả nào cho từ khóa "{{ serviceSearchQuery() }}". Vui lòng thử từ khóa khác hoặc xóa bộ lọc để xem toàn bộ bảng giá.
                  </p>
                  <button type="button" class="btn-reset-filters" (click)="resetFilters()">
                    Xem tất cả dịch vụ
                  </button>
                </div>
              </ng-template>
            </nz-empty>
          </div>
        }

        <!-- Services Grid (3 cột >=1200px, 2 cột 768-1199px, 1 cột <768px) -->
        @if (!isLoadingServices() && filteredPublicServices().length > 0) {
          <div
            class="services-grid"
            [class.fade-stagger-active]="!isFilterTransitioning()"
          >
            @for (svc of filteredPublicServices(); track svc.code; let idx = $index) {
              <article
                class="service-luxury-card"
                [class]="getCategoryClass(svc.category)"
                [style.--stagger-index]="idx"
                [attr.aria-label]="'Dịch vụ: ' + svc.name"
              >
                <!-- Top Row: Icon 52x52 & Category / Popular Tag -->
                <div class="card-header-row">
                  <div class="svc-icon-box" aria-hidden="true">
                    <app-clinic-icon [name]="svc.icon" [size]="24"></app-clinic-icon>
                  </div>

                  <div class="card-tag-cluster">
                    @if (svc.isPopular) {
                      <span class="badge-popular">
                        <app-clinic-icon name="sparkle" [size]="11"></app-clinic-icon>
                        <span>PHỔ BIẾN</span>
                      </span>
                    }
                    <span class="svc-category-pill">
                      <span class="cat-dot"></span>
                      <span class="cat-text">{{ svc.category }}</span>
                    </span>
                  </div>
                </div>

                <!-- Body Content: Serif Title (2-line clamp) & Description (2-line clamp) -->
                <div class="card-body-content">
                  <h3
                    class="svc-card-title font-serif clickable-title"
                    (click)="viewServiceDetail(svc.code)"
                    title="Xem chi tiết dịch vụ & máy móc thiết bị hiện đại"
                  >
                    {{ svc.name }}
                  </h3>
                  <p class="svc-card-desc">{{ svc.description }}</p>
                </div>

                <!-- Gradient Gold Divider (Gold 40% -> transparent) -->
                <div class="svc-card-divider" aria-hidden="true"></div>

                <!-- Meta Row: Room & Duration Chips -->
                <div class="svc-meta-chips">
                  <div class="meta-chip" title="Phòng khám thực hiện">
                    <app-clinic-icon name="map-pin" [size]="14" class="meta-icon"></app-clinic-icon>
                    <span class="meta-text">{{ svc.room }}</span>
                  </div>
                  <div class="meta-chip duration-chip" title="Thời lượng ước tính">
                    <app-clinic-icon name="clock" [size]="14" class="meta-icon"></app-clinic-icon>
                    <span class="meta-text tabular-nums">{{ svc.duration }}</span>
                  </div>
                </div>

                <!-- Footer: Price Block & Luxury Action Button -->
                <div class="card-footer-row">
                  <div class="svc-price-block">
                    <span class="price-eyebrow-label">GIÁ NIÊM YẾT</span>
                    <div class="price-amount-group font-serif">
                      <span class="price-digits">{{ formatVndNumber(svc.price) }}</span>
                      <span class="price-currency-unit">₫</span>
                    </div>
                  </div>

                  <div class="card-action-btns">
                    <button
                      type="button"
                      class="btn-detail-outline"
                      (click)="viewServiceDetail(svc.code)"
                      title="Xem chi tiết dịch vụ, máy móc & quy trình"
                      [attr.aria-label]="'Chi tiết dịch vụ ' + svc.name"
                    >
                      <app-clinic-icon name="eye" [size]="14"></app-clinic-icon>
                      <span>Chi tiết</span>
                    </button>

                    <button
                      type="button"
                      class="btn-luxury-book"
                      [class.btn-loading]="bookingLoadingCode() === svc.code"
                      (click)="handleBookService(svc)"
                      [attr.aria-label]="'Đặt khám: ' + svc.name"
                    >
                      @if (bookingLoadingCode() === svc.code) {
                        <span class="btn-spinner"></span>
                        <span>Đang mở...</span>
                      } @else {
                        <span>Đặt khám</span>
                        <app-clinic-icon name="arrow-right" [size]="16" class="btn-arrow-icon"></app-clinic-icon>
                      }
                    </button>
                  </div>
                </div>
              </article>
            }
          </div>
        }
      </section>

      <!-- 5. Doctor Team Showcase -->
      <section id="doctors" class="section-container bg-warm">
        <div class="section-header-center">
          <span class="section-tag">ĐỘI NGŨ CHUYÊN GIA</span>
          <h2 class="section-heading font-serif">Bác Sĩ Chuyên Khoa Giàu Kinh Nghiệm</h2>
          <p class="section-subheading">
            Đội ngũ Tiến sĩ, Thạc sĩ và Bác sĩ CKI công tác tại các bệnh viện tuyến trung ương trực tiếp thăm khám và tư vấn.
          </p>
        </div>

        <div class="doctors-grid">
          @for (doc of publicDoctors; track doc.id) {
            <div class="doctor-card no-photo-card">
              <div class="doc-header-top">
                <div class="doc-badge-icon">
                  <app-clinic-icon name="stethoscope" [size]="22" color="#0E4A55"></app-clinic-icon>
                </div>
                <span class="doc-room-tag">
                  <app-clinic-icon name="map-pin" [size]="13" color="#0E4A55"></app-clinic-icon> {{ doc.room }}
                </span>
              </div>
              <div class="doc-body">
                <span class="doc-specialty text-teal font-bold">{{ doc.specialty }}</span>
                <h3 class="doc-name font-bold">{{ doc.name }}</h3>
                <span class="doc-title">{{ doc.title }} • {{ doc.experience }}</span>

                <div class="doc-schedule-box">
                  <span class="sch-icon">
                    <app-clinic-icon name="calendar" [size]="15" color="#5E8B7E"></app-clinic-icon>
                  </span>
                  <span class="sch-text">Lịch trực: <strong>{{ doc.scheduleDays }}</strong></span>
                </div>

                <button (click)="goToBookingWithDoctor(doc.name)" class="btn-book-doctor">
                  <span>Đặt lịch với bác sĩ này</span>
                  <app-clinic-icon name="arrow-right" [size]="14"></app-clinic-icon>
                </button>
              </div>
            </div>
          }
        </div>
      </section>

      <!-- 6. 4-Step Clinical Process -->
      <section id="process" class="section-container">
        <div class="section-header-center">
          <span class="section-tag">HƯỚNG DẪN BỆNH NHÂN</span>
          <h2 class="section-heading font-serif">Quy Trình Khám Chữa Bệnh 4 Bước</h2>
          <p class="section-subheading">
            Tối ưu hóa từng điểm chạm giúp bạn tiết kiệm thời gian, theo dõi tiến trình khám minh bạch và nhận kết quả tức thì.
          </p>
        </div>

        <div class="process-steps-grid">
          <div class="step-card">
            <div class="step-number font-serif">01</div>
            <div class="step-icon">
              <app-clinic-icon name="calendar" [size]="28" color="#0E4A55"></app-clinic-icon>
            </div>
            <h3 class="step-title font-bold">Đặt Lịch Hẹn Online</h3>
            <p class="step-desc">
              Chọn chuyên khoa, bác sĩ và khung giờ mong muốn qua website trong chưa đầy 2 phút.
            </p>
          </div>

          <div class="step-card">
            <div class="step-number font-serif">02</div>
            <div class="step-icon">
              <app-clinic-icon name="ticket" [size]="28" color="#0E4A55"></app-clinic-icon>
            </div>
            <h3 class="step-title font-bold">Check-in & Nhận Số</h3>
            <p class="step-desc">
              Quét mã QR tại quầy tiếp đón hoặc Kiosk sảnh để nhận số thứ tự thông minh và phân buồng khám ngay lập tức.
            </p>
          </div>

          <div class="step-card">
            <div class="step-number font-serif">03</div>
            <div class="step-icon">
              <app-clinic-icon name="stethoscope" [size]="28" color="#0E4A55"></app-clinic-icon>
            </div>
            <h3 class="step-title font-bold">Khám & Cận Lâm Sàng</h3>
            <p class="step-desc">
              Bác sĩ thăm khám, chỉ định xét nghiệm/chẩn đoán hình ảnh. Toàn bộ kết quả cập nhật số hóa trực tiếp lên EMR.
            </p>
          </div>

          <div class="step-card">
            <div class="step-number font-serif">04</div>
            <div class="step-icon">
              <app-clinic-icon name="credit-card" [size]="28" color="#0E4A55"></app-clinic-icon>
            </div>
            <h3 class="step-title font-bold">Thanh Toán & Nhận Đơn</h3>
            <p class="step-desc">
              Thanh toán linh hoạt tiền mặt hoặc quét mã VietQR 24/7. Nhận đơn thuốc điện tử và hướng dẫn chăm sóc online.
            </p>
          </div>
        </div>

        <!-- Payment Highlight Banner -->
        <div class="payment-highlight-banner">
          <span class="pay-icon">
            <app-clinic-icon name="sparkle" [size]="22" color="#B8955A"></app-clinic-icon>
          </span>
          <div class="pay-text">
            <strong>Hỗ trợ thanh toán đa kênh:</strong> Thanh toán tiền mặt tại quầy thu ngân hoặc quét mã VietQR tự động qua ứng dụng ngân hàng số không cần chờ lấy hóa đơn giấy.
          </div>
        </div>
      </section>

      <!-- 7. System Benefits -->
      <section id="benefits" class="section-container bg-dark-slate">
        <div class="section-header-center dark-theme">
          <span class="section-tag gold-tag">CÔNG NGHỆ EMR THẾ HỆ MỚI</span>
          <h2 class="section-heading font-serif text-white">Lợi Ích Vượt Trội Dành Cho Bạn</h2>
          <p class="section-subheading text-light-lead">
            Trải nghiệm y tế chuẩn quốc tế, xóa bỏ hoàn toàn cảnh chen lấn, sổ khám giấy rách nát và thất lạc kết quả.
          </p>
        </div>

        <div class="benefits-grid">
          <div class="benefit-card">
            <div class="b-icon-wrap">
              <app-clinic-icon name="clock" [size]="26" color="#B8955A"></app-clinic-icon>
            </div>
            <h3 class="b-title font-bold">Theo Dõi Số Thứ Tự Realtime</h3>
            <p class="b-desc">
              Biết chính xác có bao nhiêu người đang chờ phía trước và thời gian ước tính đến lượt bạn, theo dõi trực tiếp trên điện thoại.
            </p>
          </div>

          <div class="benefit-card">
            <div class="b-icon-wrap">
              <app-clinic-icon name="file-text" [size]="26" color="#B8955A"></app-clinic-icon>
            </div>
            <h3 class="b-title font-bold">Bệnh Án & Đơn Thuốc Online</h3>
            <p class="b-desc">
              Xem lại toàn bộ lịch sử khám bệnh, chỉ số cận lâm sàng, hình ảnh X-quang/siêu âm và đơn thuốc bất kỳ lúc nào.
            </p>
          </div>

          <div class="benefit-card">
            <div class="b-icon-wrap">
              <app-clinic-icon name="bell" [size]="26" color="#B8955A"></app-clinic-icon>
            </div>
            <h3 class="b-title font-bold">Nhắc Hẹn Tái Khám Tự Động</h3>
            <p class="b-desc">
              Nhận thông báo nhắc lịch hẹn, kết quả xét nghiệm hoàn tất và hướng dẫn dùng thuốc đúng giờ qua hệ thống.
            </p>
          </div>

          <div class="benefit-card">
            <div class="b-icon-wrap">
              <app-clinic-icon name="shield" [size]="26" color="#B8955A"></app-clinic-icon>
            </div>
            <h3 class="b-title font-bold">Bảo Mật Dữ Liệu Tuyệt Đối</h3>
            <p class="b-desc">
              Tuân thủ tiêu chuẩn an toàn dữ liệu y tế, kiểm soát phân quyền nghiêm ngặt, bảo vệ quyền riêng tư người bệnh.
            </p>
          </div>
        </div>
      </section>

      <!-- 8. Contact & Working Hours -->
      <section id="contact" class="section-container">
        <div class="contact-grid">
          <div class="contact-info-panel">
            <span class="section-tag">LIÊN HỆ & ĐỊA ĐIỂM</span>
            <h2 class="contact-title font-serif">Sẵn Sàng Hỗ Trợ Bạn 7 Ngày Trong Tuần</h2>
            <p class="contact-lead">
              Đội ngũ chăm sóc khách hàng và tư vấn y khoa luôn sẵn sàng lắng nghe và giải đáp mọi thắc mắc của bạn.
            </p>

            <div class="contact-items">
              <div class="c-item">
                <span class="c-icon">
                  <app-clinic-icon name="map-pin" [size]="18" color="#0E4A55"></app-clinic-icon>
                </span>
                <div class="c-details">
                  <span class="c-label">Địa chỉ phòng khám:</span>
                  <span class="c-value font-bold">341/13A Khuông Việt, Phường Phú Trung, Quận Tân Phú, TP. Hồ Chí Minh</span>
                </div>
              </div>

              <div class="c-item">
                <span class="c-icon">
                  <app-clinic-icon name="phone" [size]="18" color="#0E4A55"></app-clinic-icon>
                </span>
                <div class="c-details">
                  <span class="c-label">Tổng đài đặt hẹn & CSKH:</span>
                  <span class="c-value font-bold text-teal">1900 6868 • 028 3822 9999</span>
                </div>
              </div>

              <div class="c-item">
                <span class="c-icon">
                  <app-clinic-icon name="clock" [size]="18" color="#0E4A55"></app-clinic-icon>
                </span>
                <div class="c-details">
                  <span class="c-label">Giờ làm việc:</span>
                  <span class="c-value font-bold">Thứ Hai – Chủ Nhật: 07:00 – 20:30 (Khám cả ngày Lễ)</span>
                </div>
              </div>

              <div class="c-item">
                <span class="c-icon">
                  <app-clinic-icon name="mail" [size]="18" color="#0E4A55"></app-clinic-icon>
                </span>
                <div class="c-details">
                  <span class="c-label">Email hỗ trợ:</span>
                  <span class="c-value">support&#64;smartclinic.vn</span>
                </div>
              </div>
            </div>
          </div>

          <div class="contact-map-mockup">
            <div class="map-card">
              <div class="map-badge-bar">
                <div class="map-badge">
                  <app-clinic-icon name="map-pin" [size]="13" color="#ECC880"></app-clinic-icon>
                  <span>VỊ TRÍ PHÒNG KHÁM • QUẬN TÂN PHÚ, TP.HCM</span>
                </div>
                <a
                  href="https://www.google.com/maps/dir/?api=1&destination=341%2F13A+Khu%C3%B4ng+Vi%E1%BB%87t%2C+Ph%C3%BA+Trung%2C+T%C3%A2n+Ph%C3%BA%2C+H%E1%BB%93+Ch%C3%AD+Minh"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn-directions-link"
                  title="Mở chỉ đường trên Google Maps"
                >
                  <app-clinic-icon name="arrow-right" [size]="12"></app-clinic-icon>
                  <span>Chỉ đường</span>
                </a>
              </div>

              <div class="map-visual map-google-frame">
                <iframe
                  title="Bản đồ vị trí Smart Clinic - 341/13A Khuông Việt, Tân Phú, TP.HCM"
                  src="https://maps.google.com/maps?q=341%2F13A+Khu%C3%B4ng+Vi%E1%BB%87t%2C+Ph%C3%BA+Trung%2C+T%C3%A2n+Ph%C3%BA%2C+H%E1%BB%93+Ch%C3%AD+Minh&t=&z=16&ie=UTF8&iwloc=&output=embed"
                  width="100%"
                  height="285"
                  style="border:0;"
                  allowfullscreen=""
                  loading="lazy"
                  referrerpolicy="no-referrer-when-downgrade"
                ></iframe>
              </div>

              <div class="map-footer">
                <div class="map-footer-left">
                  <span class="footer-parking">
                    <app-clinic-icon name="car" [size]="16" color="#5E8B7E"></app-clinic-icon>
                    <span>Có bãi đỗ xe ô tô & xe máy miễn phí cho bệnh nhân</span>
                  </span>
                </div>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=341%2F13A+Khu%C3%B4ng+Vi%E1%BB%87t%2C+Ph%C3%BA+Trung%2C+T%C3%A2n+Ph%C3%BA%2C+H%E1%BB%93+Ch%C3%AD+Minh"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn-open-full-map"
                  title="Mở bản đồ lớn trên Google Maps"
                >
                  <span>Mở bản đồ lớn</span>
                  <app-clinic-icon name="chevron-right" [size]="13"></app-clinic-icon>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 9. Public Footer -->
      <footer class="public-footer">
        <div class="footer-inner">
          <div class="footer-top">
            <div class="footer-brand">
              <div class="f-logo">
                <app-clinic-icon name="medical-cross" [size]="20" color="#ECC880"></app-clinic-icon>
                SMART CLINIC
              </div>
              <p class="f-desc">
                Hệ thống phòng khám đa khoa quốc tế ứng dụng công nghệ EMR hiện đại hàng đầu Việt Nam.
              </p>
              <div class="f-address-pill">
                <app-clinic-icon name="map-pin" [size]="14" color="#ECC880"></app-clinic-icon>
                <span>341/13A Khuông Việt, P. Phú Trung, Q. Tân Phú, TP.HCM</span>
              </div>
            </div>

            <div class="footer-links-group">
              <h4 class="f-col-title">Về Chúng Tôi</h4>
              <a href="#services" (click)="scrollToSection($event, 'services')">Dịch vụ & Bảng giá</a>
              <a href="#doctors" (click)="scrollToSection($event, 'doctors')">Đội ngũ bác sĩ</a>
              <a href="#process" (click)="scrollToSection($event, 'process')">Quy trình khám bệnh</a>
            </div>

            <div class="footer-links-group">
              <h4 class="f-col-title">Cổng Dịch Vụ</h4>
              <button (click)="goToBooking()" class="footer-link-btn">Đặt lịch hẹn trực tuyến</button>
              <a routerLink="/lobby-display">Màn hình gọi số sảnh chờ</a>
              <a routerLink="/auth/login" class="staff-portal-link">
                <app-clinic-icon name="shield-check" [size]="14"></app-clinic-icon> Cổng nhân viên nội bộ
              </a>
            </div>

            <div class="footer-links-group">
              <h4 class="f-col-title">Chính Sách & Quy Định</h4>
              <span>Chính sách bảo mật y tế</span>
              <span>Quy định khám chữa bệnh</span>
              <span>Quyền lợi người bệnh</span>
            </div>
          </div>

          <div class="footer-bottom">
            <span>© 2026 Smart Clinic EMR. Bản quyền thuộc về Hệ thống Quản lý Y tế Đa Khoa.</span>
            <div class="f-bottom-links">
              <span>Tiêu chuẩn HL7 & FHIR</span>
              <span>•</span>
              <a routerLink="/auth/login" class="staff-link">Đăng nhập nhân viên nội bộ</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  `,
  styles: [
    `
      .landing-container {
        font-family: 'Plus Jakarta Sans', sans-serif;
        background-color: #F6F3EC;
        color: #1C2733;
        min-height: 100vh;
        overflow-x: hidden;
      }

      // 1. Sticky Transparent Glass Header
      .public-header {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 72px;
        z-index: 100;
        transition: all 0.3s ease;
        background: rgba(246, 243, 236, 0.85);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid rgba(228, 222, 210, 0.6);

        &.scrolled {
          background: rgba(255, 255, 255, 0.95);
          box-shadow: 0 4px 20px rgba(28, 39, 51, 0.06);
        }
      }

      .header-inner {
        max-width: 1360px;
        margin: 0 auto;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 24px;
      }

      .logo-group {
        display: flex;
        align-items: center;
        gap: 12px;
        text-decoration: none;

        .logo-symbol {
          width: 38px;
          height: 38px;
          background: #0E4A55;
          color: #ECC880;
          border: 1px solid #ECC880;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 1.15rem;
        }

        .logo-text {
          display: flex;
          flex-direction: column;
        }

        .logo-title {
          font-size: 1.125rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: #0E4A55;
        }

        .logo-sub {
          font-size: 0.65rem;
          letter-spacing: 0.1em;
          color: #7A571B;
          font-weight: 700;
        }
      }

      .nav-links {
        display: flex;
        align-items: center;
        gap: 16px;
        flex-shrink: 0;

        @media (max-width: 960px) {
          display: none;
        }
      }

      .nav-link {
        color: #111C26;
        text-decoration: none;
        font-size: 0.91rem;
        font-weight: 600;
        padding: 7px 15px;
        border-radius: 999px;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        position: relative;
        cursor: pointer;
        white-space: nowrap;

        &:hover {
          color: #0E4A55;
          background: rgba(14, 74, 85, 0.08);
          transform: translateY(-1px);
        }

        &.active {
          color: #0E4A55;
          font-weight: 700;
          background: rgba(14, 74, 85, 0.12);
          box-shadow: inset 0 0 0 1px rgba(14, 74, 85, 0.25);
        }

        &.highlight-lobby {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: #0E4A55;
          font-weight: 650;
          background: rgba(14, 74, 85, 0.08);
          padding: 6px 14px;
          border-radius: 999px;
          border: 1.5px solid rgba(14, 74, 85, 0.25);
          white-space: nowrap;

          .pulse-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #5E8B7E;
            box-shadow: 0 0 6px #5E8B7E;
          }
        }
      }

      .header-actions {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-shrink: 0;
      }

      .nav-account-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: #FFFFFF;
        border: 1.5px solid #D2DCDE;
        padding: 6px 14px 6px 7px;
        border-radius: 999px;
        text-decoration: none;
        white-space: nowrap;
        cursor: pointer;
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        box-shadow: 0 1px 4px rgba(14, 74, 85, 0.06);

        .account-avatar-badge {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          background: linear-gradient(135deg, #0E4A55 0%, #1A6472 100%);
          color: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition: all 0.25s ease;
          box-shadow: 0 2px 5px rgba(14, 74, 85, 0.2);
        }

        .account-text-group {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          line-height: 1;

          .acc-main {
            font-size: 0.85rem;
            font-weight: 750;
            color: #0E4A55;
            transition: color 0.2s ease;
          }

          .acc-slash {
            font-size: 0.78rem;
            font-weight: 600;
            color: #7A8894;
          }

          .acc-sub {
            font-size: 0.84rem;
            font-weight: 600;
            color: #1A2834;
            transition: color 0.2s ease;
          }
        }

        &:hover {
          border-color: #0E4A55;
          background: #FAFDFD;
          transform: translateY(-1px);
          box-shadow: 0 4px 14px rgba(14, 74, 85, 0.12);

          .account-avatar-badge {
            background: linear-gradient(135deg, #B8955A 0%, #9B7432 100%);
            transform: scale(1.08);
          }

          .account-text-group {
            .acc-sub {
              color: #0E4A55;
            }
          }
        }
      }

      .user-menu-wrapper {
        position: relative;
        display: inline-block;
      }

      .user-profile-trigger {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        background: #FFFFFF;
        border: 1.5px solid #E2D9C8;
        padding: 4px 14px 4px 5px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        box-shadow: 0 2px 8px rgba(14, 74, 85, 0.06);

        .avatar-ring {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: linear-gradient(135deg, #0E4A55 0%, #17383E 100%);
          border: 1.5px solid #ECC880;
          color: #ECC880;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 0.8rem;
          flex-shrink: 0;
          overflow: hidden;
          box-shadow: 0 2px 6px rgba(14, 74, 85, 0.25);

          .user-avatar-img {
            width: 100%;
            height: 100%;
            object-fit: cover;
          }
        }

        .user-info-text {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          line-height: 1.15;
          text-align: left;

          .user-name {
            font-size: 0.84rem;
            font-weight: 700;
            color: #1C2733;
            max-width: 140px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            transition: color 0.2s ease;
          }

          .user-badge {
            font-size: 0.6875rem;
            font-weight: 600;
            color: #8C6D34;
            display: inline-flex;
            align-items: center;
            gap: 3px;
          }
        }

        .menu-arrow {
          color: #7A8894;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), color 0.2s ease;

          &.rotated {
            transform: rotate(180deg);
            color: #0E4A55;
          }
        }

        &:hover,
        &.active {
          border-color: #0E4A55;
          background: #FAF9F6;
          box-shadow: 0 4px 14px rgba(14, 74, 85, 0.12);
          transform: translateY(-1px);

          .user-info-text .user-name {
            color: #0E4A55;
          }

          .avatar-ring {
            border-color: #B8955A;
          }
        }
      }

      .user-dropdown-panel {
        position: absolute;
        top: calc(100% + 10px);
        right: 0;
        min-width: 285px;
        background: #FFFFFF;
        border: 1px solid rgba(228, 222, 210, 0.95);
        border-radius: 16px;
        box-shadow: 0 18px 40px rgba(14, 74, 85, 0.16), 0 4px 12px rgba(0, 0, 0, 0.05);
        z-index: 1000;
        padding: 8px;
        transform-origin: top right;
      }

      .dropdown-header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        background: #FAF8F5;
        border-radius: 12px;

        .header-avatar-circle {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          background: #0E4A55;
          border: 2px solid #ECC880;
          color: #ECC880;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.05rem;
          font-weight: 700;
          flex-shrink: 0;
        }

        .header-details {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;

          .header-name {
            font-size: 0.92rem;
            font-weight: 700;
            color: #1C2733;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .header-email {
            font-size: 0.72rem;
            color: #6C7A87;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .header-rank-pill {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            font-size: 0.6875rem;
            font-weight: 650;
            color: #8C6D34;
            background: rgba(184, 149, 90, 0.12);
            padding: 2px 8px;
            border-radius: 999px;
            margin-top: 2px;
            width: fit-content;
          }
        }
      }

      .dropdown-divider {
        height: 1px;
        background: #EAE4D7;
        margin: 8px 4px;
      }

      .dropdown-nav-group {
        display: flex;
        flex-direction: column;
        gap: 3px;

        .dropdown-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px 10px;
          border-radius: 10px;
          text-decoration: none;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          cursor: pointer;

          .item-icon {
            width: 30px;
            height: 30px;
            border-radius: 8px;
            background: #F0F6F7;
            color: #0E4A55;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            transition: all 0.2s ease;
          }

          .item-text {
            display: flex;
            flex-direction: column;
            gap: 1px;

            .item-title {
              font-size: 0.82rem;
              font-weight: 650;
              color: #1C2733;
              transition: color 0.2s ease;
            }

            .item-sub {
              font-size: 0.6875rem;
              color: #7A8894;
            }
          }

          &:hover {
            background: #F8F5EE;
            transform: translateX(3px);

            .item-icon {
              background: #0E4A55;
              color: #FFFFFF;
            }

            .item-text .item-title {
              color: #0E4A55;
            }
          }
        }
      }

      .dropdown-footer {
        padding: 4px;

        .btn-dropdown-logout {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 9px 14px;
          border: 1px solid #F0D5D8;
          background: #FFF9F9;
          color: #9B3D45;
          border-radius: 10px;
          font-size: 0.82rem;
          font-weight: 650;
          cursor: pointer;
          transition: all 0.2s ease;

          &:hover {
            background: #FDE8EA;
            border-color: #E2A6AD;
            transform: translateY(-1px);
            box-shadow: 0 2px 6px rgba(155, 61, 69, 0.12);
          }
        }
      }

      .btn-primary-teal {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: #0E4A55;
        color: #FFFFFF;
        border: none;
        padding: 9px 20px;
        border-radius: 999px;
        font-size: 0.875rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.25s ease;
        box-shadow: 0 4px 12px rgba(14, 74, 85, 0.2);

        &:hover {
          background: #145b68;
          transform: translateY(-1px);
          box-shadow: 0 6px 16px rgba(14, 74, 85, 0.3);
        }
      }

      // 2. Hero Section
      .hero-section {
        padding: 140px 24px 80px 24px;
        position: relative;
        background: radial-gradient(circle at 80% 20%, rgba(184, 149, 90, 0.08) 0%, transparent 60%);
      }

      .hero-inner {
        max-width: 1360px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: 1.15fr 0.85fr;
        gap: 48px;
        align-items: center;

        @media (max-width: 980px) {
          grid-template-columns: 1fr;
          gap: 36px;
        }
      }

      .hero-badge {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: rgba(184, 149, 90, 0.15);
        color: #8C6D34;
        border: 1px solid rgba(184, 149, 90, 0.35);
        padding: 6px 14px;
        border-radius: 999px;
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        margin-bottom: 20px;
      }

      .hero-title {
        font-size: 3.2rem;
        line-height: 1.15;
        color: #0E4A55;
        margin: 0 0 20px 0;

        @media (max-width: 600px) {
          font-size: 2.3rem;
        }

        .text-gold {
          color: #B8955A;
        }
      }

      .hero-desc {
        font-size: 1.05rem;
        line-height: 1.6;
        color: #273644;
        font-weight: 450;
        max-width: 580px;
        margin-bottom: 32px;
      }

      .hero-cta-group {
        display: flex;
        align-items: stretch;
        gap: 16px;
        flex-wrap: wrap;
        margin-bottom: 28px;
      }

      .btn-hero-booking,
      .btn-hero-staff {
        width: 280px;
        min-height: 72px;
        padding: 13px 22px;
        border-radius: 14px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        text-decoration: none;
        box-sizing: border-box;
        cursor: pointer;
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);

        .btn-title-with-icon {
          display: inline-flex;
          align-items: center;
          gap: 10px;

          span {
            font-size: 1.05rem;
            font-weight: 700;
            line-height: 1.25;
          }
        }

        .btn-subtext {
          font-size: 0.74rem;
          margin-top: 4px;
          line-height: 1.3;
        }

        @media (max-width: 650px) {
          width: 100%;
        }
      }

      .btn-hero-booking {
        background: #0E4A55;
        color: #FFFFFF;
        border: 1.5px solid transparent;
        box-shadow: 0 8px 24px rgba(14, 74, 85, 0.25);

        .btn-subtext {
          color: rgba(255, 255, 255, 0.85);
          font-weight: 450;
        }

        &:hover {
          background: #145b68;
          transform: translateY(-2px);
          box-shadow: 0 12px 28px rgba(14, 74, 85, 0.35);
        }
      }

      .btn-hero-staff {
        background: #FFFFFF;
        border: 1.5px solid #D5CEBE;
        color: #111C26;
        box-shadow: 0 4px 16px rgba(28, 39, 51, 0.05);

        .btn-subtext {
          color: #2E3A47;
          font-weight: 500;
        }

        app-clinic-icon {
          color: #0E4A55;
          transition: transform 0.2s ease;
        }

        &:hover {
          border-color: #0E4A55;
          color: #0E4A55;
          background: #FAFDFD;
          transform: translateY(-2px);
          box-shadow: 0 10px 24px rgba(14, 74, 85, 0.14);

          app-clinic-icon {
            transform: scale(1.08);
          }
        }
      }

      .hero-pills {
        display: flex;
        gap: 18px;
        flex-wrap: wrap;

        .pill-item {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 0.8125rem;
          color: #5E8B7E;
          font-weight: 600;
        }
      }

      // Hero Right Visual
      .hero-visual {
        position: relative;
        display: flex;
        justify-content: center;
      }

      .visual-art-card {
        width: 100%;
        max-width: 440px;
        height: 480px;
        background: linear-gradient(145deg, #1C2733 0%, #10242B 100%);
        border-radius: 24px;
        padding: 24px;
        position: relative;
        box-shadow: 0 24px 60px rgba(28, 39, 51, 0.25);
        border: 1px solid rgba(184, 149, 90, 0.3);
        display: flex;
        flex-direction: column;
        justify-content: center;
      }

      .visual-glow-circle {
        position: absolute;
        top: -30px;
        right: -30px;
        width: 180px;
        height: 180px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(184, 149, 90, 0.3) 0%, transparent 70%);
        pointer-events: none;
      }

      // Floating Multi-Room Queue Monitor
      .floating-ticket-card {
        background: rgba(255, 255, 255, 0.98);
        border-radius: 20px;
        padding: 20px;
        border: 1.5px solid #B8955A;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.22);
        position: relative;
        z-index: 2;
        animation: floatCard 4s ease-in-out infinite alternate;
      }

      @keyframes floatCard {
        from {
          transform: translateY(0);
        }
        to {
          transform: translateY(-8px);
        }
      }

      .ticket-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
        padding-bottom: 8px;
        border-bottom: 1px solid #ECE6DB;

        .ticket-badge {
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          color: #0E4A55;
        }

        .live-tag {
          font-size: 0.6875rem;
          font-weight: 700;
          color: #5E8B7E;
          display: inline-flex;
          align-items: center;
          gap: 6px;

          .live-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #5E8B7E;
            box-shadow: 0 0 6px #5E8B7E;
            animation: pulseDot 1.5s infinite;
          }
        }
      }

      @keyframes pulseDot {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.4; transform: scale(0.85); }
      }

      .rooms-queue-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 12px;
      }

      .room-queue-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 7px 11px;
        background: #FAF7F2;
        border: 1px solid #E8E2D5;
        border-radius: 9px;
        transition: all 0.2s ease;

        &.is-calling {
          background: rgba(184, 149, 90, 0.12);
          border-color: rgba(184, 149, 90, 0.5);
          box-shadow: 0 2px 8px rgba(184, 149, 90, 0.12);
        }

        .room-col-info {
          display: flex;
          flex-direction: column;
          gap: 2px;

          .r-top {
            display: flex;
            align-items: center;
            gap: 6px;

            .r-name {
              font-size: 0.8125rem;
              font-weight: 700;
              color: #1C2733;
            }

            .r-spec {
              font-size: 0.65rem;
              color: #0E4A55;
              background: rgba(14, 74, 85, 0.08);
              padding: 1px 5px;
              border-radius: 4px;
              font-weight: 600;
            }
          }

          .r-doc {
            font-size: 0.7rem;
            color: #2E3A47;
            font-weight: 500;
          }
        }

        .room-col-ticket {
          display: flex;
          align-items: center;
          gap: 8px;

          .r-ticket-box {
            display: flex;
            flex-direction: column;
            align-items: flex-end;

            .r-stt-label {
              font-size: 0.6rem;
              color: #3D4A59;
              font-weight: 500;
              text-transform: uppercase;
              letter-spacing: 0.03em;
            }

            .r-ticket {
              font-size: 1.1rem;
              color: #0E4A55;
              letter-spacing: 0.03em;
              line-height: 1.1;
            }
          }

          .r-status-pill {
            font-size: 0.65rem;
            font-weight: 700;
            padding: 3px 7px;
            border-radius: 6px;
            background: rgba(94, 139, 126, 0.14);
            color: #5E8B7E;

            &.calling {
              background: #0E4A55;
              color: #FFFFFF;
              box-shadow: 0 2px 6px rgba(14, 74, 85, 0.25);
            }
          }
        }
      }

      .ticket-card-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-top: 10px;
        border-top: 1px dashed #E4DED2;
        gap: 8px;

        .link-full-lobby {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.75rem;
          font-weight: 600;
          color: #0E4A55;
          text-decoration: none;
          transition: color 0.2s ease;

          &:hover {
            color: #B8955A;
          }
        }

        .link-my-ticket {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.72rem;
          font-weight: 600;
          color: #8C6D34;
          text-decoration: none;
          background: rgba(184, 149, 90, 0.12);
          padding: 4px 8px;
          border-radius: 6px;
          transition: all 0.2s ease;

          &:hover {
            background: rgba(184, 149, 90, 0.22);
          }
        }
      }

      .floating-mini-badge {
        position: absolute;
        bottom: 16px;
        right: -14px;
        background: rgba(28, 39, 51, 0.9);
        border: 1px solid #B8955A;
        border-radius: 12px;
        padding: 10px 16px;
        display: flex;
        align-items: center;
        gap: 10px;
        z-index: 3;
        color: #FFFFFF;

        .badge-icon {
          font-size: 1.3rem;
        }

        .badge-text {
          display: flex;
          flex-direction: column;
        }

        .b-title {
          font-size: 0.78rem;
          font-weight: 700;
          color: #E6CE9F;
        }

        .b-desc {
          font-size: 0.6875rem;
          color: rgba(255, 255, 255, 0.7);
        }
      }

      // 3. Trust Strip
      .trust-strip {
        background: #FFFFFF;
        border-top: 1px solid #E4DED2;
        border-bottom: 1px solid #E4DED2;
        padding: 32px 24px;
      }

      .trust-inner {
        max-width: 1360px;
        margin: 0 auto;
        display: flex;
        justify-content: space-around;
        align-items: center;
        flex-wrap: wrap;
        gap: 24px;
      }

      .trust-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 4px;

        .trust-num {
          font-size: 2.2rem;
          font-weight: 700;
          line-height: 1;
        }

        .trust-label {
          font-size: 0.84rem;
          color: #273644;
          font-weight: 550;
          max-width: 220px;
        }
      }

      .trust-divider {
        width: 1px;
        height: 48px;
        background: #E4DED2;

        @media (max-width: 800px) {
          display: none;
        }
      }

      // General Section Styles
      .section-container {
        padding: 90px 24px;
        max-width: 1360px;
        margin: 0 auto;
        scroll-margin-top: 86px;
        transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.45s cubic-bezier(0.16, 1, 0.3, 1);

        &.bg-warm {
          max-width: 100%;
          background: #FAF8F5;
        }

        &.bg-dark-slate {
          max-width: 100%;
          background: #1C2733;
          color: #FFFFFF;

          .section-subheading,
          p {
            color: #E2E8F0 !important;
          }
        }
      }

      .section-header-center {
        text-align: center;
        max-width: 720px;
        margin: 0 auto 50px auto;

        &.dark-theme {
          .section-tag {
            color: #E6CE9F;
          }

          .section-heading {
            color: #FFFFFF !important;
          }

          .section-subheading {
            color: #E2E8F0 !important;
          }
        }

        .section-tag {
          font-size: 0.78rem;
          font-weight: 750;
          letter-spacing: 0.08em;
          color: #8C6524;
          text-transform: uppercase;
          display: block;
          margin-bottom: 10px;

          &.gold-tag {
            color: #E6CE9F;
          }
        }

        .section-heading {
          font-size: 2.3rem;
          color: #0E4A55;
          margin: 0 0 14px 0;

          &.text-white {
            color: #FFFFFF;
          }
        }

        .section-subheading {
          font-size: 0.98rem;
          color: #273644;
          font-weight: 450;
          line-height: 1.6;

          &.text-muted,
          &.text-light-lead {
            color: #E2E8F0 !important;
          }
        }
      }

      // 4. Services Section (Luxury Refinement)
      .services-luxury-section {
        position: relative;
        padding-top: 64px;
        padding-bottom: 72px;
      }

      .services-header-zone {
        text-align: center;
        max-width: 760px;
        margin: 0 auto 36px auto;
        display: flex;
        flex-direction: column;
        align-items: center;

        .services-eyebrow {
          font-size: 0.75rem;
          font-weight: 700;
          color: #B8955A;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          margin-bottom: 8px;
          display: inline-block;
        }

        .services-main-title {
          font-size: 2.35rem;
          color: #1C2733;
          margin: 0 0 12px 0;
          line-height: 1.25;
          font-weight: 600;

          @media (max-width: 767px) {
            font-size: 1.85rem;
          }
        }

        .services-lead-desc {
          font-size: 0.96rem;
          color: #2E3A47;
          font-weight: 500;
          line-height: 1.6;
          margin: 0 0 16px 0;
        }

        .services-gold-divider {
          width: 48px;
          height: 2px;
          background: #B8955A;
          border-radius: 2px;
        }
      }

      .services-filter-toolbar {
        max-width: 1240px;
        margin: 0 auto 36px auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;

        @media (max-width: 991px) {
          flex-direction: column;
          align-items: stretch;
        }
      }

      .category-pill-nav {
        display: inline-flex;
        background: #F6F3EC;
        border: 1px solid #E4DED2;
        border-radius: 999px;
        padding: 5px;
        gap: 4px;
        box-shadow: inset 0 1px 3px rgba(28, 39, 51, 0.04);
        overflow-x: auto;
        max-width: 100%;
        scrollbar-width: none;

        &::-webkit-scrollbar {
          display: none;
        }
      }

      .category-pill-btn {
        border: none;
        background: transparent;
        padding: 8px 16px;
        border-radius: 999px;
        font-size: 0.8125rem;
        font-weight: 600;
        color: #2E3A47;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        transition: all 250ms cubic-bezier(0.2, 0.8, 0.2, 1);
        white-space: nowrap;

        &:hover {
          color: #1C2733;
        }

        &.active {
          background: #0E4A55;
          color: #FFFFFF;
          box-shadow: 0 2px 10px rgba(14, 74, 85, 0.25);

          .pill-badge {
            opacity: 0.9;
          }
        }

        .pill-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          display: inline-block;
          transition: transform 200ms ease;

          &.dot-khambenh { background: #0E4A55; }
          &.dot-canlamsang { background: #B8955A; }
          &.dot-cdha { background: #1C2733; }
          &.dot-xetnghiem { background: #5E8B7E; }
        }

        &.active .pill-dot {
          &.dot-khambenh { background: #A0D7D0; }
          &.dot-canlamsang { background: #F2D59B; }
          &.dot-cdha { background: #CBD5E1; }
          &.dot-xetnghiem { background: #A7D7C5; }
        }

        .pill-label {
          line-height: 1;
        }

        .pill-badge {
          font-size: 0.75rem;
          font-weight: 500;
          opacity: 0.75;
        }
      }

      .service-search-box {
        min-width: 340px;

        @media (max-width: 991px) {
          width: 100%;
          min-width: 100%;
        }

        .luxury-search-input-wrapper {
          background: #FFFFFF;
          border: 1px solid #E4DED2;
          border-radius: 999px;
          padding: 6px 16px;
          display: flex;
          align-items: center;
          gap: 10px;
          box-shadow: 0 2px 8px rgba(28, 39, 51, 0.03);
          transition: all 250ms cubic-bezier(0.2, 0.8, 0.2, 1);
          width: 100%;
          box-sizing: border-box;

          &:hover {
            border-color: #B8955A;
            box-shadow: 0 3px 12px rgba(184, 149, 90, 0.08);
          }

          &:focus-within {
            border-color: #0E4A55;
            box-shadow: 0 0 0 3px rgba(14, 74, 85, 0.12), 0 4px 14px rgba(14, 74, 85, 0.04);
          }

          .search-prefix-icon {
            color: #3D4A59;
            display: inline-flex;
            align-items: center;
            flex-shrink: 0;
            transition: color 200ms ease;
          }

          &:focus-within .search-prefix-icon {
            color: #0E4A55;
          }

          input,
          .luxury-search-native-input {
            border: none !important;
            outline: none !important;
            background: transparent !important;
            box-shadow: none !important;
            font-size: 0.85rem;
            color: #1C2733;
            width: 100%;
            padding: 2px 0 !important;
            margin: 0 !important;
            line-height: 1.45;
            font-family: inherit;

            &:focus,
            &:active,
            &:hover {
              border: none !important;
              outline: none !important;
              box-shadow: none !important;
              background: transparent !important;
            }

            &::placeholder {
              color: #3D4A59;
            }
          }

          .search-clear-inline-btn {
            background: transparent;
            border: none;
            color: #3D4A59;
            font-weight: 500;
            cursor: pointer;
            padding: 4px;
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            transition: all 180ms ease;

            &:hover {
              color: #9B3D45;
              background: rgba(155, 61, 69, 0.08);
            }
          }
        }
      }

      .services-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 28px;
        max-width: 1240px;
        margin: 0 auto;

        @media (max-width: 1199px) {
          grid-template-columns: repeat(2, 1fr);
        }

        @media (max-width: 767px) {
          grid-template-columns: 1fr;
          gap: 20px;
        }

        &.fade-stagger-active .service-luxury-card {
          animation: luxuryCardStaggerIn 340ms cubic-bezier(0.2, 0.8, 0.2, 1) calc(var(--stagger-index, 0) * 60ms) both;
        }
      }

      @keyframes luxuryCardStaggerIn {
        from {
          opacity: 0;
          transform: translateY(16px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .service-luxury-card {
        background: #FFFFFF;
        border-radius: 20px;
        border: 1px solid #E4DED2;
        padding: 28px;
        display: flex;
        flex-direction: column;
        position: relative;
        overflow: hidden;
        box-shadow: 0 4px 18px rgba(28, 39, 51, 0.035), 0 1px 3px rgba(184, 149, 90, 0.04);
        transition: transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1),
                    box-shadow 300ms cubic-bezier(0.2, 0.8, 0.2, 1),
                    border-color 300ms cubic-bezier(0.2, 0.8, 0.2, 1);

        // Category Token Bindings
        &.cat-khambenh {
          --cat-color: #0E4A55;
          --cat-tint: rgba(14, 74, 85, 0.08);
          --cat-text: #0E4A55;
          --cat-dot: #0E4A55;
        }

        &.cat-canlamsang {
          --cat-color: #B8955A;
          --cat-tint: rgba(184, 149, 90, 0.12);
          --cat-text: #7A571B;
          --cat-dot: #B8955A;
        }

        &.cat-cdha {
          --cat-color: #1C2733;
          --cat-tint: rgba(28, 39, 51, 0.08);
          --cat-text: #1C2733;
          --cat-dot: #1C2733;
        }

        &.cat-xetnghiem {
          --cat-color: #5E8B7E;
          --cat-tint: rgba(94, 139, 126, 0.12);
          --cat-text: #346155;
          --cat-dot: #5E8B7E;
        }

        // Top 2px Gold line draw on hover
        &::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 2px;
          background: #B8955A;
          transform: scaleX(0);
          transform-origin: left;
          transition: transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        &:hover {
          transform: translateY(-6px);
          box-shadow: 0 18px 40px rgba(28, 39, 51, 0.08), 0 4px 12px rgba(184, 149, 90, 0.08);
          border-color: #D6CEBE;

          &::before {
            transform: scaleX(1);
          }

          .svc-icon-box {
            background: var(--cat-color);
            color: #FFFFFF;
            box-shadow: 0 6px 16px rgba(14, 74, 85, 0.18);
          }

          .btn-luxury-book {
            background: #0E4A55;
            color: #FFFFFF;

            .btn-arrow-icon {
              transform: translateX(4px);
            }
          }
        }

        .card-header-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
        }

        .svc-icon-box {
          width: 52px;
          height: 52px;
          border-radius: 14px;
          background: var(--cat-tint);
          color: var(--cat-color);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 280ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        .card-tag-cluster {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 6px;
        }

        .badge-popular {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: rgba(184, 149, 90, 0.14);
          color: #7A571B;
          border: 1px solid rgba(184, 149, 90, 0.4);
          font-size: 0.656rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          padding: 3px 8px;
          border-radius: 999px;
          text-transform: uppercase;
          line-height: 1.2;
        }

        .svc-category-pill {
          background: var(--cat-tint);
          color: var(--cat-text);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          padding: 4px 10px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          gap: 6px;

          .cat-dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: var(--cat-dot);
          }
        }

        .card-body-content {
          margin-bottom: 4px;
        }

        .svc-card-title {
          font-size: 21px;
          font-weight: 600;
          color: #1C2733;
          margin: 0 0 10px 0;
          line-height: 1.35;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          min-height: 56px;

          @media (max-width: 767px) {
            min-height: auto;
          }
        }

        .svc-card-desc {
          font-size: 14px;
          color: #2E3A47;
          font-weight: 500;
          line-height: 1.6;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          min-height: 44px;

          @media (max-width: 767px) {
            min-height: auto;
          }
        }

        .svc-card-divider {
          height: 1px;
          margin: 20px 0;
          background: linear-gradient(90deg, transparent 0%, rgba(184, 149, 90, 0.4) 50%, transparent 100%);
          border: none;
        }

        .svc-meta-chips {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 22px;

          .meta-chip {
            background: #F6F3EC;
            color: #2E3A47;
            font-size: 13px;
            font-weight: 500;
            padding: 5px 11px;
            border-radius: 8px;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            border: 1px solid rgba(228, 222, 210, 0.7);

            .meta-icon {
              color: #5E8B7E;
            }

            &.duration-chip .meta-text {
              font-variant-numeric: tabular-nums;
            }
          }
        }

        .card-footer-row {
          margin-top: auto;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          padding-top: 6px;
          gap: 12px;

          @media (max-width: 767px) {
            flex-direction: column;
            align-items: stretch;
            gap: 14px;
          }
        }

        .card-action-btns {
          display: flex;
          align-items: center;
          gap: 8px;

          @media (max-width: 767px) {
            width: 100%;
            flex-direction: row;
          }
        }

        .btn-detail-outline {
          height: 44px;
          min-height: 44px;
          padding: 0 14px;
          border-radius: 12px;
          border: 1.5px solid #E4DED2;
          background: #FAF8F5;
          color: #0E4A55;
          font-size: 0.84rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
          transition: all 220ms ease;
          white-space: nowrap;

          &:hover {
            background: #E6F4F5;
            border-color: #0E4A55;
            color: #0E4A55;
            transform: translateY(-1px);
          }

          @media (max-width: 767px) {
            flex: 1;
            justify-content: center;
          }
        }

        .clickable-title {
          cursor: pointer;
          transition: color 200ms ease;

          &:hover {
            color: #0E4A55;
            text-decoration: underline;
          }
        }

        .svc-price-block {
          display: flex;
          flex-direction: column;
          gap: 3px;

          .price-eyebrow-label {
            font-size: 11px;
            font-weight: 600;
            color: #2E3A47;
            letter-spacing: 0.06em;
            text-transform: uppercase;
          }

          .price-amount-group {
            display: flex;
            align-items: baseline;
            color: #0E4A55;
            line-height: 1;

            .price-digits {
              font-size: 28px;
              font-weight: 700;
              font-variant-numeric: tabular-nums;
            }

            .price-currency-unit {
              font-size: 17px;
              font-weight: 600;
              margin-left: 2px;
            }
          }
        }

        .btn-luxury-book {
          height: 44px;
          min-height: 44px;
          padding: 0 18px;
          border-radius: 12px;
          border: 1.5px solid #0E4A55;
          background: transparent;
          color: #0E4A55;
          font-size: 0.875rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          transition: all 250ms cubic-bezier(0.2, 0.8, 0.2, 1);
          position: relative;
          overflow: hidden;

          @media (max-width: 767px) {
            width: 100%;
            justify-content: center;
          }

          &:focus-visible {
            outline: none;
            box-shadow: 0 0 0 3px rgba(184, 149, 90, 0.45);
          }

          &:hover {
            background: #0E4A55;
            color: #FFFFFF;

            .btn-arrow-icon {
              transform: translateX(4px);
            }
          }

          .btn-arrow-icon {
            transition: transform 250ms cubic-bezier(0.2, 0.8, 0.2, 1);
          }

          .btn-spinner {
            width: 14px;
            height: 14px;
            border: 2px solid currentColor;
            border-top-color: transparent;
            border-radius: 50%;
            animation: spinBook 0.6s linear infinite;
          }

          &.btn-loading {
            opacity: 0.85;
            pointer-events: none;
          }
        }
      }

      @keyframes spinBook {
        to {
          transform: rotate(360deg);
        }
      }

      // Skeleton & Empty States
      .skeleton-card {
        pointer-events: none;
      }

      .services-empty-state {
        padding: 40px 20px;
        text-align: center;
        max-width: 520px;
        margin: 0 auto;

        .empty-inner-msg {
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .empty-title {
          font-size: 1.35rem;
          color: #1C2733;
          margin: 12px 0 6px 0;
          font-weight: 600;
        }

        .empty-desc {
          font-size: 0.875rem;
          color: #2E3A47;
          font-weight: 500;
          line-height: 1.6;
          margin: 0 0 18px 0;
        }

        .btn-reset-filters {
          background: #0E4A55;
          color: #FFFFFF;
          border: none;
          padding: 10px 22px;
          border-radius: 10px;
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 200ms ease;

          &:hover {
            background: #155B68;
            box-shadow: 0 4px 12px rgba(14, 74, 85, 0.2);
          }
        }
      }

      // Reduced motion respect
      @media (prefers-reduced-motion: reduce) {
        .services-grid.fade-stagger-active .service-luxury-card,
        .service-luxury-card {
          animation: none !important;
          transform: none !important;
          opacity: 1 !important;
        }

        .service-luxury-card:hover {
          transform: none !important;
        }

        .service-luxury-card::before {
          display: none !important;
        }

        .btn-arrow-icon {
          transform: none !important;
        }
      }

      // 5. Doctors Grid
      .doctors-grid {
        max-width: 1360px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 28px;

        @media (max-width: 1000px) {
          grid-template-columns: repeat(2, 1fr);
        }

        @media (max-width: 650px) {
          grid-template-columns: 1fr;
        }
      }

      .doctor-card {
        background: #FFFFFF;
        border-radius: 18px;
        overflow: hidden;
        border: 1px solid #E4DED2;
        box-shadow: 0 4px 16px rgba(28, 39, 51, 0.04);
        transition: transform 0.25s ease;

        &:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 36px rgba(28, 39, 51, 0.09);
        }

        .doc-header-top {
          padding: 22px 22px 14px 22px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #F0ECE4;
          background: #FAF8F5;

          .doc-badge-icon {
            width: 44px;
            height: 44px;
            border-radius: 12px;
            background: rgba(14, 74, 85, 0.08);
            border: 1px solid rgba(14, 74, 85, 0.16);
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .doc-room-tag {
            background: rgba(14, 74, 85, 0.08);
            color: #0E4A55;
            padding: 5px 12px;
            border-radius: 999px;
            font-size: 0.75rem;
            font-weight: 600;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            border: 1px solid rgba(14, 74, 85, 0.16);
          }
        }

        .doc-body {
          padding: 22px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .doc-specialty {
          font-size: 0.78rem;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .doc-name {
          font-size: 1.15rem;
          color: #1C2733;
          margin: 0;
        }

        .doc-title {
          font-size: 0.84rem;
          color: #334150;
          font-weight: 500;
          margin-bottom: 10px;
        }

        .doc-schedule-box {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #F4EFE6;
          border: 1px solid #E2D9C8;
          padding: 8px 12px;
          border-radius: 8px;
          font-size: 0.78rem;
          color: #15222E;
          font-weight: 550;
          margin-bottom: 14px;
        }

        .btn-book-doctor {
          background: #0E4A55;
          color: #FFFFFF;
          border: none;
          padding: 10px;
          border-radius: 10px;
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;

          &:hover {
            background: #145b68;
          }
        }
      }

      // 6. 4-Step Process
      .process-steps-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 24px;
        margin-bottom: 32px;

        @media (max-width: 1000px) {
          grid-template-columns: repeat(2, 1fr);
        }

        @media (max-width: 600px) {
          grid-template-columns: 1fr;
        }
      }

      .step-card {
        background: #FFFFFF;
        border: 1px solid #E4DED2;
        border-radius: 16px;
        padding: 28px 22px;
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 12px;
        transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.25s ease;

        &:hover {
          transform: translateY(-4px);
          border-color: #0E4A55;
          box-shadow: 0 14px 30px rgba(14, 74, 85, 0.1);

          .step-number {
            color: #B8955A;
            transform: scale(1.05);
          }
        }

        .step-number {
          font-size: 2.4rem;
          font-weight: 800;
          color: #0E4A55;
          line-height: 1;
          letter-spacing: -0.02em;
          transition: color 0.25s ease, transform 0.25s ease;
        }

        .step-icon {
          font-size: 2rem;
        }

        .step-title {
          font-size: 1.05rem;
          color: #0E4A55;
          margin: 0;
        }

        .step-desc {
          font-size: 0.84rem;
          color: #2D3A47;
          line-height: 1.55;
          margin: 0;
        }
      }

      .payment-highlight-banner {
        background: rgba(184, 149, 90, 0.12);
        border: 1px solid rgba(184, 149, 90, 0.4);
        padding: 16px 24px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 0.875rem;
        color: #1C2733;

        .pay-icon {
          font-size: 1.4rem;
        }
      }

      // 7. Benefits Section
      .benefits-grid {
        max-width: 1360px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 24px;

        @media (max-width: 1100px) {
          grid-template-columns: repeat(2, 1fr);
        }

        @media (max-width: 600px) {
          grid-template-columns: 1fr;
        }
      }

      .benefit-card {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 16px;
        padding: 28px 22px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        transition: transform 0.2s ease;

        &:hover {
          background: rgba(255, 255, 255, 0.08);
          border-color: #B8955A;
          transform: translateY(-3px);
        }

        .b-icon-wrap {
          width: 48px;
          height: 48px;
          border-radius: 12px;
          background: rgba(184, 149, 90, 0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.4rem;
        }

        .b-title {
          font-size: 1.05rem;
          color: #E6CE9F;
          margin: 0;
        }

        .b-desc {
          font-size: 0.8125rem;
          color: rgba(255, 255, 255, 0.75);
          line-height: 1.6;
          margin: 0;
        }
      }

      // 8. Contact Section
      .contact-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 48px;
        align-items: center;

        @media (max-width: 900px) {
          grid-template-columns: 1fr;
        }
      }

      .contact-info-panel {
        display: flex;
        flex-direction: column;
        gap: 14px;

        .contact-title {
          font-size: 2.2rem;
          color: #0E4A55;
          margin: 0;
        }

        .contact-lead {
          font-size: 0.95rem;
          color: #2C3946;
          font-weight: 450;
          line-height: 1.6;
          margin-bottom: 16px;
        }

        .contact-items {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .c-item {
          display: flex;
          align-items: flex-start;
          gap: 14px;
        }

        .c-icon {
          font-size: 1.3rem;
          margin-top: 2px;
        }

        .c-details {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .c-label {
          font-size: 0.78rem;
          color: #2E3A47;
          font-weight: 600;
        }

        .c-value {
          font-size: 0.92rem;
          color: #1C2733;
        }
      }

      .contact-map-mockup {
        .map-card {
          background: #FFFFFF;
          border: 1px solid #E4DED2;
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 12px 32px rgba(28, 39, 51, 0.08);
          display: flex;
          flex-direction: column;
        }

        .map-badge-bar {
          background: #1C2733;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 18px;
          gap: 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);

          .map-badge {
            color: #ECC880;
            font-size: 0.72rem;
            font-weight: 750;
            letter-spacing: 0.06em;
            display: inline-flex;
            align-items: center;
            gap: 6px;
          }

          .btn-directions-link {
            color: #FFFFFF;
            background: rgba(184, 149, 90, 0.25);
            border: 1px solid rgba(184, 149, 90, 0.5);
            text-decoration: none;
            padding: 4px 10px;
            border-radius: 999px;
            font-size: 0.7rem;
            font-weight: 700;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            transition: all 0.2s ease;

            &:hover {
              background: #B8955A;
              color: #FFFFFF;
              transform: translateX(2px);
            }
          }
        }

        .map-visual {
          height: 285px;
          background: #EAE6DC;
          position: relative;
          overflow: hidden;

          iframe {
            width: 100%;
            height: 100%;
            display: block;
            border: none;
          }
        }

        .map-footer {
          padding: 12px 18px;
          font-size: 0.8rem;
          color: #5E8B7E;
          font-weight: 600;
          background: #FAF8F5;
          border-top: 1px solid #EFEAE2;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;

          .map-footer-left .footer-parking {
            display: inline-flex;
            align-items: center;
            gap: 8px;
          }

          .btn-open-full-map {
            color: #0E4A55;
            text-decoration: none;
            font-weight: 700;
            font-size: 0.78rem;
            display: inline-flex;
            align-items: center;
            gap: 4px;
            transition: all 0.2s ease;

            &:hover {
              color: #B8955A;
              transform: translateX(2px);
            }
          }
        }
      }

      // 9. Public Footer
      .public-footer {
        background: #1C2733;
        color: #FFFFFF;
        padding: 60px 24px 30px 24px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
      }

      .footer-inner {
        max-width: 1360px;
        margin: 0 auto;
      }

      .footer-top {
        display: grid;
        grid-template-columns: 1.5fr 1fr 1fr 1fr;
        gap: 40px;
        margin-bottom: 48px;

        @media (max-width: 900px) {
          grid-template-columns: 1fr 1fr;
        }

        @media (max-width: 600px) {
          grid-template-columns: 1fr;
        }
      }

      .footer-brand {
        display: flex;
        flex-direction: column;
        gap: 12px;

        .f-logo {
          font-size: 1.2rem;
          font-weight: 700;
          color: #ECC880;
          letter-spacing: 0.05em;
        }

        .f-desc {
          font-size: 0.8125rem;
          color: rgba(255, 255, 255, 0.88);
          line-height: 1.6;
          max-width: 320px;
        }

        .f-address-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #ECC880;
          font-size: 0.78rem;
          font-weight: 600;
          line-height: 1.5;
        }
      }

      .footer-links-group {
        display: flex;
        flex-direction: column;
        gap: 10px;

        .f-col-title {
          font-size: 0.875rem;
          color: #ECC880;
          font-weight: 700;
          margin: 0 0 4px 0;
        }

        a, span, .footer-link-btn {
          color: rgba(255, 255, 255, 0.82);
          text-decoration: none;
          font-size: 0.8125rem;
          background: transparent;
          border: none;
          text-align: left;
          padding: 0;
          cursor: pointer;
          transition: color 0.2s ease;

          &:hover {
            color: #FFFFFF;
          }
        }

        .staff-portal-link {
          color: #ECC880;
          font-weight: 600;
        }
      }

      .footer-bottom {
        padding-top: 24px;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        font-size: 0.75rem;
        color: rgba(255, 255, 255, 0.82);

        .f-bottom-links {
          display: flex;
          align-items: center;
          gap: 10px;

          .staff-link {
            color: #ECC880;
            text-decoration: none;
            font-weight: 600;
            &:hover {
              text-decoration: underline;
            }
          }
        }
      }
    `,
  ],
})
export class LandingHomeComponent implements AfterViewInit {
  private authService = inject(AuthService);
  private router = inject(Router);

  currentUser = this.authService.currentUser;

  userMonogram = computed(() => {
    const user = this.currentUser();
    if (!user || !user.fullName) return 'PA';
    const name = user.fullName.trim();
    const parts = name.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  });

  isUserMenuOpen = signal<boolean>(false);

  toggleUserMenu(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.isUserMenuOpen.update((v) => !v);
  }

  closeUserMenu(): void {
    this.isUserMenuOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isUserMenuOpen()) {
      const target = event.target as HTMLElement;
      if (!target?.closest?.('.user-menu-wrapper')) {
        this.isUserMenuOpen.set(false);
      }
    }
  }

  logout(): void {
    this.closeUserMenu();
    this.authService.logout();
  }

  isScrolled = signal<boolean>(false);
  activeSection = signal<string>('hero');

  // Service filter and search signals
  serviceCategories = [
    { key: 'ALL', label: 'Tất cả' },
    { key: 'KHÁM BỆNH', label: 'Khám bệnh' },
    { key: 'CẬN LÂM SÀNG', label: 'Cận lâm sàng' },
    { key: 'CHẨN ĐOÁN HÌNH ẢNH', label: 'Chẩn đoán hình ảnh' },
    { key: 'XÉT NGHIỆM', label: 'Xét nghiệm' },
  ];
  selectedServiceCategory = signal<string>('ALL');
  serviceSearchQuery = signal<string>('');
  bookingLoadingCode = signal<string | null>(null);
  isLoadingServices = signal<boolean>(false);
  isFilterTransitioning = signal<boolean>(false);
  servicesInView = signal<boolean>(true);

  liveStations = [
    {
      room: 'Phòng Nội 101',
      specialty: 'Tim Mạch',
      doc: 'TS.BS Trần Minh Hoàng',
      ticket: 'A011',
      status: 'CALLING',
    },
    {
      room: 'Phòng Nội 102',
      specialty: 'Nội Tổng Quát',
      doc: 'BS.CKII Lê Thị Mai',
      ticket: 'B005',
      status: 'SERVING',
    },
    {
      room: 'Phòng TMH 103',
      specialty: 'Tai Mũi Họng',
      doc: 'ThS.BS Nguyễn Văn An',
      ticket: 'C002',
      status: 'CALLING',
    },
    {
      room: 'Xét Nghiệm TT',
      specialty: 'Lấy Mẫu Máu & Sinh Hóa',
      doc: 'KTV Trưởng Kim Chi',
      ticket: 'X014',
      status: 'SERVING',
    },
  ];

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener(
        'scroll',
        () => {
          this.isScrolled.set(window.scrollY > 20);
          this.detectActiveSection();
        },
        { passive: true }
      );
    }
  }

  scrollToSection(event: Event, sectionId: string): void {
    if (event) {
      event.preventDefault();
    }
    this.activeSection.set(sectionId);
    if (typeof document === 'undefined') return;

    const el = document.getElementById(sectionId);
    if (el) {
      const headerOffset = 82;
      const elementPosition = el.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });

      // Trigger luxurious pulse highlight animation on target section
      el.classList.remove('section-scroll-focused');
      void el.offsetWidth; // trigger reflow
      el.classList.add('section-scroll-focused');

      setTimeout(() => {
        el.classList.remove('section-scroll-focused');
      }, 1600);
    }
  }

  private detectActiveSection(): void {
    if (typeof document === 'undefined') return;
    const sections = ['services', 'doctors', 'process', 'benefits', 'contact'];
    const scrollPos = window.scrollY + 140;

    for (const secId of sections) {
      const el = document.getElementById(secId);
      if (el) {
        const top = el.offsetTop;
        const height = el.offsetHeight;
        if (scrollPos >= top && scrollPos < top + height) {
          this.activeSection.set(secId);
          return;
        }
      }
    }
    if (window.scrollY < 200) {
      this.activeSection.set('hero');
    }
  }

  ngAfterViewInit(): void {
    if (typeof window !== 'undefined' && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              this.servicesInView.set(true);
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1 }
      );
      const el = document.getElementById('services');
      if (el) {
        observer.observe(el);
      }
    }
  }

  publicServices: PublicService[] = [
    {
      code: 'KB-TIMMACH',
      name: 'Khám Chuyên Khoa Tim Mạch',
      category: 'KHÁM BỆNH',
      price: 200000,
      duration: '20 phút',
      room: 'Phòng khám Nội 101',
      icon: 'heart-pulse',
      description: 'Thăm khám, đo huyết áp, đánh giá nguy cơ xơ vữa, suy tim và bệnh mạch vành.',
      isPopular: true,
    },
    {
      code: 'KB-NOITQ',
      name: 'Khám Nội Tổng Quát Toàn Diện',
      category: 'KHÁM BỆNH',
      price: 150000,
      duration: '15 phút',
      room: 'Phòng khám Nội 102',
      icon: 'stethoscope',
      description: 'Tầm soát tổng quan sức khỏe, phát hiện sớm các bệnh lý mãn tính đái tháo đường, gan, thận.',
    },
    {
      code: 'ECG-12C',
      name: 'Điện Tâm Đồ 12 Chuyển Đạo (ECG)',
      category: 'CẬN LÂM SÀNG',
      price: 100000,
      duration: '10 phút',
      room: 'Phòng Đo Điện Tim (ECG)',
      icon: 'activity',
      description: 'Phát hiện rối loạn nhịp tim, thiếu máu cơ tim và biến chứng tim mạch sớm.',
    },
    {
      code: 'US-BUNGTQ',
      name: 'Siêu Âm Ổ Bụng Tổng Quát Doppler',
      category: 'CHẨN ĐOÁN HÌNH ẢNH',
      price: 250000,
      duration: '15 phút',
      room: 'Phòng Siêu Âm 01',
      icon: 'xray',
      description: 'Khảo sát gan mật, thận, tụy, lách, tiền liệt tuyến và hệ tiêu hóa rõ nét.',
      isPopular: true,
    },
    {
      code: 'XR-NGUC',
      name: 'X-Quang Ngực Thẳng Kỹ Thuật Số (DR)',
      category: 'CHẨN ĐOÁN HÌNH ẢNH',
      price: 150000,
      duration: '10 phút',
      room: 'Phòng X-Quang Kỹ Thuật Số',
      icon: 'xray',
      description: 'Hình ảnh phổi, bóng tim và lồng ngực kỹ thuật số độ phân giải cao, liều tia thấp.',
    },
    {
      code: 'XN-CBC24',
      name: 'Tổng Phân Tích Tế Bào Máu (CBC 24)',
      category: 'XÉT NGHIỆM',
      price: 120000,
      duration: '30 phút',
      room: 'Phòng Xét Nghiệm Trung Tâm',
      icon: 'flask',
      description: 'Đánh giá thiếu máu, tình trạng viêm nhiễm, tiểu cầu và các chỉ số máu cơ bản.',
    },
  ];

  publicDoctors: PublicDoctor[] = [
    {
      id: 'doc-01',
      name: 'TS.BS Trần Minh Hoàng',
      title: 'Tiến sĩ Y khoa • Trưởng khoa',
      specialty: 'Khoa Tim Mạch',
      room: 'Phòng khám Nội 101',
      scheduleDays: 'Thứ 2 – Thứ 7 (Ca Sáng & Chiều)',
      experience: '22 năm kinh nghiệm',
    },
    {
      id: 'doc-02',
      name: 'ThS.BS Nguyễn Thị Mai Lan',
      title: 'Thạc sĩ Bác sĩ Nội trú',
      specialty: 'Khoa Nội Tổng Quát',
      room: 'Phòng khám Nội 102',
      scheduleDays: 'Thứ 2 – Chủ Nhật (Ca Sáng)',
      experience: '14 năm kinh nghiệm',
    },
    {
      id: 'doc-03',
      name: 'BS.CKI Lê Quốc Hưng',
      title: 'Bác sĩ Chuyên khoa I',
      specialty: 'Khoa Tiêu Hóa - Gan Mật',
      room: 'Phòng khám Nội 103',
      scheduleDays: 'Thứ 2 – Thứ 6 (Ca Sáng)',
      experience: '16 năm kinh nghiệm',
    },
  ];

  filteredPublicServices = computed(() => {
    let list = this.publicServices;
    const cat = this.selectedServiceCategory();
    if (cat !== 'ALL') {
      list = list.filter((s) => s.category === cat);
    }
    const q = this.serviceSearchQuery().trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.room.toLowerCase().includes(q)
      );
    }
    return list;
  });

  setCategory(catKey: string): void {
    if (this.selectedServiceCategory() === catKey) return;
    this.isFilterTransitioning.set(true);
    this.selectedServiceCategory.set(catKey);
    setTimeout(() => {
      this.isFilterTransitioning.set(false);
    }, 40);
  }

  onSearchChange(val: string): void {
    this.serviceSearchQuery.set(val || '');
  }

  clearSearch(): void {
    this.serviceSearchQuery.set('');
  }

  resetFilters(): void {
    this.selectedServiceCategory.set('ALL');
    this.serviceSearchQuery.set('');
  }

  getCategoryCount(catKey: string): number {
    if (catKey === 'ALL') return this.publicServices.length;
    return this.publicServices.filter((s) => s.category === catKey).length;
  }

  getCategoryClass(category: string): string {
    switch (category) {
      case 'KHÁM BỆNH':
        return 'cat-khambenh';
      case 'CẬN LÂM SÀNG':
        return 'cat-canlamsang';
      case 'CHẨN ĐOÁN HÌNH ẢNH':
        return 'cat-cdha';
      case 'XÉT NGHIỆM':
        return 'cat-xetnghiem';
      default:
        return 'cat-khambenh';
    }
  }

  getCategoryDotClass(category: string): string {
    switch (category) {
      case 'KHÁM BỆNH':
        return 'dot-khambenh';
      case 'CẬN LÂM SÀNG':
        return 'dot-canlamsang';
      case 'CHẨN ĐOÁN HÌNH ẢNH':
        return 'dot-cdha';
      case 'XÉT NGHIỆM':
        return 'dot-xetnghiem';
      default:
        return 'dot-khambenh';
    }
  }

  formatVndNumber(price: number): string {
    return new Intl.NumberFormat('vi-VN').format(price);
  }

  handleBookService(svc: PublicService): void {
    this.bookingLoadingCode.set(svc.code);

    // Tactile 240ms feedback for ripple/smooth navigation state
    setTimeout(() => {
      const isAuth = this.authService.isAuthenticated();
      const role = this.authService.currentRole();

      if (isAuth && role === 'PATIENT') {
        this.router.navigate(['/patient/booking'], {
          queryParams: { serviceId: svc.code },
        });
      } else {
        this.router.navigate(['/auth/login'], {
          queryParams: {
            returnUrl: `/patient/booking?serviceId=${svc.code}`,
          },
        });
      }
      this.bookingLoadingCode.set(null);
    }, 240);
  }

  goToBooking(serviceName?: string): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login'], { queryParams: { returnUrl: '/patient/booking' } });
    } else {
      this.router.navigate(['/patient/booking']);
    }
  }

  goToBookingWithDoctor(doctorName: string): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/auth/login'], { queryParams: { returnUrl: '/patient/booking' } });
    } else {
      this.router.navigate(['/patient/booking']);
    }
  }

  viewServiceDetail(code: string): void {
    this.router.navigate(['/services', code]);
  }
}
