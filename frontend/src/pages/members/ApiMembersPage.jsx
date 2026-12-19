import ApiState from '../../components/calendar/ApiState';
import Card from '../../components/common/Card';
import PageHeading from '../../components/common/PageHeading';
import { useCalendarApi } from '../../hooks/useCalendarApi';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { avatarInitial } from '../../utils/display.mjs';

export default function ApiMembersPage() {
  const { workspaceId, eyebrow } = useRouteWorkspace();
  const { calendarAccount } = useWorkspace();
  const state = useCalendarApi(workspaceId, ['/members']);
  return <div className="page-content">
    <PageHeading eyebrow={eyebrow} title="워크스페이스 멤버" description="근무를 배정할 수 있는 소속 멤버입니다." />
    <ApiState {...state} label="멤버 목록" />
    {state.data && <Card title={`멤버 · ${state.data[0].items.length}명`}>
      <ul className="member-list">{state.data[0].items.map(m=><li className="member-row" key={m.id}>
        <span className="member-avatar" aria-hidden="true">{avatarInitial(m.name)}</span>
        <strong>{m.name}{m.id === calendarAccount?.id && <span className="ml-2 text-xs text-muted">현재 계정</span>}</strong>
        <span className="role-badge" data-admin={m.role==='editor'}>{m.role==='editor'?'관리자':'근무자'}</span>
      </li>)}</ul>
      <p className="text-xs text-muted">연락처·시급·초대 기능은 아직 연결되지 않았어요.</p>
    </Card>}
  </div>;
}
