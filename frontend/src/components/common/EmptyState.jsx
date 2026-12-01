import { CalendarIcon } from './Icons';

export default function EmptyState({ title, description, icon: Icon = CalendarIcon }) {
  return <div className="empty-state"><span className="empty-state-icon" aria-hidden="true"><Icon size={22} /></span><h2>{title}</h2>{description && <p>{description}</p>}</div>;
}
