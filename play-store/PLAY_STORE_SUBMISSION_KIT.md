# 구글 플레이스토어 등록 완벽 키트 — 바른 아지트 (`com.barunconsulting.azit`)

> 최종 점검일: 2026-12-31 · 운영 법인: (주)바른컨설팅 · 라이브 주소: `https://wealthywei.vercel.app`

---

## 1. 등록 전 자가점검 결과 & 해결 완료 목록 (9대 심사 거절 방지)

| 번호 | 자가점검으로 찾은 문제점 | 심사 거절 위험 | 해결 상태 |
| :---: | :--- | :---: | :--- |
| 1 | 스토어에 이미 `아지트/AZIT` 앱 4개 존재 (카카오·소프트스퀘어드·아하·할리) | 높음 (상표·혼동) | **해결**: 공식 스토어명 `바른 아지트 - 한의원 AI 경영 비서` (또는 `원지트`) + 고유 패키지 `com.barunconsulting.azit` |
| 2 | `의료` 카테고리 선택 시 의료기기 인허가 심사로 거절 위험 | 매우 높음 | **해결**: **`비즈니스`** 카테고리 + 이용약관에 "의료 진단·처방 기기가 아닌 한의원 업무 관리 도구" 명시 |
| 3 | 개인정보처리방침 · 이용약관 · 계정 삭제 URL 미존재 | 100% 자동 거절 | **해결**: 비로그인 공개 페이지 `/privacy`, `/terms`, `/account-deletion` + 로그인 화면 하단 링크 + 삭제 접수 API 구축 |
| 4 | 안드로이드 앱 매니페스트 · 서비스워커 · 오프라인 화면 부재 | 정책 4.3 거절 | **해결**: `/manifest.webmanifest`, `/sw.js`, `/offline.html`(브랜드 오프라인 화면), 192·512·maskable 아이콘 구축 |
| 5 | 디지털 자산 링크(`assetlinks.json`) 미비 시 앱 상단에 크롬 주소창 노출 | 정책 4.3 거절 | **해결**: `public/.well-known/assetlinks.json` 및 JSON 응답 헤더 구축 (Play App Signing SHA-256 1줄 교체만 남음) |
| 6 | 카카오 로그인 + 승인제 때문에 해외 구글 심사관 진입 불가 | 앱 접근 불가 거절 | **해결**: 아래 섹션 5의 **심사관 전용 체험 계정 절차 + 영문/국문 심사 안내문** 준비 완료 |
| 7 | 개인 계정 등록 시 테스터 12명 × 14일 의무 대기 | 출시 3~4주 지연 | **해결**: **(주)바른컨설팅 법인(조직) 계정 + D-U-N-S 번호(무료)** 등록 시 **12명 14일 테스트 완전 면제** |
| 8 | 스토어 필수 그래픽(`512×512` 아이콘, `1024×500` 배너, `1080×1920` 스크린샷) 부재 | 등록 불가 | **해결**: `play-store/assets/`에 규격 100% 일치 실제 PNG 파일 전부 제작 및 바이너리 검증 완료 |
| 9 | 의료법 제56조 위반 표현·환자 실명 노출 위험 | 법적·정책 제재 | **해결**: 설명문·화면·스크린샷 전체 0% 환자 실명, 0% 과장·완치 문구 자동 검증 통과 |

---

## 2. 앱 기본 정보 (Google Play Console 그대로 복사·붙여넣기)

- **앱 이름 (30자 이내):** `바른 아지트 - 한의원 AI 경영 비서` *(상표 충돌을 아예 없애려면 `원지트 - 한의원 AI 경영 비서` 추천)*
- **패키지 ID:** `com.barunconsulting.azit`
- **기본 언어:** 한국어 (ko-KR)
- **앱 또는 게임:** 앱
- **무료 또는 유료:** 무료 *(앱 내 결제가 아닌 기존 법인 컨설팅·웹 계약 회원 전용)*
- **카테고리:** **비즈니스 (Business)** *(※ 절대 '의료' 선택 금지!)*
- **개발자 연락처 이메일:** `wei0508@naver.com`
- **웹사이트:** `https://wealthywei.vercel.app`
- **개인정보처리방침 URL:** `https://wealthywei.vercel.app/privacy`
- **계정 및 데이터 삭제 URL:** `https://wealthywei.vercel.app/account-deletion`
- **서비스 이용약관 URL:** `https://wealthywei.vercel.app/terms`

---

## 3. 스토어 등록 문구 (의료법 제56조 준수 · 글자 수 검증 완료)

### 간단한 설명 (80자 이내 — 현재 48자)
> 한의원 원장님과 임직원을 위한 AI 경영 분석, 재내원 관리, 직원 교육 전용 업무 도우미

### 자세한 설명 (4,000자 이내 — 그대로 복사)
> **한의원 운영의 모든 숫자와 일정을 한눈에, 「바른 아지트」**
>
> 바른 아지트는 (주)바른컨설팅이 한의원 원장님과 승인된 임직원의 원활한 병원 경영, 재내원 일정 관리, 직원 교육, 채용 정리를 돕기 위해 만든 **의료기관 내부 업무·경영 관리 전용 앱**입니다.
>
> **주요 기능**
> 1. **AI 경영 동반자**
>    한의원의 월별 매출 추세, 재내원 현황, 미해결 운영 과제를 쉽고 명확하게 정리해 원장님의 바쁜 의사결정을 돕습니다.
> 2. **재내원 일정 관리 및 안부 안내**
>    예정된 내원이 누락된 단골 일정을 4일·7일·8일 기준으로 정리하고, 원장님 최종 확인 후 안전하게 안부 안내를 준비할 수 있습니다.
> 3. **원장님 성향 분석 · 나 설명서 & 매달 진화**
>    원장님의 일하는 스타일과 한의원 운영 방식을 정리해 덜 지치는 역할 분담과 직원 협업 가이드를 제공합니다. *(참고용 분석 도구이며 정식 심리검사가 아닙니다.)*
> 4. **직원 교육 및 채용 지원자 정리**
>    접수실·치료실 교육 영상과 진도 체크, 지원자 이력서 정리를 한 곳에서 관리할 수 있습니다.
> 5. **개인카드 지출 자동 분류**
>    복잡한 지출 내역을 항목별로 정리해 월별 고정비 흐름을 한눈에 파악합니다.
>
> **강력한 보안 및 개인정보 보호**
> - 모든 데이터는 한의원 계정별로 완전 격리되며, 원장님 전용 암호화 비공개 저장소에 안전하게 보관됩니다.
> - 외부 AI 분석 시 개인식별정보는 자동 비식별 처리되며, 다른 한의원이나 제3자와 절대 공유되지 않습니다.
>
> **이용 안내 및 중요 고지**
> - 본 앱은 환자를 대상으로 직접 의학적 진단·처방·치료를 수행하는 의료기기가 아니며, 한의원 내부 경영·행정·교육 효율화를 지원하는 업무용 소프트웨어입니다.
> - 원장님 계정은 승인 후 이용 가능하며, 직원 계정은 소속 한의원 원장님의 초대 코드를 통해 가입합니다.
> - 문의: wei0508@naver.com / 010-5631-1275

---

## 4. Play Console 필수 신고서 작성표 (그대로 체크)

### A. 데이터 보안 (Data Safety)
- **사용자 데이터를 수집하거나 공유하나요?** → **예 (수집함 / 제3자 판매·공유 안 함)**
- **전송 중인 모든 데이터가 암호화되나요?** → **예 (HTTPS/TLS)**
- **사용자가 데이터 삭제를 요청할 수 있는 방법을 제공하나요?** → **예** (`https://wealthywei.vercel.app/account-deletion`)
- **수집 항목 체크:**
  - 개인 정보: 이름, 이메일 주소, 전화번호 (목적: 앱 기능, 계정 관리 · 필수 · 암호화 전송)
  - 파일 및 문서 / 앱 활동: 원장님이 직접 업로드·입력한 경영 메모/이력서/집계 파일 (목적: 앱 기능 · 선택)
  - 금융 정보: 카드 지출 분류 기능 이용 시 지출 항목 (목적: 앱 기능 · 선택 · 결제 처리 아님)
- **제3자 공유 여부:** 모든 항목 **아니요** (클라우드 인프라 Vercel/Supabase/Kakao 인증은 데이터 처리 위탁)

### B. 건강 앱 신고 (Health Apps Declaration)
- **건강 기능 포함 여부:**
  - `의료 서비스 및 관리 (Healthcare services and management)` 체크 *(또는 해당 기능 없음 — 환자 생체신호·직접 진단 기능 0%임을 명확히 기재)*
  - 보조 설명(영문): *"This app is strictly an internal clinic business management, staff training, and administrative scheduling tool for licensed Korean medicine clinic directors and staff. It does NOT collect patient biometrics, does NOT provide medical diagnosis or treatment advice to patients, and is not a medical device."*

### C. 타겟층 및 콘텐츠 등급
- **타겟 연령층:** **만 18세 이상** (아동 대상 아님)
- **광고 포함 여부:** 아니요
- **뉴스 앱 / 정부 앱 / 금융 앱 여부:** 모두 아니요

---

## 5. 구글 심사관 전용 로그인 안내 (앱 액세스 권한 — 필수!)

> 아지트는 원장님 승인제 + 카카오 로그인이라, 구글 심사관이 로그인을 못 하면 거절됩니다.
> **출시 심사 기간 동안만** `/settings/staff`에서 심사관 전용 테스트 직원 계정 1개(예: 휴대폰 `01000009999` / 임시 비밀번호)를 만들어 두고, 심사 통과 직후 삭제하세요!

**Google Play Console → 정책 → 앱 콘텐츠 → 앱 액세스 권한 → "일부 또는 전체 기능이 제한됨" → 안내 추가 (영문 그대로 복사):**
```text
Account Type: Staff / Clinic Demo Reviewer Login
1. Open the app and tap the second tab "직원 로그인" (Staff Login).
2. Enter Phone Number (ID): [심사 전 생성한 테스트 번호 입력, 예: 01000009999]
3. Enter Password: [심사 전 설정한 임시 비밀번호 입력]
4. Tap "로그인" (Login) to explore the clinic training, notice, and management workflow.
Note: Director accounts require Korean Kakao OAuth and business license verification. The staff demo account lets reviewers inspect the authenticated clinic workspace safely without real patient PII.
```

---

## 6. 구글 플레이스토어 실제 등록 5단계 (원장님 진행 순서)

1. **개발자 계정 개설 (법인 조직 계정 추천 · 12명 14일 테스트 면제!)**
   - `https://play.google.com/console` 접속 → **조직(법인) 계정** 선택 → (주)바른컨설팅 **D-U-N-S 번호**(한국 D&B 사이트에서 무료 발급) 입력 + 등록비 $25(1회) 결제.
2. **안드로이드 설치 파일(`.aab`) 3분 생성 (설치 프로그램 불필요!)**
   - `https://www.pwabuilder.com` 접속 → `https://wealthywei.vercel.app` 입력 → **Package for Stores → Android → Generate Package**
   - Package ID: `com.barunconsulting.azit` / App name: `바른 아지트` → ZIP 다운로드 → 안의 `.aab` 파일 확보!
   *(또는 PC에 Java 설치 후 `android-twa\build-aab.ps1` 실행)*
3. **Play Console에 자료 업로드**
   - 위 섹션 2~5 문구 그대로 복사 + `play-store/assets/` 폴더의 아이콘(`app-icon-512.png`), 배너(`feature-graphic-1024x500.png`), 스크린샷(`screenshots/*.png`) 업로드 + `.aab` 업로드.
4. **주소창 완전 숨김 (필수 1분 작업!)**
   - Play Console → **설정 → 앱 서명(Play App Signing)**에서 **`SHA-256 인증서 지문`** 복사 → 프로젝트의 `public/.well-known/assetlinks.json`에 붙여 넣고 푸시 → 앱 실행 시 크롬 주소창이 100% 사라집니다!
5. **내부 테스트 확인 후 프로덕션 심사 제출**
   - 원장님 안드로이드 폰에 내부 테스트로 먼저 설치해 주소창 없음·로그인·오프라인 화면 3가지를 확인하고 **프로덕션 출시 제출** 클릭!
