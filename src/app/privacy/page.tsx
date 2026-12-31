import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "개인정보처리방침 | 바른 아지트 (원지트)",
  description: "(주)바른컨설팅 한의원 AI 경영 관리 앱 개인정보처리방침",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#031C13] text-white px-5 py-10 md:py-14">
      <article className="max-w-3xl mx-auto space-y-8">
        <header className="space-y-3 border-b border-white/10 pb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
            (주)바른컨설팅 · 공개 법률 문서
          </div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight">
            개인정보처리방침
          </h1>
          <p className="text-xs text-white/60">
            시행일: 2026년 12월 31일 · 적용 서비스: 바른 아지트 (한의원 AI 경영 관리 앱 및 웹 서비스)
          </p>
        </header>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">1. 개인정보의 처리 목적</h2>
          <p>
            (주)바른컨설팅(이하 &ldquo;회사&rdquo;)은 한의원 원장님 및 승인된 소속 직원의 경영 분석,
            재내원 관리, 직원 교육, 채용 지원자 정리 및 개인화 AI 경영 조언을 제공하기 위해 필요한
            최소한의 개인정보만을 처리합니다. 본 서비스는 일반 환자 대상 의료 진단·치료 앱이 아닌
            의료기관 내부 업무 관리 도구입니다.
          </p>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">2. 수집하는 개인정보 항목 및 수집 방법</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-white/80">
            <li>
              <strong>원장님 계정 (카카오 로그인 및 최초 프로필 입력):</strong> 이메일, 이름,
              한의원명, 연락처(휴대폰 번호), 사용 차트 프로그램 종류.
            </li>
            <li>
              <strong>소속 직원 계정 (원장님 초대코드 가입):</strong> 한의원명, 이름, 휴대폰 번호,
              암호화된 비밀번호(단방향 scrypt 해시).
            </li>
            <li>
              <strong>경영·업무 입력 자료 (원장님이 직접 선택 입력/업로드 시):</strong> 월별 매출
              집계, 카드 지출 내역, 채용 지원자 이력서, 원장님 성향 분석 답변.
            </li>
            <li>
              <strong>차트 연동 시 민감정보 자동 폐기:</strong> 오케이차트 파일 연동 시 주민등록번호
              앞자리, 보험증번호, 피보험자명, 이메일, 우편번호, URL 등 불필요한 민감 6개 항목은 저장하지
              않고 즉시 폐기하며, 주소는 시/구/동 단위까지만 보관합니다.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">3. 개인정보의 암호화 및 안전성 확보 조치</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-white/80">
            <li>
              <strong>한의원별 완전 격리:</strong> 모든 데이터는 원장님 계정 단위로 분리 저장되며,
              다른 한의원이나 타 사용자에게 절대 공유·노출되지 않습니다.
            </li>
            <li>
              <strong>전송 및 저장 구간 암호화:</strong> 모든 통신은 HTTPS(TLS)로 암호화되며, 원장님
              개인화 분석·AI 기억·카드·이력서 자료는 계정별 개별 키(AES-256-GCM)로 암호화해 비공개
              저장소에 보관합니다.
            </li>
            <li>
              <strong>외부 AI 전달 시 비식별화:</strong> AI 경영 분석 기능 이용 시 실명·전화번호·주민번호
              등 개인식별정보는 자동 마스킹 처리되어 외부로 평문 전송되지 않습니다.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">4. 개인정보의 제3자 제공 및 처리 위탁</h2>
          <p>
            회사는 이용자의 동의 없이 개인정보를 제3자에게 판매하거나 제공하지 않습니다. 원활한 서비스
            운영을 위해 아래와 같이 안전한 클라우드·인증 인프라를 활용합니다.
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-white/80">
            <li>클라우드 호스팅 및 비공개 데이터베이스: Vercel Inc., Supabase Inc.</li>
            <li>간편 로그인 인증: 주식회사 카카오 (Kakao OAuth)</li>
            <li>비식별 AI 텍스트·음성 분석: Google LLC (Gemini API — 개인식별정보 제거 후 전송)</li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">5. 보유 기간, 파기 및 계정 삭제 방법</h2>
          <p>
            회원 탈퇴 또는 삭제 요청 시 원장님·직원 계정과 업로드한 모든 경영·이력서·분석 기록은
            지체 없이(최대 7영업일 이내) 복구 불가능한 방법으로 완전 파기합니다. 단, 관계 법령
            (전자상거래법 등)에 따라 보존이 필요한 결제·분쟁 기록은 법정 기간 동안만 분리 보관 후
            파기합니다.
          </p>
          <p>
            계정 및 데이터 삭제는 아래 전용 페이지에서 언제든지 직접 신청하실 수 있습니다.
          </p>
          <div className="pt-1">
            <Link
              href="/account-deletion"
              className="inline-flex items-center px-4 py-2 rounded-xl bg-amber-400 text-[#031C13] text-xs font-black hover:bg-amber-300 transition"
            >
              계정 및 데이터 삭제 신청 페이지 바로가기
            </Link>
          </div>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">6. 아동의 개인정보 보호</h2>
          <p>
            본 서비스는 한의사 원장님 및 성인 의료기관 임직원을 대상으로 하며, 만 14세 미만 아동의
            회원가입을 받지 않고 고의로 아동의 개인정보를 수집하지 않습니다.
          </p>
        </section>

        <section className="space-y-2 text-sm text-white/85 leading-relaxed p-5 rounded-2xl bg-white/[0.04] border border-white/10">
          <h2 className="text-base font-black text-emerald-300">7. 개인정보 보호책임자 및 문의처</h2>
          <p>상호: 주식회사 바른컨설팅 (바른한의원 대전본점 연계)</p>
          <p>개인정보 보호책임자: 대표자 (관리자)</p>
          <p>이메일: wei0508@naver.com</p>
          <p>대표 연락처: 010-5631-1275</p>
        </section>

        <footer className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-white/60">
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-amber-300 underline">
              로그인 화면으로
            </Link>
            <Link href="/terms" className="hover:text-amber-300 underline">
              서비스 이용약관
            </Link>
            <Link href="/account-deletion" className="hover:text-amber-300 underline">
              계정 및 데이터 삭제
            </Link>
          </div>
          <span>© 2026 (주)바른컨설팅</span>
        </footer>
      </article>
    </main>
  );
}
