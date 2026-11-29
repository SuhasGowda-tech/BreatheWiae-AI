import type { DataProvenance } from '../types/airQuality';

export function slotToMinutes(timeSlot: string): number {
  const [hStr, mStr] = timeSlot.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);

  return (Number.isFinite(h) ? h : 0) * 60 +
    (Number.isFinite(m) ? m : 0);
}

export function formatEndTime(
  startTime: string,
  durationMinutes: number
): string {
  const total = slotToMinutes(startTime) + Math.max(10, durationMinutes);
  const endH = Math.floor(total / 60) % 24;
  const endM = total % 60;

  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

export function formatAqiDelta(
  delta: number | null
): { text: string; toneClass: string } {
  if (delta === null || !Number.isFinite(delta)) {
    return { text: 'Data Unavailable', toneClass: 'text-amber-300' };
  }

  if (delta < 0) {
    return { text: `${delta} NAQI`, toneClass: 'text-emerald-300' };
  }

  if (delta > 0) {
    return { text: `+${delta} NAQI`, toneClass: 'text-amber-300' };
  }

  return { text: '0 NAQI (Same Hour)', toneClass: 'text-slate-300' };
}

export function formatProvenanceBadge(
  status: DataProvenance['status']
): { label: string; toneClass: string } {
  switch (status) {
    case 'live_verified':
      return { label: 'Live Verified Data', toneClass: 'text-emerald-300' };

    case 'historical_verified':
      return { label: 'Historical Verified Data', toneClass: 'text-cyan-300' };

    case 'fallback_demo':
      return { label: 'Simulated Demo Fallback', toneClass: 'text-amber-300' };

    default:
      return { label: 'Simulated Demo Data', toneClass: 'text-amber-300' };
  }
}
