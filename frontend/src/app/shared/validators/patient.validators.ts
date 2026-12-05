import { AbstractControl, ValidationErrors, Validators } from '@angular/forms';

/** CCCD 12 chữ số hoặc CMND cũ 9 chữ số (khớp @Pattern ở backend). */
export const cccdValidator = Validators.pattern(/^([0-9]{9}|[0-9]{12})$/);

/** Ngày sinh yyyy-MM-dd, không ở tương lai, không trước 1900 (khớp @BirthDate ở backend). */
export function birthDateValidator(control: AbstractControl): ValidationErrors | null {
  const v = (control.value as string) || '';
  if (!v) return null;
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return v.slice(0, 10) > today || v < '1900-01-01' ? { birthDate: true } : null;
}
