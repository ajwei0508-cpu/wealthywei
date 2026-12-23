'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Activity, 
  Stethoscope, 
  Car, 
  ChevronRight, 
  ClipboardCopy, 
  CheckCircle2, 
  Sparkles,
  Search,
  FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/DashboardLayout';

const CHART_DATA = [
  {
    category: "근골격계 (척추/상지)",
    icon: <Activity className="w-5 h-5" />,
    items: [
      {
        title: "허리",
        content: "오적산 1일\n기기구술 = 명문\n자락관법 = 신수 환도\nir = 허리\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 [약침 종류·실제 투여 용량 확인 기재 예: 0.4cc] 허리\n변증료 맥현 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내\n\n추나요법: [※ 실제 시행한 기법만 선택 기재 — 미시행 기법 일괄 복사 금지! 예: 단순추나 요추 신연 / 좌단족 교정 등]"
      },
      {
        title: "어깨",
        content: "구미강활탕 1일\n기기구술 = 대추\n자락관법 = 풍지 견정\nir = 어깨\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 [약침 종류·실제 투여 용량 확인 기재 예: 0.4cc] 어깨\n변증료 맥현 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내\n\n추나요법: [※ 실제 시행한 기법만 선택 기재 — 미시행 기법 일괄 복사 금지!]"
      },
      {
        title: "어깨관절 (회전근개 오십견)",
        content: "구미강활탕 1일\n기기구술 = 견우\n자락관법 = 견정 노수\nir = 어깨\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 황련해독탕 [실제 투여 용량 확인 기재] 어깨\n변증료 맥현 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내\n\n추나요법: [※ 실제 시행한 기법만 선택 기재 — 미시행 기법 일괄 복사 금지!]"
      },
      {
        title: "팔꿈치",
        content: "구미강활탕 1일\n기기구술 = 곡지\n자락관법 = 수삼리\nir = 팔꿈치\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 황련해독탕 [실제 투여 용량 확인 기재] 팔꿈치\n변증료 맥현 윤택설\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내"
      },
      {
        title: "손목",
        content: "구미강활탕 1일\n기기구술 = 외관\n자락관법 = 양지\nir = 손목\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 황련해독탕 [실제 투여 용량 확인 기재] 손목\n변증료 맥현 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내"
      },
      {
        title: "엄지손가락관절",
        content: "구미강활탕 1일\n기기구술 = 태연\n자락관법 = 어제\nir = 손가락\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 황련해독탕 [실제 투여 용량 확인 기재] 엄지손가락\n변증료 맥현 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내"
      }
    ]
  },
  {
    category: "근골격계 (하지)",
    icon: <Activity className="w-5 h-5" />,
    items: [
      {
        title: "무릎",
        content: "구미강활탕 1일\n기기구술 = 슬안\n자락관법 = 슬안\nir = 무릎\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 황련해독탕 [실제 투여 용량 확인 기재] 무릎\n변증료 맥현 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내\n\n추나요법: [※ 실제 시행한 기법만 선택 기재 — 미시행 기법 일괄 복사 금지!]"
      },
      {
        title: "발목",
        content: "구미강활탕 1일\n기기구술 = 해계\n자락관법 = 구허\nir = 발목\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 황련해독탕 [실제 투여 용량 확인 기재] 발목\n변증료 맥현 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내"
      },
      {
        title: "아킬레스 종골",
        content: "구미강활탕 1일\n기기구술 = 아킬레스건\n자락관법 = 종골\nir = 발\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 [약침 종류·실제 투여 용량 확인 기재 예: 0.4cc] 종골\n변증료 맥약 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내"
      },
      {
        title: "발바닥",
        content: "구미강활탕 1일\n기기구술 = 연곡\n자락관법 = 연곡\nir = 발\n일회용부항컵 [사용 개수 기재 예: 4개]\n수양명경경락검사\n약침 황련해독탕 [실제 투여 용량 확인 기재] 발바닥\n변증료 맥약 백태\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내"
      },
      {
        title: "종아리",
        content: "구미강활탕 1일\n기기구술 = 승산\n자락관법 = 승근\nir = 종아리\n변증료 맥현 백태\n수양명경경락검사\n약침 [약침 종류·실제 투여 용량 확인 기재 예: 0.4cc]\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내"
      }
    ]
  },
  {
    category: "내과 및 기타 질환",
    icon: <Stethoscope className="w-5 h-5" />,
    items: [
      {
        title: "부종",
        content: "[부종 개별 변증 기록 필수 — 부종 부위·발생 시점·악화 요인 기재]\n기기구술 = 수분 / 족삼리\n처방 예시 = 오령산 또는 환자 변증에 따른 보험제제 [실제 처방 기재]\n변증료 맥침/활 백태\n수양명경경락검사\n침 뜸 부항 시술 / 시술부 소독함 / 경과에 따라 추가 검사 및 치료 필요 안내"
      },
      {
        title: "두통",
        content: "[두통 개별 변증 기록 필수 — 통증 부위(전두/측두/후두)·양상·동반 증상 기재]\n기기구술 = 백회 / 합곡\n처방 예시 = 천궁다조산 또는 구미강활탕 [실제 처방 기재]\n변증료 맥현\n수양명경경락검사\n침 뜸 부항 시술 / 시술부 소독함 / 신경학적 적신호(갑작스러운 극심한 두통 등) 감별 확인"
      },
      {
        title: "소화불량",
        content: "[소화불량 개별 변증 기록 필수 — 식후 더부룩함/속쓰림/구역·대변 상태 기재]\n기기구술 = 중완\n처방 예시 = 반하사심탕 3일 [실제 처방 기재]\n변증료 맥활 백태\n수양명경경락검사\n침 뜸 부항 시술 / 시술부 소독함 / 경과에 따라 추가 검사 및 치료 필요 안내"
      },
      {
        title: "구안와사",
        content: "기기구술 = 합곡\n변증료 맥현 간실\n수양명경경락검사\n약침 [약침 종류·실제 투여 용량 확인 기재 예: 0.4cc] 안면\n자락관법 = 예풍\n구미강활탕 1일 [환자 단계/변증에 따라 조정]\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 확인 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내"
      }
    ]
  },
  {
    category: "자동차보험 (자보)",
    icon: <Car className="w-5 h-5" />,
    items: [
      {
        title: "자보 (어깨 허리)",
        content: "기기구술 = 명문\n자락관법 = 신수 환도 풍지 견정\nir = 허리\n일회용부항컵 [실제 사용 개수 기재 예: 6개]\n약침 [약침 종류·실제 투여 용량 확인 기재 예: 0.4cc] 허리 목\n당귀수산 가감 [처방 일수·첩수 기재] 통증 및 어혈 치료 목적\n수양명경경락검사\n변증료 맥현\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내\n추나요법: [※ 실제 시행한 기법·부위만 개별 기재 — 일괄 복사 금지 (심평원 삭감 최우선 대상)]\n\n일당귀 3 / 작약 2 / 오약 2 / 향부자 2 / 홍화 2 / 도인 2 / 계지 1 / 감초 2 / 대추 2 / 생강 2 / 갈근 3 / 마황 2"
      },
      {
        title: "자보 (허리)",
        content: "기기구술 = 명문\n자락관법 = 신수 환도\nir = 허리\n일회용부항컵 [실제 사용 개수 기재 예: 6개]\n약침 [약침 종류·실제 투여 용량 확인 기재 예: 0.4cc] 허리\n당귀수산 가감 [처방 일수·첩수 기재] 통증 및 어혈 치료 목적\n수양명경경락검사\n변증료 맥현\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내\n추나요법: [※ 실제 시행한 기법·부위만 개별 기재 — 일괄 복사 금지 (심평원 삭감 최우선 대상)]\n\n일당귀 3 / 작약 2 / 오약 2 / 향부자 2 / 홍화 2 / 도인 2 / 계지 1 / 감초 2 / 대추 2 / 생강 2 / 갈근 3 / 마황 2"
      },
      {
        title: "자보 (어깨)",
        content: "기기구술 = 대추\n자락관법 = 풍지 견정\nir = 어깨\n일회용부항컵 [실제 사용 개수 기재 예: 6개]\n약침 [약침 종류·실제 투여 용량 확인 기재 예: 0.4cc] 목 대추 견정혈\n당귀수산 가감 [처방 일수·첩수 기재] 통증 및 어혈 치료 목적\n수양명경경락검사\n변증료 맥현\n침 뜸 부항 시술 / 시술부 소독함 / 자침깊이 최대 근막층까지 시술 / 초진 진단이며 경과에 따라 추가 검사 및 치료 필요 안내\n추나요법: [※ 실제 시행한 기법·부위만 개별 기재 — 일괄 복사 금지 (심평원 삭감 최우선 대상)]\n\n일당귀 3 / 작약 2 / 오약 2 / 향부자 2 / 홍화 2 / 도인 2 / 계지 1 / 감초 2 / 대추 2 / 생강 2 / 갈근 3 / 마황 2"
      }
    ]
  }
];

export default function ChartingTemplatesPage() {
  const [selectedItem, setSelectedItem] = useState(CHART_DATA[0].items[0]);
  const [searchTerm, setSearchTerm] = useState("");
  const [copied, setCopied] = useState(false);

  const handleCopy = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      toast.success("차팅 내용이 복사되었습니다.");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error("복사에 실패했습니다.");
    }
  };

  const filteredData = CHART_DATA.map(category => ({
    ...category,
    items: category.items.filter(item => 
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
      item.content.toLowerCase().includes(searchTerm.toLowerCase())
    )
  })).filter(category => category.items.length > 0);

  return (
    <DashboardLayout>
      <div className="p-6 max-w-7xl mx-auto h-[calc(100vh-2rem)] flex flex-col">
        {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 bg-emerald-500/10 text-amber-400 rounded-lg">
              <FileText className="w-6 h-6" />
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white">질환별 스마트 차팅</h1>
          </div>
          <p className="text-white/50 text-sm pl-12">클릭 한 번으로 원장님의 차팅 내용을 복사하여 EMR에 바로 적용하세요.</p>
        </div>
        
        {/* Search */}
        <div className="relative w-72">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-white/40" />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-3 py-2.5 border border-white/10 rounded-xl leading-5 bg-white/5 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-600 sm:text-sm transition-all shadow-sm"
            placeholder="질환명 또는 차팅 내용 검색..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="mb-4 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs leading-relaxed">
        <strong>⚠️ 심평원 삭감 예방 필수 안내:</strong> 이 템플릿은 작성 참고용 초안입니다. <strong>추나요법 기법·약침 용량(cc)·부항컵 개수·처방 일수</strong>는 반드시 <strong>해당 환자에게 실제 시행한 내역만 개별 확인 후 수정 기재</strong>하세요. 미시행 기법을 일괄 복사하면 심사 삭감 및 현지조사 위험이 발생합니다.
      </div>

      <div className="flex-1 flex gap-6 overflow-hidden">
        {/* Left Sidebar - Categories & Items */}
        <div className="w-1/3 flex flex-col bg-white/5 rounded-2xl shadow-sm border border-white/5 overflow-hidden">
          <div className="p-4 bg-white/10 border-b border-white/5">
            <h2 className="font-bold text-white/80 text-sm">차팅 분류</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-6">
            {filteredData.length === 0 ? (
              <div className="text-center text-white/40 py-10 text-sm">
                검색 결과가 없습니다.
              </div>
            ) : (
              filteredData.map((category, catIdx) => (
                <div key={catIdx} className="space-y-2">
                  <div className="flex items-center gap-2 px-3 py-1">
                    <div className="text-amber-500">
                      {category.icon}
                    </div>
                    <h3 className="font-bold text-white/90 text-sm">{category.category}</h3>
                  </div>
                  <div className="space-y-1">
                    {category.items.map((item, itemIdx) => (
                      <button
                        key={itemIdx}
                        onClick={() => setSelectedItem(item)}
                        className={`w-full text-left px-4 py-3 rounded-xl flex items-center justify-between transition-all group ${
                          selectedItem.title === item.title 
                            ? 'bg-amber-500/10 border border-emerald-500/20 shadow-sm' 
                            : 'hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <span className={`text-sm font-medium ${selectedItem.title === item.title ? 'text-amber-300 font-bold' : 'text-white/70 group-hover:text-white'}`}>
                          {item.title}
                        </span>
                        <ChevronRight className={`w-4 h-4 ${selectedItem.title === item.title ? 'text-amber-500' : 'text-gray-300 group-hover:text-white/50'}`} />
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Panel - Content Detail */}
        <div className="w-2/3 bg-white/5 rounded-2xl shadow-sm border border-white/5 flex flex-col relative overflow-hidden">
          {/* Top Decorative bar */}
          <div className="h-1.5 w-full bg-gradient-to-r from-blue-400 to-indigo-500"></div>
          
          <div className="p-8 flex-1 flex flex-col">
            <div className="flex items-start justify-between mb-8">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-bold mb-3 border border-amber-500/20">
                  <Sparkles className="w-3.5 h-3.5" />
                  스마트 차팅 템플릿
                </span>
                <h2 className="text-2xl font-bold text-white">{selectedItem.title}</h2>
              </div>
              <button
                onClick={() => handleCopy(selectedItem.content)}
                className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-all shadow-sm ${
                  copied 
                    ? 'bg-green-50 text-green-700 border border-green-200' 
                    : 'bg-[#031C13] text-white hover:bg-[#042418] hover:shadow-md'
                }`}
              >
                {copied ? <CheckCircle2 className="w-5 h-5" /> : <ClipboardCopy className="w-5 h-5" />}
                {copied ? '복사 완료!' : '차팅 복사하기'}
              </button>
            </div>

            <div className="flex-1 bg-white/5 rounded-2xl border border-white/10 p-6 relative group overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                <FileText className="w-32 h-32" />
              </div>
              <pre className="text-white/80 font-medium whitespace-pre-wrap font-sans text-[15px] leading-relaxed relative z-10 h-full overflow-y-auto custom-scrollbar pr-4">
                {selectedItem.content}
              </pre>
            </div>
          </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
