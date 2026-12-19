import CalendarEmptyCard from '../common/CalendarEmptyCard';
import { WalletIcon } from '../common/Icons';

export default function PayrollEmpty({ workspaceId, available, history = false }) {
  const title = available ? (history ? '아직 급여 내역이 없어요' : '이 달의 급여 내역이 없어요') : '급여 집계를 준비하고 있어요';
  return <CalendarEmptyCard workspaceId={workspaceId} icon={WalletIcon} title={title}
    description={available ? '근무 기록이 쌓이면 이곳에 표시돼요.' : '연결 후 근무별 금액과 월별 내역을 볼 수 있어요.'} />;
}
