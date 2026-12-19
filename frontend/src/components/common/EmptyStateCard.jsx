import Card from './Card';
import EmptyState from './EmptyState';

export default function EmptyStateCard({ icon, title, description, children }) {
  return <Card className="empty-state-card">
    <EmptyState icon={icon} title={title} description={description} />
    {children}
  </Card>;
}
