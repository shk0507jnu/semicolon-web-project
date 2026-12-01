// 공통 버튼
// variant
//  - primary: 하늘색 메인 버튼 (예: 이메일로 로그인)
//  - outline: 흰 배경 + 진파랑 테두리 (예: 회원가입)
//  - social : 흰 배경 + 회색 테두리, 아이콘과 함께 쓰는 간편 로그인 버튼
//  - soft   : 연하늘 배경 + 회색 테두리 보조 버튼 (예: 워크스페이스 관리)
const VARIANTS = {
  primary: 'min-h-12 bg-darkblue text-white hover:brightness-95',
  soft: 'min-h-12 border border-line bg-primary-soft text-ink-strong hover:brightness-[0.97]',
  outline: 'min-h-12 border border-darkblue bg-white text-darkblue hover:bg-primary-soft',
  social: 'min-h-11 gap-3 border border-line bg-white text-darkblue hover:bg-canvas',
  secondary: 'min-h-11 border border-line bg-white text-darkblue hover:bg-primary-soft',
  text: 'min-h-11 text-darkblue hover:bg-primary-soft',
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
      className={`app-button flex w-full min-w-0 items-center justify-center rounded-[10px] px-4 py-2 text-sm leading-5 font-medium transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkblue disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {icon && <img src={icon} alt="" className="size-[18px] shrink-0" />}
      {children}
    </button>
  );
}
