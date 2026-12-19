// 선택 행은 체크 표시로, 펼치거나 이동하는 행은 화살표로 구분한다.
import { ChevronRightIcon } from './Icons';

export default function ListRow({ title, summary, onClick, selected, ...props }) {
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      {...(onClick ? { type: 'button', onClick } : {})}
      {...(selected !== undefined ? { 'aria-pressed': selected } : {})}
      {...props}
      className={`app-list-row flex min-h-[72px] w-full min-w-0 items-center gap-3 rounded-lg border px-3 py-3 text-left ${
        selected ? 'border-selection-edge bg-selection-soft' : 'border-line bg-white'
      } ${onClick ? 'transition active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-selection hover:bg-selection-soft' : ''}`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm leading-[21px] font-medium text-ink-strong">{title}</span>
        {summary && <span className="text-xs leading-[18px] whitespace-pre-line text-muted">{summary}</span>}
      </span>
      {onClick && selected === undefined && (
        <span aria-hidden="true" className={`shrink-0 text-muted ${
          props['aria-expanded'] === undefined ? '' : props['aria-expanded'] ? '-rotate-90' : 'rotate-90'
        }`}>
          <ChevronRightIcon size={17} />
        </span>
      )}
    </Tag>
  );
}
