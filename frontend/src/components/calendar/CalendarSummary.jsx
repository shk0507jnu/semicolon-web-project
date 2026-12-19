import { formatMonthDayWeekday } from '../../utils/date';
import { eventTimeLabel, scheduleCount } from '../../utils/calendarModel.mjs';

export function CalendarHeading({ title, date, events, error }) {
  const status = error ? '조회 실패' : !events ? '확인 중' : scheduleCount(events);
  return <header className="page-heading flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
    <h1 className="text-[25px] leading-9 font-bold tracking-[-0.7px] text-ink">{title}</h1>
    <p className="text-[13px] font-medium text-muted" aria-live="polite" aria-atomic="true">
      {formatMonthDayWeekday(date)} · {status}
    </p>
  </header>;
}

export function DayBrief({ date, events, error, target }) {
  const single = events?.length === 1 ? events[0] : null;
  const names = [...new Set(events?.map(e => e.user?.name).filter(Boolean))];
  const kind = events?.every(e => e.category?.name === '근무') ? '근무' : '일정';
  const title = single?.user?.name || (events?.length === 0 ? '근무 없음' : `${Number(date.slice(-2))}일 ${kind}`);
  const detail = error ? '조회 실패' : !events ? '확인 중' : single ? eventTimeLabel(single)
    : names.length > 3 ? `${names.slice(0, 2).join(' · ')} 외 ${names.length - 2}명` : names.join(' · ');
  function viewDay() {
    target.current?.scrollIntoView({ block: 'start' });
    target.current?.focus({ preventScroll: true });
  }
  return <div className="calendar-brief">
    <strong>{title}</strong><span>{detail}</span>
    <button type="button" onClick={viewDay} disabled={!events}>일정 보기</button>
  </div>;
}
