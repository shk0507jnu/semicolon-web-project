import ApiState from '../../components/calendar/ApiState';
import Card from '../../components/common/Card';
import PageHeading from '../../components/common/PageHeading';
import { useCalendarApi } from '../../hooks/useCalendarApi';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';

export default function ApiMembersPage() {
  const { workspaceId, eyebrow } = useRouteWorkspace();
  const state = useCalendarApi(workspaceId, ['/members']);
  return <div className="page-content">
    <PageHeading eyebrow={eyebrow} title="워크스페이스 멤버" description="근무를 배정할 수 있는 소속 멤버입니다." />
    <ApiState {...state} />
    {state.data && <Card title={`멤버 · ${state.data[0].items.length}명`}>
      <ul className="member-list">{state.data[0].items.map(m=><li className="member-row" key={m.id}><span className="member-avatar" aria-hidden="true">{m.name.slice(-2,-1) || m.name.slice(0,1)}</span><strong>{m.name}</strong><span className="role-badge" data-admin={m.role==='editor'}>{m.role==='editor'?'관리자':'근무자'}</span></li>)}</ul>
      <p className="text-xs text-muted">연락처·시급·초대 기능은 아직 연결되지 않았어요.</p>
    </Card>}
  </div>;
}
