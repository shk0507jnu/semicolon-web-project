# 시프트링크 · ShiftLink

아르바이트와 교대근무 팀을 위한 모바일 웹 프로젝트입니다. 워크스페이스별로 일정을 관리하고, 공지에 적힌 근무 조건을 분석해 근무표를 추천합니다.

<p>
  <img src="docs/images/calendar.jpg" width="250" alt="월간 근무 달력과 하루 시간대별 근무 막대" />
  <img src="docs/images/automatic-schedule.jpg" width="250" alt="필수 조건을 충족한 자동 근무표와 개인별 근무 시간" />
</p>

## 주요 기능

- **근무 관리:** 월간 달력, 0–24시 근무 막대, 최소 인원 설정, 대타 요청
- **공지 파싱:** 자연어에서 일정·선호·근무 제외·횟수 조건 추출 → 검토·수정 → DB 저장
- **자동 배치:** 기존 일정과 필수 조건을 유지하며 근무표 추천 → 변경 내역 확인 → 달력 반영

## 기술 구성

| 구분 | 사용 기술 |
| --- | --- |
| 프론트엔드 | React, Vite, Tailwind CSS |
| 백엔드 / DB | FastAPI, SQLite |
| 공지 분석 | 로컬 규칙 파서, [Google Gemini API](https://ai.google.dev/gemini-api/docs) |
| 근무 최적화 | [Google OR-Tools CP-SAT](https://developers.google.com/optimization/cp/cp_solver) |

## 실행

- [프론트엔드 실행](frontend/README.md)
- [로컬 백엔드·DB 설정 및 API 안내](backend/calendar_api/README.md)
- [DB 명세 비교](docs/notion-db-compatibility.md)

Gemini를 사용하는 공지 분석은 서버의 `GOOGLE_API_KEY` 설정이 필요합니다. 규칙 기반 분석과 자동 근무 배치는 API 키 없이 실행할 수 있습니다.

## 폴더 구성

| 위치 | 내용 |
| --- | --- |
| [frontend](frontend) | React 화면, 공통 컴포넌트, API 연결, 브라우저 로컬 DB |
| [backend/calendar_api](backend/calendar_api) | FastAPI 서버, 달력 DB, 공지 파서, 자동 근무 배치 |
| [backend/calendar_api/tests](backend/calendar_api/tests) | API·파서·자동 배치 테스트와 검증용 데이터 |
| [desktop](desktop) | Windows 실행파일 런처와 패키징 스크립트 |
| [docs](docs) | DB 참고 문서와 README용 화면 이미지 |

개인 API 키, 로컬 DB, 빌드 결과물은 저장소에 포함하지 않습니다.

## 현재 구현 범위

로컬 시연 버전입니다. 달력·근무 조건·자동 배치는 서버 DB에 연결되어 있습니다. 회원가입·로그인·마이페이지는 브라우저 로컬 DB를 사용하며, 서버 인증 통합·실시간 채팅·급여 및 공지 목록 API·초대 기능은 후속 개발 항목입니다.

## 개발 도구와 출처

| 도구 | 사용 용도 |
| --- | --- |
| [ChatGPT / Codex](https://openai.com/codex/) | React 구현, DB 연동, 테스트 및 실행파일 제작 보조 |
| [Claude · Anthropic](https://claude.com/product/overview) | 개발 과정의 코드 작성·검토 보조 |
| [Impeccable · pbakaus](https://github.com/pbakaus/impeccable) | 전체 화면의 정보 위계, 여백, 입력 폼과 버튼·메뉴 정렬에 디자인 지침 적용 |

Impeccable의 [polish](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/reference/polish.md)와 [operate](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/reference/mode-operate.md) 지침을 참고했습니다.

기획·구현·검토: [시프트링크 프로젝트 팀](https://github.com/shk0507jnu/semicolon-web-project/graphs/contributors)
