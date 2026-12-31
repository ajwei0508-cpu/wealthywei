"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ShieldAlert, CheckCircle2, Mail, Trash2 } from "lucide-react";

export default function AccountDeletionPage() {
  const { data: session, status } = useSession();
  const [reason, setReason] = useState("");
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAuthenticatedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmChecked || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/account/deletion-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: reason.trim().slice(0, 500),
          confirmed: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "삭제 요청 접수 중 오류가 발생했습니다.");
      }
      setSubmittedRef(data.requestId || "RECEIVED");
    } catch (err: any) {
      setErrorMsg(err?.message || "요청 접수에 실패했습니다. 아래 이메일로 문의해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#031C13] text-white px-5 py-10 md:py-14">
      <article className="max-w-2xl mx-auto space-y-8">
        <header className="space-y-3 border-b border-white/10 pb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs font-bold">
            <ShieldAlert size={14} /> 계정 및 데이터 영구 삭제 안내
          </div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight">
            바른 아지트 계정 및 데이터 삭제 요청
          </h1>
          <p className="text-xs text-white/65 leading-relaxed">
            (주)바른컨설팅이 운영하는 바른 아지트(원지트) 앱 및 웹 서비스 회원은 언제든지 본인 계정과
            저장된 모든 데이터의 영구 삭제를 요청할 수 있습니다.
          </p>
        </header>

        {/* 삭제 범위 안내 (Google Play 필수 명시 항목) */}
        <section className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3 text-sm">
          <h2 className="text-base font-black text-amber-300">삭제되는 데이터 및 처리 기한</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-white/80 leading-relaxed">
            <li>
              <strong>즉시~최대 7영업일 이내 영구 파기:</strong> 원장님/직원 계정 정보(이메일,
              이름, 한의원명, 연락처), AI 경영 파트너 대화 및 성향 분석 기록, 직업찾기 나 설명서,
              업로드한 차트/재내원/카드/채용 지원자 데이터 전체.
            </li>
            <li>
              <strong>법령상 분리 보관 항목:</strong> 유료 결제·환불 분쟁 기록이 있는 경우에 한해
              전자상거래 등에서의 소비자보호에 관한 법률에 따라 최대 5년간 별도 분리 보관 후 자동
              파기합니다.
            </li>
          </ul>
        </section>

        {/* 방법 1: 로그인된 회원 1클릭 접수 */}
        <section className="p-6 rounded-2xl bg-[#06261B] border border-emerald-400/30 space-y-4">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Trash2 size={17} className="text-rose-400" />
            방법 1. 앱·웹 로그인 상태에서 바로 삭제 요청하기
          </h2>

          {status === "authenticated" && session?.user ? (
            submittedRef ? (
              <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-100 space-y-1.5">
                <p className="font-black text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 size={15} /> 계정 삭제 요청이 정상적으로 접수되었습니다.
                </p>
                <p>접수 번호: {submittedRef}</p>
                <p>
                  담당자 확인 후 최대 7영업일 이내에 모든 계정 및 암호화 데이터를 영구 파기하고
                  등록된 이메일로 완료 안내를 보내 드립니다.
                </p>
              </div>
            ) : (
              <form onSubmit={handleAuthenticatedSubmit} className="space-y-4 text-xs">
                <p className="text-white/75">
                  현재 로그인 계정:{' '}
                  <strong className="text-amber-300">
                    {session.user.email || session.user.name}
                  </strong>
                </p>
                <div className="space-y-1.5">
                  <label className="block font-bold text-white/80">
                    탈퇴·삭제 사유 (선택)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="서비스 개선에 참고할 의견을 남겨 주실 수 있습니다."
                    className="w-full p-3 rounded-xl bg-black/35 border border-white/15 text-white placeholder:text-white/30"
                  />
                </div>
                <label className="flex items-start gap-2.5 cursor-pointer text-white/85">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    className="mt-0.5 accent-rose-500"
                  />
                  <span>
                    계정 삭제 완료 후 저장된 분석 기록·차트·대화 내역은 복구할 수 없음을 확인했으며,
                    영구 삭제를 요청합니다.
                  </span>
                </label>
                {errorMsg && (
                  <p className="text-rose-300 font-bold">{errorMsg}</p>
                )}
                <button
                  type="submit"
                  disabled={!confirmChecked || submitting}
                  className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white font-black transition cursor-pointer"
                >
                  {submitting ? "접수 중..." : "계정 및 모든 데이터 영구 삭제 요청"}
                </button>
              </form>
            )
          ) : (
            <div className="space-y-3 text-xs text-white/75">
              <p>
                로그인하신 뒤 이 페이지를 다시 여시면 본인 확인 후 버튼 한 번으로 삭제 요청을
                접수하실 수 있습니다.
              </p>
              <Link
                href="/"
                className="inline-flex items-center px-4 py-2 rounded-xl bg-amber-400 text-[#031C13] font-black hover:bg-amber-300 transition"
              >
                로그인하러 가기
              </Link>
            </div>
          )}
        </section>

        {/* 방법 2: 비로그인 이메일/연락처 직접 접수 */}
        <section className="p-6 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3 text-xs text-white/80 leading-relaxed">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Mail size={16} className="text-amber-300" />
            방법 2. 로그인 없이 이메일로 삭제 요청하기
          </h2>
          <p>
            앱을 이미 삭제했거나 로그인이 어려운 경우, 가입 시 사용하신 이메일 또는 휴대폰 번호와
            한의원명을 적어 아래 공식 메일로 보내 주시면 본인 확인 후 동일하게 영구 삭제해 드립니다.
          </p>
          <div className="p-3.5 rounded-xl bg-black/35 border border-white/10 space-y-1">
            <p>
              <strong>접수 이메일:</strong>{' '}
              <a
                href="mailto:wei0508@naver.com?subject=%5B%EB%B0%94%EB%A5%B8%20%EC%95%84%EC%A7%80%ED%8A%B8%5D%20%EA%B3%84%EC%A0%95%20%EB%B0%8F%20%EB%8D%B0%EC%9D%B4%ED%84%B0%20%EC%82%AD%EC%A0%9C%20%EC%9A%94%EC%B2%AD"
                className="text-amber-300 underline"
              >
                wei0508@naver.com
              </a>
            </p>
            <p>
              <strong>전화 문의:</strong> 010-5631-1275 ((주)바른컨설팅 개인정보보호 담당)
            </p>
          </div>
        </section>

        <footer className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-white/60">
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-amber-300 underline">
              로그인 화면으로
            </Link>
            <Link href="/privacy" className="hover:text-amber-300 underline">
              개인정보처리방침
            </Link>
            <Link href="/terms" className="hover:text-amber-300 underline">
              서비스 이용약관
            </Link>
          </div>
          <span>© 2026 (주)바른컨설팅</span>
        </footer>
      </article>
    </main>
  );
}
