# Windows 실행파일

React 화면과 로컬 FastAPI·SQLite를 묶는 시연용 런처입니다.

| 파일 | 역할 |
| --- | --- |
| `launcher.py` | 로컬 서버 시작·종료 및 브라우저 열기 |
| `build.py` | 프론트엔드 빌드, 새 데모 DB 생성, PyInstaller 패키징 |
| `verify_bundle.py` | 별도 폴더에서 실행·DB 유지·종료 확인 |

Windows에서 저장소 루트를 기준으로 실행합니다. Python 가상환경과 Node.js, `frontend` 의존성 설치가 필요합니다.

```powershell
.\.venv\Scripts\python.exe -m pip install -r desktop/requirements-build.txt
.\.venv\Scripts\python.exe desktop/build.py
.\.venv\Scripts\python.exe desktop/verify_bundle.py release/ShiftLink.exe
```

중간 파일은 `.build/`, 실행파일은 `release/`에 생성됩니다. 개발자의 로컬 DB나 API 키를 묶지 않습니다. 생성물은 Git에 올리지 않습니다.
