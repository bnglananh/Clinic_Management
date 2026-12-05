import { Injectable, inject, signal, computed, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './auth.service';
import {
  AppNotification,
  NotificationSummary,
  SendNotificationRequest,
  NotificationType,
} from '../models/notification.model';
import { catchError, of, tap } from 'rxjs';


@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  private readonly API_BASE = '/api/notifications';

  // Master reactive signal holding notifications list
  private notificationsSignal = signal<AppNotification[]>([]);
  public readonly notifications = this.notificationsSignal.asReadonly();

  // Dropdown open/close state
  public readonly isPanelOpen = signal<boolean>(false);

  // Active filter tab: 'ALL' | 'UNREAD' | NotificationType
  public readonly activeFilter = signal<'ALL' | 'UNREAD' | NotificationType>('ALL');

  // Loading state
  public readonly isLoading = signal<boolean>(false);

  // Computed unread count
  public readonly unreadCount = computed(() => {
    return this.notificationsSignal().filter((n) => !n.isRead).length;
  });

  // Filtered notifications based on tab
  public readonly filteredNotifications = computed(() => {
    const list = this.notificationsSignal();
    const filter = this.activeFilter();

    if (filter === 'ALL') return list;
    if (filter === 'UNREAD') return list.filter((n) => !n.isRead);
    return list.filter((n) => n.type === filter);
  });

  constructor() {
    // Automatically reload notifications when current user changes role / account
    effect(
      () => {
        const user = this.authService.currentUser();
        if (user?.id) {
          this.fetchNotifications(user.id);
        } else {
          this.notificationsSignal.set([]);
        }
      },
      { allowSignalWrites: true }
    );
  }

  public fetchNotifications(userId?: string): void {
    const uid = userId || this.authService.currentUser()?.id;
    if (!uid) return;
    this.isLoading.set(true);

    this.http
      .get<{ data: AppNotification[] }>(`${this.API_BASE}?userId=${uid}`)
      .pipe(
        // Lỗi kết nối: giữ danh sách đang có, không hiển thị dữ liệu giả
        catchError(() => of({ data: this.notificationsSignal() }))
      )
      .subscribe({
        next: (res) => {
          this.notificationsSignal.set(res?.data || []);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        },
      });
  }

  public markAsRead(notificationId: string): void {
    const uid = this.authService.currentUser()?.id;
    if (!uid) return;

    // Optimistic UI update
    this.notificationsSignal.update((list) =>
      list.map((item) =>
        item.id === notificationId
          ? { ...item, isRead: true, readAt: new Date().toISOString() }
          : item
      )
    );

    this.http
      .patch(`${this.API_BASE}/${notificationId}/read?userId=${uid}`, {})
      .pipe(catchError(() => of(null)))
      .subscribe();
  }

  public markAllAsRead(): void {
    const uid = this.authService.currentUser()?.id;
    if (!uid) return;

    // Optimistic UI update
    this.notificationsSignal.update((list) =>
      list.map((item) => ({
        ...item,
        isRead: true,
        readAt: new Date().toISOString(),
      }))
    );

    this.http
      .patch(`${this.API_BASE}/mark-all-read?userId=${uid}`, {})
      .pipe(catchError(() => of(null)))
      .subscribe();
  }

  public deleteNotification(notificationId: string): void {
    const uid = this.authService.currentUser()?.id;
    if (!uid) return;

    this.notificationsSignal.update((list) =>
      list.filter((item) => item.id !== notificationId)
    );

    this.http
      .delete(`${this.API_BASE}/${notificationId}?userId=${uid}`)
      .pipe(catchError(() => of(null)))
      .subscribe();
  }

  public sendNotification(req: SendNotificationRequest): void {
    const now = new Date();
    const timeStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${now.getFullYear()} ${now
      .getHours()
      .toString()
      .padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    const newNotif: AppNotification = {
      id: `NOTIF-${Date.now()}`,
      userId: req.userId,
      title: req.title,
      content: req.content,
      type: req.type,
      referenceId: req.referenceId,
      channel: req.channel || 'IN_APP',
      isRead: false,
      createdAt: timeStr,
    };

    // Prepend to list
    this.notificationsSignal.update((list) => [newNotif, ...list]);

    this.http
      .post(`${this.API_BASE}`, req)
      .pipe(catchError(() => of(null)))
      .subscribe();
  }

  public togglePanel(): void {
    this.isPanelOpen.update((v) => !v);
  }

  public closePanel(): void {
    this.isPanelOpen.set(false);
  }

  public openPanel(): void {
    this.isPanelOpen.set(true);
  }

  public setFilter(filter: 'ALL' | 'UNREAD' | NotificationType): void {
    this.activeFilter.set(filter);
  }
}
