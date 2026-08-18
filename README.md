# 숨코리아 CMF Library · PoC

> **제작자 / Author — LEE SEUNG JU**
>
> 숨코리아 재직 중 개발한 사내 CMF(Color·Material·Finish) 자료 관리 도구의 공개 발췌본입니다.
> 원본은 사내 전용 어드민 도구로, 실 로그인 자격증명·Firebase 프로젝트 설정·보안 규칙·
> Android 서명 키 등 운영 자산은 이 저장소에 포함하지 않습니다. 아래는 UI/UX 구조와
> 프레젠테이션 레이어의 핵심 알고리즘만 발췌한 것입니다.

내부 관리자용 CMF(Color · Material · Finish) 패브릭 자료 관리 도구. React + Vite + Firebase
(Firestore · Cloud Storage · Hosting) 기반의 PWA 단일 페이지 앱입니다.

---

## 1. 동작 구조 흐름 (IA)

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        브라우저 (PWA · React SPA)                          │
│                                                                            │
│  /login ──[사내 공유 계정]──► 인증 플래그 저장                              │
│      │                                                                     │
│      └──► 라우트 가드 ──► Layout (사이드바 + 본문 Outlet)                   │
│                              │                                             │
│   ┌──────────────────────────┼──────────────────────────────────────┐      │
│   ▼                          ▼                                      ▼      │
│ /dashboard           /search · /filter                 /compare → /compare/view
│  └ KPI/Top5/그래프    └ 무게·comp·color + 전체검색       └ color → 2~5개 선택  │
│                              │                                      │      │
│                              ▼                                      ▼      │
│                          /detail/:id ◄────────── /add (저장 후 detail 이동)│
│                              │                                             │
│                              ▼                                             │
│                          편집 · 의상사진 업로드 · 삭제(휴지통)             │
│                                                                            │
│   /logs       활동 로그(필터: CREATE/UPDATE/DELETE/RESTORE)                │
│   /export     CSV · JSON 내보내기 (최대 1만 건)                            │
│   /trash      복구 / 완전삭제                                              │
└────────────────────────────────────────────────────────────────────────────┘
            │ Firebase Web SDK
            ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  Firestore                            │  Cloud Storage                    │
│   cmfItems / cmfTrash / cmfLogs /     │   cmf/{itemId}/outfit/{file}      │
│   cmfPopular / cmfMeta                │   (의상사진 · 10MB · image/*)     │
│  → 컬렉션 단위 보안 규칙로 읽기/쓰기 제한                                    │
└────────────────────────────────────────────────────────────────────────────┘
```

핵심 데이터 흐름

1. **읽기**: 페이지 진입 → Firestore 쿼리(필요 시 메타 캐시) → 세션 캐시(`sessionStorage`) → UI 렌더.
2. **쓰기**: 폼 입력 → 생성/수정 → Firestore 갱신 + 활동 로그 적재 → 재조회.
3. **삭제**: soft-delete → 원본을 휴지통 컬렉션으로 이동 → 휴지통에서 복구 또는 완전삭제.
4. **사진**: 클라이언트에서 Cloud Storage에 업로드(10 MB · image/* 검증) → 메타 배열을 문서에 머지.
5. **내보내기**: 전체 조회 → CSV(BOM · CRLF · RFC4180 이스케이프) 직렬화 → 브라우저 다운로드.

---

## 2. 기능 간략 설명 (5줄)

1. CMF 자료(무게·comp·width·mount·cost·color 등)를 검색·필터·비교·편집·삭제할 수 있는 단일 관리자 페이지.
2. 대시보드는 총 DB 수, 마지막 업데이트, 인기 Top5, 최근 추가 5건, 14일 수정/등록 추이를 그래프로 제공.
3. 색상 비교(2~5개 동시 비교), 사이드바 다중 필터, 전체텍스트 검색, 의상사진 다중 업로드를 지원.
4. 삭제는 휴지통으로 격리되어 복구·완전삭제가 가능하고, 모든 변경은 활동 로그에 자동 적재.
5. PWA(설치 가능 · 서비스워커 캐시), Firestore/Storage 보안 규칙, GitHub Actions CI/배포 워크플로까지 운영형 V1.0 구성을 갖춤.

---

## 3. 핵심 알고리즘 (발췌)

### 14일 추이 라인 차트 (`src/components/LineChart.tsx`)
- 외부 차트 라이브러리 없이 순수 SVG로 그린 라인+영역 차트. `useId()`로 그라디언트 ID를 컴포넌트 인스턴스별로 고유화해 같은 페이지에 여러 개 그려도 충돌하지 않게 함.
- 값이 모두 0이거나 데이터가 없으면 축만 그리고 "데이터 없음"으로 명시적 표시(빈 그래프를 실제 데이터처럼 오인하지 않도록).
- `scaleX`/`scaleY`로 좌표를 뷰박스에 매핑하고, 첫/끝 포인트에만 라벨을 그려 과밀을 방지.

### CSV 내보내기 — RFC4180 직렬화 (`src/lib/csvExport.ts`)
- 자주 쓰이는 컬럼을 고정 순서로 우선 배치, 누락 필드는 빈 문자열로 채움.
- 값에 쉼표·개행·따옴표가 섞이면 자동으로 큰따옴표 escape(RFC4180) 처리.
- Excel/한글 환경 호환을 위해 UTF-8 BOM을 선두에 삽입하고, 줄바꿈은 CRLF로 통일.

### 세션 캐시 (`src/lib/pageCache.ts`)
- 뒤로가기 시 리스트 스크롤/필터 상태를 유지하기 위한 `sessionStorage` 기반 캐시. 쿼터 초과 등 저장 실패는 조용히 무시해 캐시 실패가 기능 자체를 막지 않도록 설계.

---

## 4. 포함된 것 / 뺀 것

**포함**: `LineChart.tsx`(순수 SVG 차트), `pageCache.ts`(세션 캐시), `types.ts`(도메인 타입), `csvExport.ts`(CSV 직렬화 알고리즘 발췌).

**뺀 것**: 로그인/인증 로직, Firestore/Storage 실 연동 코드(쿼리·컬렉션 구조), 보안 규칙 파일, Firebase 프로젝트 설정(`.firebaserc`, 환경변수 실값), Android TWA 래퍼 및 서명 키, 전체 페이지 컴포넌트, CI/배포 워크플로. 사내 전용 어드민 도구라 실 운영 인증·데이터 접근 경로는 공개하지 않습니다.

---

## 5. 스택

React 18 · TypeScript · Vite · Tailwind CSS · Firebase(Firestore · Cloud Storage · Hosting) · PWA(Service Worker)

원본 경력: 숨코리아 재직 중 (사내 도구) · 프로젝트 목록: https://my-page-lee.vercel.app/
