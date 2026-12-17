export function startOfWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 Sun ... 1 Mon
  const diff = (day === 0 ? -6 : 1) - day; // Monday start
  d.setUTCDate(d.getUTCDate() + diff);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function endOfWeek(start) {
  const d = new Date(start);
  d.setUTCDate(d.getUTCDate() + 7);
  d.setUTCMilliseconds(-1);
  return d;
}

export function sameDay(a, b) {
  return a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() === b.getUTCDate();
}

export function dayBounds(date = new Date()) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
  return { start, end };
}

export function getSession(date) {
  const h = date.getUTCHours();
  // Simplified session mapping (UTC)
  if (h >= 0 && h < 7) return 'Asia';
  if (h >= 7 && h < 12) return 'London';
  if (h >= 12 && h < 16) return 'London/New York Overlap';
  if (h >= 16 && h < 21) return 'New York';
  return 'Off-hours';
}

export function parseHHMM(str) {
  const [h, m] = (str || '00:00').split(':').map(Number);
  return { h: h || 0, m: m || 0 };
}

export function isWithinTradingHours(date, allowedTradingHours) {
  if (!allowedTradingHours) return true;
  const { h: sh, m: sm } = parseHHMM(allowedTradingHours.start);
  const { h: eh, m: em } = parseHHMM(allowedTradingHours.end);
  const mins = date.getUTCHours() * 60 + date.getUTCMinutes();
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start <= end) return mins >= start && mins <= end;
  return mins >= start || mins <= end; // overnight window
}

export function calcOverallScore(s) {
  return Math.round(
    (s.riskScore * 0.35) +
    (s.executionScore * 0.25) +
    (s.journalScore * 0.15) +
    (s.consistencyScore * 0.15) +
    (s.emotionalScore * 0.10)
  );
}

export function statusForScore(score) {
  if (score >= 90) return 'Elite';
  if (score >= 80) return 'Good';
  if (score >= 70) return 'Warning';
  if (score >= 60) return 'High Risk';
  return 'Critical';
}

export function clampScore(n) {
  return Math.max(0, Math.min(100, Math.round(n)));
}
