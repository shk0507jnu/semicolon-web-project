import { calendarApiEnabled } from '../../api/calendar';
import ApiState from '../../components/calendar/ApiState';
import { useState } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import Callout from '../../components/common/Callout';
import EmptyState from '../../components/common/EmptyState';
import { ChevronRightIcon, WorkspaceIcon } from '../../components/common/Icons';
import PageHeading from '../../components/common/PageHeading';
import InviteJoinCard from '../../components/workspace/InviteJoinCard';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { PATHS } from '../../routes/paths';

// 03 워크스페이스 선택 (피그마: 03 워크스페이스 선택, 1:52)
//
// '워크스페이스 관리'를 누르면 관리 모드가 돼. (사용자·형 결정: 관리 → 워크스페이스 선택 → 09 멤버 관리)
//  - 보통 모드: 워크스페이스를 누르면 → 05 달력
//  - 관리 모드: 워크스페이스를 누르면 → 09 멤버 관리 (관리자인 워크스페이스만 누를 수 있어)
// 관리 모드의 안내 박스·흐린 표시는 피그마에 없어서 임시로 만든 거야.
export default function WorkspaceSelectPage() {
  const navigate = useNavigate();
  // TODO: 백엔드 API 연결 후 workspaces 는 서버에서 받아오기 (WorkspaceContext 참고)
  const { workspaces, calendarAccount, selectWorkspace, loading, error, reload } = useWorkspace();
  const [manageMode, setManageMode] = useState(false);

  const handleSelect = (workspace) => {
    selectWorkspace(workspace.id);
    const target = manageMode ? PATHS.members : PATHS.calendar;
    navigate(generatePath(target, { workspaceId: workspace.id }));
  };

  // TODO: 백엔드 연결 후 역할 정보는 권한 값으로 확인하기 (지금은 '관리자' 글자로 판단)
  const canManage = (ws) => ws.role === '관리자';

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="MY WORKSPACES"
        title="워크스페이스"
        description={calendarAccount ? `달력 데모 계정 · ${calendarAccount.name}` : '참여 중인 워크스페이스를 선택하세요.'}
      />

      <ApiState loading={loading} error={error} reload={reload} label="워크스페이스" />
      {!loading && !error && <section className="workspace-list" aria-label="내 워크스페이스">
        <h2 className="workspace-list-heading">내 워크스페이스 <span>{workspaces.length}</span></h2>
        {manageMode && <Callout tone="info">관리할 워크스페이스를 선택하세요. 관리자인 곳만 선택할 수 있어요.</Callout>}
        {workspaces.map((ws) => {
          const disabled = manageMode && !canManage(ws);
          return <button key={ws.id} type="button" className="workspace-card" disabled={disabled} onClick={() => handleSelect(ws)} aria-label={`${ws.name} ${manageMode ? '멤버 관리' : '워크스페이스 열기'}`}>
            <span className="workspace-avatar" aria-hidden="true"><WorkspaceIcon size={22} /></span>
            <span className="workspace-copy"><span className="workspace-card-title">{ws.name}<span className="role-badge" data-admin={canManage(ws)}>{ws.role}</span></span><span className="workspace-card-summary">멤버 {ws.memberCount}명<br />{ws.scheduleSummary}</span></span>
            <ChevronRightIcon size={18} className="text-darkblue" />
          </button>;
        })}
        {!loading && !error && !workspaces.length && <EmptyState title="아직 참여한 공간이 없어요" description="워크스페이스를 만들고 팀의 근무 일정을 관리하세요." icon={WorkspaceIcon} />}
      </section>}

      <Button variant="primary" disabled={loading || !!error} onClick={() => navigate(PATHS.workspaceNew)}>
        + 워크스페이스 생성
      </Button>

      {workspaces.some(canManage) && <Button variant="workspace" onClick={() => setManageMode((v) => !v)} aria-pressed={manageMode}>
        {manageMode ? '관리 취소' : '워크스페이스 관리'}
      </Button>}

      {!calendarApiEnabled && <InviteJoinCard />}
    </div>
  );
}
