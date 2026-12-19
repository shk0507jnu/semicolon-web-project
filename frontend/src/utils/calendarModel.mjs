export function actualToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
}

export function isCalendarDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso < '2026-01-01' || iso > '2030-12-31') return false;
  const parsed = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso;
}

// API weekdays start on Monday; the existing UI starts on Sunday.
export function calendarWeeks(days, firstWeekday) {
  const cells = Array((firstWeekday + 1) % 7).fill(null).concat(days);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export function eventRange(event, day) {
  if (event.all_day || day < event.start_date || day > event.end_date) return null;
  const start = day > event.start_date ? '00:00' : event.start_time;
  const end = day < event.end_date ? '24:00' : event.end_time;
  if (!start || !end || end <= start) return null;
  return { id: event.id, memberId: event.user?.id, start, end, label: event.title };
}

export function eventTimeLabel(event) {
  if (event.all_day) return event.start_date === event.end_date ? '종일' : `${event.start_date} → ${event.end_date} · 종일`;
  return event.start_date === event.end_date
    ? `${event.start_time}–${event.end_time}`
    : `${event.start_date} ${event.start_time} → ${event.end_date} ${event.end_time}`;
}

export function scheduleCount(events) {
  if (!events.length) return '일정 없음';
  const shiftsOnly = events.every(e => e.category?.name === '근무');
  return `${shiftsOnly ? '근무' : '일정'} ${events.length}건`;
}

// Shift dates are local calendar days. UTC here only converts the date part to
// a day number, independent of the device timezone. End times can be 24:00.
export function shiftDuration(event) {
  if (event.all_day || !event.start_time || !event.end_time) return '';
  const minutes = time => {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  };
  const days = (Date.parse(event.end_date) - Date.parse(event.start_date)) / 86400000;
  const duration = days * 1440 + minutes(event.end_time) - minutes(event.start_time);
  if (!Number.isFinite(duration) || duration <= 0) return '';
  return [duration >= 60 && `${Math.floor(duration / 60)}시간`, duration % 60 && `${duration % 60}분`]
    .filter(Boolean).join(' ');
}

// Minimum simultaneous headcount, not simply the number of overlapping events.
export function staffingStatuses(events, rules, day) {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = ['일','월','화','수','목','금','토'][new Date(y, m - 1, d).getDay()];
  const ranges = events.filter(e => e.category?.name === '근무').map(e => eventRange(e, day)).filter(Boolean);
  return rules.filter(r => r.days.includes(weekday)).map(rule => {
    const cuts = [...new Set([rule.start, rule.end, ...ranges.flatMap(r => [r.start, r.end])])]
      .filter(t => t >= rule.start && t <= rule.end).sort();
    const counts = cuts.slice(0, -1).map((start, i) => new Set(ranges.filter(r =>
      r.memberId != null && r.start <= start && r.end >= cuts[i + 1]).map(r => r.memberId)).size);
    const assigned = counts.length ? Math.min(...counts) : 0;
    return { ...rule, assigned, shortage: Math.max(0, rule.min - assigned) };
  });
}
