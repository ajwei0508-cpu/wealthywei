// Canonical 5-Layer Personality Profiling Schema, Validation & Presets
// Single source of truth shared across Local Engine, Hybrid API Server, and Korean Web UI

export const TRAIT_DEFINITIONS = [
  {
    key: "analyticalDepth",
    label: "생각하고 따져보는 깊이",
    lowLabel: "느낌과 감각으로 빠르게 판단하기",
    highLabel: "근거와 숫자로 차근차근 따져보기",
    description: "문제가 생겼을 때 감각과 직감으로 빠르게 감을 잡는 편인지, 자료와 근거를 꼼꼼히 분석하는 편인지 알려주세요."
  },
  {
    key: "extraversion",
    label: "사람과 어울릴 때의 에너지",
    lowLabel: "혼자 조용히 깊이 집중하기",
    highLabel: "사람들과 어울리며 소통하기",
    description: "혼자 조용히 집중할 때 힘이 나는 편인지, 여러 사람과 이야기를 나누고 어울릴 때 힘이 나는 편인지 선택해 보세요."
  },
  {
    key: "structurePreference",
    label: "정해진 계획 vs 자유로운 방식",
    lowLabel: "자유롭고 유연하게 일하기",
    highLabel: "정해진 순서와 계획대로 일하기",
    description: "상황에 따라 자유롭게 움직이는 걸 좋아하는지, 미리 정해진 규칙과 계획표가 있을 때 마음이 편한지 알려주세요."
  },
  {
    key: "executionVsPersuasion",
    label: "직접 만들기 vs 사람 이끌기",
    lowLabel: "사람을 설득하고 분위기를 이끌기",
    highLabel: "내 손으로 직접 만들고 해결하기",
    description: "사람들과 소통하며 설득하고 이끄는 일에서 보람을 느끼는지, 직접 손으로 결과물을 완성할 때 더 뿌듯한지 골라주세요."
  },
  {
    key: "riskTolerance",
    label: "안정 선호 vs 새로운 도전",
    lowLabel: "안전하고 확실한 길 선호",
    highLabel: "불확실해도 큰 도전 선호",
    description: "예측 가능하고 마음이 놓이는 안정적인 길과, 조금 불안하더라도 크게 성장할 수 있는 도전 중 어디에 더 가까운가요?"
  },
  {
    key: "empathyVsObjectivity",
    label: "객관적 효율 vs 따뜻한 공감",
    lowLabel: "객관적인 기준과 효율이 먼저",
    highLabel: "사람의 마음과 관계 배려가 먼저",
    description: "결정을 내릴 때 사실과 효율을 먼저 챙기는 편인지, 함께하는 사람의 감정과 마음을 먼저 살피는 편인지 알려주세요."
  },
  {
    key: "convergentVsDivergent",
    label: "꼼꼼한 완성 vs 새로운 아이디어",
    lowLabel: "하나를 끝까지 꼼꼼하게 완성하기",
    highLabel: "새로운 아이디어를 넓게 펼치기",
    description: "이미 있는 방법을 완성도 높게 다듬는 걸 잘하는지, 색다른 아이디어를 떠올리고 이것저것 연결하는 걸 좋아하는지 선택해 보세요."
  },
  {
    key: "craftDepthVsBreadth",
    label: "여러 분야 연결 vs 한 우물 깊게 파기",
    lowLabel: "여러 분야를 두루 넓게 연결하기",
    highLabel: "한 분야를 끝까지 깊이 파고들기",
    description: "다양한 분야를 넘나들며 넓게 다루는 편인지, 한 가지 전문 분야를 남들보다 훨씬 깊게 파는 장인 스타일인지 알려주세요."
  }
];

export const TRAIT_KEYS = TRAIT_DEFINITIONS.map((t) => t.key);

export const SJ_SCENARIOS = [
  {
    key: "sj_ambiguous_project",
    title: "1. 방향이 뚜렷하지 않은 새 일을 맡았을 때",
    prompt: "'앞으로 우리 팀이 잘할 수 있는 새 먹거리를 찾아보자'라는 막연한 과제가 주어졌어요. 가장 먼저 어떤 행동부터 하실 것 같나요?",
    options: {
      A: {
        label: "자료와 숫자를 먼저 모아 핵심 문제를 차근차근 정리해 봐요",
        description: "혼자 집중해서 문제의 원인과 확인해 볼 기준을 깔끔하게 정리한 뒤 공유해요.",
        traitDeltas: { analyticalDepth: 10, structurePreference: 8, executionVsPersuasion: 6, convergentVsDivergent: -4 },
        workStyleSignals: ["strategic_analyst", "systems_architect"],
        riskSignal: "low"
      },
      B: {
        label: "함께 일하는 사람들과 고객을 먼저 만나 이야기를 들어봐요",
        description: "현장의 생생한 목소리를 듣고 모두가 고개를 끄덕일 방향을 설득해 가요.",
        traitDeltas: { extraversion: 10, executionVsPersuasion: -10, empathyVsObjectivity: 6 },
        workStyleSignals: ["consensus_leader", "revenue_driver"],
        riskSignal: "medium"
      },
      C: {
        label: "긴 계획보다 이틀 안에 작게라도 직접 만들어 시험해 봐요",
        description: "일단 부딪혀서 시장과 사람들의 실제 반응을 빠르게 확인하는 편이에요.",
        traitDeltas: { riskTolerance: 10, structurePreference: -10, convergentVsDivergent: 8, executionVsPersuasion: 6 },
        workStyleSignals: ["creative_explorer", "autonomous_builder"],
        riskSignal: "high"
      },
      D: {
        label: "이미 잘 된 사례를 찾아보고 안전한 순서표를 먼저 만들어요",
        description: "검증된 사례와 조심할 점을 정리해서 실수 없이 시작할 기반을 다져요.",
        traitDeltas: { structurePreference: 10, riskTolerance: -8, analyticalDepth: 6, convergentVsDivergent: -6 },
        workStyleSignals: ["systems_architect", "strategic_analyst"],
        riskSignal: "low"
      }
    }
  },
  {
    key: "sj_team_conflict",
    title: "2. 숫자(결과)와 함께 일하는 사람의 마음이 부딪힐 때",
    prompt: "숫자만 보면 당장 접어야 하는 일인데, 담당 팀원들은 오래 애정을 쏟았고 고객 관계도 있다며 조금만 더 해보자고 간절히 원해요.",
    options: {
      A: {
        label: "숫자와 현실적인 이유를 솔직하게 설명하고 원칙대로 정리해요",
        description: "당장은 마음이 불편하더라도 팀 전체의 시간과 비용을 지키는 객관적인 결정을 내려요.",
        traitDeltas: { empathyVsObjectivity: -12, analyticalDepth: 8, structurePreference: 4 },
        workStyleSignals: ["strategic_analyst"],
        riskSignal: "medium"
      },
      B: {
        label: "팀원들과 한 명씩 따로 대화하며 마음을 다독이고 다음 역할을 함께 찾아요",
        description: "일은 정리하더라도 그동안의 노고가 헛되지 않게 다음 방향을 부드럽게 이끌어 줘요.",
        traitDeltas: { empathyVsObjectivity: 10, extraversion: 8, executionVsPersuasion: -8 },
        workStyleSignals: ["consensus_leader", "human_caretaker"],
        riskSignal: "low"
      },
      C: {
        label: "핵심만 남긴 2주짜리 작은 수정 실험을 제안해 한 번 더 확인해 봐요",
        description: "무조건 중단하거나 계속하기보다, 새로운 아이디어를 더해 절충점을 찾아요.",
        traitDeltas: { convergentVsDivergent: 10, craftDepthVsBreadth: -6, riskTolerance: 6 },
        workStyleSignals: ["creative_explorer", "autonomous_builder"],
        riskSignal: "medium"
      },
      D: {
        label: "고객과 팀원의 신뢰를 지키는 걸 최우선으로 두고 부드러운 전환 방법을 찾아요",
        description: "숫자로 다 잡히지 않는 사람의 마음과 관계의 믿음을 가장 중요하게 생각해요.",
        traitDeltas: { empathyVsObjectivity: 12, riskTolerance: -4, analyticalDepth: -4 },
        workStyleSignals: ["human_caretaker"],
        riskSignal: "low"
      }
    }
  },
  {
    key: "sj_crisis_deadline",
    title: "3. 중요한 시작을 하루 앞두고 큰 문제가 발견됐을 때",
    prompt: "오래 준비한 서비스나 계약이 내일 시작인데, 아주 중요한 부분에서 큰 허점이 발견됐어요. 이때 나는 보통 어떻게 움직이나요?",
    options: {
      A: {
        label: "불필요한 연락을 줄이고 밤을 새워서라도 직접 원인을 찾아 고쳐요",
        description: "혼자서라도 끝까지 파고들어 완성도를 완벽하게 되살려 놓는 편이에요.",
        traitDeltas: { executionVsPersuasion: 10, craftDepthVsBreadth: 8, extraversion: -6, analyticalDepth: 6 },
        workStyleSignals: ["autonomous_builder", "crisis_fixer"],
        riskSignal: "medium"
      },
      B: {
        label: "관련된 분들과 고객에게 상황을 솔직하게 알리고 일정을 다시 조율해요",
        description: "신뢰가 깨지지 않도록 빠르게 소통하고, 역할 나누는 일을 앞장서서 챙겨요.",
        traitDeltas: { executionVsPersuasion: -10, extraversion: 8, empathyVsObjectivity: 4 },
        workStyleSignals: ["consensus_leader", "crisis_fixer"],
        riskSignal: "medium"
      },
      C: {
        label: "문제가 되는 부분만 임시로 피해 가는 대안(플랜 B)을 짜서 일정대로 진행해요",
        description: "완벽함을 기다리다 타이밍을 놓치기보다, 재치 있게 우회해 먼저 시작해요.",
        traitDeltas: { riskTolerance: 12, structurePreference: -8, convergentVsDivergent: 8 },
        workStyleSignals: ["creative_explorer", "revenue_driver"],
        riskSignal: "high"
      },
      D: {
        label: "품질을 지키기 위해 일정을 미루자고 제안하고, 재발 방지 점검표를 만들어요",
        description: "무리해서 진행하다 더 큰 문제가 생기지 않도록 차분하게 안전을 우선해요.",
        traitDeltas: { structurePreference: 10, riskTolerance: -10, convergentVsDivergent: -6 },
        workStyleSignals: ["systems_architect", "strategic_analyst"],
        riskSignal: "low"
      }
    }
  },
  {
    key: "sj_career_offer",
    title: "4. 갈림길: 안정적이고 높은 수입 vs 자유롭고 큰 도전",
    prompt: "탄탄하고 수입이 확실한 자리와, 아직 결과는 장담할 수 없지만 자유롭게 내 뜻대로 키우고 큰 보상도 노릴 수 있는 제안이 동시에 왔어요.",
    options: {
      A: {
        label: "먼저 탄탄한 곳에서 실력과 안정적인 수입부터 든든하게 쌓아요",
        description: "예측할 수 있고 안정적인 환경 위에서 실력을 차곡차곡 다지는 편이에요.",
        traitDeltas: { riskTolerance: -12, structurePreference: 10, craftDepthVsBreadth: 6 },
        workStyleSignals: ["systems_architect", "strategic_analyst"],
        riskSignal: "low"
      },
      B: {
        label: "초기 팀의 핵심 리더로 들어가 사람과 사업을 크게 키워보고 싶어요",
        description: "큰 판을 직접 짜고 사람들과 함께 움직이며 폭발적인 성장을 노려봐요.",
        traitDeltas: { riskTolerance: 10, executionVsPersuasion: -8, extraversion: 8, craftDepthVsBreadth: -8 },
        workStyleSignals: ["revenue_driver", "consensus_leader"],
        riskSignal: "high"
      },
      C: {
        label: "간섭 없이 내 이름 걸고 자유롭게 일하는 나만의 길(독립·브랜드)을 택해요",
        description: "큰 조직보다 시간과 방식을 내가 정할 수 있는 자유와 내 브랜드가 더 중요해요.",
        traitDeltas: { structurePreference: -12, riskTolerance: 8, convergentVsDivergent: 8, extraversion: -4 },
        workStyleSignals: ["creative_explorer", "autonomous_builder"],
        riskSignal: "high"
      },
      D: {
        label: "안정적인 본업은 유지하면서, 남는 시간에 작은 부업·실험을 함께 해봐요",
        description: "생활비 안전망은 든든히 지켜두면서 새로운 가능성도 동시에 준비하는 편이에요.",
        traitDeltas: { analyticalDepth: 6, structurePreference: 4, riskTolerance: 2 },
        workStyleSignals: ["strategic_analyst", "autonomous_builder"],
        riskSignal: "low"
      }
    }
  },
  {
    key: "sj_routine_vs_pivot",
    title: "5. 지금 하는 일이 너무 익숙해져서 반복처럼 느껴질 때",
    prompt: "맡은 일은 눈 감고도 실수 없이 잘 해낼 수 있게 됐지만, 예전만큼 새롭고 두근거리는 느낌은 줄어든 상태예요.",
    options: {
      A: {
        label: "이 분야에서 아무도 못 따라올 최고 전문가가 되려고 더 깊게 파고들어요",
        description: "세밀한 부분까지 완성도를 끌어올려 나만의 독보적인 실력을 만들어요.",
        traitDeltas: { craftDepthVsBreadth: 12, convergentVsDivergent: -8, executionVsPersuasion: 6 },
        workStyleSignals: ["autonomous_builder", "systems_architect"],
        riskSignal: "low"
      },
      B: {
        label: "반복되는 일은 정리해서 후배나 직원에게 맡기고, 팀을 키우는 역할을 맡아요",
        description: "직접 다 하기보다 사람을 가르치고 팀 전체가 더 잘 돌아가게 돕는 데 집중해요.",
        traitDeltas: { executionVsPersuasion: -10, empathyVsObjectivity: 6, extraversion: 6, craftDepthVsBreadth: -6 },
        workStyleSignals: ["consensus_leader", "human_caretaker"],
        riskSignal: "low"
      },
      C: {
        label: "비슷한 다른 분야나 새 기술을 엮어서 완전히 새로운 일에 도전해요",
        description: "지루하게 머무르기보다 여러 분야를 합쳐 새로운 성장 기회를 만들어요.",
        traitDeltas: { craftDepthVsBreadth: -12, convergentVsDivergent: 10, riskTolerance: 8, structurePreference: -6 },
        workStyleSignals: ["creative_explorer", "ai_orchestrator"],
        riskSignal: "high"
      },
      D: {
        label: "여유가 생긴 시간을 활용해 강연·자문·나만의 추가 수익을 시험해 봐요",
        description: "안정된 본업의 여유를 바탕으로 수익원을 넓히고 내 가치를 더 키워요.",
        traitDeltas: { structurePreference: -4, riskTolerance: 6, analyticalDepth: 4 },
        workStyleSignals: ["revenue_driver", "autonomous_builder"],
        riskSignal: "medium"
      }
    }
  },
  {
    key: "sj_ai_disruption",
    title: "6. 내가 하던 일의 상당 부분을 AI가 대신하기 시작했을 때",
    prompt: "몇 년 동안 익힌 업무의 70%를 AI와 자동화 도구가 순식간에 해내는 시대가 찾아왔어요. 어떻게 대응하고 싶나요?",
    options: {
      A: {
        label: "AI 도구와 자동화 흐름을 직접 만들고 관리하는 설계자가 돼요",
        description: "AI에 밀려나는 대신, AI를 자유자재로 부리고 구조를 짜는 쪽으로 올라가요.",
        traitDeltas: { analyticalDepth: 10, executionVsPersuasion: 8, craftDepthVsBreadth: 4 },
        workStyleSignals: ["ai_orchestrator", "systems_architect"],
        riskSignal: "medium"
      },
      B: {
        label: "AI가 대신 못 하는 사람 설득, 신뢰 쌓기, 협상과 리더 역할에 집중해요",
        description: "얼굴을 맞대고 마음을 움직이며 최종 책임을 지는 일로 내 경쟁력을 키워요.",
        traitDeltas: { extraversion: 10, executionVsPersuasion: -10, empathyVsObjectivity: 8 },
        workStyleSignals: ["consensus_leader", "revenue_driver"],
        riskSignal: "low"
      },
      C: {
        label: "AI를 든든한 비서로 삼아 혼자서도 한 팀 몫의 콘텐츠와 서비스를 만들어요",
        description: "큰 조직 없이도 AI 덕분에 1인 창작자·1인 사업가로 훨씬 크게 뻗어가요.",
        traitDeltas: { convergentVsDivergent: 10, craftDepthVsBreadth: -10, structurePreference: -8, riskTolerance: 8 },
        workStyleSignals: ["ai_orchestrator", "creative_explorer"],
        riskSignal: "high"
      },
      D: {
        label: "사람의 마음을 따뜻하게 보듬고 직접 돌보는 일의 깊이를 더 키워요",
        description: "기계가 흉내 낼 수 없는 따뜻한 공감과 1:1 돌봄의 가치를 더 빛내요.",
        traitDeltas: { empathyVsObjectivity: 12, riskTolerance: -4, analyticalDepth: -4 },
        workStyleSignals: ["human_caretaker"],
        riskSignal: "low"
      }
    }
  }
];

export const SJ_KEYS = SJ_SCENARIOS.map((s) => s.key);
export const SJ_SCENARIO_MAP = Object.fromEntries(SJ_SCENARIOS.map((s) => [s.key, s]));

export const ENERGY_RECHARGE_OPTIONS = [
  { id: "deep_solo_flow", label: "방해 없이 혼자 깊이 집중하는 시간", description: "누구의 연락도 없이 하나의 문제나 작업을 끝까지 파고들 때 기운이 나요." },
  { id: "persuading_crowd", label: "사람들을 설득하고 분위기를 이끄는 순간", description: "발표나 상담, 협상에서 상대가 고개를 끄덕일 때 살아있는 느낌이 들어요." },
  { id: "building_tangible", label: "눈에 보이는 결과물을 내 손으로 완성할 때", description: "말로만 이야기하기보다 직접 글·디자인·시스템·상품을 완성해 낼 때 뿌듯해요." },
  { id: "helping_person", label: "한 사람의 고민을 풀어주고 고맙다는 말을 들을 때", description: "환자나 고객, 동료의 어려움을 해결해 주고 믿음이 쌓일 때 큰 보람을 느껴요." },
  { id: "connecting_ideas", label: "서로 다른 아이디어를 합쳐 새 기획을 만들 때", description: "이것저것 아이디어를 엮어 색다른 기획이나 콘텐츠를 만들어낼 때 즐거워요." },
  { id: "clear_metrics", label: "분명한 목표 숫자를 달성하고 성과를 낼 때", description: "애매한 칭찬보다 매출이나 성과처럼 눈에 보이는 숫자가 오를 때 힘이 나요." },
  { id: "mentoring_leading", label: "팀을 키우고 누군가의 성장을 도울 때", description: "동료나 직원을 잘 도와 함께 성장하는 모습을 볼 때 에너지가 채워져요." },
  { id: "autonomy_schedule", label: "내 리듬대로 시간과 일하는 방식을 정할 때", description: "정해진 틀에 묶이지 않고 내 컨디션에 맞춰 자유롭게 일할 때 능률이 쑥 올라요." }
];

export const ENERGY_DRAIN_OPTIONS = [
  { id: "meaningless_meetings", label: "결론 없이 길어지는 회의와 형식적인 보고", description: "결정되는 것도 없는데 눈치 보며 서류만 꾸미는 시간이 가장 피곤해요." },
  { id: "constant_interruptions", label: "메신저·전화가 수시로 집중을 끊는 환경", description: "깊이 생각하려 할 때마다 자꾸 부르고 물어보면 금방 기운이 빠져요." },
  { id: "rigid_micromanagement", label: "사소한 방식까지 일일이 간섭받는 환경", description: "결과보다 과정마다 세세하게 통제하고 결재를 요구하면 의욕이 확 식어요." },
  { id: "high_ambiguity_no_goal", label: "기준이나 피드백 없이 계속 막연하기만 한 상황", description: "무엇이 잘한 건지 기준도 없이 방향만 자꾸 바뀌면 지치고 답답해요." },
  { id: "repetitive_routine", label: "변화 없이 매일 똑같이 반복되는 단순 업무", description: "이미 다 아는 단순한 일을 기계처럼 계속 반복하면 금방 지루하고 무기력해져요." },
  { id: "isolated_no_feedback", label: "사람과 대화나 반응 없이 혼자 고립된 작업", description: "며칠씩 혼자 일하면서 서로 이야기나 응원을 못 나누면 힘이 쭉 빠져요." },
  { id: "public_persuasion", label: "낯선 사람 앞 발표, 영업 압박, 끊임없는 모임", description: "계속 웃으며 낯선 사람을 설득하고 챙겨야 하는 감정 노동이 버거워요." },
  { id: "unstable_income", label: "다음 달 수입과 미래가 불투명한 불안감", description: "고정 수입 없이 매달 실적을 새로 걱정해야 하면 마음의 스트레스가 커요." }
];

export const RECHARGE_IDS = ENERGY_RECHARGE_OPTIONS.map((o) => o.id);
export const DRAIN_IDS = ENERGY_DRAIN_OPTIONS.map((o) => o.id);

export const TRADEOFF_DEFINITIONS = [
  {
    key: "compVsAutonomy",
    label: "높은 수입 vs 자유로운 시간과 방식",
    leftLabel: "높은 수입과 확실한 금전 보상",
    rightLabel: "시간·장소·방식의 자유로움"
  },
  {
    key: "depthVsInfluence",
    label: "나 혼자 깊은 전문성 vs 많은 사람을 이끄는 영향력",
    leftLabel: "한 분야 최고 전문가의 깊이",
    rightLabel: "팀과 시장을 움직이는 큰 영향력"
  },
  {
    key: "stabilityVsUpside",
    label: "마음 편한 안정성 vs 크게 성장할 기회",
    leftLabel: "예측할 수 있는 안정성과 워라밸",
    rightLabel: "조금 불안해도 크게 커질 기회"
  },
  {
    key: "meaningVsMarket",
    label: "보람과 의미 vs 시장 수요와 수익성",
    leftLabel: "내가 느끼는 보람과 좋은 가치",
    rightLabel: "돈이 잘 되고 수요가 큰 시장"
  },
  {
    key: "soloOwnershipVsTeamScale",
    label: "내 이름으로 혼자 꾸리기 vs 큰 팀과 함께 키우기",
    leftLabel: "내 이름이 남는 독립적인 일",
    rightLabel: "큰 팀·자본과 함께 스케일 키우기"
  }
];

export const TRADEOFF_KEYS = TRADEOFF_DEFINITIONS.map((t) => t.key);

export const NARRATIVE_FIELDS = [
  {
    key: "flowExperience",
    label: "시간 가는 줄 모르고 즐거웠던 경험",
    placeholder: "예: 복잡한 문제를 끝까지 찾아내 해결하거나, 나만의 방식으로 시스템을 깔끔하게 정리해서 일이 편해졌을 때 정말 뿌듯했어요.",
    maxLength: 2000,
    requiredHint: "즐거웠던 경험 또는 피하고 싶은 일 중 하나 이상을 5글자 넘게 적어주세요"
  },
  {
    key: "avoidanceWork",
    label: "돈을 많이 줘도 꼭 피하고 싶은 일이나 분위기",
    placeholder: "예: 억지로 과장해서 영업해야 하는 일, 결론 없는 긴 회의, 눈치 보고 위계적인 분위기는 오래 버티기 힘들어요.",
    maxLength: 2000,
    requiredHint: "즐거웠던 경험 또는 피하고 싶은 일 중 하나 이상을 5글자 넘게 적어주세요"
  },
  {
    key: "lifeConstraints",
    label: "원하는 생활 방식이나 꼭 지켜야 할 현실 조건",
    placeholder: "예: 대전에서 일하거나 재택을 원해요, 매달 최소 생활비 400만 원은 필요해요, 저녁이 있는 삶을 지키고 싶어요.",
    maxLength: 2000,
    requiredHint: "선택 입력 (현실 조건을 적어주시면 맞춤 계획에 꼼꼼히 반영해 드려요)"
  }
];

export const CLINIC_CONTEXT_FIELDS = [
  {
    key: "currentRole",
    label: "지금 하고 계신 일 · 한의원 규모 (선택)",
    placeholder: "예: 대전 한의원 원장 (직원 4명, 개원 5년 차)",
    maxLength: 500
  },
  {
    key: "clinicFocus",
    label: "주로 보는 진료 · 관심 있는 확장 분야 (선택)",
    placeholder: "예: 다이어트·탈모·리프팅 진료, AI 자동화나 콘텐츠로 확장 관심",
    maxLength: 500
  },
  {
    key: "clinicPainPoint",
    label: "요즘 가장 고민되는 한의원 운영이나 진로 이야기 (선택)",
    placeholder: "예: 상담과 직원 관리에 힘이 너무 빠져서, 진료와 내 강점에 집중할 방법을 찾고 싶어요",
    maxLength: 500
  }
];

export const AGENT_DEFINITIONS = [
  {
    agentId: "psychologist",
    roleTitle: "마음·성격 심리 전문가",
    perspectiveFocus: "내 안의 진짜 동기, 스트레스 원인, 성향과 가치관의 균형",
    badgeColor: "#8b5cf6"
  },
  {
    agentId: "architect",
    roleTitle: "진로·경력 설계 전문가",
    perspectiveFocus: "나에게 맞는 일의 구조, 옮겨갈 수 있는 강점, 3~5년 성장 길잡이",
    badgeColor: "#3b82f6"
  },
  {
    agentId: "headhunter",
    roleTitle: "채용·시장 스카우터",
    perspectiveFocus: "한국 시장에서 잘 팔리는 강점, 연봉·수입 수준, 몸값 높이는 법",
    badgeColor: "#06b6d4"
  },
  {
    agentId: "data_analyst",
    roleTitle: "성향·행동 데이터 분석가",
    perspectiveFocus: "8가지 성향 점수와 상황 선택의 일관성, 수치로 본 딱 맞는 직업",
    badgeColor: "#10b981"
  },
  {
    agentId: "ai_futurist",
    roleTitle: "AI·미래 직업 연구가",
    perspectiveFocus: "앞으로 5~10년 AI 시대에 안전하고 오히려 더 유리해지는 강점",
    badgeColor: "#6366f1"
  },
  {
    agentId: "monetization",
    roleTitle: "수익·창업 전략가",
    perspectiveFocus: "수입을 늘리는 구조, 1인 브랜드·자문·추가 수익 만드는 방법",
    badgeColor: "#f59e0b"
  },
  {
    agentId: "org_culture",
    roleTitle: "조직·사람 관계 전문가",
    perspectiveFocus: "편하게 일할 수 있는 팀 크기, 협업 방식, 사람 스트레스 줄이는 법",
    badgeColor: "#ec4899"
  },
  {
    agentId: "energy_coach",
    roleTitle: "에너지·몰입 코치",
    perspectiveFocus: "힘이 나는 순간과 지치는 순간, 번아웃 없이 오래 일하는 생활 리듬",
    badgeColor: "#14b8a6"
  },
  {
    agentId: "devils_advocate",
    roleTitle: "현실 점검 전문가 (악마의 대변인)",
    perspectiveFocus: "놓치기 쉬운 위험 요소, 현실적인 벽, 미리 막아둘 실패 포인트",
    badgeColor: "#ef4444"
  }
];

export const AGENT_IDS = AGENT_DEFINITIONS.map((a) => a.agentId);
export const AGENT_MAP = Object.fromEntries(AGENT_DEFINITIONS.map((a) => [a.agentId, a]));

export const CANONICAL_DEBATE_ROUNDS = [
  { round: 1, title: "1단계 이야기: 높은 수입과 지치지 않는 즐거움 사이의 균형" },
  { round: 2, title: "2단계 이야기: AI 시대에도 오래가는 일과 나에게 맞는 분위기" },
  { round: 3, title: "3단계 이야기: 현실 점검 전문가의 솔직한 주의점과 안전장치" }
];

export const SAMPLE_PRESETS = {
  analytical_introvert_builder: {
    id: "analytical_introvert_builder",
    label: "차분한 분석·설계형 예시",
    subtitle: "혼자 깊이 생각하고 직접 시스템을 만들 때 빛나는 유형",
    profile: {
      traits: {
        analyticalDepth: 90,
        extraversion: 18,
        structurePreference: 66,
        executionVsPersuasion: 88,
        riskTolerance: 48,
        empathyVsObjectivity: 26,
        convergentVsDivergent: 44,
        craftDepthVsBreadth: 82
      },
      situationalChoices: {
        sj_ambiguous_project: "A",
        sj_team_conflict: "A",
        sj_crisis_deadline: "A",
        sj_career_offer: "A",
        sj_routine_vs_pivot: "A",
        sj_ai_disruption: "A"
      },
      energy: {
        recharge: ["deep_solo_flow", "building_tangible", "clear_metrics"],
        drain: ["public_persuasion", "constant_interruptions", "meaningless_meetings"]
      },
      tradeoffs: {
        compVsAutonomy: 62,
        depthVsInfluence: 20,
        stabilityVsUpside: 38,
        meaningVsMarket: 66,
        soloOwnershipVsTeamScale: 45
      },
      narrative: {
        flowExperience: "복잡한 시스템 장애 원인을 혼자 끝까지 추적해 아키텍처를 재설계하고 성능을 3배 개선했을 때 가장 깊은 몰입감을 느꼈습니다.",
        avoidanceWork: "실체 없는 과장 영업, 잦은 호출과 불필요한 사내 정치, 하루 종일 이어지는 의례적 회의 환경은 절대 피하고 싶습니다.",
        lifeConstraints: "원격 또는 조용한 집중 근무 환경을 선호하며 안정적인 현금흐름과 기술적 성장 두 가지를 모두 확보하고 싶습니다."
      }
    }
  },
  persuasive_leader: {
    id: "persuasive_leader",
    label: "소통·설득 리더형 예시",
    subtitle: "사람들과 어울리며 설득하고 팀과 성과를 이끄는 유형",
    profile: {
      traits: {
        analyticalDepth: 60,
        extraversion: 88,
        structurePreference: 48,
        executionVsPersuasion: 15,
        riskTolerance: 74,
        empathyVsObjectivity: 68,
        convergentVsDivergent: 62,
        craftDepthVsBreadth: 32
      },
      situationalChoices: {
        sj_ambiguous_project: "B",
        sj_team_conflict: "B",
        sj_crisis_deadline: "B",
        sj_career_offer: "B",
        sj_routine_vs_pivot: "B",
        sj_ai_disruption: "B"
      },
      energy: {
        recharge: ["persuading_crowd", "mentoring_leading", "clear_metrics"],
        drain: ["isolated_no_feedback", "repetitive_routine", "rigid_micromanagement"]
      },
      tradeoffs: {
        compVsAutonomy: 30,
        depthVsInfluence: 90,
        stabilityVsUpside: 72,
        meaningVsMarket: 78,
        soloOwnershipVsTeamScale: 84
      },
      narrative: {
        flowExperience: "이해관계가 얽힌 파트너사 경영진을 설득해 대형 계약을 성사시키고 팀원들의 사기를 끌어올려 분기 목표를 150% 달성했을 때 최고의 성취감을 느꼈습니다.",
        avoidanceWork: "사람과 단절된 채 종일 혼자 단순 수치만 입력하거나, 권한 없이 상사의 세세한 지시만 따르는 폐쇄적 실무 환경은 견디기 어렵습니다.",
        lifeConstraints: "성과 연동 인센티브와 큰 조직 영향력을 원하며, 치열한 비즈니스 현장에서도 팀과의 교류가 살아 있는 환경을 선호합니다."
      }
    }
  },
  creative_autonomous_generalist: {
    id: "creative_autonomous_generalist",
    label: "자유로운 아이디어 창작형 예시",
    subtitle: "자유롭게 여러 분야를 엮어 나만의 브랜드를 만드는 유형",
    profile: {
      traits: {
        analyticalDepth: 56,
        extraversion: 46,
        structurePreference: 18,
        executionVsPersuasion: 58,
        riskTolerance: 72,
        empathyVsObjectivity: 58,
        convergentVsDivergent: 90,
        craftDepthVsBreadth: 16
      },
      situationalChoices: {
        sj_ambiguous_project: "C",
        sj_team_conflict: "C",
        sj_crisis_deadline: "C",
        sj_career_offer: "C",
        sj_routine_vs_pivot: "C",
        sj_ai_disruption: "C"
      },
      energy: {
        recharge: ["connecting_ideas", "autonomy_schedule", "building_tangible"],
        drain: ["rigid_micromanagement", "repetitive_routine", "meaningless_meetings"]
      },
      tradeoffs: {
        compVsAutonomy: 92,
        depthVsInfluence: 48,
        stabilityVsUpside: 68,
        meaningVsMarket: 34,
        soloOwnershipVsTeamScale: 15
      },
      narrative: {
        flowExperience: "콘텐츠 기획, 디자인, AI 프로토타이핑을 직접 결합해 내 이름의 오리지널 브랜드 프로젝트를 출시하고 열광적인 초기 팬덤을 만들었을 때 시간 가는 줄 몰랐습니다.",
        avoidanceWork: "엄격한 출퇴근 통제, 매일 반복되는 규격화된 서류 작업, 보고를 위한 보고와 경직된 관료주의 조직에서는 번아웃이 빠르게 옵니다.",
        lifeConstraints: "시간과 장소의 완전한 자율성을 최우선으로 두며, 내 이름이 남는 독립 IP나 소규모 스튜디오 형태를 지향합니다."
      }
    }
  }
};

/**
 * Validates and normalizes the 5-layer ProfileInput payload strictly per Section 2.1.
 * Returns { valid: boolean, normalizedProfile: object | null, errors: string[] }
 */
export function validateProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    return {
      valid: false,
      normalizedProfile: null,
      errors: ["프로필 입력 데이터(profile)가 올바른 객체 형식이 아닙니다."]
    };
  }

  // Layer 1: traits (8 canonical keys, finite integer 0..100)
  const normalizedTraits = {};
  const rawTraits = profile.traits;
  if (!rawTraits || typeof rawTraits !== "object" || Array.isArray(rawTraits)) {
    errors.push("성격 특성(traits) 항목이 누락되었거나 올바르지 않습니다.");
  } else {
    for (const def of TRAIT_DEFINITIONS) {
      const val = rawTraits[def.key];
      if (typeof val !== "number" || !Number.isFinite(val) || !Number.isInteger(val) || val < 0 || val > 100) {
        errors.push(`성격 특성 '${def.label}(${def.key})' 값은 0 이상 100 이하의 정수여야 합니다.`);
      } else {
        normalizedTraits[def.key] = val;
      }
    }
  }

  // Layer 2: situationalChoices (6 canonical keys, strictly "A"|"B"|"C"|"D")
  const normalizedSJ = {};
  const rawSJ = profile.situationalChoices;
  const validChoices = new Set(["A", "B", "C", "D"]);
  if (!rawSJ || typeof rawSJ !== "object" || Array.isArray(rawSJ)) {
    errors.push("실제 상황별 선택(situationalChoices) 항목이 누락되었거나 올바르지 않습니다.");
  } else {
    for (const scenario of SJ_SCENARIOS) {
      const choice = rawSJ[scenario.key];
      if (typeof choice !== "string" || !validChoices.has(choice)) {
        errors.push(`상황 문항 '${scenario.title}(${scenario.key})'의 선택지는 A, B, C, D 중 하나여야 합니다.`);
      } else {
        normalizedSJ[scenario.key] = choice;
      }
    }
  }

  // Layer 3: energy.recharge & energy.drain (1..8 canonical deduplicated IDs)
  const rechargeSet = new Set(RECHARGE_IDS);
  const drainSet = new Set(DRAIN_IDS);
  const normalizedEnergy = { recharge: [], drain: [] };
  const rawEnergy = profile.energy;

  if (!rawEnergy || typeof rawEnergy !== "object" || Array.isArray(rawEnergy)) {
    errors.push("에너지 충전/방전 패턴(energy) 항목이 누락되었거나 올바르지 않습니다.");
  } else {
    if (!Array.isArray(rawEnergy.recharge)) {
      errors.push("에너지 충전 요인(energy.recharge)은 배열이어야 합니다.");
    } else {
      const deduped = [];
      const seen = new Set();
      for (const item of rawEnergy.recharge) {
        if (typeof item !== "string" || !rechargeSet.has(item)) {
          errors.push(`알 수 없는 에너지 충전 요인 ID가 포함되어 있습니다: ${String(item)}`);
        } else if (!seen.has(item)) {
          seen.add(item);
          deduped.push(item);
        }
      }
      if (deduped.length < 1 || deduped.length > 8) {
        errors.push("에너지 충전 요인(energy.recharge)은 최소 1개에서 최대 8개까지 선택해야 합니다.");
      }
      normalizedEnergy.recharge = deduped;
    }

    if (!Array.isArray(rawEnergy.drain)) {
      errors.push("에너지 방전 요인(energy.drain)은 배열이어야 합니다.");
    } else {
      const deduped = [];
      const seen = new Set();
      for (const item of rawEnergy.drain) {
        if (typeof item !== "string" || !drainSet.has(item)) {
          errors.push(`알 수 없는 에너지 방전 요인 ID가 포함되어 있습니다: ${String(item)}`);
        } else if (!seen.has(item)) {
          seen.add(item);
          deduped.push(item);
        }
      }
      if (deduped.length < 1 || deduped.length > 8) {
        errors.push("에너지 방전 요인(energy.drain)은 최소 1개에서 최대 8개까지 선택해야 합니다.");
      }
      normalizedEnergy.drain = deduped;
    }
  }

  // Layer 4: tradeoffs (5 canonical keys, finite integer 0..100)
  const normalizedTradeoffs = {};
  const rawTradeoffs = profile.tradeoffs;
  if (!rawTradeoffs || typeof rawTradeoffs !== "object" || Array.isArray(rawTradeoffs)) {
    errors.push("가치관 트레이드오프(tradeoffs) 항목이 누락되었거나 올바르지 않습니다.");
  } else {
    for (const def of TRADEOFF_DEFINITIONS) {
      const val = rawTradeoffs[def.key];
      if (typeof val !== "number" || !Number.isFinite(val) || !Number.isInteger(val) || val < 0 || val > 100) {
        errors.push(`가치관 항목 '${def.label}(${def.key})' 값은 0 이상 100 이하의 정수여야 합니다.`);
      } else {
        normalizedTradeoffs[def.key] = val;
      }
    }
  }

  // Layer 5: narrative (trimmed strings <= 2000; flowExperience or avoidanceWork >= 5 chars)
  const normalizedNarrative = { flowExperience: "", avoidanceWork: "", lifeConstraints: "" };
  const rawNarrative = profile.narrative;
  if (!rawNarrative || typeof rawNarrative !== "object" || Array.isArray(rawNarrative)) {
    errors.push("자유 서술(narrative) 항목이 누락되었거나 올바르지 않습니다.");
  } else {
    const checkText = (key, label, allowUndefined = false) => {
      const v = rawNarrative[key];
      if (v === undefined && allowUndefined) {
        return "";
      }
      if (typeof v !== "string") {
        errors.push(`자유 서술 '${label}(${key})' 값은 문자열이어야 합니다.`);
        return "";
      }
      const trimmed = v.trim();
      if (trimmed.length > 2000) {
        errors.push(`자유 서술 '${label}(${key})'은(는) 2,000자 이하로 작성해야 합니다.`);
      }
      return trimmed;
    };

    normalizedNarrative.flowExperience = checkText("flowExperience", "몰입 성취 경험", false);
    normalizedNarrative.avoidanceWork = checkText("avoidanceWork", "기피 업무·환경", false);
    normalizedNarrative.lifeConstraints = checkText("lifeConstraints", "현실 제약·라이프스타일", true);

    if (
      normalizedNarrative.flowExperience.length < 5 &&
      normalizedNarrative.avoidanceWork.length < 5
    ) {
      errors.push("자유 서술에서 '몰입 경험' 또는 '피하고 싶은 업무·환경' 중 최소 한 항목은 5자 이상 작성해야 합니다.");
    }
  }

  // Optional Layer: clinicContext (current clinic/business context for tailored clinic strategy & living brain)
  const normalizedClinicContext = { currentRole: "", clinicFocus: "", clinicPainPoint: "" };
  if (profile.clinicContext !== undefined && profile.clinicContext !== null) {
    if (typeof profile.clinicContext !== "object" || Array.isArray(profile.clinicContext)) {
      errors.push("한의원·현업 운영 맥락(clinicContext)은 객체 형식이어야 합니다.");
    } else {
      for (const field of CLINIC_CONTEXT_FIELDS) {
        const rawVal = profile.clinicContext[field.key];
        if (rawVal === undefined || rawVal === null) continue;
        if (typeof rawVal !== "string") {
          errors.push(`운영 맥락 '${field.label}' 값은 문자열이어야 합니다.`);
          continue;
        }
        const trimmed = rawVal.trim();
        if (trimmed.length > field.maxLength) {
          errors.push(`운영 맥락 '${field.label}' 값은 ${field.maxLength}자 이하로 작성해야 합니다.`);
        } else {
          normalizedClinicContext[field.key] = trimmed;
        }
      }
    }
  }

  // Optional Layer: knowMeMaterials (personal notes, external tests, follow-up interview answers)
  const normalizedKnowMe = {
    personalNotes: "",
    externalTests: { mbti: "", gallupTop5: "", other: "" },
    interviewAnswers: []
  };
  if (profile.knowMeMaterials !== undefined && profile.knowMeMaterials !== null) {
    if (typeof profile.knowMeMaterials === "object" && !Array.isArray(profile.knowMeMaterials)) {
      const km = profile.knowMeMaterials;
      if (typeof km.personalNotes === "string") {
        normalizedKnowMe.personalNotes = km.personalNotes.trim().slice(0, 4000);
      }
      if (km.externalTests && typeof km.externalTests === "object" && !Array.isArray(km.externalTests)) {
        if (typeof km.externalTests.mbti === "string") {
          normalizedKnowMe.externalTests.mbti = km.externalTests.mbti.trim().slice(0, 120);
        }
        if (typeof km.externalTests.gallupTop5 === "string") {
          normalizedKnowMe.externalTests.gallupTop5 = km.externalTests.gallupTop5.trim().slice(0, 120);
        }
        if (typeof km.externalTests.other === "string") {
          normalizedKnowMe.externalTests.other = km.externalTests.other.trim().slice(0, 120);
        }
      }
      if (Array.isArray(km.interviewAnswers)) {
        normalizedKnowMe.interviewAnswers = km.interviewAnswers
          .filter((item) => item && typeof item === "object" && typeof item.answer === "string" && item.answer.trim())
          .slice(0, 20)
          .map((item) => ({
            question: typeof item.question === "string" ? item.question.trim().slice(0, 300) : "",
            answer: item.answer.trim().slice(0, 1000),
            category: typeof item.category === "string" ? item.category.trim().slice(0, 40) : ""
          }));
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, normalizedProfile: null, errors };
  }

  return {
    valid: true,
    normalizedProfile: {
      traits: normalizedTraits,
      situationalChoices: normalizedSJ,
      energy: normalizedEnergy,
      tradeoffs: normalizedTradeoffs,
      narrative: normalizedNarrative,
      clinicContext: normalizedClinicContext,
      knowMeMaterials: normalizedKnowMe
    },
    errors: []
  };
}

export function getSchemaPayload() {
  return {
    traits: TRAIT_DEFINITIONS,
    situationalScenarios: SJ_SCENARIOS,
    energy: {
      recharge: ENERGY_RECHARGE_OPTIONS,
      drain: ENERGY_DRAIN_OPTIONS
    },
    tradeoffs: TRADEOFF_DEFINITIONS,
    narrativeFields: NARRATIVE_FIELDS,
    clinicContextFields: CLINIC_CONTEXT_FIELDS,
    agents: AGENT_DEFINITIONS,
    debateRounds: CANONICAL_DEBATE_ROUNDS,
    samplePresets: Object.values(SAMPLE_PRESETS)
  };
}
