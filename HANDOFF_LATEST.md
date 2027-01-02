# 📌 Latest Cross-PC Handoff (2027-01-02) — 글로벌 브랜드 네이밍 4개국 특허청 검증 완료 · 최종 1개 확정 대기

- **작성일:** 2027-01-02
- **기준 커밋:** `4b309d5` (`origin/main` 최신 동기화 완료 — Apple-Pickle 로그인 포털 + 스토어 사이드바 링크 + 플레이스토어 제출 키트 포함)
- **브랜드 정체성 확정 방향:**
  - **핵심 본질:** *"나를 분석해 길을 열어 주는 1:1 한의 경영 에이전트 (원장님 성향까지 꿰뚫고 내 편에서 경영을 챙기는 길잡이)"*
  - **비주얼 원칙:** 기존 웃는 3D 아이보리 물방울·에메랄드 새싹·황금 별 마스코트 유지 + 깔끔한 1단어(2~3음절) 모던 산세리프 로고 조합
  - **검증 범위:** 한국·일본·미국·유럽 특허청(`09·35·42·44` 핵심 업종, 원철자 + 유사발음 `Way/Well` 철자 동시 검증) + 중국 공개 상표망 + 구글 플레이 · 애플 앱스토어 + 글로벌 웹
- **4개국 특허청 + 앱스토어 0건 검증 통과 최종 후보군:**
  1. **바른 · 바르미 · 부자(웰) · 웨이 · 제이 조합 (최신 1순위):**
     - **`바루웨이 (Baruwey)`** — `Baruway`까지 4개국 전 업종 0건 *(바른·바르미 + 웨이/길잡이)*
     - **`웨이제이 (Weyjay)`** — 4개국 전 업종 0건 *(웨이 + 제이)*
     - **`웰제이 (Weljay)`** — 4개국 전 업종 0건 *(부자/Wealthy + 제이)*
     - **`바루웰 (Baruwel)`** — `Baruwell`까지 4개국 전 업종 0건 *(바른·바르미 + 부자/Wealthy)*
  2. **웨이(Wey) 길잡이 · 별·빛 조합:**
     - **`웨이웰 (Weywel)`**, **`웨이오라 (Weyora)`**, **`웨이스텔 (Weystel)`**, **`웨이조 (Weyjo)`**, **`웨이글로 (Weyglo)`**, **`스텔웨이 (Stelwey)`**, **`아웰로 (Awelo)`**, **`웨이디 (Weydi)`**
  3. **황금·보석 조합:**
     - **`웰골드 (Welgold)`**, **`웨이골드 (Weygold)`**, **`웨이젬 (Weygem)`**
  4. **선행 시안 제작 완료 후보:**
     - **`웰웨이 (Welwei)`**, **`웨이라 (Weira)`**
- **상표/앱 충돌로 영구 제외된 이름 (재추천 금지):**
  - `아지트` 단독·조합(`디어 아지트`, `아지트 치프`), `바르미` 단독(한국 44·35류 등록), `Starway`/`Starwei`(한국·미국·유럽 다수 등록), `Goldway`/`Goldwei`(한국 09·35·44류 등록), `Goldenway`/`Goldenwei`(골드웨이 유사+기존 앱), `제이웨이(Jayway)`, `웨이큐(WayCue)`, `웨이코어(weycor)`, `웰바(Welva)`, `웨이바(Weyva)`, `웰웨이(Welway - WellWay 앱)`, `웰리오(Welio)`, `웨이로(Weyro)`, `웨이마인드`, `웨이로그`, `웨이메이트`, `웨이민트`
- **다른 PC에서 이어서 할 일:**
  1. 위 최종 후보 중 원장님이 1~2개 선택 → 내장 `image-generator`(비용 0원)로 웃는 마스코트 + 모던 로고·앱 아이콘 시안 제작
  2. 최종 1개 브랜드 확정 시 출원 전 변리사님과 중국 공식망 최종 1건 확인 후, 코드베이스 전체(`src/lib/partnerCharacterCatalog.ts`, `src/app/layout.tsx`, `src/app/manifest.ts`, `android-twa/twa-manifest.json`, `play-store/PLAY_STORE_SUBMISSION_KIT.md` 및 그래픽 일체) 일괄 브랜드 적용
  3. `npm.cmd run verify` + `npm.cmd run build` 통과 후 플레이스토어 `.aab` 빌드(`pwabuilder.com`), `assetlinks.json` SHA-256 반영, Supabase 보안 SQL 마이그레이션 적용

---

# 📌 Previous Cross-PC Handoff (2026-12-28) — 오케이차트 22개 항목 전용 구조 + 바른 AI 경영 파트너(`/ai-partner`) 완료

> **📝 향후 추가 예정 아이디어 메모 (2026-12-29 원장님 요청 · 구체화 추후 진행):**
> - **아지트 도서관 (Azit Library)**: 한의학 관련 추천 서적 + 병원 경영 + 마케팅 + 자기계발서까지 원장님·직원을 위한 큐레이션 도서관 메뉴/기능 신설 예정.

- **작성일:** 2026-12-28
- **완료 범위:**
  1. **오케이차트(OKChart) 실제 추출 22개 항목 전용 스키마 & 비파괴 병합 (`src/lib/okchartSchema.ts`)**:
     - 핵심(4): `이름`, `차트번호`, `휴대폰`, `최근내원` (`최근내원` 날짜 미인식 버그 + 부분 엑셀 업로드 시 기존 전화번호 공백 덮어쓰기 버그 수정)
     - 경영·임상 활용(12): `나이`, `성별`, `생일`(출생연도 제거 `MM-DD`만), `등록일`(=`최근내원` 시 초진 자동 판별), `주소`(`시/구/동`만), `VIP`, `주치의`, `유입경로`, `직업`, `진행치료`, `예정치료`, `보험기호`(일반 분류로 변환)
     - 민감정보 자동 폐기(6): `보험증번호`, `주민등록(앞자리)`(빈 나이 계산용 메모리 1회 사용 후 즉시 폐기), `피보험자`, `EMail`, `우편번호`, `URL`
     - 반영 위치: `src/types/happycall.ts`, `src/lib/happycallStore.ts`(`patientProfiles` 비파괴 `chart_no` 병합), `src/lib/happycallServerParser.ts`, `src/app/api/happycall/agent-sync/route.ts`, `src/app/api/happycall/upload/route.ts`, `src/app/api/happycall/targets/route.ts`, `src/app/happycall/page.tsx`(VIP·초진·예정·진행·담당 원장 배지 + AI 멘트 반영 버튼), `src/lib/firstVisitEngine.ts`
  2. **한의원 전용 뮤즈(Muse) — 바른 AI 경영 파트너 (`/ai-partner`)**:
     - 신규 파일: `src/types/aiPartner.ts`, `src/lib/aiPartnerEngine.ts`, `src/app/api/ai-partner/route.ts`, `src/app/api/ai-partner/chat/route.ts`, `src/app/ai-partner/page.tsx`, `src/components/DashboardSidebar.tsx`(원장 전용 최상단 메뉴 추가)
     - 6대 핵심 기능: ① 1분 6문항 원장님 성향 분석(4대 유형·말투·특성 점수) ② 4종 실시간 비식별 차트 스냅샷(해피콜/오케이차트 프로필/월별 매출/초진 분석/활성 직원) ③ 선제 문제 진단 ④ 미해결 문제 반복 지적(`mentionCount` 누적 + 차트 개선 시 자동 완료) ⑤ `진료`·`직원`·`원장경영` 맞춤 미션 ⑥ 빠른 대화/심층 자문 전환 및 미션 자동 등록이 되는 지속 협력 대화창
- **검증 상태:**
  - `test_okchart_22col.ts` 통과 (22개 항목 분류, PII 6개 완전 차단, 비파괴 병합, 초진/재진 자동 판별, 보험기호 변환)
  - `test_ai_partner.ts` 통과 (성향 3종, 1일차 6건 감지, 2일차 반복 지적 `1회→2회` 및 미션 중복 방지, 3일차 3건 자동 완료)
  - `npm run audit:security` 통과 (**66개 API 라우트, 치명 위반 0건**)
  - `npx tsc --noEmit` 통과 (**0 errors**)
  - `npm run build` 통과 (**정상 완료**)
- **다른 PC에서 이어서 할 일:**
  - `"1번 실행해줘"` 실행 → `/ai-partner` 접속 → **1분 원장님 성향 진단 시작** 클릭 및 첫 브리핑/대화 테스트
  - 오케이차트 실제 22개 항목 엑셀을 `/happycall`에 업로드해 VIP·예정치료·진행치료 배지 및 `/ai-partner` 자동 연동 확인
  - 향후 오케이차트 추가 추출 항목이 확보되면 `src/lib/okchartSchema.ts`의 `OKCHART_COLUMN_REGISTRY`에 등록

---

# 📌 Previous Cross-PC Handoff (2026-12-23) — Phase 0 긴급 보안·버그·법적 리스크 지혈 & 영구 재발 방지 시스템 구축 완료

- **작성일:** 2026-12-23
- **마스터 설계 문서:** `AZIT_2_0_MASTER_BLUEPRINT.md`
- **완료 범위:**
  1. **중앙 보안 가드 & 재발 방지 게이트**:
     - `src/lib/serverSecurity.ts` (`requireClinicAuth`, `requireMaster`, `sanitizeStorageSegment`, `redactPiiForLlm`, `validateSafeExternalUrl`, `getKstTodayDate`)
     - `src/lib/passwordUtils.ts` (`scrypt` + `timingSafeEqual` + 기존 직원 평문 자동 재해싱)
     - `src/lib/privateJsonStore.ts` (`app-data-private` 버킷 기반 JSON 영속화 — `fs.writeFileSync` 전면 제거)
     - `scripts/security-audit.mjs` + `package.json` `prebuild` 훅 (앞으로 모든 빌드 전 63개 API 인증·DB직접접근·하드코딩키·금지문구·`fs.writeFileSync`·`ignoreBuildErrors` 자동 검증)
  2. **P0/P1 보안 16대 위험군 완전 봉쇄**:
     - IDOR(`happycall/contact`), 비로그인 AI Vision(`prescription/analyze-survey`), `clinic_metrics` 브라우저 직접 접근(`/api/clinic-metrics` 전환), `survey-materials` 공개 버킷+경로 탈출(`/api/upload` Private 프록시), 직원 전체 DB 삭제(`happycall/upload`·`reset`), `cards/*` 무인증+CORS `*`, `mybox-video` 무인증+SSRF+실명 노출, `first-visit/parse` PII 평문 해외전송, `staff_accounts` 평문 비밀번호 및 30일 퇴사자 세션 미차단, 셀프 초대코드 우회, `generate-blog` 마스터 미검증, `cron/backup-logs` Fail-Closed, `analytics`/`youtube`/`sgis`/`notices`/`requests`/`master/notifications`/`setup-profile-db` 인증·권한 봉쇄.
  3. **치명 버그 & UX 족쇄 해제 & 법적·임상 안전 개편**:
     - 홈 AI 비서 항시 0원(`"version"` 키 오인) 버그 수정 + 마크다운 렌더링 적용.
     - 공지사항 상세 모달 열람 구현, 사이드바 `실장 시뮬레이션` URL 복붙 및 중복 `바른마케팅` 권한 수정, `/training-board` 직원 허용 및 링크 확인 안내.
     - `DashboardLayout` 전역 `Ctrl+C`/우클릭/`select-none` 차단 해제 + 비로그인 오표시(`승인 대기 중`) 수정.
     - 한약 환불/설사 스크립트(임상 안전·공정위 소비자분쟁해결기준 전면 개편), 한약 문자 한의원명 동적화, `director/charting` 오타/용량/내과/심평원 추나 일괄복붙 경고 개편, `consultation-system` 8단계 순화.
     - 깨진 잔해 라우트 `[...nextauth\]route.ts` 삭제 + `tsc` 오류 8건 해결 + `next.config.ts` `ignoreBuildErrors: false` 복원.
- **원장님 1회 수동 실행 체크리스트 (운영 보안 완성):**
  - [ ] Supabase Dashboard → SQL Editor에서 **`supabase/migrations/20261223_phase0_security_hardening.sql`** 1회 실행 (운영 DB RLS 활성화 및 구 공개 버킷 `survey-materials`/`survey-files` 비공개 잠금)
  - [ ] Vercel 환경변수 확인: `MASTER_PASSWORD`, `CRON_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXTAUTH_SECRET`
- **아직 고민 중 (다음 의사결정 대기):**
  - [ ] **1차 타겟 방향**: 바른한의원 본원 최우선 완성(A안) vs 전국 한의원 상용 SaaS 동시 설계(B안)
  - [ ] **Phase 1 킬러 모듈 우선순위**: ① 커맨드센터+실시간 P&L ② 카카오 알림톡(14원)+한약 3일차 안전체크 ③ 치료 로드맵+평판 방패 ④ 한의 Ambient AI 차팅+QR 사전문진

---

# 📌 Previous Cross-PC Handoff (2026-12-23) — 아지트 전체 검수 & 「아지트 2.0」 전면 재설계 마스터 청사진 완료 (코드 미착수 · 검토 대기)

- **작성일:** 2026-12-23
- **기준 커밋:** `60e4c1b` (`main`)
- **마스터 리포트 파일:** **`AZIT_2_0_MASTER_BLUEPRINT.md`** (루트 저장 · 다른 PC에서 `git pull origin main` 후 바로 전체 열람 가능)
- **현재 상태:** **코드 수정/작업 일절 미착수** (원장님 지시에 따라 검수·벤치마킹·재설계 문서만 그대로 푸시 완료)

### 핵심 요약 & 다른 PC에서 이어서 결정할 3가지
1. **전수 검수 완료**: 전체 `page.tsx` 44개, 유효 API 62개, 보안 취약점 16대 위험군(IDOR `happycall/contact`, 비로그인 AI Vision, `clinic_metrics` 직접 접근, `survey-materials` 공개버킷+경로탈출, 직원 전체 DB 삭제, 환자 실명 해외 LLM 평문 전송, 홈 AI 비서 항시 0원 버그, 공지 클릭 불가, 위험 환불/설사 스크립트, 심평원 일괄복붙 차팅 등) 100% 코드 실증 완료.
2. **경영 권위자·벤치마킹·환자 불편 레퍼런스 완료**: 7대 경영/의료법 프레임워크 + 국내외 12대 기업(애프터닥·리비짓·우주CRM·Dental Intelligence·Jane App·Weave·Heidi Health 등) + 국내외 환자 10대 불편 레퍼런스 매트릭스 + 7대 허브 「아지트 2.0 (K-Medicine Clinic OS)」 청사진 완성.
3. **다음 PC 검토 후 확정할 3대 의사결정**:
   - [ ] **Phase 0 (P0 보안·치명 버그·법적 리스크 긴급 지혈)** 즉시 착수 여부
   - [ ] **1차 타겟 방향**: 바른한의원 본원 최우선 완성(A안) vs 전국 한의원 상용 SaaS 동시 설계(B안)
   - [ ] **Phase 1 킬러 모듈 우선순위**: ① 커맨드센터+실시간 P&L ② 카카오 알림톡(14원)+한약 3일차 안전체크 ③ 치료 로드맵+평판 방패 ④ 한의 Ambient AI 차팅+QR 사전문진

---

# 📌 Previous Cross-PC Handoff (2026-12-07) — 재내원 시스템(`/happycall`) 문자 연동 · 상용화 · EMR 자동화 기획

- **작성일:** 2026-12-07
- **프로젝트:** `wealthywei` (1번 프로젝트 · Next.js 16.2.2 · Supabase · Vercel)
- **이전 기준 커밋:** `b992049` (`main`)
- **목적:** 다른 컴퓨터에서 이어서 바로 설계 확정 및 구현에 착수할 수 있도록 논의 내용·확정 조건·다음 실행 단계를 기록

---

## 1. 현재 코드베이스 현황 (`wealthywei`)

| 파일 | 현재 상태 | 비고 |
| :--- | :--- | :--- |
| `src/app/happycall/page.tsx` | `handleSendSMS` (L793~803)가 `sms:{phone}?body=...` URI만 호출 | PC 환경에서 실제 발송 불가, 발송 이력 DB 미저장 |
| `src/lib/happycallTemplates.ts` | 4일차(140~160자), 7일차(205자), 8일 이상(185자) | 한글 45자(90byte) 초과 → **실제 발송은 100% LMS(장문)** 기준 |
| `src/app/api/happycall/targets/route.ts` | 원장(`user_email`)·직원(`parent_email`)이 한의원 단위(`clinic_email`)로 격리 완료 | 휴진일·공휴일 엔진(`evaluateHappyCallStage`) 내장. 내원 데이터만 들어가면 매일 4·7·8일+ 자동 분류 |
| `src/app/api/happycall/contact/route.ts` | 환자 실명/연락처 열람 시 `patient_access_logs` 감사 로그 기록 | 상용화 시 개인정보 보안 강점으로 활용 가능 |
| `src/components/DashboardSidebar.tsx` | 권한별 `isLocked` 잠금 구조 기구축 | 재내원 시스템 유입 → 컨설팅/리프팅/초진 업셀 퍼널 바로 연결 가능 |
| `src/app/emr/*` | `hanisarang`, `okchart`, `donguibogam`, `hanchart` 4대 EMR 파서 보유 | 주력 타겟 차트(오케이차트 · 한의사랑) 엑셀 파싱 기반 확보 |

---

## 2. 논의 정리 ① — 개별 원장님 문자 연동 발송 & 직접 충전

### 핵심 요구사항
- 각 개별 원장님이 **본인 요금을 직접 충전**하고(소속 직원과 잔액 공유), 재내원 시스템에서 **실제 문자 연동 발송** 가능해야 함.
- 국내 **전기통신사업법(발신번호 사전등록제 · 특수유형 부가통신사업자 규제)** 및 **세금계산서 정산 리스크**를 피하는 구조가 핵심.

### 업체별 비교 & 100건 기준 실제 지출 비용 (VAT 10% 포함)

> **주의:** 해피콜 기본 멘트는 140~205자이므로 **LMS(장문)** 기준 비용이 실제 체감 단가입니다.

| 업체 / 방식 | 원장님 편의성 | 개별 단가·수익화 | 월 고정비 | LMS 100건 *(실제 해피콜)* | SMS 100건 *(45자 이내)* | 카카오 알림톡 100건 *(채널 연동 시)* | Vercel 연동 (동적 IP) |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **팝빌 (Popbill) 연동회원** | ⭐⭐⭐⭐⭐ *(우리 화면 내 팝업으로 가입·발신번호·충전 완료)* | 파트너 정책 단가 / 리베이트 협의 | **0원** | **5,500원** *(55원/건)* | 2,200원 | **1,320원** | ✅ 우수 (`IsIPRestrictOnOff=false`) |
| **바로빌 (Barobill) 연동회원** | ⭐⭐⭐⭐ *(팝빌과 동일 구조)* | 파트너 협의 단가 | **0원** | **약 4,500~5,500원선** *(협의)* | 협의 | 협의 | ⚠️ 보통 (동적 IP 허용 사전 문의 필요) |
| **솔라피 (SOLAPI) OAuth / 마이사이트** | ⭐⭐⭐⭐⭐ *(1클릭 OAuth 연결 / 전용 브랜드 충전)* | ✅ **원장님별 개별 마진 차등 설정 + 매월 자동 정산** | ⚠️ 공개 앱/마이사이트 각 **월 약 9만 원~** *(VAT 별도)* | **4,950원 + 설정 마진** | 1,980원 | **1,430원** | ✅ 최상 (REST, IP 제한 없음) |
| **솔라피 개별 API 키 (BYOK)** | ⭐⭐⭐ *(원장님이 직접 API 키 복사 필요)* | 원가 그대로 본인 충전 | **0원** | **4,950원** | 1,980원 | **1,430원** | ✅ 최상 (당일 즉시 개발 가능) |
| **알리고 (Aligo)** | ⭐⭐ *(고정 IP 제한)* | 원가 본인 충전 | 프록시 별도 | 2,849원 | 924원 | 715원 | ❌ **고정 IP 필수** → Vercel 단독 불가 |
| **자체 지갑 + PG (방식 C)** | ⭐⭐⭐⭐ | 대표님 자유 책정 | PG 수수료 ~3.3% | 대표님 책정 | 대표님 책정 | 대표님 책정 | ⚠️ **특부가 등록 검토·위임서류·세금계산서 직접 부담** |

---

## 3. 논의 정리 ② — 상용화 및 수익화 전략

1. **문자 마진 단독의 한계:** 한의원 1곳 월 300~500건 × 10원 마진 = 월 3,000~5,000원 → **문자 마진/리베이트는 서버·API 고정비 충당용**.
2. **핵심 수익 구조 (3단 모델):**
   - **① SaaS 월 구독료 (주수익):** 문자비는 원장님이 직접 충전(특부가·세무 리스크 0)하고, 소프트웨어 사용료만 구독 과금
     - 예) Pro 월 49,000~79,000원 (20곳 = 월 118만 원 / 50곳 = 월 295만 원 / 100곳 = 월 590만 원)
   - **② 문자 파트너 수익쉐어 (보너스):** 팝빌 파트너 리베이트 또는 솔라피 OAuth/마이사이트 건당 마진 자동 정산
   - **③ 바른컨설팅 고가 업셀 퍼널 (최대 시너지):** 매일 로그인하는 재내원 시스템으로 전국 한의원 유입 → 사이드바 잠금 메뉴(바른컨설팅·초진시스템·리프팅·AI 경영분석)로 고가 상품 전환
3. **유료 전환 킬러 기능 3종:**
   - 체크박스 선택 환자 **원클릭 일괄 문자 발송** (`[환자명]` 자동 치환)
   - 문자 발송 후 **실제 재내원 복귀율 & 방어 매출 자동 리포트**
   - **법적 안전장치 자동화:** `거부` 상태 환자 발송 차단 + 21:00~08:00 야간 발송 경고/제한 + 개인정보 처리위탁 전자동의서

---

## 4. 논의 정리 ③ — 최대 병목: 차트(EMR) 연동 & 이중 작업 해결

### 확정된 현장 조건
- **주력 타겟 차트 (1순위):** **오케이차트 (OKChart)**, **한의사랑 (Hanisarang)**
- **원장님 핵심 페인포인트:** `2번(바른컨설팅 → 차트 재기록)`이 안 되니까 `1번(차트 → 바른컨설팅 매일 업로드)`까지 이중 작업으로 느껴짐.

### 방향별 명확한 해법

1. **1번 방향 (`차트 ➔ 바른컨설팅` 가져오기) — ✅ 자동화 가능**
   - **수준 1 (반자동 · 2~3일 제작 · 고장/약관 리스크 0%):**
     - 접수실 PC 트레이 앱(`Barun Desk`) 폴더 자동감시 → 차트에서 `[엑셀 저장]` 1번만 누르면 웹 업로드 없이 1초 자동 반영.
   - **수준 2 (완전 무인 · 매일 지정 시간 자동 업데이트 — 클릭 0번):**
     - 매일 지정 시간(예: 18:30)에 자동 추출·업데이트되어 다음 날 아침 **4일차 · 7일차 · 8일 이상**이 이미 자동 분류 완료(전날 재내원 환자는 자동 제거).
     - 구현 경로 A: **로컬 화면 자동 클릭 RPA** *(지정 시간 PC/차트 켜져 있어야 함)*
     - 구현 경로 B: **원내 차트 DB 읽기 전용(Read-Only) 동기화** *(우주CRM 등 시중 상용 방식 — 오케이차트·한의사랑 PC 환경 및 EMR 유지보수 약관 사전 확인 필요)*
   - **필수 보완:** 내원자뿐 아니라 **차트 예약자 명단**도 함께 동기화 → **이미 예약된 환자 해피콜 자동 제외**로 오발송 사고 원천 차단.

2. **2번 방향 (`바른컨설팅 ➔ 차트` 다시 써넣기) — ❌ 직접 DB 쓰기 불가 → UX로 이중 기록 제거**
   - 의료법(전자의무기록 위·변조 방지) 및 EMR 약관상 시중 유료 CRM들도 차트 DB에 직접 쓰기(Write)는 하지 않음.
   - **실전 대체 UX 3가지:**
     - **차트 옆 미니 도킹 창(`Always-on-Top`):** 오케이차트/한의사랑 바로 옆에 붙여서 해피콜·문자 이력 즉시 확인 (차트에 다시 옮겨 적을 필요 제거)
     - **원클릭 차트 메모 자동 복사:** 발송/저장 시 `[12/07 해피콜 4일차 문자발송 / 예약희망]` 자동 복사 → 차트 메모칸 `Ctrl+V` 1초 입력
     - **문자 하단 예약 링크 자동 삽입:** 네이버 예약 / 카톡 채널 링크 삽입으로 데스크 수작업 예약 입력 축소

---

## 5. 1단계 테스트 구현 완료 내역 (2026-12-07 13:26 실측 검증 완료)

### PC 실측 확인 결과 (거짓·임시방편 제외)
- 원장님 PC의 `OK차트` 로컬 DB(`MSSQL$OKCHART`, 포트 `55555`, `LoginMode=2`)에 Windows 통합 인증 및 오케이차트 화면 로그인 계정으로 Read-Only 접속을 실측 테스트한 결과, MS-SQL 시스템 계정 잠금으로 차단됨을 확인.
- 따라서 차트 DB 무단 접근/RPA 임시방편을 배제하고 **약관·보안 리스크 0%인 1단계(`솔라피 직접 충전 문자 연동` + `Barun Desk 5초 폴더 자동감시`)**를 실전 구현·검증 완료.

### 구현 및 검증 완료 항목
- [x] **솔라피(SOLAPI) 문자 연동 & 원장님 직접 충전 구조 구현**
  - `src/lib/solapiClient.ts` (외부 패키지 0개 · HMAC-SHA256 인증 · EUC-KR SMS/LMS 바이트 계산기 · KST 21:00~08:00 야간 차단)
  - `src/lib/happycallStore.ts` (Supabase Private Storage `happycall-private` 기반 클리닉별 AES-256-GCM 암호화 저장 · 일반 원장님 키 완전 격리 · 마스터 클리닉 `.env.local` 자동 연동)
  - `/api/happycall/sms/config`, `/api/happycall/sms/send` (실시간 잔액 조회 · 무과금 테스트 Dry-Run / 실제 발송 LIVE · `거부` 환자 자동 차단 · 실발송 시 `call_logs` & `patient_access_logs` 자동 기록 · 14일 재내원 복귀율/방어 매출 집계)
  - 마스터 솔라피 계정 실시간 잔액 검증 완료 (`8,675.28원` · LMS 약 173건)
- [x] **`/happycall` 하이엔드 UI 업그레이드**
  - 상단 3열 프로 바 (`HappyCallProBar`: 솔라피 잔액 / Barun Desk 동기화 상태 / 재내원 복귀율·방어 매출)
  - 원장님 문자 설정·직접 충전·내 번호 1건 테스트·복귀 리포트 모달 (`SmsSettingsAndReportModal`)
  - 체크박스 선택 환자 원클릭 일괄 문자 발송 모달 (`BatchSmsModal`) & 1초 차트 메모 복사(`Ctrl+V`)
  - 예약자 자동 제외 토글 (`/api/happycall/targets` 예약자 매칭)
- [x] **`Barun Desk` 5초 폴더 자동감시 PC 에이전트 구현 & E2E 통과**
  - `barun-desk/barun-desk.mjs`, `barun-desk/BarunDesk_실행.bat`, `/api/happycall/sync`, `/api/happycall/agent-sync`
  - `src/lib/happycallServerParser.ts` (오케이차트·한의사랑·CSV/XLSX 내원자 & 예약자 자동 판별 파서)
  - 원장님 PC 실측 E2E 통과: 오케이차트 내원자/예약자 `.xlsx` 폴더 드롭 → 1초 자동 전송 → Supabase 적재 → `처리완료/` 자동 이동 확인 (`바탕화면\바른자동동기화` 즉시 사용 세팅 완료)
- [x] 정식 확장용 SQL 마이그레이션 파일 보관: `supabase/migrations/20261207_happycall_sms_sync.sql`

### 다음 확장 옵션 (2단계 후보)
- [ ] 원장님 실전 사용 피드백 반영 (실제 오케이차트 엑셀 헤더 특이케이스 보강, 실제 본인 번호 1건 LIVE 문자 테스트)
- [ ] 솔라피 카카오 알림톡 템플릿 연동(이미 `pfId` 등록됨) → 건당 50원(LMS)에서 14원(알림톡)으로 약 70% 절감
- [ ] 팝빌 연동회원 어댑터 추가 및 바른컨설팅 회원 한의원 베타 배포 (20~50곳 트랙션 확보 후 한메디·한의사랑 공식 제휴 협상)
