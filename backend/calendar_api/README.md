# 시프트링크 로컬 달력 API

노션 정지운 페이지의 `calendar_api.zip`(2026-11-03)을 기반으로 React에 연결했다.
원본 API와 SQLite 구조를 유지하면서 워크스페이스 범위, 최소 인원 규칙, 일괄 근무 배치를 추가했다.
DB 파일은 Git에 올리지 않는다. 기존 DB를 사용할 때는 복사본을 `calendar.db`로 두거나 `CALENDAR_DB`에 복사본 경로를 지정한다.

## 최초 준비 (저장소 루트, PowerShell)

Python 3.10 이상과 Node.js/Vite 호환 버전이 필요하다.

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/calendar_api/requirements.txt
.\.venv\Scripts\python.exe backend/calendar_api/setup_local.py --demo
Copy-Item frontend/.env.example frontend/.env.local
cd frontend
npm install
```

`setup_local.py`는 DB가 없을 때만 만들고, 기존 DB에는 테이블/열을 추가한다.
`--demo`는 누락된 2026년 9월 예시 근무만 추가한다. 기존 근무를 지우거나 덮어쓰지 않는다.
`build.py`를 직접 실행해도 기존 DB가 있으면 중단한다.

## 실행 (터미널 2개)

저장소 루트의 첫 번째 터미널:

```powershell
$env:CALENDAR_DEMO_AUTH='1'
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend/calendar_api --host 127.0.0.1 --port 8000
```

두 번째 터미널:

```powershell
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173 --configLoader native
```

- 화면: http://127.0.0.1:5173/workspaces
- 예시 달력: http://127.0.0.1:5173/w/cafe/calendar?date=2026-09-09
- Swagger: http://127.0.0.1:8000/docs
- 종료: 각 터미널에서 Ctrl+C
- 백엔드 포트를 바꾸면 `frontend/.env.local`의 `CALENDAR_API_TARGET`도 변경한다.

화면 본문 하단의 **개발용 데모 계정 설정**을 펼쳐 이민수 관리자(2), 김수진(1), 박서연(3), 정우진(4)을 전환한다. 기존 DB는 `python seed_demo.py`로 데모 멤버를 준비한다.
이는 원본 API의 `X-User-Id` 시연 방식이다. 실제 로그인 인증이 아니므로 외부에 배포할 때 JWT/세션 인증으로 교체해야 한다.
`CALENDAR_DEMO_AUTH=1`을 설정하지 않으면 사용자 API는 503으로 차단된다.
Vite의 `/api` 프록시를 사용하므로 개발용 전체 허용 CORS 설정은 필요하지 않다.

## 연결된 기능

- 워크스페이스 목록/생성, 소속 멤버 조회
- 월간 일정 점, 이전/다음 달, 월 선택, 전체/내 일정
- 날짜 상세, 여러 일정, 종일 일정, 자정 넘는 일정의 날짜별 0–24시 막대
- 여러 근무자 배치의 트랜잭션 저장, 일정 수정, 중복 배치 검증
- 요일/시간대별 최소 인원 규칙 저장, 동시 근무자 수 기준 부족 인원 계산
- 대타 요청/목록/수락/취소와 담당자 변경
- 편집 권한 요청 (승인 API는 Swagger에서 관리자 계정으로 호출 가능)

`X-Workspace-Id` 헤더(기본 `cafe`)로 범위를 전달한다. 서버가 소속 여부와 편집 권한을 검사한다.
기존 원본 일정은 최초 마이그레이션에서만 `cafe`에 연결한다. 새 워크스페이스에는 다른 그룹 일정이 표시되지 않는다.

## 원본과의 차이 및 남은 범위

### 공지 파서와 조건 저장

관리자 계정의 플로팅 채팅에서 **공지로 보내기 → 분석 결과 확인 → 달력에 추가** 순서로 사용한다.
`김수진 12월 7일 13시~15시 근무` 같은 명시적인 시간 일정은 로컬 규칙 파서로 분석한다. 여러 일정은 한 줄에 한 명씩 적는다.
생략한 연·월은 화면에 표시한 기준일을 사용한다. 해당 채팅방의 달력 화면에서는 선택 날짜, 다른 화면에서는 오늘이 기준일이다.

`ShiftOptBackend-2.zip`의 파서를 바탕으로 날짜·숫자·직원 매칭 검증을 보완했다. 정해진 형식의 근무·선호·제외·최대/최소 횟수는 로컬 파서가 처리한다. 자유로운 문장과 휴가 분석은 서버 환경 변수 또는 `backend/calendar_api/.env`에 `GOOGLE_API_KEY`를 설정한 후 백엔드를 재시작하면 활성화된다. ENV 파일은 커밋하지 않으며, 키를 프런트엔드에 넣지 않는다.
Gemini의 날짜 생략·월 경계 추론은 원본 파서 동작을 따른다. 시간 일정 파서는 단일 날짜만 지원하며 자정 넘는 근무는 날짜별로 나눠 입력한다.

시간 근무와 종일 휴가는 확인 후 달력에 저장한다. 선호·제외·횟수 조건은 수정·검토 후 같은 달력 DB의 `work_constraints`에 저장하며, 자동 근무 배치가 이를 읽는다. 원본 `shiftopt.db`로 웹 DB를 교체하지 않는다.
기존 일정 변경·취소, 반차는 직접 달력에서 처리한다. 직원 이름이 없거나 동명이인이면 자동 추측하지 않는다.
서버의 `notice_parser_drafts`에 미리보기 결과를 보관하고, 소유자·워크스페이스·충돌을 재확인해 한 번만 저장한다. 미저장 결과의 유효 시간은 1시간이다.
일반 채팅 및 공지 목록 동기화는 여전히 미연동이며, 채팅 말풍선은 새로고침하면 사라진다. 확인해서 저장한 달력 일정은 DB에 유지된다.

### 자동 근무 배치 (2026-12-01)

`ShiftOptBackend_1129.zip`의 CP-SAT 배치를 웹 DB/API에 맞게 연결했다. `requirements.txt`의 OR-Tools를 설치하고 `/w/cafe/schedule/automatic`에서 조건 검토 → 추천 배치 → 변경 확인 → 달력 반영 순서로 사용한다. 최적화에는 LLM API 키가 필요하지 않다.

- `GET /api/optimizer/config`: 엔진 상태와 기본 시간대
- `POST /api/optimizer/preview`: `start_date`, `end_date`, `shifts`로 계산. 달력은 변경하지 않고 `optimizer_drafts`에 결과 저장
- `GET /api/optimizer/previews/{id}`: 본인이 만든 배치안 복원
- `POST /api/optimizer/previews/{id}/confirm`: 관리자 권한·유효시간·최신 DB·모든 필수 조건을 다시 확인한 뒤 신규 근무만 한 번 저장

기본 시간대는 주간 09:00–14:00, 저녁 14:00–22:00, 야간 22:00–24:00이며 화면에서 변경할 수 있다. 기존 근무와 휴가를 보존하며 최소 인원을 충족한다. 불필요한 추가 근무를 줄인 뒤 선호 반영, 개인별 근무 시간 차이 감소 순으로 계산한다. 동명이인은 사용자 ID로 구분한다.

현재 범위는 1–31일, 멤버 1–50명, 하루 1회 근무다. 자정을 넘는 시간대와 하루 여러 건인 기존 근무는 검토 안내를 표시한다. 횟수 조건은 그 조건의 전체 기간을 포함해서 생성해야 한다. 최대 15초 내 조건을 만족하는 해만 찾았다면 `FEASIBLE`로 표시하며, 최적값을 증명한 `OPTIMAL`과 구분한다. 해를 찾지 못했거나 필수 조건 검증에 실패하면 달력에 저장할 수 없다. 미저장 배치안은 1시간 후 만료된다.

### 기존 API 범위

- 달력 범위는 원본과 같은 2026–2030년이다. 공휴일은 원본 예시값이며 최신 공식 휴일 자료와의 동기화는 별도 작업이다.
- `repeat_rule`은 원본처럼 저장만 한다. 반복 일정 자동 전개는 아직 없다.
- 급여·공지 API는 미연동이다. DB 모드에서는 급여와 공지를 각각 별도 카드로 표시하고, 금액·목록은 연결 준비 상태로 안내한다. 예시 데이터를 실제 DB 데이터처럼 표시하지 않는다.
- 홈의 급여 카드에서 16 이번 달 급여(`/w/:workspaceId/payroll`)와 18 월별 내역(`/w/:workspaceId/payroll/history`)으로, 공지 카드에서 13 공지 목록(`/w/:workspaceId/notices`)으로 이동한다. 월별 내역의 연도와 월 상세 선택은 URL에 유지된다.
- `VITE_DATA_SOURCE=mock`으로 실행하면 피그마 화면 확인용 예시 급여·공지를 볼 수 있다. 예시 날짜는 기존 달력과 같은 2026년 9월이며, 카페 워크스페이스에만 표시한다.
- 로그인·회원가입·마이페이지는 브라우저 로컬 DB를 사용하며 서버 사용자 인증과 별개다. 초대·멤버 연락처/시급 수정은 미연동이다.
- DB 명세 비교: [notion-db-compatibility.md](../../docs/notion-db-compatibility.md)

## 검증

저장소 루트:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
cd frontend
npm test
npm run build -- --configLoader native
```

테스트는 `tests/`, 기록 기반 검증 데이터는 `tests/fixtures/`에 있다. 저장소 루트의 `pytest.ini`가 테스트 위치와 모듈 경로를 설정한다. 테스트는 임시 DB를 새로 만들며 실행 중인 `calendar.db`를 변경하지 않는다.
2026-12-01 기준 백엔드 188개, 프런트엔드 30개 테스트 통과. 자동 배치는 파싱 조건 반영, 기존 일정 보존, 인원 부족, 동명이인, 워크스페이스 격리, 변경된 조건에 대한 저장 차단, 동시 확정의 중복 방지를 포함한다.

참고한 공식 문서: [FastAPI SQL 데이터베이스](https://fastapi.tiangolo.com/tutorial/sql-databases/), [Vite 프록시](https://vite.dev/config/server-options#server-proxy).
