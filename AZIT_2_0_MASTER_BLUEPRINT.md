# 🏛️ 바른컨설팅 아지트(`wealthywei`) 전체 정밀 검수 & 「아지트 2.0」 전면 재설계 마스터 청사진

> **작성일:** 2026-12-23  
> **실측 기준:** `wealthywei` (`barun-app`, Next.js 16.2.2 · React 19.2.4 · NextAuth 4.24.13 · Supabase · Vercel · 커밋 `60e4c1b`)  
> **전수 검수 모수:** 전체 `page.tsx` **44개 라우트** · 유효 `api/**/route.ts` **62개 엔드포인트**(+ 깨진 잔해 라우트 1개) · `src/proxy.ts` · `DashboardLayout` / `DashboardSidebar` · `barun-desk` · `tsc --noEmit` 타입체크 · 국내외 의료경영 전문기업 12선 · 국내외 환자 불만 실증 데이터 · 한국 의료법/PIPA/심평원 기준  
> **진행 상태:** 전수 검수 및 마스터 청사진 수립 완료 (**코드 수정 미착수 · 다른 PC에서 검토 후 착수 대기**)

---

## 0. 핵심 요약 (Executive Summary)

현재 아지트는 **한국 한의원 경영 현장에서 즉각적인 경쟁 우위를 낼 수 있는 5대 '원석(Crown Jewels)'**을 이미 보유하고 있습니다.

1. **재내원 시스템 (`/happycall`)**: 솔라피 HMAC-SHA256 연동, KST 야간 차단, 예약자 자동 제외, 14일 복귀 매출 리포트, `Barun Desk` 5초 폴더 자동감시.
2. **초진 시스템 (`/first-visit`)**: 보험(원장)/비급여(실장) 듀얼트랙 21컬럼 분석, 전국 3,905개 행정동 상권 인구통계(`/api/sgis/demographics`), AI 전략 리포트.
3. **54문항 병원 경영 진단 워크북 (`/survey`, `/survey/admin`)**: 12대 한의원 표준 경비(고정비/변동비), 인건비·인센티브, 원내 18종 안전교육, 2년 매출 차트, 마스터 AI 다듬기 스튜디오.
4. **시각 임상 진단 2종 (`/prescription/diagnosis`, `/lifting/contour-diagnosis`)**: 한열허실 AI 문진 OCR + 시술 전후 정밀 윤곽비교 스튜디오.
5. **원장 성향·9인 전문가 토론 엔진 (`/career-finder`)**: 메뉴명은 "직업 찾기"로 오해받지만 내부에 `clinicAdvisor.js`(원장 성향별 한의원 맞춤 운영법)와 `livingBrain.js` 보유.

> [!CAUTION]
> **즉시 지혈이 필요한 치명적 결함 확인**  
> 전수 코드 검수 결과, **① 타 클리닉 환자 실명·전화번호 탈취(Cross-Tenant IDOR)**, **② 비로그인 AI Vision/LLM 무제한 과금**, **③ 브라우저 직접 `clinic_metrics` 조회/쓰기**, **④ 민감 경영자료 Public 버킷 노출 + 경로 탈출**, **⑤ 직원의 전체 환자 DB 영구 삭제 권한**, **⑥ 환자 실명·진단명 해외 LLM 평문 전송**, **⑦ 홈 AI 비서 항시 매출 0원 버그**, **⑧ 위험한 환불/설사 임상 스크립트 & 심평원 일괄복붙 차팅 삭감 리스크** 등 치명적 결함이 다수 발견되었습니다.

아지트를 **"한의사 원장님이 매일 출근하자마자 켜두는 최고의 경영 공간"**으로 새로 만든다면, 단순 UI 개선이 아니라 아래 4단계 전환이 필요합니다.
- **Step 1 (지혈)**: P0 보안·버그·의료법 리스크 1주 내 완전 차단
- **Step 2 (통합)**: 파편화된 6개 저장소와 14개 혼재 메뉴 → **단일 클리닉 데이터 그래프 + 7대 코어 허브** 재편
- **Step 3 (벤치마킹 결합)**: 애프터닥(Afterdoc)·우주CRM·Dental Intelligence·Jane App·Heidi Health급 **분석 → 1클릭 실행 폐루프 OS** 구축
- **Step 4 (환자 중심 전환)**: 국내외 환자 10대 불편(70% 호전 이탈·한약 부작용/환불·대기 소통·비급여 불투명)을 **재방문율·재처방률·네이버 평판으로 전환하는 「K-Medicine Clinic OS · 아지트 2.0」** 완성

---

## 1. 아지트 전체 메뉴 · 라우트 · 보안 전수 검수

### 1-1. 사이드바 14대 메뉴 전수 실측표 ([DashboardSidebar.tsx](src/components/DashboardSidebar.tsx))

| # | 메뉴명 (라우트) | 현재 실체 | 확인된 핵심 결함 (코드 실증) | 아지트 2.0 처분 |
| :-: | :--- | :--- | :--- | :---: |
| 0 | **HOME** (`/`) | 로그인 · 프로필 · EMR 선택 · AI 비서 · 개인카드 배너 · `DailyMissionCard` | ① **AI 비서 항시 0원 버그**: [page.tsx](src/app/page.tsx#L148)는 단일 월 `currentData`를 보내는데, [api/ai/chat/route.ts](src/app/api/ai/chat/route.ts#L48-L50)는 `Object.keys(data).sort()`의 마지막 키 `"version"`(`"v3"`)을 최신 월로 읽어 **항상 매출 0원·환자 0명**으로 분석.<br>② `react-markdown` 설치돼 있으나 [page.tsx](src/app/page.tsx#L683)는 평문 출력 + 대화 1턴 소멸.<br>③ 실시간 경영 KPI 0개 / 푸터 약관·개인정보처리방침·고객센터([L759-761](src/app/page.tsx#L759-L761)) 빈 `<span>`. | 🔴 전면 재설계 → **경영 커맨드센터** |
| 1 | **개인카드 통합분류** (`/cards`, `/cards/mobile`) | 개인 신용카드 가계부 (엑셀/SMS/CODEF/Puppeteer) | ① 한의원 경영 플랫폼 최상단 1번 메뉴가 개인 소비 가계부.<br>② `DashboardLayout` 미적용(비로그인 접근), `/api/cards/sync`(CORS `*`)·`codef/sync`·`browser/scrape` 무인증.<br>③ [cardStorage.ts](src/lib/cardStorage.ts#L6-L45) 단일 로컬 JSON `fs.writeFileSync`(멀티테넌트 격리 0%, Vercel `EROFS` 크래시) — *"외부 서버 미전송"* 안내([cards/page.tsx:147](src/app/cards/page.tsx#L147))와 서버 동기화([CardExpenseContext.tsx:115](src/context/CardExpenseContext.tsx#L115)) 정면 모순. | 🔴 폐기 또는 **'한의원 법인경비·세무 원장'**으로 재탄생 (Supabase 격리) |
| 2 | **직업 찾기** (`/career-finder`) | 2,499줄 성향 진단 + 9인 전문가 토론 + `clinicAdvisor.js` + `livingBrain.js` | ① `serverAuthStore.ts` Supabase Private Bucket 격리는 모범적.<br>② 경영 플랫폼 2번 메뉴가 "직업 찾기"(전직 오해) + `hasNew` 영구 고정. 핵심 자산인 **원장 리더십·한의원 맞춤 운영법(`clinicAdvisor`)**이 숨어 있음. | 🟡 **'원장 리더십·경영성향 진단'**으로 리브랜딩 후 7번 허브 이동 |
| 3 | **요청사항** (`/requests`) | 요청 게시판 | `/api/requests` GET/POST/PUT/DELETE 전면 무인증 + `fs.writeFileSync` Vercel 장애 + 최상단 배치로 경영 집중도 분산. | 🔴 DB 전환·인증 적용 후 하단 Support 이동 |
| 4 | **초진 시스템** (`/first-visit`) | 21컬럼 시트 + 보험/비급여 듀얼트랙 + SGIS 3,905동 + AI 리포트 | ① **핵심 원석 #1**(`firstVisitServerAuth.ts` 격리 우수).<br>② [first-visit/parse/route.ts](src/app/api/first-visit/parse/route.ts#L21-L29): 주석은 성명 마스킹이라 적었으나 실제로는 주민번호·전화번호만 치환, **환자 성명·차트번호·주소증 평문 해외 전송**.<br>③ `Barun Desk` 미연동 + `/happycall`·`/emr`와 데이터 완전 단절.<br>④ 직원 사이드바에 2중 노출([L351](src/components/DashboardSidebar.tsx#L351), [L503](src/components/DashboardSidebar.tsx#L503)). | 🟢 핵심 유지 → **Patient OS 통합 · Barun Desk 연동** |
| 5 | **재내원 시스템** (`/happycall`) | 4·7·8일+ 휴진일 반영 + 솔라피 발송 + 예약자 제외 + `Barun Desk` + 14일 복귀 리포트 | ① **핵심 원석 #2**(AES-256-GCM·야간차단·Dry-Run 우수).<br>② **7중 결함**: IDOR([contact:49-57](src/app/api/happycall/contact/route.ts#L49-L57)), 직원 전체 DB 삭제([upload:149-172](src/app/api/happycall/upload/route.ts#L149-L172)), `staffPhone=undefined`([authOptions:250-259](src/lib/authOptions.ts#L250-L259)), `log`/`reset` `parent_email` 미매핑, UTC/KST 타임존 1일 오차([targets:100-140](src/app/api/happycall/targets/route.ts#L100-L140)), 무인증 `refine` 과금 + 전 테이블 `while(true)` 풀스캔 + 최초 발송일만 판정([sms/config:34-45](src/app/api/happycall/sms/config/route.ts#L34-L45)) + `"[바른한의원]"` 하드코딩.<br>③ 알림톡(14원)·양방향 인박스·한약/추나/자보 주기 부재. | 🟢 핵심 유지 → **P0 지혈 + 애프터닥·우주CRM급 고도화** |
| 6-1 | **바른컨설팅 > AI 차팅 / 실비** | `soon: true` 잠금 스텁 ([L225, 245](src/components/DashboardSidebar.tsx#L225-L245)) | 장기 방치된 클릭 불가 메뉴. | 🔴 **한의 Ambient AI 차팅 & 실손/비급여 안내** 실구현 |
| 6-2 | **바른컨설팅 > 원장 5종** (`/director/*`) | 상담법 9슬라이드, 질환별 차팅 17종, 수양명경락, 진료법 8영상, 이학적검사 5영상 | ① 페이지 레벨 권한 검증 부재.<br>② [director/charting/page.tsx](src/app/director/charting/page.tsx#L103-L114): 오타(`시술아`, `구마강활탕`), **약침 `0.04cc` vs `0.4cc` 10배 혼용**, `부종·두통·소화불량` 복붙, **자보 9개 추나기법 동일 복붙(심평원 최우선 삭감 대상)**, 깨진 클래스 `bg-white/5/80` + 저대비 `text-blue-700`.<br>③ `meridian-test`: 다크배경 위 저대비 텍스트(`text-purple-900` 등) + 강제 `autoplay=1`.<br>④ [consultation-system](src/app/director/consultation-system/page.tsx#L60-L64): 8단계 `"겁주기"` 명칭 리스크(의도는 예후 고지이나 유출·오남용 위험). | 🟡 전면 정제 → **커스텀 임상 차팅 & SDM 상담 스튜디오** |
| 6-3 | **바른컨설팅 > 직원 4종** (`/employee/*`, `/training-board`, 외부 Gemini) | 접수실/치료실 영상(이탈감지·퀴즈), PPT 3종, 실장 시뮬레이션 | ① **URL 복붙 버그 #1**: [DashboardSidebar.tsx:241](src/components/DashboardSidebar.tsx#L241)(실장 시뮬레이션) = [L265](src/components/DashboardSidebar.tsx#L265)(블로그 생성) 동일 URL.<br>② **URL 복붙 버그 #2**: [training-board/page.tsx:17,26](src/app/training-board/page.tsx#L17-L26) 접수실·치료실 PPT 동일 Google Drive URL.<br>③ **권한 모순**: [DashboardLayout.tsx:33](src/components/DashboardLayout.tsx#L33) 직원 허용 경로에 `/training-board` 누락(직원 접근 차단).<br>④ `alert()` 팝업 UX 저해 + 원장 자체 SOP 업로드 불가. | 🔴 버그 수정 → **신입 30일 온보딩 LMS 재구축** |
| 6-4 | **바른컨설팅 > 眞장부맥법** (`/jinmaek`) | 네이버 MyBox 프록시 스트리밍 | `/api/mybox-video` 무인증 + SSRF(유료 강의 외부 유출). 진도·북마크·요약 부재. | 🔴 인증·화이트리스트 차단 → 아카데미 통합 |
| 6-5 | **바른컨설팅 > 한약 시스템** (`/herbal/*`) | 복용법(외부), 상담영상, 문자안내, 환불매뉴얼 | ① **환자 실명 4명+질환명**([herbal/consulting/page.tsx:51-65](src/app/herbal/consulting/page.tsx#L51-L65)) 클라이언트 코드 평문 노출 + `/api/mybox-video` 원본 파일명 유출 + 비HTTPS 링크.<br>② [herbal/refund-manual/page.tsx:11-44](src/app/herbal/refund-manual/page.tsx#L11-L44): *"무조건 환불을 막아라"*, *"3제에 약재 더 신경"*, *"어떤 사유로도 환불 불가"*(소비자분쟁해결기준 위반 오안내), **"설사는 노폐물 배출이니 계속 복용"(치명적 임상 안전 위험)**.<br>③ [herbal/sms-guide:12-20](src/app/herbal/sms-guide/page.tsx#L12-L20): `"바른한의원 입니다"` 상호 하드코딩 + 발송 엔진 미연동. | 🔴 긴급 컴플라이언스 전면 개편 → **한약 안심 케어 OS** |
| 6-6 | **바른컨설팅 > 마케팅 & 최상위 바른마케팅** + `/admin/scheduler` | 외부 Gemini 팝업 2개(중복) + 마스터 자동 블로그 생성기 | ① `바른컨설팅 > 마케팅`과 최상위 `바른마케팅` 완전 중복 + 최상위 `바른마케팅`([L700](src/components/DashboardSidebar.tsx#L700))은 직원·미승인자 무제한 노출.<br>② [admin/scheduler/page.tsx](src/app/admin/scheduler/page.tsx#L42-L85): `useState`만 사용(새로고침 증발, Cron 없음) + `/api/generate-blog` 응답 JSON을 **버려서 생성 결과 열람·저장 불가**.<br>③ [api/generate-blog](src/app/api/generate-blog/route.ts#L17-L101): `isMaster` 미검증, `'바른한의원 대전본점'` 하드코딩, GPT-4o+DALL-E 3×6장 고비용 과금. | 🔴 전면 대체 → **그로스 마케팅 & 평판 방패 OS** |
| 7 | **AI 경영 분석** (`/emr/*`) | 4대 EMR 매출 대시보드 + MoM/YoY 비교 | ① **5,186줄 중복 코드**(4개 EMR + 고아 4개) 및 EMR별 기능 편차(한의사랑 자보·기간비교 누락).<br>② **매출만 있고 비용·순이익(P&L)·인건비율·원가율 0%**.<br>③ [DataContext.tsx](src/context/DataContext.tsx#L179-L183) 브라우저 직접 `anon` Supabase 읽기/쓰기 보안 결함. | 🟡 **단일 통합 BI + P&L 손익 엔진** 통합 |
| 8 | **바른개원법 (진단설문)** (`/survey`) | 6챕터 54문항 초정밀 경영 진단 워크북(3,546줄) | ① **핵심 원석 #3**(12대 표준 경비, 18종 안전교육, 2년 차트).<br>② "개원법" 명칭으로 기개원 원장 이탈 + 입력 데이터가 라이브 대시보드와 단절 + 업로드 파일이 Public 버킷(`survey-materials`)에 노출. | 🟢 **살아있는 병원 경영 프로필 & P&L 기준원장** 승격 |
| 9 | **바른진료법** (`/treatment`) | Wecandeo 45분 영상 1편 + 자료 다운로드 | 페이지 권한 검증 누락, `"1.2k Views"` 가짜 수치, 미구현 수료증, 비HTTPS `http://naver.me`, 깨진 CSS 클래스. | 🟡 **원내 아카데미 허브** 통합 |
| 10 | **바른처방법** (`/prescription/diagnosis`) | 한열허실 4축 체크 + AI OCR 문진 + 4대 변증 프리셋 | ① **핵심 원석 #4**(페이지 권한 검증 양호).<br>② 백엔드 [prescription/analyze-survey](src/app/api/prescription/analyze-survey/route.ts#L15-L16)가 **비로그인 전면 개방**.<br>③ 진단 결과가 새로고침 시 소멸(환자별 누적·경과 비교·공유 불가). | 🟢 **모바일 사전문진 + 환자 PROs 누적 저장** 고도화 |
| 11 | **바른 리프팅** (`/lifting`, `/lifting/system`, `/lifting/contour-diagnosis`) | 상담영상 + 슬라이드 + SOP + 윤곽비교(`public/lifting-compare.html`) | ① **핵심 원석 #5**.<br>② 사이드바 기본 펼침 고정(면적 과점유) + 잠금 스텁 2개의 실제 콘텐츠가 `/lifting`에 이미 존재.<br>③ `public/lifting-compare.html` 직행 시 로그인 우회 + 환자 케이스 저장 불가. | 🟢 인증 보호 + **환자별 비주얼 상담 케이스 저장** |
| 12 | **공지사항** (`/notice`, `/notice/write`) | 공지 목록 + 마스터 작성 | ① **치명적 UI 버그**: [notice/page.tsx:86-114](src/app/notice/page.tsx#L86-L114) `onClick` 및 본문 상세 보기 자체가 없어 **공지 내용을 읽을 수 없음**.<br>② `/api/notices` `fs.writeFileSync` Vercel 장애. | 🔴 긴급 수정 + Supabase DB 전환 |
| 13 | **직원 계정 관리** (`/settings/staff`) | 초대코드 발급 + 직원 목록 + 시청 진도 | ① [api/staff](src/app/api/staff/route.ts#L77-L92)·[authOptions](src/lib/authOptions.ts#L86)·[master/staff](src/app/api/master/staff/route.ts#L28-L31) **비밀번호 평문 저장·비교·응답 노출**.<br>② 30일 JWT 동안 `is_blocked`/삭제 재검증 부재 → **퇴사 직원이 30일간 환자 DB 계속 접속**.<br>③ `/api/staff/invite` 승인 미검증 → 셀프 초대코드로 잠금 우회 + 역할별 RBAC 부재. | 🔴 bcrypt + 실시간 차단 + **역할별 RBAC** 개편 |
| 14 | **마스터 통합 관리** (`/master`, `/master/[email]`, `/survey/admin`) | 회원 승인·카테고리·트래픽·워크북·AI 다듬기 | ① [master/page.tsx:52-64](src/app/master/page.tsx#L52-L64) `calcFill()`이 구 v1 설문 키를 참조해 작성률 오계산.<br>② `api/master/notifications` 무인증 + `fs.writeFileSync` + 외부 웹훅 발송.<br>③ `master/layout.tsx` 라이트 배경과 다크 컴포넌트 충돌. | 🟡 스키마 통일 · 보안 보강 |

### 1-2. 숨겨진 고아(Orphan) 라우트 · 코드/UX 기술부채
- **사이드바에서 끊긴 고아/중복 라우트 8개**: `/details`(704줄), `/hanchart`(424줄), `/ai-intelligence`(542줄 — 훌륭한 5축 레이더·AI 브리핑이 링크 단절로 사장됨), `/ai-intelligence/hanchart`(417줄), `/hanyak-video`(294줄), `/admin/survey`(구 v1, 701줄), `/wealthywei`(밝은 배경 위 흰 글씨 비가독), `/employee/happycall`.
- **숨겨진 컴파일 오류 8건**: [next.config.ts:5](next.config.ts#L5)의 `ignoreBuildErrors: true`로 은폐된 실제 `tsc --noEmit` 오류 8건 + 깨진 잔해 라우트(`src/app/api/auth/[...nextauth\]route.ts`) 및 루트 구파일 9개.
- **전역 UX 족쇄**: [DashboardLayout.tsx:69-139](src/components/DashboardLayout.tsx#L69-L139)가 전 페이지에서 **`Ctrl+C`, `Ctrl+P`, `Ctrl+S`, `F12`, 우클릭, 텍스트 선택(`select-none`)을 차단**(해피콜 차트 메모 복사·경영 보고서 활용과 정면 충돌), 고정 `ml-72` 사이드바로 **모바일/태블릿 반응형 0%**, 1시간 무조작 자동 로그아웃으로 데스크 작업 중 세션 강제 끊김, 비로그인 방문자에게 `"승인 대기 중"` 노출.
- **인프라·의존성 한계**: 5개 API의 `fs.writeFileSync`(Vercel Read-Only 크래시), 서버리스 `new Map()` Rate Limit 무력화, AI 모델 라우팅 불일치(`3.8-flash`/`4-argon` vs 구형 `2.5-flash`), 취약 패키지 `xlsx@0.18.5`(CVE-2023-30533, CVE-2024-22363).

### 1-3. 치명적 API 보안·권한 감사 요약 (16대 위험군)

| 엔드포인트 / 모듈 | 심각도 | 실측 취약점 및 영향 |
| :--- | :---: | :--- |
| [happycall/contact/route.ts](src/app/api/happycall/contact/route.ts#L49-L57) | 🚨 P0 | **Cross-Tenant IDOR**: `user_email` 필터 누락 → 로그인한 아무 타인이 타 한의원 환자 실명·번호 탈취 (PIPA 중대 유출) |
| [prescription/analyze-survey/route.ts](src/app/api/prescription/analyze-survey/route.ts#L15-L16) | 🚨 P0 | **비로그인 무제한 Gemini Vision 과금**: `getServerSession` 결과를 버리고 전면 허용 |
| [supabase.ts](src/lib/supabase.ts#L3-L4) + [DataContext.tsx](src/context/DataContext.tsx#L179-L183) | 🚨 P0 | **클라이언트 Anon Key 하드코딩 + `clinic_metrics` 직접 읽기/쓰기**: NextAuth JWT라 `auth.uid()`는 항상 `NULL` → RLS 개방 시 전 회원 매출 노출·변조 |
| [api/upload/route.ts](src/app/api/upload/route.ts#L20-L44) | 🚨 P0 | **Public 버킷(`survey-materials`) + Path Traversal**: 2년 EMR 매출·인건비·계약서 공개 URL 노출 및 `../` 타 폴더 덮어쓰기 |
| [first-visit/parse/route.ts](src/app/api/first-visit/parse/route.ts#L21-L29) | 🚨 P0 | **환자 실명·주소증 해외 LLM 평문 전송**: 주민번호·전화번호만 마스킹(PIPA 제23조·제28조의8 국외이전 리스크) |
| `api/cards/sync`, `codef/sync`, `browser/scrape` | 🚨 P0 | **전면 무인증 + CORS `*`**: 결제내역 열람·주입·`clearAll=true` 삭제, CODEF 설정 덮어쓰기, Puppeteer 실행, `fs.writeFileSync` |
| [api/mybox-video/route.ts](src/app/api/mybox-video/route.ts) | 🚨 P0 | **무인증 + SSRF**: 임의 URL 프록시 + 유료 강의·환자 실명 파일명 외부 유출 |
| [happycall/upload/route.ts](src/app/api/happycall/upload/route.ts#L149-L172) | 🚨 P0 | **직원 전체 DB 삭제**: `DELETE` 시 `role === 'staff'` 미차단 → 퇴사/실수 직원이 한의원 전체 환자·내원·콜로그 영구 삭제 |
| [staff/invite/route.ts](src/app/api/staff/invite/route.ts#L46-L78) + [authOptions.ts](src/lib/authOptions.ts#L36) | 🚨 P0 | **승인·잠금 우회**: 미승인 계정이 셀프 초대코드→직원 가입 시 무조건 `approved` + `allowDangerousEmailAccountLinking: true` |
| [generate-blog/route.ts](src/app/api/generate-blog/route.ts#L17-L20) | 🔴 P1 | `isMaster` 미검증 → 아무 회원이나 GPT-4o + DALL-E 3 × 6장 과금 호출 |
| `master/notifications`, `requests`, `cron/backup-logs`, `happycall/refine`, `analytics`, `youtube`, `sgis/demographics`, `setup-profile-db` | 🔴 P1 | 무인증 웹훅 발송·게시글 삭제·Cron Fail-Open·Gemini/YouTube/Nominatim 과금 남용·디버그 라우트 방치 |

---

## 2. 경영 권위자 & 한국 한의원 실무 7대 프레임워크 진단

1. **피터 드러커 (성과 측정 & 경영의 본질)**: *"측정할 수 없으면 관리할 수 없다."* 현재 아지트는 매출만 있고 **손익계산서(P&L)·고정비/변동비·BEP(손익분기점)·인건비율·원외탕전 원가율·건보/자보 청구 입금 시차(현금흐름)**가 **0%**입니다. `/survey`의 12대 경비가 `/emr` 매출과 단절돼 원장님이 "이번 달 순이익과 위험 비용"을 판단할 수 없습니다.
2. **마이클 포터 (가치기반 의료 · `Value = Patient Outcome / Cost`)**: 현재 기능의 ~85%가 매출·티켓팅·환불 방어에 집중돼 있고, 환자가 체감하는 **치료 성과(PROs: 통증 VAS, 수면/소화, 한열허실 변화, 윤곽비교)**를 누적·공유하는 기능이 0%입니다.
3. **도나베디안 & 린 헬스케어 (Virginia Mason)**: 한의원 흐름(`예약→접수/문진→진료/차팅→치료실→수납→사후관리→재내원`)이 아지트에서는 5개 섬으로 쪼개져 이중 입력 낭비(Muda)가 크며, 현장 최대 병목인 **대기시간·베드 회전·원장실-치료실-데스크 핸드오프**가 전무합니다.
4. **필립 코틀러 & 현대 환자경험(PX) · 공유 의사결정(SDM)**: *"무조건 환불 막아라"*, *"설사는 노폐물 배출"*, *"3제에 약재 더 신경"*, *"겁주기"*는 네이버 플레이스·소비자원 시대에 단 1건의 녹취·악성 리뷰로 지역 평판을 붕괴시킬 위험이 큽니다. **사전 비용·예후 투명화 + 3일차 선제 안전케어 + 근거기반 설명**으로 전환해야 CAC를 낮추고 지인 소개를 극대화합니다.
5. **카플란 & 노튼 (Balanced Scorecard — 4대 균형성과표 실측 채점)**:

| BSC 관점 | 현재 점수 | 보유 강점 | 결정적 공백 (Gap) |
| :--- | :---: | :--- | :--- |
| **1. 재무 (Financial)** | **38 / 100** | 4대 EMR 매출 파싱, 초진 비급여 시뮬레이션, 해피콜 복귀 매출 | **P&L·12대 경비·인건비율·탕전원가율·BEP·심평원 삭감률·다원장 정산** 전무 |
| **2. 환자/고객 (PX)** | **45 / 100** | 휴진일 반영 해피콜, 한열허실·윤곽비교 시각화 | **카카오 알림톡(14원)·치료 로드맵 카드·모바일 사전문진·양방향 인박스·3일차 안전체크·평판 방패** 부재 |
| **3. 내부 프로세스** | **42 / 100** | `Barun Desk` 5초 자동감시, 초진 21컬럼 체계 | 모듈 간 데이터 단절, `AI 차팅` 미구현, 대기/베드 관리 부재, `Ctrl+C` 차단·모바일 0% |
| **4. 학습·조직 (People)** | **52 / 100** | 직원 영상+퀴즈+진도, 54문항 워크북, 9인 AI 성향분석 | 역할별 RBAC·즉시 퇴사차단·신입 30일 온보딩·인센티브 시뮬레이터·**동종 한의원 익명 벤치마크** 부재 |

6. **한국 한의원 특화 제도·심사청구 프레임워크**:
   - **첩약 건강보험 2단계 시범사업**: 6대 질환(안면신경마비·뇌혈관질환후유증·월경통·요추 추간판탈출증·알레르기 비염·기능성 소화불량), 연 2질환×각 최대 20일분, **한의원 본인부담 30%(10일 약 4~8만 원대)** — 환자의 비용 장벽을 허무는 최고 성장 레버.
   - **추나요법(연 20회 / 자보 사고당 20회 · 한의사 1인 월평균 일 18명 제한) & 심평원 삭감 방어**: 일괄 복붙 차팅 탈피, 상병별 개별화 차팅·한도 자동 경보 필수.
   - **비급여 사전설명·고지 의무** & **대한한의사협회 의료광고 사전심의 대응**(블로그/SNS 자동 금지표현 검열기).
   - **다원장(페이닥터·부원장) 성과 정산** & **원외탕전 원가·조제·배송 트래킹**.
7. **의료 AI·데이터 컴플라이언스(PIPA·의료법)**:
   - 해외 LLM 전송 전 **자동 PII 비식별화 게이트웨이** + 국내 리전/Zero-Data-Retention 모델 채택.
   - 진료실 AI 차팅은 원내 사전 고지 + 실시간 STT 후 **원본 음성 즉시 파기**(장기 보관·학습 시 별도 선택 동의).
   - EMR 위·변조 방지(의료법 제22·23조) + OKChart 로컬 `MSSQL$OKCHART`(포트 55555) 계정 잠금 실측 반영 → **`Barun Desk` 멀티파일 감시 + 도킹 HUD + 공식 제휴 트랙** 채택.

---

## 3. 국내·해외 의료경영 전문기업 12선 벤치마킹

### 3-1. 국내 의료경영·CRM·한의 생태계 6선
| 기업 / 플랫폼 | 포지션 | 핵심 강점 | 아지트 2.0 흡수 포인트 |
| :--- | :--- | :--- | :--- |
| **애프터닥 (Afterdoc · 메디팔)** | EMR 위 Add-on AI CRM *(1,000+ 병원, 600만+ 환자)* | **24시간 AI 프론트데스크**(카톡·네이버·인스타·전화 1차 자동응대+다국어) + **회복 주기별 애프터케어 알림톡**(재방문율 평균 **+30%+**) + 원내 협업 워크스페이스 | `Barun Desk` Add-on 위에 **옴니채널 인박스 + 24시간 AI 응대 + 질환/한약/리프팅 회복일별 애프터케어 + 팀 협업** 결합 |
| **모션랩스 리비짓 (Re:Visit)** | 병·의원 재방문·PX CRM | 노쇼 방지·자동 리마인드·유입→상담→이탈 퍼널 분석 | `/first-visit` + `/happycall` 통합 → **단일 환자 퍼널 & 자동 리콜 캠페인** |
| **우주CRM** | 한의원 전용 카톡 CRM | **한의원 특화 보약/첩약 복용 주기·침구 치료 주기 자동 카톡** | **한약 복용 D-day 트래커(처방→3일차 안전체크→D-7 재진맥)** + 추나/자보 회차 트래커 |
| **닥터팔레트 (위버케어)** | 클라우드 EMR + CRM | 예약·변경·취소·노쇼 방지 알림톡 원클릭 + 모던 반응형 UX | 모바일·태블릿 완벽 지원 + **원클릭 재예약 링크** |
| **한의사랑 / 오케이차트 / 원외탕전실** | 한방 EMR & 조제 생태계 | 접수·청구·네이버예약·원외탕전 배송 연계 | `Barun Desk` 멀티파일 자동수집 → 트랙션 확보 후 **공식 EMR·원외탕전 API 제휴** |
| **모두닥 / 똑닥 / 네이버 플레이스** | 국내 환자 탐색·리뷰 관문 | 병원 선택 1순위 **네이버 리뷰·실방문자 평점·예약 편의성** | 진료 후 3초 만족도 펄스 → **합법적 평판 성장 & 불만 조기 회복** |

### 3-2. 해외 의료경영·Practice Intelligence 6선
| 기업 / 플랫폼 | 포지션 | 핵심 강점 | 아지트 2.0 흡수 포인트 |
| :--- | :--- | :--- | :--- |
| **Dental Intelligence** *(정기내원+고가 비급여 = 한의원의 글로벌 쌍둥이)* | Operating Intelligence + Morning Huddle | **아침 허들(Morning Huddle)** 자동 브리핑 + **Actionable KPI**(숫자 클릭→즉시 1클릭 리콜 실행) + 목표 갭·직원 스코어카드 | 매일 08:50 **'아침 허들 카드'** + 모든 KPI 숫자 클릭 시 즉시 실행되는 **분석→실행 폐루프** |
| **Jane App** *(북미 침구·카이로 1위)* | Allied Health 올인원 PMS + AI Scribe | 모바일 셀프 예약 + **디지털 사전 문진표** + 내장 AI Scribe | **모바일 QR 사전 문진**(한열허실·주증상·복용약·자보) → 원장실 자동 변증 요약 |
| **Weave** | VoIP 전화 + 커뮤니케이션 허브 | 수신 팝업(환자 이력·미수금) + **부재중 자동 문자(Missed-Call Text-Back)** | 국내 착신/CTI 연계 **부재중 자동 알림톡**(신환 전화 이탈 방어) |
| **NexHealth** | 레거시 EMR Synchronizer + PX | 구형 로컬 EMR 위 동기화 레이어 + 디지털 동의서·리뷰 통합 | `Barun Desk`를 차트 옆 **Always-on-Top 미니 도킹 HUD**로 진화 |
| **Heidi Health** | Ambient AI Scribe *(KLAS 검증)* | 진료실 대화 → **구조화 SOAP 차트·변증·처방 요약·환자 안내문** 자동 생성 | 방치된 `AI 차팅`을 **한의 Ambient AI Scribe + 1분 환자 진료요약 카톡**으로 구현 |
| **Phreesia / Podium / Doctolib** | 디지털 프론트도어 & 평판 관리 | 사전 체크인·전자동의서·진료 직후 리뷰·단일 인박스 | **비급여 사전설명·한약 환불규정 전자동의서** + **진료 직후 만족도 펄스** |

---

## 4. 국내·해외 환자 실제 불편 10대 레퍼런스 매트릭스

> [!IMPORTANT]
> **실증 핵심 데이터 (한국소비자원 · 보건복지부 · Press Ganey · Qualtrics)**
> - **국내 한의원**: 한방 피해구제 **과반(50%+)이 '한약 치료'**, 부작용·증상 악화(간기능·소화기·피부) **30~40%대**, 효과 미비 **20%+** / 환자 핵심 불만 1위는 **비급여 비용 부담·불투명성**, 개선 요구 1위는 **급여화 확대** / 통증 **70% 호전 시 자의 이탈** 빈발.
> - **해외 외래**: 내원 전 운영 마찰 경험 **~48%** / 대기시간 불만 시 추천지수(LTR)가 **37.2%**로 추락하지만, **직원이 지연 사유와 예상 시간을 선제 소통하면 74.3%로 2배(+37.1%p) 반등**.

| # | 국내·해외 환자 실제 불편 | 벤치마크 레퍼런스 | 아지트 2.0 레퍼런스 모듈 설계 | 기대 경영 임팩트 |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **"몇 번 더 와야 낫죠?"** (70% 호전 조기 이탈) | Afterdoc 케어여정 · Dental Intel | **「환자 맞춤 치료 로드맵 카드」**: 10초 선택 → 카톡으로 *"현재 3/8회 · 70% 회복기 · 남은 30% 재발방지 구간"* 시각화 카드 발송 | 재진율 **+15~25%p**, 3회차 이탈 방어 |
| **2** | **한약 부작용·성분 불신·선납 환불 분쟁** | 우주CRM · 공정위 기준 전자동의 | **「한약 안심 케어 & 원외탕전 D-day 트래커」**: 처방목적·주의사항·공정위 환불규정 전자동의 → 탕전/배송 알림 → **복용 3일차 안전체크 알림톡**(설사/소화불량/발진 원클릭 시 원장 즉시 알림 & 용량조절) → 종료 D-7 재진맥 | 환불/분쟁 **-60%**, 재처방률 **+15~20%p** |
| **3** | **비급여 가격 불투명·수납 충격 & 건보 미인지** | Phreesia · 첩약 건보 2단계 | **「투명 비급여 견적·사전설명 전자동의 + 첩약 건보 2단계 체커」**: 6대 건보 첩약(본인부담 30%) 자동 판별 + 총회차·예상비용·실손 1클릭 제시 | 비급여 전환율 **+10~20%p**, 수납 클레임·과태료 차단 |
| **4** | **긴 대기시간 & "얼마나 기다려요?" 답답함** | Press Ganey(+37.1%p) · 똑닥 | **「실시간 대기·베드 회전 보드 & 지연 자동 알림톡」**: 대기 10분 초과 시 환자 카톡 자동 안내(*"앞 2분, 예상 8분 대기"*) | 추천지수(LTR) 대폭 반등, 데스크 컴플레인 격감 |
| **5** | **접수-원장-치료실 반복 설명 & 단절** | Jane App 디지털 사전문진 | **「모바일 QR 사전 문진 + 원내 1줄 핸드오프」**: 대기실 QR 입력 → 원장실 자동 변증 요약 → 데스크/치료실 다음 예약 사유·주의사항 실시간 공유 | 문진 시간 **-3~5분**, 원내 신뢰도 급상승 |
| **6** | **차트만 보는 의사 & 짧은 설명** | Heidi Health AI Scribe | **「한의 Ambient AI Scribe + 1분 진료요약 알림톡」**: 비식별 음성→SOAP/변증/추나 차팅 초안(1초 복사) + 진료 후 환자 카톡 요약·홈케어 자동 발송 | 원장 차팅 피로 **-30%**, "꼼꼼한 원장님" 리뷰 급증 |
| **7** | **전화 미연결 · 야간/휴일 문의 방치** | 애프터닥 AI · Weave 부재중 문자 | **「옴니채널 인박스 + 24시간 AI 프론트데스크 + 부재중 자동 알림톡」**: 카톡·네이버톡톡·문자 통합 + 진료시간·주차·자보·첩약건보 24시간 응대 | 신환 문의 누수 **-40%**, 데스크 전화 업무 경감 |
| **8** | **치료 효과를 눈으로 체감 못함** | 포터 Value-Based PROs | **「환자 치료 성과(PROs) 타임라인」**: 초진 vs 2주 vs 4주 통증 VAS·한열허실·리프팅 윤곽비교 DB 누적 → 카톡 경과 리포트 발송 | 장기 완주율 · 지인 소개율 급상승 |
| **9** | **불만 누적 후 네이버 별점 1점 테러** | Podium · Service Recovery | **「진료 후 3초 만족도 펄스 & 평판 방패」**: 중립 의견 수집 → 만족 환자는 리뷰 안내, 불편 환자는 **원장님 긴급 회복 알림**으로 1시간 내 선제 연락 | 네이버 평점 상승 + 악성 리뷰 사전 봉쇄 |
| **10** | **추나 20회·자보 주기 누락 / 심평원 삭감** | Dental Intel 보험한도 알림 | **「추나(연 20회)·자보 회차 & 심평원 삭감 방패 트래커」**: 잔여 회차·한의사 일 18명 한도 자동 경보 + 상병별 개별화 차팅 가이드 | 삭감 손실 방어 + 합법적 내원 완주 |

---

## 5. 「아지트 2.0」 제약 없는 전면 재설계 청사진 (K-Medicine Clinic OS)

### 5-1. As-Is 파편화 구조 vs To-Be 7대 허브 통합 데이터 그래프

```mermaid
flowchart LR
    subgraph Input["현장 자동 수집 레이어 (Zero-Double-Entry)"]
        BD["Barun Desk 2.0\n(5초 멀티파일 감시 + 차트 옆 도킹 HUD)"]
        QR["환자 모바일 QR 문진\n& 3초 만족도 펄스"]
        OMNI["옴니채널 인박스\n(카톡 · 네이버톡톡 · 부재중)"]
    end

    subgraph Core["단일 클리닉 데이터 그래프 (Supabase PostgreSQL + RLS + Server-Only API)"]
        DB[("clinics · clinic_members(RBAC)\npatients · visits · reservations\nherbal_orders · roadmaps · PROs\nmonthly_financials(P&L) · audit_logs")]
    end

    subgraph Hubs["아지트 2.0 — 7대 코어 경영 허브"]
        H1["1. 경영 커맨드센터\n(아침허들 · KPI · AI CFO)"]
        H2["2. 매출·손익(P&L)·심사방패\n(통합EMR · 12대경비 · 법인카드)"]
        H3["3. 환자 생애여정 CRM\n(초진 · 해피콜 · 알림톡 · 한약케어)"]
        H4["4. AI 진료실 & 신뢰상담\n(AI차팅 · PROs · 윤곽 · 전자동의)"]
        H5["5. 원내 운영 & 대기소통\n(대기·베드 보드 · 지연알림)"]
        H6["6. 그로스 마케팅 & 평판방패\n(리뷰회복 · 의료법검열 콘텐츠)"]
        H7["7. 팀·HR·아카데미 & 원장아지트\n(RBAC · 30일온보딩 · 성향·벤치마크)"]
    end

    BD --> DB
    QR --> DB
    OMNI --> DB
    DB --> H1
    DB --> H2
    DB --> H3
    DB --> H4
    DB --> H5
    DB --> H6
    DB --> H7
```

### 5-2. 환자 생애여정 기반 경영 폐루프 (Actionable Closed-Loop)

```mermaid
flowchart TD
    A["1. 유입 · 24시간 AI 프론트데스크\n(부재중 자동 알림톡 · 네이버예약)"] --> B["2. 내원 전 모바일 QR 사전문진\n(한열허실 · 주증상 · 자보 · 첩약건보 체크)"]
    B --> C["3. 원내 대기·베드 보드\n(10분 초과 시 지연 자동 카톡 · LTR +37.1%p)"]
    C --> D["4. AI 진료실 (Ambient Scribe · 비주얼 상담)\n(SOAP 1초복사 · 치료 로드맵 · 투명 비급여 전자동의)"]
    D --> E["5. 당일 사후케어 & 3초 만족도 펄스\n(1분 진료요약 카톡 · 불만 시 원장 긴급 회복)"]
    E --> F["6. 자동 리텐션 엔진\n(한약 3일차 안전체크 · D-7 재진맥 · 4/7/8일+ 알림톡 · 추나20회)"]
    F --> G["7. 경영 커맨드센터 & P&L 반영\n(복귀 매출 ROI · 순이익/BEP · 아침 허들 자동 피드백)"]
    G --> A
```

### 5-3. 7대 코어 허브 & 역할별(RBAC) 접근 설계

| 허브 | 통합 대상 (기존 라우트) | 핵심 신규·고도화 기능 | 주 사용자 (RBAC) |
| :--- | :--- | :--- | :--- |
| **1. 경영 커맨드센터** | `/` 전면 재설계 | 매일 08:50 **아침 허들 카드**(오늘 예약 중 미결 치료·한약 D-7·추나 잔여·해피콜·전일 불만) · 실시간 6대 KPI · **멀티월·전모듈 AI CFO 코파일럿** · 숫자 클릭→1클릭 실행 | 대표원장 · 실장 |
| **2. 매출·손익(P&L)·심사방패 BI** | `/emr/*` 4개 + `/ai-intelligence` + `/survey` 재무 + `/cards` 재탄생 | 4대 EMR 단일 엔진 + **12대 경비 연동 실시간 P&L/BEP** + 다원장 실적/인센티브 정산 + **한의원 법인경비 원장** + **심평원 삭감 방패(추나 20회/일 18명/자보)** + SGIS 3,905동×전국 익명 백분위 벤치마크 | 대표원장 (다원장 본인 실적만) |
| **3. 환자 생애여정 CRM** | `/first-visit` + `/happycall` + `/herbal/sms-guide` | 초진→2진→3진→비급여 단일 퍼널 + **카카오 알림톡(14원) & LMS 폴백** + **한약 3일차 안전체크·D-7 재진맥** + 추나·자보·첩약건보 2단계 트래커 + **옴니채널 인박스·24시간 AI 응대·부재중 자동 알림톡** | 대표원장 · 실장 · 데스크 |
| **4. AI 진료실 & 신뢰상담** | `AI 차팅` + `/prescription` + `/lifting` + `/director/*` + `/herbal/refund-manual` | **한의 Ambient AI Scribe**(PIPA 비식별 + 1분 진료요약 카톡) + **QR 사전문진 & 한열허실/윤곽비교 PROs 누적** + **치료 로드맵 카드** + 투명 비급여 견적·공정위 기준 전자동의 + 커스텀 스마트 차팅(용량/기법 안전검증) | 대표원장 · 부원장 · 실장 |
| **5. 원내 운영 & 대기소통** | *신규 허브* | **실시간 대기·베드 회전 보드** + 10분 초과 자동 지연 알림톡 + 접수실↔원장실↔치료실↔탕전실 1줄 실시간 핸드오프 | 전 직원 · 원장 |
| **6. 그로스 마케팅 & 평판방패** | 중복 `바른마케팅` + `/admin/scheduler` 대체 | 진료 후 3초 만족도 펄스(불만 1시간 내 원장 회복 알림) + 네이버 리뷰 모니터링·AI 답변 + **의료법·의료광고심의 자동 검열 콘텐츠 스튜디오**(DB 저장·예약발행) + 채널별 실제 매출 ROI | 대표원장 · 실장 |
| **7. 팀·HR·아카데미 & 원장 아지트** | `/settings/staff` + `/employee/*` + `/training-board` + `/treatment` + `/jinmaek` + `/herbal/consulting` + `/survey` + `/career-finder` + `/notice` + `/requests` | 6단계 역할 RBAC·bcrypt·즉시 퇴사차단 · 인센티브 시뮬레이터 · 신입 30일 온보딩 LMS(자체 SOP·수료증) · 안전교육 18종 증빙 · **원장 리더십 진단(`clinicAdvisor`)** · 살아있는 54문항 분기 마스터플랜 · 익명 벤치마크/노무·세무 아지트 클럽 · 공지/로드맵 투표 | 역할별 차등 |

### 5-4. 기존 44개 페이지 처리 매핑 & 인프라·연동 원칙
- **핵심 유지·고도화(6개)**: `/happycall`, `/first-visit`, `/survey`, `/survey/admin`, `/prescription/diagnosis`, `/lifting/contour-diagnosis`
- **전면 재설계·리브랜딩(8개)**: `/`, `/career-finder`, `/lifting`, `/lifting/system`, `/settings/staff`, `/notice`, `/requests`, `/master`
- **단일 엔진 통합(16개 → 4개)**: `/emr/*`(4) → 통합 BI / `/director/*`(5) → 임상 스튜디오 / 교육·강의(7) → 원내 아카데미 LMS
- **컴플라이언스 전면 교체(3개)**: `/herbal/refund-manual`, `/herbal/sms-guide`, `/admin/scheduler`
- **폐기·정리(11개)**: 고아 라우트 7개(`/details`, `/hanchart`, `/ai-intelligence*`[자산 흡수], `/hanyak-video`, `/admin/survey`, `/employee/happycall`), 개인카드(`/cards*` → 법인경비 원장 전환 전 비활성), `/wealthywei`, 잔해 파일 10개
- **엔터프라이즈 인프라 필수 원칙**:
  1. **단일 인증/인가 가드**: 모든 `/api/*`에 `requireAuth` + `requireApproved` + `requireRole` + `requireClinicScope` 강제(IDOR 0%).
  2. **`Barun Desk 2.0` 3단계 진화**: 5초 멀티파일 감시(내원·예약·초진·매출·한약 5종) → 차트 옆 `Always-on-Top` 미니 도킹 HUD → 50~100개 한의원 트랙션 기반 공식 EMR·원외탕전 API 제휴.
  3. **안정성·프라이버시**: `fs.writeFileSync` 5개 API → Supabase DB, 서버리스 `Map` → Upstash Redis, `xlsx@0.18.5` → `exceljs`, `ignoreBuildErrors: false` 복원, 모든 날짜 연산 KST 단일화, AI PII 비식별 게이트웨이, 전역 `Ctrl+C` 차단 해제 + 모바일·태블릿 완벽 반응형.

---

## 6. 단계별 실행 로드맵 & 3단 수익화 모델

| 단계 | 기간 | 핵심 목표 | 주요 산출물 |
| :--- | :---: | :--- | :--- |
| **Phase 0: 긴급 지혈** | **1주** | 치명적 보안·버그·법적 리스크 제거 | ① IDOR(`contact`)·무인증 API 16종 차단·`clinic_metrics` 서버 API 전환 ② 홈 AI `version` 버그·공지 상세·URL 오기 2종·`staffPhone`·UTC/KST 수정 ③ 환자 실명 노출·위험 환불/설사 스크립트 즉시 교체 ④ `fs.writeFileSync` 5개 DB 이관·`bcrypt`·`tsc` 오류 8건 해결·`Ctrl+C` 해제 |
| **Phase 1: 코어 경영 OS 통합** | **4~6주** | 매일 켜두는 한의원 경영 조종석 완성 | ① 경영 커맨드센터(홈) + 아침 허들 + 멀티월 AI CFO ② 4대 EMR 단일 엔진 + 12대 경비 연동 실시간 P&L/BEP ③ `Barun Desk 2.0` 멀티파일 동기화(초진·재내원·매출 통합) ④ **카카오 알림톡(14원) 연동** + 모바일 반응형 + 역할별 RBAC |
| **Phase 2: 애프터닥·한의 특화 킬러** | **8~12주** | 재방문율·한약 재처방률·평판 폭발 | ① 한약 안심 케어(3일차 안전체크·D-7 재진맥·전자동의) ② 환자 치료 로드맵 카드 & 투명 비급여·첩약건보 2단계 체커 ③ 3초 만족도 펄스→평판 방패 ④ 모바일 QR 사전문진 + 한열허실/윤곽비교 PROs 누적 ⑤ 추나 20회·자보 삭감 방패 |
| **Phase 3: AI 진료실 & 원장 아지트 해자** | **3~6개월** | 독보적 경쟁 해자(Moat) & SaaS 확장 | ① 한의 Ambient AI Scribe + 1분 진료요약 카톡 ② 옴니채널 인박스 + 24시간 AI 프론트데스크 + 부재중 자동 알림톡 ③ 실시간 대기·베드 보드 & 지연 알림 ④ 원장 리더십 진단 + 전국 한의원 익명 백분위 벤치마크·아지트 클럽 ⑤ 공식 EMR·원외탕전 API 제휴 |

- **3단 수익화 구조**: ① **SaaS 월 구독**(Basic 월 7.9만 원: 재내원+초진+P&L / Pro 월 14.9~19.9만 원: 한약케어+알림톡+평판방패+AI차팅 / 다원장 Enterprise) ② **알림톡·문자 파트너 수익쉐어**(원장님 직접 충전으로 특부가·세무 리스크 0) ③ **바른컨설팅 고가 컨설팅·리프팅·아카데미 업셀 퍼널**.

---

## 7. 착수 전 확인·결정 필요 사항 (Open Questions)

1. **Supabase 운영 DB & Vercel 환경변수 직접 실사**: `clinic_metrics` 등 운영 테이블의 실제 RLS 정책, `survey-materials` 공개 여부, `MASTER_PASSWORD`·`CRON_SECRET`·솔라피 카카오 `pfId` 심사 템플릿 보유 여부 점검 필요.
2. **법률·의료심의 세부 확정**: Ambient AI Scribe의 국내 리전 STT/LLM 공급사 선정, 만족도 펄스 카피의 네이버 플레이스 정책·의료법 비유인 준수, `refund_evidence_1/2.png` 원문과 최신 소비자분쟁해결기준 대조 확인 필요.
3. **1차 실행 방향 결정**:
   - **Phase 0 (P0 보안·치명 버그·법적 리스크 긴급 지혈)** 즉시 착수 여부
   - **Phase 1 핵심 타겟**: 바른한의원 본원 최우선 완성 vs 전국 한의원 상용 SaaS 동시 런칭 확정
   - **Phase 1 우선순위 모듈**: ① 경영 커맨드센터+P&L ② 카카오 알림톡+한약 3일차 안전케어 ③ 치료 로드맵+평판 방패 ④ Ambient AI 차팅+QR 사전문진
