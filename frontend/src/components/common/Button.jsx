// 조회·이동은 외곽선, 주요 실행은 채움으로 구분한다.
const secondary = 'border border-[#acbbc6] bg-white text-darkblue hover:bg-[#f3f7fa]';
const VARIANTS = {
  primary: 'bg-darkblue text-white hover:bg-[#125b82]',
  secondary,
  soft: secondary,
  outline: secondary,
  workspace: 'border border-line bg-primary-soft text-ink-strong hover:brightness-[0.97]',
  social: 'gap-3 border border-line bg-white text-darkblue hover:bg-canvas',
};

export default function Button({
  variant = 'primary',
  type = 'button',
  icon,
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      data-variant={variant}
      className={`app-button flex ${variant === 'social' ? 'min-h-11 font-medium' : 'min-h-12 font-semibold'} w-full min-w-0 items-center justify-center rounded-[10px] px-4 py-2 text-sm leading-5 transition-colors active:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkblue disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {icon && <img src={icon} alt="" className="size-[18px] shrink-0" />}
      {children}
    </button>
  );
}
