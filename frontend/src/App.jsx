import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import RequireAuth from './components/auth/RequireAuth';
import AppLayout from './components/layout/AppLayout';
import MobileLayout from './components/layout/MobileLayout';
import { ChatProvider } from './contexts/ChatContext';
import { NoticeProvider } from './contexts/NoticeContext';
import { SwapProvider } from './contexts/SwapContext';
import { UserProvider, useUser } from './contexts/UserContext';
import { WorkspaceProvider } from './contexts/WorkspaceContext';
import LoginPage from './pages/auth/LoginPage';
import SignupPage from './pages/auth/SignupPage';
import CalendarDashboardPage from './pages/calendar/CalendarDashboardPage';
import DayDetailPage from './pages/calendar/DayDetailPage';
import InvitePage from './pages/invite/InvitePage';
import MyPage from './pages/me/MyPage';
import MembersPage from './pages/members/MembersPage';
import NoticeCreatePage from './pages/notice/NoticeCreatePage';
import NoticeDetailPage from './pages/notice/NoticeDetailPage';
import NoticeListPage from './pages/notice/NoticeListPage';
import PayrollPage from './pages/payroll/PayrollPage';
import PayrollHistoryPage from './pages/payroll/PayrollHistoryPage';
import PlaceholderPage from './pages/PlaceholderPage';
import MinStaffPage from './pages/schedule/MinStaffPage';
import ScheduleManagePage from './pages/schedule/ScheduleManagePage';
import AutomaticSchedulePage from './pages/schedule/AutomaticSchedulePage';
import WorkConditionsPage from './pages/schedule/WorkConditionsPage';
import NoticeReviewPage from './pages/schedule/NoticeReviewPage';
import SwapCreatePage from './pages/swap/SwapCreatePage';
import SwapListPage from './pages/swap/SwapListPage';
import WorkspaceCreatePage from './pages/workspace/WorkspaceCreatePage';
import WorkspaceSelectPage from './pages/workspace/WorkspaceSelectPage';
import { PATHS, PENDING_SCREENS } from './routes/paths';

// 앱 전체에서 공유하는 상태 (사용자, 워크스페이스, 대타 요청, 공지, 19 플로팅 채팅)
// Swap·Notice 는 작성자 이름 때문에 User 를 쓰니까 User 가 가장 바깥에 있어야 해
function AppProviders({ children }) {
  return <UserProvider><AccountScope>{children}</AccountScope></UserProvider>;
}

// Clear chat messages, drafts and preview requests when another account signs in.
function AccountScope({ children }) {
  const { user } = useUser();
  return (
      <WorkspaceProvider key={user.id ?? 'guest'}>
        <SwapProvider>
          <NoticeProvider>
            <ChatProvider>{children}</ChatProvider>
          </NoticeProvider>
        </SwapProvider>
      </WorkspaceProvider>
  );
}

// 로그인 확인(라우트 가드): 로그인 후 화면은 RequireAuth 로 감싸서, 로그인 안 했으면 01 로그인으로 보내
// TODO: 관리자 화면(07·08·09·15) 권한 확인은 워크스페이스 역할 정보와 함께 붙이기
export default function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <Routes>
          <Route element={<MobileLayout />}>
            {/* 모든 화면에 고정 로고·채팅 진입점, 로그인 후 화면에 하단 메뉴 제공 */}
            <Route path="/" element={<Navigate to={PATHS.login} replace />} />
            <Route path={PATHS.login} element={<LoginPage />} />
            <Route path={PATHS.signup} element={<SignupPage />} />

            {/* 로그인 후 화면: 로그인 확인 → 상단바 + 하단 메뉴 */}
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                {/* 1단계 */}
                <Route path={PATHS.workspaces} element={<WorkspaceSelectPage />} />
                <Route path={PATHS.workspaceNew} element={<WorkspaceCreatePage />} />
                <Route path={PATHS.calendar} element={<CalendarDashboardPage />} />

                {/* 2단계 — 07·08·09는 관리자 화면 (TODO: 권한 확인 붙이기) */}
                <Route path={PATHS.dayDetail} element={<DayDetailPage />} />
                <Route path={PATHS.scheduleManage} element={<ScheduleManagePage />} />
                <Route path={PATHS.automaticSchedule} element={<AutomaticSchedulePage />} />
                <Route path={PATHS.workConditions} element={<WorkConditionsPage />} />
                <Route path={PATHS.noticeReview} element={<NoticeReviewPage />} />
                <Route path={PATHS.minStaff} element={<MinStaffPage />} />
                <Route path={PATHS.members} element={<MembersPage />} />
                <Route path={PATHS.invite} element={<InvitePage />} />

                {/* 3단계 — 15는 관리자 화면 (TODO: 권한 확인 붙이기) */}
                <Route path={PATHS.swaps} element={<SwapListPage />} />
                <Route path={PATHS.swapNew} element={<SwapCreatePage />} />
                <Route path={PATHS.notices} element={<NoticeListPage />} />
                <Route path={PATHS.noticeDetail} element={<NoticeDetailPage />} />
                <Route path={PATHS.noticeNew} element={<NoticeCreatePage />} />

                {/* 4단계 */}
                <Route path={PATHS.payroll} element={<PayrollPage />} />
                <Route path={PATHS.payrollHistory} element={<PayrollHistoryPage />} />
                <Route path={PATHS.me} element={<MyPage />} />

                {PENDING_SCREENS.map((screen) => (
                  <Route
                    key={screen.no}
                    path={screen.path}
                    element={<PlaceholderPage no={screen.no} name={screen.name} />}
                  />
                ))}
              </Route>
            </Route>

            <Route path="*" element={<PlaceholderPage no="404" name="페이지를 찾을 수 없어" />} />
          </Route>
        </Routes>
      </AppProviders>
    </BrowserRouter>
  );
}
