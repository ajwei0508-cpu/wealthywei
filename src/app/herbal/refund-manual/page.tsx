'use client';

import React, { useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { ShieldCheck, AlertTriangle, AlertCircle, Info, Copy, FileText, Maximize2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import Image from 'next/image';

const REFUND_STAGES = [
  "1단계 : 불편·환불 사유를 먼저 경청하고 임상 안전 이상반응 여부를 최우선 확인합니다.",
  "2단계 : 복용 중 불편·이상반응(설사, 소화불량, 발진 등)이 있으면 즉시 복용을 중단시키고 원장님 재상담을 연결합니다.",
  "3단계 : 조제 전 또는 미조제 잔여분은 공정거래위원회 소비자분쟁해결기준에 따라 투명하고 신속하게 환불합니다.",
  "4단계 : 이미 개별 조제 완료된 한약은 법적·보건 기준을 차분히 안내하고, 처방 재조정·추가 케어 등 신뢰 회복 대안을 제시합니다."
];

const REFUND_CASES = [
  {
    title: "예시 1번 · 분할 처방(3제) 중 미조제 잔여분 환불 요청",
    situation: "3제 분할 패키지를 결제하신 환자분이 1제 복용 후 나머지 미조제(2·3제) 부분의 환불을 요청하는 경우",
    script: `말씀해 주셔서 감사합니다. 아직 조제에 들어가지 않은 미조제 잔여분은 당연히 공정거래위원회 소비자분쟁해결기준 및 약관에 따라 환불 도와드릴 수 있습니다.

먼저 1제 복용하시면서 컨디션 변화나 불편하신 점이 있으셨는지 여쭤봐도 될까요?
원장님께서 현재 회복 경과를 확인한 뒤 2제 진행이 꼭 필요하신지, 아니면 1제로 마무리하고 미조제 잔여분을 바로 환불 처리해 드리는 것이 환자분께 더 맞을지 편하게 상의해 드리겠습니다.

어떤 결정을 하시든 환자분께 가장 투명하고 유리한 방향으로 안내해 드리겠습니다.`
  },
  {
    title: "예시 2번 · 결제 후 조제 시작 전/초기 단순 변심 환불 요청",
    situation: "결제 다음 날 개인 사정으로 환불을 요청하는 경우 (조제 진행 여부 확인 필수)",
    script: `개인 사정이 생기셔서 마음이 쓰이실 텐데 편하게 말씀해 주세요.
먼저 탕전실에 현재 조제가 시작되었는지 바로 확인해 드리겠습니다.

1) 아직 조제 전이라면 위약금 없이 신속하게 전액 환불 처리해 드리겠습니다.
2) 이미 개별 맞춤 약재 계량·전탕이 완료된 경우에는 의약품 안전 및 재사용 불가 규정상 해당 완료분의 반환 기준을 투명하게 안내드리고, 미조제 회차와 정확한 정산 내역을 서면으로 함께 설명드리겠습니다.`
  },
  {
    title: "예시 3번 · 한약 복용 후 소화불량·속 불편 호소",
    situation: "한약 복용 중 속이 더부룩하거나 소화가 안 되어 복용 중단·환불을 문의하는 경우",
    script: `복용하시다가 속이 불편하셨다니 많이 놀라시고 힘드셨겠습니다.
불편 증상이 있으시면 우선 복용을 잠시 멈춰 주시고, 바로 원장님께 증상 내용을 전달해 드리겠습니다.

원장님과 짧은 통화 또는 내원 진료를 통해 복용량 조절(예: 식후 복용/희석 복용), 위장 부담 완화 처방 변경, 또는 향후 계속 복용이 적합한지 의학적으로 먼저 점검해 드리겠습니다.
복용 중단이 필요하다고 판단되거나 아직 조제되지 않은 잔여 회차가 있다면 관련 기준에 따라 정중하고 투명하게 안내드리겠습니다.`
  },
  {
    title: "예시 4번 · 한약 복용 후 설사·발진 등 이상반응 호소 (임상 안전 최우선)",
    situation: "한약 복용 중 설사가 지속되거나 피부 발진·어지러움 등 이상반응을 호소하는 경우",
    script: `[임상 안전 최우선 안내]
불편을 드려 정말 죄송합니다. 설사나 발진 등의 증상은 절대 참고 계속 드시지 마시고, 지금 즉시 한약 복용을 중단해 주세요.

지금 바로 원장님께 증상(횟수, 시작 시점, 동반 증상 여부)을 공유드려 빠르게 재진/통화 상담을 연결해 드리겠습니다. 탈수나 악화 징후(고열, 심한 복통, 호흡곤란 등)가 있을 경우 즉시 의료기관 진료를 받으셔야 합니다.

원장님 확인 후 처방 재조정, 중단 및 미조제분 환불 등 환자분 건강과 신뢰 회복을 최우선으로 조치해 드리겠습니다.`
  },
  {
    title: "예시 5번 · 당일 결제 직후(조제 전) 즉시 환불 요청",
    situation: "수납 직후 조제·전탕에 들어가기 전에 즉시 환불을 요청하는 경우",
    script: `결제 직후 조제 전 단계이므로 별도 절차나 지연 없이 즉시 전액 환불 처리해 드립니다. (카드 결제 시 당일 승인 취소, 계좌이체 시 확인 후 즉시 반환)`
  }
];

export default function HerbalRefundManualPage() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("대응 스크립트가 복사되었습니다.");
  };

  return (
    <DashboardLayout>
      <div className="p-8 max-w-5xl mx-auto min-h-[calc(100vh-4rem)]">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center shadow-sm border border-emerald-500/20">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white tracking-tight">한약 이상반응 · 환불 신뢰 대응 매뉴얼</h1>
              <p className="text-emerald-300/80 text-xs font-bold mt-1">
                공정거래위원회 소비자분쟁해결기준 · 임상 안전 최우선 원칙 적용 완료 (2026-12 개정)
              </p>
            </div>
          </div>
        </div>

        {/* Safety & Compliance Warning Banner */}
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-6 mb-8">
          <h2 className="text-amber-300 font-bold text-lg mb-4 flex items-center gap-2">
            <AlertTriangle size={20} />
            환자 안전 · 신뢰 회복 4단계 (소비자분쟁해결기준 준수)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {REFUND_STAGES.map((stage, idx) => (
              <div key={idx} className="bg-black/30 px-4 py-3 rounded-xl border border-amber-500/15 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold text-sm shrink-0 mt-0.5">
                  {idx + 1}
                </div>
                <span className="text-white/90 text-sm font-medium leading-relaxed">{stage.split(' : ')[1] || stage}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-amber-200/80 mt-4 leading-relaxed">
            ※ 주의: 이상반응(설사·소화불량·발진·황달 등)을 &ldquo;노폐물 배출/명현현상&rdquo;이라며 복용 지속을 권유하는 행위는 중대한 임상 안전·의료분쟁 리스크입니다. 반드시 <strong>즉시 복용 중단 후 원장님 재진</strong>으로 연결하세요.
          </p>
        </div>

        {/* Legal Reference Section */}
        <div className="mb-10">
          <h2 className="text-xl font-bold text-amber-300 mb-4 flex items-center gap-2">
            <FileText size={20} />
            참고 자료 (개별 조제 의약품 기준 · 최신 고시 대조 필수)
          </h2>
          <p className="text-white/60 text-sm mb-4">
            아래 첨부 자료는 과거 참고 자료입니다. 실제 분쟁 시에는 반드시 최신 <strong>보건복지부 유권해석 및 공정거래위원회 소비자분쟁해결기준</strong>을 함께 확인하세요. (조제 전/미조제 잔여분은 환불 가능)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div
              onClick={() => setSelectedImage('/images/refund_evidence_1.png')}
              className="relative bg-white rounded-xl overflow-hidden cursor-pointer group border border-white/10 hover:border-amber-400 transition-colors shadow-lg"
            >
              <Image src="/images/refund_evidence_1.png" alt="참고 자료 1" width={800} height={600} className="w-full h-auto object-contain" />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div className="bg-black/80 text-white px-4 py-2 rounded-full flex items-center gap-2 font-bold text-sm">
                  <Maximize2 size={16} /> 크게 보기
                </div>
              </div>
            </div>
            <div
              onClick={() => setSelectedImage('/images/refund_evidence_2.png')}
              className="relative bg-white rounded-xl overflow-hidden cursor-pointer group border border-white/10 hover:border-amber-400 transition-colors shadow-lg"
            >
              <Image src="/images/refund_evidence_2.png" alt="참고 자료 2" width={800} height={1200} className="w-full h-[300px] object-cover object-top" />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div className="bg-black/80 text-white px-4 py-2 rounded-full flex items-center gap-2 font-bold text-sm">
                  <Maximize2 size={16} /> 크게 보기
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Cases */}
        <div className="space-y-6 pb-10">
          {REFUND_CASES.map((caseItem, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              className="bg-[#031C13] rounded-2xl overflow-hidden border border-white/10 shadow-lg"
            >
              <div className="bg-black/40 px-6 py-4 border-b border-white/5 flex items-center gap-3">
                <AlertCircle className="text-amber-400 w-5 h-5 shrink-0" />
                <h3 className="text-amber-300 font-bold text-lg">{caseItem.title}</h3>
              </div>
              <div className="p-6">
                <div className="mb-5 bg-white/5 p-4 rounded-xl border border-white/10">
                  <div className="flex items-center gap-2 text-white/50 text-xs font-bold mb-2">
                    <Info size={14} />
                    상황
                  </div>
                  <p className="text-white/90 font-medium">{caseItem.situation}</p>
                </div>

                <div className="relative bg-emerald-950/30 p-5 rounded-xl border border-emerald-900/50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-emerald-400 text-xs font-bold bg-emerald-500/10 px-2 py-1 rounded-md">권장 응대 스크립트</span>
                    <button
                      onClick={() => handleCopy(caseItem.script)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
                    >
                      <Copy size={14} />
                      복사하기
                    </button>
                  </div>
                  <pre className="text-emerald-100/90 text-[15px] whitespace-pre-wrap font-sans leading-relaxed">
                    {caseItem.script}
                  </pre>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Image Modal */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-sm"
            onClick={() => setSelectedImage(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="absolute top-4 right-4 z-50">
                <button
                  onClick={() => setSelectedImage(null)}
                  className="w-10 h-10 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center backdrop-blur-md transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="overflow-auto w-full h-full p-2 bg-zinc-100 flex items-start justify-center">
                <Image src={selectedImage} alt="확대 이미지" width={1200} height={1600} className="w-full h-auto object-contain" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
