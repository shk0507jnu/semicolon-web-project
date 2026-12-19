import { useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { calendarApiEnabled, calendarRequest, demoUserId, desktopPreviewEnabled } from '../../api/calendar';
import { useWorkspace } from '../../contexts/WorkspaceContext';

export function DemoControls() {
  const { calendarAccount } = useWorkspace();
  if (!calendarApiEnabled && !desktopPreviewEnabled) return null;
  return <details className="demo-controls"><summary>{calendarApiEnabled ? `달력 데모 계정${calendarAccount ? ' · ' + calendarAccount.name : ''}` : '디자인 예시 설정'}</summary><LocalDatabaseBanner /></details>;
}

export default function LocalDatabaseBanner() {
  const { pathname } = useLocation();
  const [demoUsers, setDemoUsers] = useState([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!calendarApiEnabled) return;
    const controller = new AbortController();
    setFailed(false);
    calendarRequest('/demo-users', {signal: controller.signal})
      .then(result => { if (!controller.signal.aborted) setDemoUsers(result.items); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);
  if (!calendarApiEnabled && !desktopPreviewEnabled) return null;
  // 17 내 정보는 이제 오프라인 회원 DB(localDb)에 저장돼서 예시 화면 안내에서 뺐어
  const previewOnly = /\/invite(\/|$)/.test(pathname);
  const pendingData = /\/(notices|payroll)(\/|$)/.test(pathname);
  return <aside className="border-y border-line bg-primary-soft px-4 py-2 text-xs text-darkblue">
    {desktopPreviewEnabled && <div className="mb-2 flex gap-2" aria-label="미리보기 모드">
      {[[true, 'DB 연동'], [false, '디자인 예시']].map(([api, label]) => <button key={label} type="button"
        aria-pressed={calendarApiEnabled === api}
        className={`min-h-9 flex-1 rounded-lg border px-2 ${calendarApiEnabled === api ? 'border-selection-edge text-selection bg-selection-soft font-bold' : 'border-transparent'}`}
        onClick={() => {
          localStorage.setItem('shiftlink.desktopDataSource', api ? 'api' : 'mock');
          localStorage.removeItem('shiftlink.currentWorkspaceId');
          window.location.href = '/w/cafe/calendar?date=2026-09-09';
        }}>{label}</button>)}
    </div>}
    {calendarApiEnabled ? <>
    <p className="mb-2 leading-5">로그인 정보와 별도로 일정과 대타 요청에 사용할 멤버를 선택하세요. 역할은 워크스페이스마다 달라요.</p>
    {failed ? <div role="alert">멤버 목록을 불러오지 못했어요.
      <button className="block min-h-11 underline" type="button" onClick={()=>setAttempt(n=>n+1)}>다시 시도</button>
      <button className="block min-h-11 underline" type="button" onClick={()=>{
        localStorage.removeItem('shiftlink.demoUserId');
        window.location.href='/workspaces';
      }}>기본 데모 계정으로 돌아가기</button>
    </div> : <label className="flex items-center justify-between gap-2">데모 멤버
      <select aria-label="로컬 데모 계정" value={demoUserId()} onChange={e=>{
        localStorage.setItem('shiftlink.demoUserId',e.target.value);
        localStorage.removeItem('shiftlink.currentWorkspaceId');
        window.location.href='/workspaces';
      }} className="rounded border border-line bg-white px-2 py-1">
        {demoUsers.length ? demoUsers.map(member => <option key={member.id} value={member.id}>{member.name}</option>) : <option value={demoUserId()}>계정 불러오는 중</option>}
      </select>
    </label>}</> : <p>화면 확인용 예시 데이터입니다. 변경 사항은 저장되지 않아요.</p>}
    {calendarApiEnabled && previewOnly && <p className="mt-1">이 화면은 아직 DB와 연결되지 않은 예시 화면입니다.</p>}
    {calendarApiEnabled && pendingData && <p className="mt-1">급여·공지 데이터 연결 전입니다. 예시 데이터는 표시하지 않습니다.</p>}
  </aside>;
}
