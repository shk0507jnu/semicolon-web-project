import { generatePath, useNavigate } from 'react-router-dom';
import EmptyStateCard from './EmptyStateCard';
import Button from './Button';
import { PATHS } from '../../routes/paths';

export default function CalendarEmptyCard({ workspaceId, icon, title, description }) {
  const navigate = useNavigate();
  return <EmptyStateCard icon={icon} title={title} description={description}>
    <Button variant="secondary" onClick={() => navigate(generatePath(PATHS.calendar, { workspaceId }))}>
      달력으로 돌아가기
    </Button>
  </EmptyStateCard>;
}
