# 바른 아지트 (Barun Azit) — 보안 · 위협 모델 · 법적 준수 원칙 (SECURITY.md)

> 이 문서는 아지트(`wealthywei`)의 위협 모델, 8대 영구 보안 계명, 의료법·임상 안전 금지선을 정의합니다.
> 모든 변경은 `npm run audit:security` 및 `npm run verify` 통과를 필수로 합니다.

## 1. 위협 모델 (반드시 막아야 하는 5대 공격·사고)
1. **타 한의원 데이터 열람(Cross-Tenant IDOR)**: 다른 원장님·직원이 URL이나 요청 파라미터를 바꿔 남의 환자·매출·이력서·설문 데이터를 보거나 수정하는 사고.
2. **환자 민감정보(PII) 외부 유출**: 환자 실명, 전화번호, 주민등록번호, 보험증번호, 상세주소가 외부 AI 모델, 로그, 공개 스토리지, 깃허브에 평문으로 노출되는 사고.
3. **권한 우회(Privilege Escalation)**: 직원 계정이 전체 DB를 삭제하거나, 일반 원장님이 마스터 전용 기능(13개 AI 팀 본부, 라이브 브라우저, `/master`)을 호출하는 사고.
4. **서버리스 환경 오류 및 코드 인젝션**: `fs.writeFileSync` 로컬 저장, SSRF(내부망 주소 접근), 경로 탈출(`../`), HTML 내보내기 XSS, `eval()` 사용.
5. **의료법 제56조 및 임상 안전 위반**: 과장·단정 문구, 이상반응 방치 유도, 환불 무조건 차단, 심평원 기준 위반 차팅, 가짜 심리검사 점수(MMPI) 생성.

## 2. 영구 보안 · 재발 방지 8계명
1. **모든 API 중앙 인증 가드 필수**: `src/app/api/**/route.ts`는 반드시 `requireClinicAuth()`, `requireMaster()`, `verifyFirstVisitAccess()`, `verifyCareerFinderAccess()`, `verifyBarunDeskToken()`, `CRON_SECRET` 중 하나를 호출합니다.
2. **테넌트(한의원) 격리 강제**: 모든 DB 조회·수정·삭제 쿼리에 `.eq("user_email", auth.clinicEmail)`을 강제합니다.
3. **브라우저 직접 DB·스토리지 접근 금지**: `src/app`, `src/components`, `src/context`에서 `supabase.from()` / `supabase.storage.from()` 직접 호출을 금지하고 서버 API만 경유합니다.
4. **서버리스 `fs.writeFileSync` 영구 금지**: 영속화는 Supabase DB 또는 `privateJsonStore` / 암호화 비공개 버킷만 사용합니다.
5. **비밀번호 해시 & LLM PII 비식별화**: 비밀번호는 `scrypt` + `timingSafeEqual`(`src/lib/passwordUtils.ts`), 외부 LLM 전송 텍스트는 예외 없이 `redactPiiForLlm()`을 거칩니다.
6. **원장님별 개인화 AES-256-GCM 암호화**: 개인 보관함·AI 파트너·직업찾기 데이터는 원장님 이메일별 파생 키로 암호화하고, 응답 헤더에 `Cache-Control: private, no-store`를 강제합니다. `public: true` 버킷 생성을 영구 금지합니다.
7. **마스터 전용 절대 잠금**: 13개 AI 발전 팀 본부(`/api/ai-partner/teams`)와 라이브 브라우저(`/api/ai-partner/browser`)는 `!auth.isMaster`일 때 403 차단하고, 일반 원장님·직원 화면에서 메뉴 자체를 숨깁니다.
8. **자동 감사 게이트 영구 유지**: `next.config.ts`의 `ignoreBuildErrors: false`를 유지하며, `prebuild` 훅으로 `npm run audit:security`가 매 빌드 전 자동 실행됩니다.

## 3. 오케이차트 22개 항목 PII 처리 기준 (`src/lib/okchartSchema.ts`)
- **허용·비식별 처리**: 핵심 4종(`이름`, `차트번호`, `휴대폰`, `최근내원` — 화면 표시 외 외부 LLM 미전송) + 경영 활용 12종(생일은 출생연도 제거 `MM-DD`, 주소는 `시/구/동`까지만 저장).
- **자동 즉시 폐기 6종**: `보험증번호`, `주민등록(앞자리)`, `피보험자`, `EMail`, `우편번호`, `URL`.

## 4. 의료법 제56조 · 임상 안전 · 윤리 금지선
- 한약 복용 중 설사·위장장애 등 이상반응을 **"명현현상/노폐물 배출이니 계속 복용"**으로 안내 금지 → 즉시 중단 및 원장 재진·안전 조치 안내.
- **"환불 무조건 불가"**, **"100% 완치/보장"**, **"부작용 없음"** 표현 및 미시행 추나 기법 일괄 복사 차팅 작성 절대 금지.
- 직업찾기 7도구 분석에서 직접 입력하지 않은 추정치에는 반드시 **"AI 추정 · 정식 검사 아님"**을 표시하고, **MMPI 수치 점수·진단명·병명·약 이름**은 절대 생성하지 않습니다.
- 직원 공유용 1장 카드에는 매출·환자 수·방어기제 점수·개인 고민·이메일을 단 1글자도 포함하지 않습니다.

## 5. 운영 DB 1회 수동 마무리 항목 (체크리스트)
- [ ] Supabase Dashboard → SQL Editor에서 `supabase/migrations/20261223_phase0_security_hardening.sql` 1회 실행 (운영 DB RLS 활성화 및 구 공개 버킷 비공개 잠금).
- [ ] 배포 환경변수 확인: `MASTER_PASSWORD`, `CRON_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXTAUTH_SECRET`.
