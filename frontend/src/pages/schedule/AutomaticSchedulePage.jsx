import { useEffect, useRef, useState } from 'react';
import { generatePath, useNavigate, useSearchParams } from 'react-router-dom';
import { calendarRequest } from '../../api/calendar';
import { useCalendarApi } from '../../hooks/useCalendarApi';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';
import { actualToday } from '../../utils/calendarModel.mjs';
import { avatarInitial } from '../../utils/display.mjs';
import { nextWeek, addDays, SHIFT_LABELS, CONDITION_LABELS, conditionDetail } from '../../utils/workConditions.mjs';
import ApiState from '../../components/calendar/ApiState';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import DateField from '../../components/common/DateField';
import TextField from '../../components/common/TextField';
import { CheckIcon, ChevronRightIcon } from '../../components/common/Icons';
import { Workflow, Notice } from '../../components/schedule/ConditionUI';
import { PATHS } from '../../routes/paths';
import '../../styles/optimizer.css';

const dateValue = d => new Date(`${d}T00:00:00+09:00`);
const dayLabel = d => new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'Asia/Seoul' }).format(dateValue(d));
const weekday = d => new Intl.DateTimeFormat('ko-KR', { weekday: 'short', timeZone: 'Asia/Seoul' }).format(dateValue(d));
const minutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hours = e => Math.round((minutes(e.end) - minutes(e.start)) / 6) / 10;
const compactTime = t => t.endsWith(':00') ? String(Number(t.slice(0, 2))) : t;
const dayCount = (start, end) => Math.round((dateValue(end) - dateValue(start)) / 86400000) + 1;
const periodLabel = (start, end) => `${start.replaceAll('-', '. ')} — ${start.slice(0, 4) === end.slice(0, 4) ? end.slice(5).replace('-', '. ') : end.replaceAll('-', '. ')}`;

function ProgressSteps({ active }) {
  return <ol className="optimizer-steps" aria-label="자동 배치 진행">
    {['조건 검토', '배치 결과', '확정'].map((label, i) => <li key={label} aria-current={active === i ? 'step' : undefined} data-done={i < active}>
      <span className="optimizer-step-number">{i < active ? <CheckIcon size={13} /> : i + 1}</span><span>{label}</span>
    </li>)}
  </ol>;
}
function SecondaryAction({ children, onClick }) {
  return <Button className="mt-3" variant="secondary" onClick={onClick}>{children}</Button>;
}
function Workloads({ items }) {
  const maximum = Math.max(1, ...items.map(m => m.minutes));
  return <details className="optimizer-workloads optimizer-setting">
    <summary>개인별 근무 시간<span className="setting-summary">{items.length}명</span><ChevronRightIcon size={17} /></summary>
    <ul>{items.map(m => <li key={m.user_id} className="optimizer-load-row">
      <span>{m.name}</span><div className="optimizer-load-track" aria-hidden="true"><i style={{ width: `${m.minutes / maximum * 100}%` }} /></div>
      <span className="optimizer-load-hours">{Math.round(m.minutes / 6) / 10}시간<span className="sr-only"> · {m.count}회</span></span>
    </li>)}</ul>
  </details>;
}
function DailySchedule({ plan, selected, onSelect }) {
  const events = [...plan.existing, ...plan.generated].filter(e => e.date === selected).sort((a, b) => a.start.localeCompare(b.start) || a.employee_name.localeCompare(b.employee_name, 'ko'));
  return <section aria-label="날짜별 근무표">
    <div className="optimizer-dates" aria-label="근무 날짜 선택">
      {plan.days.map((d, i) => <button type="button" key={d} aria-label={dayLabel(d)} aria-pressed={selected === d} onClick={() => onSelect(d)}>
        <span>{weekday(d)}</span><b>{i === 0 || d.endsWith('-01') ? `${Number(d.slice(5, 7))}/${Number(d.slice(-2))}` : Number(d.slice(-2))}</b>
      </button>)}
    </div>
    <h2 className="optimizer-section-heading">{dayLabel(selected)}<small>근무자 {new Set(events.map(e => e.user_id)).size}명</small></h2>
    <div className="optimizer-timeline">
      <div className="optimizer-axis" aria-hidden="true">{['00', '06', '12', '18', '24'].map(t => <span key={t}>{t}</span>)}</div>
      {events.map(e => <div key={`${e.existing}-${e.id}`} className="optimizer-person-row">
        <div className="optimizer-person"><b>{e.employee_name}</b><span>{hours(e)}시간</span></div>
        <div>
          <div className="optimizer-track" aria-hidden="true"><div className="optimizer-bar" style={{ left: `${minutes(e.start) / 1440 * 100}%`, width: `${(minutes(e.end) - minutes(e.start)) / 1440 * 100}%` }} /></div>
          <p className="optimizer-shift-caption">{e.start}–{e.end}<span> · {e.existing ? '기존 확정' : '신규 배치'}</span></p>
        </div>
      </div>)}
      {!events.length && <p className="optimizer-note">이 날짜에는 배치할 근무가 없어요.</p>}
    </div>
    <div className="optimizer-coverage">
      {plan.validation?.coverage.filter(s => s.date === selected).map((s, i) => <div key={i} className="optimizer-coverage-row" data-short={s.assigned < s.required}>
        {s.assigned >= s.required && <CheckIcon size={16} />}<b>{s.assigned >= s.required ? '최소 인원 충족' : '인원 확인 필요'}</b><span>{compactTime(s.start)}–{compactTime(s.end)}시 · 필요 {s.required} / 배치 {s.assigned}</span>
      </div>)}
      {!plan.validation?.coverage.some(s => s.date === selected) && <p className="optimizer-note">이 날짜에 적용되는 최소 인원 규칙이 없어요.</p>}
    </div>
  </section>;
}
function PeriodFields({ start, end, setStart, setEnd }) {
  return <section className="optimizer-period">
      <h2 className="optimizer-section-heading">배치 기간<small>총 {dayCount(start, end)}일</small></h2>
      <div className="optimizer-date-fields">
        <DateField label="시작일" compact min="2026-01-01" max="2030-12-31" value={start} onChange={d => {
          if (d >= '2026-01-01' && d <= '2030-12-31') { setStart(d); setEnd(addDays(d, 6) > '2030-12-31' ? '2030-12-31' : addDays(d, 6)); }
        }} />
        <DateField label="종료일" compact min={start} max={addDays(start, 30) < '2030-12-31' ? addDays(start, 30) : '2030-12-31'} value={end} onChange={d => {
          if (d >= start && d <= addDays(start, 30) && d <= '2030-12-31') setEnd(d);
        }} />
      </div>
    </section>;
}
function Setting({ label, value, children }) {
  return <details className="optimizer-setting">
    <summary>
      <span>{label}</span><span className="setting-summary">{value}</span>
      <ChevronRightIcon size={17} />
    </summary>
    <div className="setting-detail">{children}</div>
  </details>;
}

function Setup({ shifts, setShifts, me, conditions, rules, context, go }) {
  const rule = rules.items[0];
  const issues = conditions.items.filter(c => c.issues?.length);
  const count = conditions.items.length;
  return <>
    {!rule && <p className="optimizer-note text-danger" role="alert">최소 근무 인원 규칙이 없어요. 아래에서 규칙을 등록하세요.</p>}
    {!!issues.length && <p className="optimizer-note text-danger" role="alert">확인이 필요한 공지 조건이 {issues.length}건 있어요.</p>}
    <section className="optimizer-settings" aria-label="배치 조건">
      <h2 className="optimizer-section-heading">배치 조건</h2>
      <Setting label="공지 조건" value={count ? count+'건' : '없음'}>
        {!!count && <ul className="optimizer-conditions">{conditions.items.map(item => <li key={item.id}>
          <span className="optimizer-avatar" aria-hidden="true">{avatarInitial(item.employee_name)}</span>
          <div><p className="optimizer-condition-name">{item.employee_name || '이름 확인 필요'}<span className="optimizer-tag">{item.kind === 'PREFERRED_SHIFT' ? '선호 조건' : '필수 조건'}</span></p>
            <p className="optimizer-condition-detail">{CONDITION_LABELS[item.kind]} · {conditionDetail(item)}</p>
            {item.issues?.map(issue => <p key={issue} className="text-xs text-danger">{issue}</p>)}
          </div>
        </li>)}</ul>}
        <p>{count ? '필수 조건을 먼저 적용하고 가능한 범위에서 선호 시간을 반영해요.' : '저장된 공지 조건이 없으면 최소 인원과 기존 일정에 맞춰 배치해요.'}</p>
        <Button variant="secondary" onClick={() => go(PATHS.workConditions)}>공지 조건 확인·수정</Button>
      </Setting>
      <Setting label="최소 근무 인원" value={rules.items.length === 1 ? (rule.days.length === 7 ? '매일 ' : '') + compactTime(rule.start)+'–'+compactTime(rule.end)+'시 · '+rule.min+'명' : rule ? '규칙 '+rules.items.length+'개' : '미설정'}>
        <ul className="optimizer-staffing">{rules.items.map(r => <li key={r.id}><span>{r.days.length === 7 ? '매일' : r.days.join('·')} · {r.start}–{r.end}</span><strong>{r.min}명</strong></li>)}</ul>
        <p>요일과 시간대별로 필요한 최소 인원을 설정해요.</p>
        <Button variant="secondary" onClick={() => go(PATHS.minStaff)}>최소 인원 설정</Button>
      </Setting>
      <Setting label="근무 시간대" value={shifts?.map(s => SHIFT_LABELS[s.key]).join(' · ')}>
        <p>각 시간대의 시작과 끝을 입력하세요. 시간대는 서로 겹칠 수 없어요.</p>
        <fieldset disabled={!me.can_edit} className="flex flex-col gap-4">{shifts?.map((s, i) => <div key={s.key} className="grid grid-cols-2 gap-2">
          {['start', 'end'].map(k => <TextField key={k} label={SHIFT_LABELS[s.key]+' '+(k === 'start' ? '시작' : '종료')} labelSize="sm" value={s[k]} placeholder={k === 'start' ? '09:00' : '24:00'} onChange={e => setShifts(rows => rows.map((r, j) => i === j ? { ...r, [k]: e.target.value } : r))} />)}
        </div>)}</fieldset>
      </Setting>
      <Setting label="배치 기준" value={context.events.length ? '기존 일정 '+context.events.length+'건 유지' : '기존 일정 유지'}>
        <p>최대 31일까지 배치할 수 있어요. 횟수 조건이 있다면 해당 기간 전체를 포함하세요.</p>
        <p>기존 일정을 유지하고 하루 한 번만 근무하도록 배치해요. 휴가와 근무 제외 조건을 지키면서 근무 시간을 고르게 나눠요.</p>
        <p>추천 근무표를 확인하고 확정해야 달력에 반영돼요.</p>
      </Setting>
    </section>
  </>;
}

export default function AutomaticSchedulePage() {
  const { workspaceId, workspace } = useRouteWorkspace();
  const navigate = useNavigate();
  if (workspace && workspace.role !== '관리자') {
    return <Workflow stepKey="read-only"
      action={<Button onClick={() => navigate(generatePath(PATHS.workConditions, { workspaceId }))}>근무 조건 보기</Button>}>
      <h1 className="text-xl font-bold">자동 근무 배치</h1>
      <Notice title="관리자만 근무표를 만들 수 있어요">확정된 일정은 달력에서 확인하세요.</Notice>
    </Workflow>;
  }
  return <Automatic key={workspaceId} workspaceId={workspaceId} />;
}
function Automatic({ workspaceId }) {
  const navigate = useNavigate(), [search, setSearch] = useSearchParams();
  const [start, setStart] = useState(() => nextWeek(actualToday()).start), [end, setEnd] = useState(() => nextWeek(actualToday()).end);
  const [shifts, setShifts] = useState(null), [step, setStep] = useState('setup'), [plan, setPlan] = useState(null), [selected, setSelected] = useState(start);
  const [error, setError] = useState(''), [saving, setSaving] = useState(false), request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const query = `start_date=${start}&end_date=${end}`;
  const state = useCalendarApi(workspaceId, ['/me', '/members', `/work-constraints?${query}`, '/staffing-rules', `/work-constraints/context?${query}`, '/optimizer/config']);
  const [me, members, conditions, rules, context, config] = state.data || [];
  const planId = search.get('plan');
  const restored = useCalendarApi(workspaceId, planId ? [`/optimizer/previews/${encodeURIComponent(planId)}`] : []);
  useEffect(() => { if (config && !shifts) setShifts(config.shifts); }, [config, shifts]);
  useEffect(() => {
    const p = restored.data?.[0];
    if (p) { setPlan(p); setStart(p.start_date); setEnd(p.end_date); setShifts(p.shifts); setSelected(p.start_date); setStep(p.saved ? 'saved' : p.can_confirm ? 'result' : 'blocked'); }
  }, [restored.data]);
  const go = path => navigate(generatePath(path, { workspaceId }));
  const calendar = () => navigate(`${generatePath(PATHS.calendar, { workspaceId })}?date=${plan?.start_date || start}`);
  function reset() { setSearch({}, { replace: true }); setStep('setup'); setError(''); setPlan(null); state.reload(); }
  async function generate() {
    const controller = new AbortController();
    request.current?.abort(); request.current = controller; setError(''); setStep('loading');
    try {
      const p = await calendarRequest('/optimizer/preview', { workspaceId, method: 'POST', signal: controller.signal, body: { start_date: start, end_date: end, shifts } });
      if (!controller.signal.aborted) { setPlan(p); setSelected(start); setStep(p.can_confirm ? 'result' : 'blocked'); setSearch({ plan: p.id }, { replace: true }); }
    } catch (e) { if (e.name !== 'AbortError') { setError(e.message); setStep('setup'); } }
  }
  async function confirm() {
    setSaving(true); setError('');
    try {
      const saved = await calendarRequest(`/optimizer/previews/${plan.id}/confirm`, { workspaceId, method: 'POST' });
      setPlan(p => ({ ...p, saved: true, event_ids: saved.event_ids })); setStep('saved');
      window.dispatchEvent(new CustomEvent('shiftlink:calendar-updated', { detail: { workspaceId } }));
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  const generated = plan?.generated || [], existing = plan?.existing || [], all = [...existing, ...generated], v = plan?.validation;
  const titles = { setup: '자동 근무 배치', loading: '근무표를 만들고 있어요', result: plan?.saved ? '반영한 근무표' : '추천 근무표', week: '전체 근무표', blocked: '배치 조건 확인', confirm: '달력 반영 확인', saved: '근무표 반영 완료' };
  const primary = (label, onClick, disabled = false) => <Button disabled={disabled} onClick={onClick}>{label}</Button>;
  const actions = {
    setup: primary('추천 근무표 만들기', generate, !me?.can_edit || state.loading || !members?.items.length || !config?.available || !shifts || Boolean(planId && restored.loading)),
    loading: <Button variant="secondary" onClick={() => { request.current?.abort(); setStep('setup'); }}>생성 취소</Button>,
    result: plan?.saved ? primary('달력에서 근무표 보기', calendar) : primary('변경 내역 확인', () => setStep('confirm'), plan?.expired || !me?.can_edit),
    week: primary('결과로 돌아가기', () => setStep('result')),
    blocked: primary('배치 조건 수정', reset),
    confirm: primary(saving ? '달력에 반영 중…' : '확정하고 달력에 반영', confirm, saving || plan?.expired || !me?.can_edit),
    saved: primary('달력에서 근무표 보기', calendar),
  };
  return <Workflow stepKey={step} className="optimizer-page" action={actions[step]}>
    <header className="optimizer-heading"><h1>{titles[step]}</h1>{step !== 'setup' && <p>{`${periodLabel(plan?.start_date || start, plan?.end_date || end)} · ${dayCount(plan?.start_date || start, plan?.end_date || end)}일`}</p>}</header>
    <ProgressSteps active={plan?.saved || ['confirm', 'saved'].includes(step) ? 2 : ['result', 'week', 'blocked'].includes(step) ? 1 : 0} />
    {step === 'setup' && !(planId && restored.loading) && <PeriodFields {...{ start, end, setStart, setEnd }} />}
    <ApiState {...state} />
    {planId && restored.loading && !plan && <p className="optimizer-note" role="status">저장한 배치안을 불러오는 중…</p>}
    {(error || restored.error) && <Notice title="확인이 필요해요" tone="error"><p role="alert">{error || restored.error}</p>{planId && <Button variant="secondary" onClick={reset}>최신 조건으로 다시 생성</Button>}</Notice>}
    {plan?.expired && !plan.saved && <Notice title="배치안이 만료됐어요" tone="error">한 시간이 지난 배치안은 다시 생성해 주세요.<Button variant="secondary" onClick={reset}>최신 조건 불러오기</Button></Notice>}
    {me && !me.can_edit && <Notice title="관리자만 자동 배치를 시작할 수 있어요" tone="error">저장한 근무 조건은 조건 목록에서 확인할 수 있어요.</Notice>}
    {config && !config.available && <Notice title="최적화 엔진 연결이 필요해요" tone="error">서버 준비 후 다시 시도해 주세요.</Notice>}
    {state.data && step === 'setup' && !(planId && restored.loading) && <Setup {...{ shifts, setShifts, me, conditions, rules, context, go }} />}
    {step === 'loading' && <div className="optimizer-loading" role="status"><span className="optimizer-spinner" aria-hidden="true" /><h2>조건에 맞는 근무표를 찾고 있어요</h2><p>최대 15초 동안 계산해요.<br />아직 달력에는 반영되지 않아요.</p></div>}
    {plan && ['result', 'week'].includes(step) && <>
      <div className="optimizer-summary">
        <span>{plan.saved ? '반영한 근무' : '신규 배치'} <strong>{generated.length}건</strong>
          {existing.length > 0 && <small>기존 {existing.length}건 유지</small>}
        </span>
        <span><CheckIcon size={16} />필수 조건 충족</span>
      </div>
      {plan.status === 'FEASIBLE' && <p className="optimizer-note">필수 조건을 충족하는 추천안이에요. 제한 시간 내 최적값은 확정하지 못했어요.</p>}
      {step === 'result' ? <DailySchedule plan={plan} selected={selected} onSelect={setSelected} /> : <Card title="기간 전체 근무표"><div className="divide-y divide-line">{plan.days.map(d => <div key={d} className="py-3 text-sm"><h2 className="font-medium text-darkblue">{dayLabel(d)}</h2>{all.filter(e => e.date === d).map(e => <p key={`${e.existing}-${e.id}`} className="mt-1 text-xs leading-5 text-muted">{e.employee_name} · {e.start}–{e.end} · {e.existing ? '기존 확정' : '신규 배치'}</p>)}{!all.some(e => e.date === d) && <p className="optimizer-note">배치된 근무 없음</p>}</div>)}</div></Card>}
      <Workloads items={plan.workloads} />
      <details className="optimizer-result-details"><summary>조건 반영 내역 보기</summary><p className="optimizer-note">확인한 공지 조건 {plan.condition_count}건 · {v?.preference_total ? `선호 시간 ${v.preference_total}회 중 ${v.preference_satisfied}회 반영` : '등록된 선호 조건 없음'}</p><SecondaryAction onClick={() => go(PATHS.workConditions)}>근무 조건 확인</SecondaryAction><SecondaryAction onClick={reset}>조건 수정 후 다시 생성</SecondaryAction></details>
      {step === 'result' && <SecondaryAction onClick={() => setStep('week')}>기간 전체 근무표 보기</SecondaryAction>}
    </>}
    {plan && step === 'blocked' && <>
      <div className="optimizer-conflict"><h2>근무 조건을 확인해 주세요</h2>{plan.issues.map((issue, i) => <p key={i}>{issue}</p>)}
        {plan.shortages?.slice(0, 7).map((s, i) => <div className="optimizer-shortage" key={i}><p>{dayLabel(s.date)} · {s.start}–{s.end}<span>필요 {s.required}명 / 배치 가능 {s.available}명</span></p><strong>{s.missing}명 부족</strong></div>)}
        <p>근무 시간대와 최소 인원, 기간 전체의 횟수 제한을 확인해 주세요.</p><p>기존 달력 일정은 변경되지 않았어요.</p>
      </div><SecondaryAction onClick={() => go(PATHS.workConditions)}>멤버별 근무 조건 확인</SecondaryAction><SecondaryAction onClick={() => go(PATHS.minStaff)}>최소 인원 규칙 확인</SecondaryAction>
    </>}
    {plan && step === 'confirm' && <>
      <Card title="변경 요약"><p className="flex justify-between text-sm"><span>새로 추가</span><b className="text-darkblue">{generated.length}건</b></p><p className="flex justify-between text-sm"><span>기존 확정 유지</span><span>{existing.length}건</span></p><p className="optimizer-note">기존 근무 변경 / 삭제 · 0건 / 0건</p></Card>
      <Card title="추가되는 근무"><div className="divide-y divide-line">{generated.map(e => <div className="py-3 text-sm" key={e.id}><p>{dayLabel(e.date)} · {e.employee_name}</p><p className="text-xs leading-5 text-muted">{e.start}–{e.end} · {hours(e)}시간</p></div>)}</div>{!generated.length && <p className="text-sm text-muted">기존 근무만으로 조건을 충족해 추가할 근무가 없어요.</p>}</Card>
      <Notice title="반영 전에 최신 일정을 다시 확인해요">일정이나 조건이 바뀌었으면 다시 생성하도록 안내해요.</Notice><Button variant="secondary" disabled={saving} onClick={() => setStep('result')}>배치안으로 돌아가기</Button>
    </>}
    {plan && step === 'saved' && <>
      <div className="optimizer-saved"><span className="optimizer-saved-icon"><CheckIcon size={30} /></span><h2>{plan.event_ids?.length ? `${plan.event_ids.length}건을 달력에 반영했어요` : '기존 근무표로 조건을 충족했어요'}</h2><p>{generated.length ? '확인한 조건에 따라 근무를 추가했어요.' : '추가하거나 변경한 근무는 없어요.'}<br />{existing.length ? `기존 확정 근무 ${existing.length}건은 그대로 유지했어요.` : '기존 일정은 변경하지 않았어요.'}</p></div>
      <Notice title="달력에서 일별 근무를 확인하세요" tone="success">일별 근무자와 시간 점유를 볼 수 있어요. 추가 변경은 근무 관리에서 진행하세요.</Notice><Button variant="secondary" onClick={() => setStep('result')}>반영한 근무표 보기</Button>
    </>}
  </Workflow>;
}
