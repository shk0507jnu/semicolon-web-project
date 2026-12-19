import { useState } from 'react';
import { generatePath, useNavigate, useSearchParams } from 'react-router-dom';
import { calendarRequest } from '../../api/calendar';
import ApiState from '../../components/calendar/ApiState';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyStateCard from '../../components/common/EmptyStateCard';
import { SwapIcon } from '../../components/common/Icons';
import DateField from '../../components/common/DateField';
import PageHeading from '../../components/common/PageHeading';
import SelectField from '../../components/common/SelectField';
import TextAreaField from '../../components/common/TextAreaField';
import { useCalendarApi } from '../../hooks/useCalendarApi';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';
import { PATHS } from '../../routes/paths';
import { actualToday, eventTimeLabel } from '../../utils/calendarModel.mjs';
import { SWAP_STATUS } from '../../utils/display.mjs';
import SwapConfirmation from './SwapConfirmation';

export function ApiSwapCreate() {
  const { workspaceId, eyebrow } = useRouteWorkspace();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [date, setDate] = useState(search.get('date') || actualToday());
  const [eventId, setEventId] = useState(search.get('event') || '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const state = useCalendarApi(workspaceId, [`/calendar/days/${date}?mine=true`]);
  const options = (state.data?.[0].events || []).filter(e => e.can_request_substitute);
  const selected = eventId ? options.find(e=>String(e.id)===eventId) : options[0];
  async function save(e) {
    e.preventDefault(); if (!selected) return; setError(''); setBusy(true);
    try {
      await calendarRequest(`/events/${selected.id}/substitute-requests`, {workspaceId,method:'POST',body:{reason:reason.trim()}});
      navigate(generatePath(PATHS.swaps, {workspaceId}));
    } catch(e) {setError(e.message);state.reload();} finally {setBusy(false);}
  }
  return <form onSubmit={save} className="page-content">
    <PageHeading eyebrow={eyebrow} title="대타 요청하기" description="본인에게 배정된 앞으로의 일정을 선택하세요." />
    <Card title="요청할 일정">
      <DateField label="날짜" value={date} onChange={next=>{setDate(next);setEventId('');}} />
      <ApiState {...state} />
      {options.length ? <SelectField label="내 일정" value={selected ? String(selected.id) : ''} onChange={e=>setEventId(e.target.value)} options={[
        ...(!selected ? [{value:'',label:'요청할 일정을 다시 선택하세요'}] : []),
        ...options.map(e=>({value:String(e.id),label:`${e.display_title || e.title} · ${eventTimeLabel(e)}`}))
      ]} />
        : state.data && <p className="text-sm text-muted">이 날짜에 대타를 요청할 수 있는 일정이 없어요.</p>}
      <TextAreaField label="요청 사유" labelSize="sm" value={reason} onChange={e=>setReason(e.target.value)} maxLength={200} />
    </Card>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <Button type="submit" disabled={!selected || busy}>{busy ? '등록 중…' : '대타 요청 등록'}</Button>
  </form>;
}

export function ApiSwapList() {
  const { workspaceId, eyebrow } = useRouteWorkspace();
  const navigate = useNavigate();
  const [mine, setMine] = useState(false);
  const [pendingId, setPendingId] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const state = useCalendarApi(workspaceId, [`/substitute-requests?status=all&mine=${mine}`, '/me']);
  const [requests, me] = state.data || [];
  const pending = requests?.items.find(r => r.id === pendingId && r.status === 'pending' && r.requester_id !== me.id);
  async function act(id, action) {
    if (busy !== null) return;
    setError(''); setBusy(id);
    try {await calendarRequest(`/substitute-requests/${id}`, {workspaceId,method:'PATCH',body:{action}});state.reload();}
    catch(e) {setError(e.message);state.reload();} finally {setBusy(null);setPendingId(null);}
  }
  return <div className="page-content swap-page">
    <PageHeading eyebrow={eyebrow} title="대타 요청" />
    <div className="segmented-control" role="group" aria-label="대타 요청 범위">
      <button type="button" aria-pressed={!mine} onClick={()=>setMine(false)}>전체 요청</button>
      <button type="button" aria-pressed={mine} onClick={()=>setMine(true)}>내 요청</button>
    </div>
    <ApiState {...state} label="대타 요청" />
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {requests?.items.map(r=><Card key={r.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="status-badge" data-status={r.status}>{SWAP_STATUS[r.status] ?? '상태 확인 필요'}</span>
        <span className="text-xs text-muted">요청자 {r.requester_name}{r.requester_id === me.id ? ' (나)' : ''}</span>
      </div>
      <h2>{r.display_title || r.title}</h2>
      <p className="text-sm text-ink">{r.start_date === r.end_date ? `${r.start_date.replaceAll('-','. ')} · ${eventTimeLabel(r)}` : eventTimeLabel(r)}</p>
      {r.status==='accepted' && <p className="text-sm font-medium text-success">대타 근무자 · {r.substitute_name || '확인 필요'}{r.substitute_id === me.id ? ' (나)' : ''}</p>}
      {r.reason && <p className="text-xs leading-5 text-muted">{r.reason}</p>}
      {r.status==='pending' && (r.requester_id===me.id
        ? <Button variant="soft" disabled={busy!==null} onClick={()=>act(r.id,'cancel')}>요청 취소</Button>
        : <Button disabled={busy!==null} onClick={()=>setPendingId(r.id)}>대타 수락</Button>)}
    </Card>)}
    {pending && <SwapConfirmation shift={pending} name={me.name} busy={busy!==null}
      onDismiss={()=>setPendingId(null)} onConfirm={()=>act(pending.id,'accept')} />}
    {requests && (requests.items.length === 0
      ? <EmptyStateCard icon={SwapIcon} title={mine ? '내 요청이 없어요' : '등록된 대타 요청이 없어요'}
          description="대신 근무할 동료가 필요하면 대타를 요청하세요.">
          <Button onClick={() => navigate(generatePath(PATHS.swapNew, {workspaceId}))}>+ 대타 요청 작성</Button>
        </EmptyStateCard>
      : <Button onClick={() => navigate(generatePath(PATHS.swapNew, {workspaceId}))}>+ 대타 요청 작성</Button>)}
  </div>;
}
