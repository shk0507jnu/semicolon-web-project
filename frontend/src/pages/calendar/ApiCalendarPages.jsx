import { useRef, useState } from 'react';
import { generatePath, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { calendarRequest } from '../../api/calendar';
import ApiState from '../../components/calendar/ApiState';
import DayTimeline from '../../components/calendar/DayTimeline';
import MonthCalendar from '../../components/calendar/MonthCalendar';
import DashboardSections from '../../components/calendar/DashboardSections';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import PageHeading from '../../components/common/PageHeading';
import { useCalendarApi } from '../../hooks/useCalendarApi';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';
import { PATHS } from '../../routes/paths';
import { actualToday, eventRange, eventTimeLabel, isCalendarDate, staffingStatuses } from '../../utils/calendarModel.mjs';
import { eventHeading, eventNote, SWAP_STATUS } from '../../utils/display.mjs';
import { CalendarHeading, DayBrief } from '../../components/calendar/CalendarSummary';

function EventRows({ events, date }) {
  return events.length ? events.map(event => <div key={event.id} className="border-b border-line pb-2 last:border-0">
    <p className="text-sm font-medium text-ink-strong">{eventHeading(event)}</p>
    <p className="mt-1 text-xs text-muted">{eventTimeLabel(event)}</p>
    {eventRange(event, date) && event.start_date !== event.end_date && <p className="text-xs text-muted">선택한 날짜의 시간만 막대에 표시됩니다.</p>}
  </div>) : <p className="text-sm text-muted">등록된 일정이 없어요.</p>;
}

export function ApiCalendarDashboard() {
  const { workspaceId } = useRouteWorkspace();
  const dayHeading = useRef(null);
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const requested = search.get('date');
  const selectedDate = isCalendarDate(requested) ? requested : actualToday();
  const [year, month] = selectedDate.split('-').map(Number);
  const mine = search.get('mine') === 'true';
  const setMine = value => setSearch({ date: selectedDate, ...(value ? { mine: 'true' } : {}) }, { replace: true });
  const monthState = useCalendarApi(workspaceId, [`/calendar?year=${year}&month=${month}&mine=${mine}`, '/me']);
  const dayState = useCalendarApi(workspaceId, [`/calendar/days/${selectedDate}?mine=${mine}`]);
  const [calendar, me] = monthState.data || [];
  const day = dayState.data?.[0];
  const chooseDate = date => setSearch({ date, ...(mine ? { mine: 'true' } : {}) });
  const move = target => target && chooseDate(`${target.year}-${String(target.month).padStart(2, '0')}-01`);
  return <div className="page-content calendar-dashboard">
    <CalendarHeading title="근무 달력" date={selectedDate} events={day?.events} error={dayState.error || monthState.error} />
    <div className="segmented-control" role="group" aria-label="일정 범위">
      <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>전체 일정</button>
      <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>내 일정</button>
    </div>
    <ApiState {...monthState} label="달력" />
    {calendar && <>
      <Card>
        <div className="calendar-toolbar">
          <button type="button" aria-label="이전 달" disabled={!calendar.prev} onClick={() => move(calendar.prev)} className="size-11 shrink-0 rounded-lg bg-canvas disabled:opacity-30">‹</button>
          <label className="calendar-month"><span>{calendar.title}</span><span className="text-xs text-muted" aria-hidden="true">⌄</span>
            <input type="month" aria-label="월 선택" value={`${year}-${String(month).padStart(2,'0')}`} min="2026-01" max="2030-12" onClick={e=>e.currentTarget.showPicker?.()} onChange={e => e.target.value && chooseDate(`${e.target.value}-01`)} />
          </label>
          <button type="button" aria-label="다음 달" disabled={!calendar.next} onClick={() => move(calendar.next)} className="size-11 shrink-0 rounded-lg bg-canvas disabled:opacity-30">›</button>
        </div>
        <MonthCalendar apiMonth={calendar} year={year} monthIndex={month-1} selectedDate={selectedDate}
          shiftDates={new Set(calendar.days.filter(d => d.has_event).map(d => d.date))} onSelectDate={chooseDate} />
        <DayBrief date={selectedDate} events={day?.events} error={dayState.error} target={dayHeading} />
      </Card>
      <ApiState {...dayState} label="일정" />
      {day && <Card>
        <h2 ref={dayHeading} tabIndex={-1} className="scroll-mt-5 text-[15px] leading-6 font-semibold text-ink">{day.label}</h2>
        {day.is_holiday && <p className="text-xs text-muted">{day.holiday_name} · 원본 달력 기준</p>}
        <DayTimeline ranges={day.events.map(e => eventRange(e, selectedDate)).filter(Boolean)} />
        <EventRows events={day.events} date={selectedDate} />
        <Button variant="secondary" onClick={() => navigate(generatePath(PATHS.dayDetail, { workspaceId, date: selectedDate }) + (mine ? '?mine=true' : ''))}>근무 상세 보기</Button>
        {me.can_edit && <Button onClick={() => navigate(`${generatePath(PATHS.scheduleManage, { workspaceId })}?date=${selectedDate}`)}>근무 배치 추가</Button>}
      </Card>}
    </>}
    {me?.can_edit && <Card title="근무표 관리">
      <Button variant="secondary" onClick={() => navigate(generatePath(PATHS.workConditions,{workspaceId}))}>저장된 근무 조건 보기</Button>
      <Button onClick={() => navigate(generatePath(PATHS.automaticSchedule,{workspaceId}))}>자동 근무 배치</Button>
    </Card>}
    <DashboardSections workspaceId={workspaceId} />
  </div>;
}

export function ApiDayDetail() {
  const { date } = useParams();
  const [search] = useSearchParams();
  const mine = search.get('mine') === 'true';
  const { workspaceId, eyebrow } = useRouteWorkspace();
  const navigate = useNavigate();
  const state = useCalendarApi(workspaceId, [`/calendar/days/${date}`, '/me', '/staffing-rules']);
  const [day, me, rules] = state.data || [];
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const statuses = day ? staffingStatuses(day.events, rules.items, date) : [];
  const events = day?.events.filter(event => !mine || event.user?.id === me.id) ?? [];
  async function requestPermission() {
    setBusy(true); setMessage('');
    try { await calendarRequest('/edit-permission-requests', { workspaceId, method:'POST', body:{reason:'근무 배치 편집 요청'} }); setMessage('편집 권한을 요청했어요.'); }
    catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  return <div className="page-content">
    <PageHeading eyebrow={eyebrow} title={day?.label || '근무 상세'} description={mine && me ? `${me.name} 일정과 팀 전체의 배치 현황입니다.` : '시간대별 일정과 배치 상태를 확인하세요.'} />
    <ApiState {...state} />
    {day && <>
      <Card title={mine ? `${me.name} 일정` : '하루 일정'}>
        <DayTimeline ranges={events.map(e => eventRange(e, date)).filter(Boolean)} />
        {!events.length && <p className="text-sm text-muted">등록된 일정이 없어요.</p>}
      </Card>
      {events.map(event => <Card key={event.id} title={eventHeading(event)}>
        <p className="text-sm text-muted">{eventTimeLabel(event)}</p>
        {eventNote(event.description) && <p className="text-sm text-muted">{eventNote(event.description)}</p>}
        {me.can_edit && <Button variant="soft" onClick={() => navigate(`${generatePath(PATHS.scheduleManage, {workspaceId})}?date=${date}&event=${event.id}`)}>일정 수정</Button>}
        {event.can_request_substitute && <Button variant="soft" onClick={() => navigate(`${generatePath(PATHS.swapNew, {workspaceId})}?date=${date}&event=${event.id}`)}>대타 요청</Button>}
        {event.substitute_request && <p className="text-xs text-muted">대타 요청 · {SWAP_STATUS[event.substitute_request.status] ?? '상태 확인 필요'}</p>}
      </Card>)}
      <Card title="팀 전체 최소 인원">
        {statuses.length ? statuses.map((s,i) => <p key={i} className={`text-sm ${s.shortage ? 'text-red-700' : 'text-muted'}`}>{s.start}–{s.end} · {s.assigned}/{s.min}명 · {s.shortage ? `${s.shortage}명 부족` : '충족'}</p>) : <p className="text-sm text-muted">이 요일에 등록된 최소 인원 규칙이 없어요.</p>}
      </Card>
      {me.can_edit ? <>
        <Button onClick={() => navigate(`${generatePath(PATHS.scheduleManage,{workspaceId})}?date=${date}`)}>근무 배치 추가</Button>
        <Button variant="soft" onClick={() => navigate(generatePath(PATHS.minStaff,{workspaceId}))}>최소 인원 설정</Button>
      </> : <Button variant="soft" disabled={busy} onClick={requestPermission}>편집 권한 요청</Button>}
      {message && <p role="status" className="text-sm text-muted">{message}</p>}
      <Button variant="soft" onClick={() => navigate(`${generatePath(PATHS.calendar,{workspaceId})}?date=${date}${mine ? '&mine=true' : ''}`)}>달력으로 돌아가기</Button>
    </>}
  </div>;
}
