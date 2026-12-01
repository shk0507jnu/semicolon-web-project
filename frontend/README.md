# ShiftLink 프론트엔드

React + Vite + Tailwind CSS로 구현한 모바일 웹입니다. 서비스 소개와 개발 도구 출처는 [프로젝트 README](../README.md)에 정리되어 있습니다.

## 실행

저장소 루트에서 다음 명령을 실행합니다. Node.js는 Vite 7이 지원하는 버전을 사용합니다.

```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173 --configLoader native
```

화면: [http://127.0.0.1:5173](http://127.0.0.1:5173)

## 데이터 모드

- **DB 연동:** `.env.example`을 `.env.local`로 복사하고 [백엔드 설정](../backend/calendar_api/README.md)에 따라 API를 실행합니다. `CALENDAR_API_TARGET`은 실행 중인 백엔드 주소와 일치해야 합니다.
- **디자인 확인:** `.env.local`에 `VITE_DATA_SOURCE=mock`을 설정합니다. 예시 데이터로 화면을 확인하며 서버 DB에는 저장하지 않습니다.

환경 설정을 바꾸면 개발 서버를 다시 실행합니다. 로그인은 두 모드 모두 브라우저 로컬 DB를 사용하며, DB 연동 모드의 달력 계정은 데모 계정 선택기로 전환합니다.

## 주요 경로

| 경로 | 화면 |
| --- | --- |
| `/workspaces` | 워크스페이스 선택 |
| `/w/:workspaceId/calendar` | 달력 대시보드 |
| `/w/:workspaceId/schedule/automatic` | 자동 근무 배치 |
| `/w/:workspaceId/schedule/conditions` | 저장한 근무 조건 검토·수정 |
| `/w/:workspaceId/payroll` | 급여 확인 |
| `/w/:workspaceId/notices` | 공지 목록 |

## 빌드 및 테스트

`frontend` 폴더에서 실행합니다.

```powershell
npm run build -- --configLoader native
npm test
```

공통 색상과 레이아웃은 `src/index.css`, 전체 페이지의 공통 디자인은 `src/styles/redesign.css`, 자동 근무 배치 화면은 `src/styles/optimizer.css`에서 관리합니다.

`src/pages`는 화면, `src/components`는 공통 UI, `src/api`는 서버 연결, `src/db`는 브라우저 로컬 DB입니다. 화면 확인용 예시 데이터는 `src/mocks`, 정적 이미지는 `public`과 `src/assets`에 있습니다.
