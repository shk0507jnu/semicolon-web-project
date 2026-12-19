import { calendarApiEnabled } from '../../api/calendar';
import { ApiMinStaff } from './ApiSchedulePages';
import { useNavigate } from 'react-router-dom';
import PageHeading from '../../components/common/PageHeading';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';
import { MOCK_STAFFING_RULES } from '../../mocks/data';
import RulesForm from './RulesForm';

function MockMinStaffPage() {
  const navigate = useNavigate();
  const { workspaceId } = useRouteWorkspace();
  return (
    <div className="page-content">
      <PageHeading title="최소 근무 인원" description="시간대별 필요한 근무자 수를 정해주세요." />
      <RulesForm key={workspaceId} initialRules={MOCK_STAFFING_RULES} max={20}
        onSave={rules => { navigate(-1); return rules; }} />
    </div>
  );
}

export default function MinStaffPage() {
  return calendarApiEnabled ? <ApiMinStaff /> : <MockMinStaffPage />;
}
