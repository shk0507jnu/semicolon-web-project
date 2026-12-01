import { NavLink } from 'react-router-dom';
import { PATHS } from '../../routes/paths';

const TABS = [
  { label: '로그인', to: PATHS.login },
  { label: '회원가입', to: PATHS.signup },
];

// 로그인 / 회원가입 탭 (피그마: Authentication tabs, 1:11)
export default function AuthTabs() {
  return (
    <nav className="segmented-control" aria-label="로그인 및 회원가입">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          replace
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
