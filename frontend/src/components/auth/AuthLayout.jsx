import AuthTabs from './AuthTabs';
import PageHeading from '../common/PageHeading';

// 로그인·회원가입 공통 카드. 로고는 모든 페이지의 고정 상단바에서 제공한다.
export default function AuthLayout({ children, title = '로그인', description = '워크스페이스의 근무 일정을 확인하세요.' }) {
  return (
    <main className="page-scroll auth-page">
      <div className="auth-content">
        <PageHeading title={title} description={description} />
        <AuthTabs />
        {children}
      </div>
    </main>
  );
}
