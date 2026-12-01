// 페이지 상단 제목 묶음 (피그마: Page heading — 작은 파란 글씨 / 큰 제목 / 설명)
export default function PageHeading({ title, description }) {
  return (
    <header className="page-heading flex min-w-0 flex-col gap-1">
      <h1 className="text-[25px] leading-9 font-bold tracking-[-0.7px] text-ink">{title}</h1>
      {description && <p className="text-xs leading-5 text-muted">{description}</p>}
    </header>
  );
}
