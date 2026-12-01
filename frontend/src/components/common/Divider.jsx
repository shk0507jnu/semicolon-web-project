// 가운데 글자가 있는 구분선 (피그마: Alternative divider)
function Line() {
  return (
    <span className="h-px min-w-0 flex-1 bg-line" aria-hidden="true" />
  );
}

export default function Divider({ children }) {
  return (
    <div className="flex w-full items-center gap-3">
      <Line />
      <span className="shrink-0 text-[11px] leading-[18px] text-ink">{children}</span>
      <Line />
    </div>
  );
}
