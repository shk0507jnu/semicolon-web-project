import { useRef, useState } from 'react';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import ListRow from '../../components/common/ListRow';
import NumberStepper from '../../components/common/NumberStepper';
import TimeRangeField from '../../components/common/TimeRangeField';
import WeekdayPicker from '../../components/common/WeekdayPicker';

const emptyRule = { days: ['월','화','수','목','금'], start: '09:00', end: '18:00', min: 2 };

export default function RulesForm({ initialRules, onSave, max = 100 }) {
  const [rules, setRules] = useState(initialRules);
  const [creating, setCreating] = useState(emptyRule);
  const [editing, setEditing] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const editor = useRef(null);
  const trigger = useRef(null);
  const draft = editing?.rule ?? creating;

  function update(changes) {
    const rule = { ...draft, ...changes };
    if (editing) setEditing({ ...editing, rule });
    else setCreating(rule);
  }
  function begin(index, button) {
    trigger.current = button;
    setEditing({ index, rule: rules[index] });
    setError(''); setMessage('');
    requestAnimationFrame(() => {
      editor.current?.scrollIntoView({ block: 'start' });
      editor.current?.focus({ preventScroll: true });
    });
  }
  function finish() {
    setEditing(null);
    requestAnimationFrame(() => {
      trigger.current?.scrollIntoView({ block: 'nearest' });
      trigger.current?.focus({ preventScroll: true });
    });
  }
  function cancel() {
    finish();
    setMessage(dirty ? '수정을 취소했어요. 목록에 저장하지 않은 변경 사항이 있어요.' : '수정을 취소했어요.');
  }
  function changeList(next) {
    setRules(next);
    setDirty(true); setError('');
    setMessage('목록에 반영했어요. 규칙을 저장하면 배치에 적용돼요.');
  }
  function apply() {
    if (editing) {
      changeList(rules.map((rule, index) => index === editing.index ? draft : rule));
      finish();
    } else {
      changeList([...rules, creating]);
      setCreating(emptyRule);
    }
  }
  async function save() {
    if (editing || busy || !dirty) return;
    setBusy(true); setMessage(''); setError('');
    try {
      const saved = await onSave(rules);
      setRules(saved); setDirty(false);
      setMessage('최소 인원 규칙을 저장했어요.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <fieldset disabled={busy} className="staffing-form flex min-w-0 flex-col gap-5">
      <Card>
        <h2 ref={editor} tabIndex={-1} className="scroll-mt-5 text-[15px] leading-6 font-semibold text-ink">
          {editing ? '규칙 수정' : '규칙 추가'}
        </h2>
        <WeekdayPicker value={draft.days} onChange={days => update({days})} />
        <TimeRangeField label="적용 시간" value={{start: draft.start, end: draft.end}} onChange={update} />
        <NumberStepper label="최소 근무 인원" value={draft.min} onChange={min => update({min})} min={1} max={max} unit="명" />
        {editing ? (
          <div className="grid grid-cols-[minmax(100px,1fr)_1.6fr] gap-2.5">
            <Button variant="secondary" onClick={cancel}>수정 취소</Button>
            <Button disabled={!draft.days.length} onClick={apply}>목록에 반영</Button>
          </div>
        ) : <Button variant="secondary" disabled={!draft.days.length} onClick={apply}>+ 규칙 추가</Button>}
      </Card>
      <Card title="등록할 규칙">
        {!rules.length && <p className="text-sm text-muted">규칙을 추가해 주세요.</p>}
        {rules.map((rule, i) => <div key={i} className="flex items-center gap-2">
          <ListRow title={`${rule.days.join('·')} ${rule.start}–${rule.end}`} summary={`최소 ${rule.min}명`}
            disabled={!!editing} onClick={e => begin(i, e.currentTarget)} />
          <button type="button" disabled={!!editing} aria-label={`${i+1}번 규칙 삭제`}
            onClick={() => changeList(rules.filter((_, index) => index !== i))}
            className="min-h-11 min-w-11 shrink-0 rounded-[10px] border border-line bg-white text-xs font-medium text-danger enabled:hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-darkblue disabled:opacity-50">
            삭제
          </button>
        </div>)}
      </Card>
      {message && <p role="status" className="text-sm text-muted">{message}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button disabled={busy || !!editing || !dirty} onClick={save}>{busy ? '저장 중…' : '규칙 저장'}</Button>
    </fieldset>
  );
}
