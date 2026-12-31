import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "서비스 이용약관 | 바른 아지트 (원지트)",
  description: "(주)바른컨설팅 한의원 AI 경영 관리 앱 서비스 이용약관",
};

export default function TermsOfServicePage() {
  return (
    <main className="min-h-screen bg-[#031C13] text-white px-5 py-10 md:py-14">
      <article className="max-w-3xl mx-auto space-y-8">
        <header className="space-y-3 border-b border-white/10 pb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
            (주)바른컨설팅 · 공개 법률 문서
          </div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight">
            서비스 이용약관
          </h1>
          <p className="text-xs text-white/60">
            시행일: 2026년 12월 31일 · 운영사: 주식회사 바른컨설팅
          </p>
        </header>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">제1조 (목적 및 서비스의 성격)</h2>
          <p>
            본 약관은 주식회사 바른컨설팅(이하 &ldquo;회사&rdquo;)이 제공하는 한의원 AI 경영·교육·운영
            관리 서비스(이하 &ldquo;서비스&rdquo;)의 이용 조건 및 절차, 회사와 회원의 권리·의무를
            규정합니다.
          </p>
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-100 leading-relaxed">
            <strong>중요 고지 (의료기기 및 진료행위 비해당):</strong> 본 서비스는 한의원 원장님과
            소속 임직원의 경영 분석, 재내원 일정 관리, 직원 교육, 행정 효율화를 돕는{' '}
            <strong>업무·경영 보조 소프트웨어</strong>입니다. 환자에 대한 직접적인 의학적 진단·처방·치료를
            대신하는 의료기기가 아니며, 모든 최종 임상 및 경영 판단의 책임은 자격을 갖춘 의료인(원장님)에게
            있습니다.
          </div>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">제2조 (이용자격 및 승인)</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-white/80">
            <li>원장님 회원은 본인 인증 로그인 후 회사의 승인을 거쳐 승인된 기능 범위를 이용합니다.</li>
            <li>직원 회원은 소속 한의원 원장님이 발급한 초대 코드를 통해 제한된 교육·업무 보조 화면만 이용합니다.</li>
            <li>타인의 계정을 도용하거나 허위 정보를 입력한 경우 이용이 제한될 수 있습니다.</li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">제3조 (의료법 및 개인정보보호 준수 의무)</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-white/80">
            <li>
              회원은 서비스가 제안하는 문자·안내문·마케팅 초안을 실제 발송·게시하기 전 반드시
              의료법 제56조(의료광고 금지 규정) 및 개인정보보호법 준수 여부를 직접 확인해야 합니다.
            </li>
            <li>
              회원은 환자의 적법한 동의 없이 영리 목적의 광고성 메시지를 무단 발송해서는 안 되며,
              이상반응 발생 시 항상 안전한 임상 지침에 따라 대응해야 합니다.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">제4조 (AI 분석 결과 및 지식재산권)</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-white/80">
            <li>
              서비스 내 AI 경영 조언, 성향 추정 결과(정식 심리검사 아님), 미래 예측 수치는 원장님의
              의사결정을 돕기 위한 참고 자료이며 특정 매출이나 결과를 보장하지 않습니다.
            </li>
            <li>
              서비스의 소프트웨어, 디자인, 교육 콘텐츠에 대한 권리는 회사에 귀속되며, 회원이 입력·업로드한
              개별 한의원 데이터의 소유권은 해당 회원에게 있습니다.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-white/85 leading-relaxed">
          <h2 className="text-lg font-black text-amber-300">제5조 (이용 해지 및 계정 삭제)</h2>
          <p>
            회원은 언제든지 앱 또는 웹의{' '}
            <Link href="/account-deletion" className="text-amber-300 underline font-bold">
              계정 및 데이터 삭제 페이지
            </Link>
            를 통해 이용 계약 해지 및 보관 데이터 영구 삭제를 요청할 수 있습니다.
          </p>
        </section>

        <footer className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-white/60">
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-amber-300 underline">
              로그인 화면으로
            </Link>
            <Link href="/privacy" className="hover:text-amber-300 underline">
              개인정보처리방침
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
