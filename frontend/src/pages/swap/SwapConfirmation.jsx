import { useId } from 'react';
import Button from '../../components/common/Button';
import ModalLayer from '../../components/common/ModalLayer';
import { formatMonthDayWeekday } from '../../utils/date';
import { shiftDuration } from '../../utils/calendarModel.mjs';

function shiftDate(iso) {
  return `${iso.slice(0, 4)}년 ${formatMonthDayWeekday(iso)}`;
}

export default function SwapConfirmation({ shift, name, busy, onDismiss, onConfirm, applying = false }) {
  const title = useId();
  const hint = useId();
  const { start_date: date, end_date: endDate, start_time: start, end_time: end } = shift;
  const sameDate = date === endDate;
  const duration = shiftDuration(shift);
  return (
    <ModalLayer className="swap-layer" aria-labelledby={title} aria-describedby={hint} busy={busy} onDismiss={onDismiss}>
      <section className="swap-confirm">
        <h2 id={title}>{applying ? '대타 근무에 지원할까요?' : '대타 근무를 수락할까요?'}</h2>
        <p id={hint}>{applying ? '승인 후 담당자가 변경돼요.' : `수락하면 ${name}님의 근무 일정에 추가돼요.`}</p>
        <dl>
          <dt>근무일</dt>
          <dd>{shiftDate(date)}{!sameDate && <> – <wbr />{shiftDate(endDate)}</>}</dd>
          <dt>시간</dt>
          <dd>{shift.all_day ? '종일' : `${start}–${end}`}{duration && <span> · {duration}</span>}</dd>
          <dt>{applying ? '지원자' : '근무자'}</dt>
          <dd>{!applying && <span>{shift.requester_name} → </span>}{name}</dd>
        </dl>
        <div className="grid grid-cols-[1fr_1.65fr] gap-2.5">
          <Button variant="secondary" disabled={busy} onClick={onDismiss}>취소</Button>
          <Button disabled={busy} onClick={onConfirm}>{busy ? '처리 중…' : applying ? '지원 확정' : '수락 확정'}</Button>
        </div>
      </section>
    </ModalLayer>
  );
}
