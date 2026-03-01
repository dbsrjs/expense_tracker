# 가계부 (Expense Tracker)

개인 가계부 데스크톱/웹 애플리케이션. 수입/지출 기록, 월별 통계 차트, 예산 관리, 고정지출 관리 기능을 제공합니다.

## 기술 스택

| 구분 | 기술 |
|------|------|
| Backend | Node.js + Express 5 |
| Frontend | Vanilla HTML/CSS/JS (SPA) |
| Database | SQLite (better-sqlite3) |
| Chart | Chart.js 4 (CDN) |
| Desktop | Electron |
| Build | electron-builder |

## 프로젝트 구조

```
├── server.js              # Express 웹 서버
├── electron.js            # Electron 메인 프로세스
├── package.json
├── db/
│   └── database.js        # DB 연결, 스키마, 시드 데이터
├── routes/
│   ├── categories.js      # 카테고리 API
│   ├── transactions.js    # 거래 CRUD API
│   ├── budgets.js         # 예산 API
│   ├── statistics.js      # 통계 API
│   └── recurring.js       # 고정지출 API
├── public/
│   ├── index.html         # SPA 진입점
│   ├── css/style.css      # 전체 스타일
│   └── js/
│       ├── app.js         # SPA 해시 라우터
│       ├── api.js         # fetch 래퍼
│       ├── utils/         # 통화/날짜 포맷
│       ├── components/    # 모달, 토스트
│       └── views/         # 5개 화면
└── data/                  # SQLite DB 파일 (gitignore)
```

## 실행 방법

### 웹 서버 모드

```bash
npm install
node server.js
```

`http://localhost:3000` 에서 접속 가능합니다.

개발 시 파일 변경 자동 재시작:

```bash
npm run dev
```

### 데스크톱 앱 모드 (Electron)

```bash
npm install
npx electron .
```

## 빌드 방법 (Windows .exe)

```bash
# 1. 네이티브 모듈을 Electron용으로 리빌드
npx electron-rebuild

# 2. 빌드
npm run build:win
```

빌드 결과물은 `dist/win-unpacked/가계부.exe` 에 생성됩니다.

> 빌드 후 웹 서버 모드를 다시 사용하려면 `npm rebuild better-sqlite3` 로 시스템 Node.js용으로 복구해야 합니다.

## 주요 기능

### 대시보드
- 월별 수입/지출/잔액 요약
- 예산 초과 경고
- 최근 거래 내역
- 결제 예정 항목 (고정지출)

### 거래 내역
- 수입/지출 등록, 수정, 삭제
- 날짜별 그룹핑, 타입 필터
- 카테고리별 분류 (17개 기본 카테고리)

### 통계
- 월별: 카테고리별 도넛 차트 + 일별 추이 라인 차트
- 연간: 12개월 수입/지출 바 차트

### 예산
- 전체 월 예산 설정 (원형 진행률)
- 카테고리별 예산 + 프로그레스 바
- 80% 이상 경고, 100% 초과 알림

### 고정지출
- 월 고정 지출 항목 관리 (구독료 등)
- 결제일 기준 자동 적용 / 결제 예정 표시

## DB 관리

### 데이터 저장 위치

| 모드 | 경로 |
|------|------|
| 웹 서버 (`node server.js`) | `./data/gaegyebu.db` |
| 데스크톱 앱 (Electron) | `%APPDATA%/가계부/data/gaegyebu.db` |

### 백업

DB 파일(`gaegyebu.db`)을 복사하면 백업 완료입니다. 복원 시 해당 경로에 다시 넣으면 됩니다.

### 스키마

- **categories** — 카테고리 (이름, 타입, 아이콘)
- **transactions** — 거래 내역 (타입, 금액, 카테고리, 날짜, 메모)
- **budgets** — 월별 예산 (전체/카테고리별)
- **recurring_expenses** — 고정지출 (이름, 금액, 결제일)

앱 실행 시 `CREATE TABLE IF NOT EXISTS`로 테이블이 자동 생성되며, 기본 카테고리 17개가 시드됩니다.

### 앱 업데이트 시 데이터 보존

코드를 수정하고 다시 빌드해도 DB 파일은 별도 경로에 저장되므로 기존 데이터가 유지됩니다.

## API 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| GET | `/api/categories` | 카테고리 목록 |
| POST | `/api/categories` | 카테고리 추가 |
| GET | `/api/transactions?year_month=YYYY-MM` | 거래 목록 |
| POST | `/api/transactions` | 거래 추가 |
| PUT | `/api/transactions/:id` | 거래 수정 |
| DELETE | `/api/transactions/:id` | 거래 삭제 |
| GET | `/api/budgets?year_month=YYYY-MM` | 예산 조회 |
| POST | `/api/budgets` | 예산 생성/수정 |
| DELETE | `/api/budgets/:id` | 예산 삭제 |
| GET | `/api/statistics/monthly-summary` | 월별 요약 |
| GET | `/api/statistics/category-breakdown` | 카테고리별 비중 |
| GET | `/api/statistics/daily-trend` | 일별 추이 |
| GET | `/api/statistics/monthly-trend` | 월별 추이 |
| GET | `/api/recurring` | 고정지출 목록 |
| POST | `/api/recurring` | 고정지출 추가 |
| PUT | `/api/recurring/:id` | 고정지출 수정 |
| DELETE | `/api/recurring/:id` | 고정지출 삭제 |
| POST | `/api/recurring/apply` | 고정지출 일괄 적용 |
| GET | `/api/recurring/upcoming` | 결제 예정 조회 |
