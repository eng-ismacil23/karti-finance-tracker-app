export type Period = 'month' | 'week' | 'year';
export type Lang = 'so' | 'en';

export function toNum(v: number | string | null | undefined): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function money(n: number | string | null | undefined, signed = false): string {
  const val = toNum(n);
  const abs = Math.abs(val);
  const formatted = abs.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (val < 0) return `-${formatted}`;
  if (signed && val > 0) return `+${formatted}`;
  return formatted;
}

export function moneyCompact(n: number | string | null | undefined): string {
  const val = toNum(n);
  const hasCents = Math.abs(val % 1) > 0.001;
  return val.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fmtDate(d: string | null | undefined, lang: Lang = 'so'): string {
  if (!d) return '—';
  const raw = String(d);
  const iso = raw.length === 10 ? `${raw}T00:00:00` : raw;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const locale = lang === 'so' ? 'en-US' : 'en-US';
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function fmtTimeOrDate(d: string | null | undefined, lang: Lang = 'so'): string {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  const now = new Date();
  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return fmtDate(d, lang);
}

export function inPeriod(dateStr: string, period: Period, now = new Date()): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return false;

  if (period === 'year') {
    return d.getFullYear() === now.getFullYear();
  }
  if (period === 'month') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  // week: last 7 days inclusive of today
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
  return d >= start && d <= end;
}

export function initials(name: string | null | undefined, email?: string | null): string {
  const src = (name ?? '').trim() || (email ?? '').trim();
  if (!src) return 'K';
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}
