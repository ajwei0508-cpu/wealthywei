// Knowledge Base: 34 Realistic Modern Korean Careers across 6 Clusters
// Strictly conforms to SPEC.md Section 2.2

export const CAREER_CLUSTERS = [
  "테크·데이터 빌더",
  "프로덕트·전략·리서치",
  "설득·수익·리더십",
  "크리에이티브·미디어·독립 크리에이터",
  "휴먼케어·임상·HR·교육",
  "운영·재무·AI 네이티브 스페셜리스트"
];

export const CAREERS = [
  // 1. 테크·데이터 빌더 (6)
  {
    id: "ai_systems_architect",
    title: "AI 시스템·백엔드 아키텍트",
    cluster: "테크·데이터 빌더",
    summary: "대규모 트래픽과 AI 추론 파이프라인의 핵심 백엔드·분산 아키텍처를 설계하고 기술적 병목을 끝까지 해결하는 심층 엔지니어링 직무입니다.",
    idealProfile: {
      analyticalDepth: 92, extraversion: 24, structurePreference: 64,
      executionVsPersuasion: 90, riskTolerance: 48, empathyVsObjectivity: 24,
      convergentVsDivergent: 42, craftDepthVsBreadth: 86
    },
    traitImportance: {
      analyticalDepth: 1.9, extraversion: 1.4, structurePreference: 1.1,
      executionVsPersuasion: 1.8, riskTolerance: 0.8, empathyVsObjectivity: 1.0,
      convergentVsDivergent: 0.9, craftDepthVsBreadth: 1.6
    },
    valueAlignment: {
      compVsAutonomy: 58, depthVsInfluence: 20, stabilityVsUpside: 48,
      meaningVsMarket: 72, soloOwnershipVsTeamScale: 48
    },
    energyMatch: {
      preferredRecharge: ["deep_solo_flow", "building_tangible", "clear_metrics"],
      highRiskDrains: ["isolated_no_feedback", "high_ambiguity_no_goal"]
    },
    workEnvironment: { autonomyLevel: 76, socialLoad: 26, ambiguityLoad: 42, scheduleFlexibility: 78 },
    marketReality: {
      koreanSalaryBand: "연 7,500만 ~ 1.7억+ (시니어·스태프 기준)",
      demandTrend: "매우 높음",
      scarcity: 88,
      entryBarrier: 80,
      aiAutomationRisk: 18,
      aiAugmentationUpside: 94
    },
    inherentRisks: [
      "서비스 장애 대응·온콜 압박과 빠른 AI/인프라 스택 변화로 인한 지속적 학습 피로가 누적될 수 있습니다.",
      "비즈니스 맥락과 유관 부서 커뮤니케이션을 경시할 경우 '고립된 기술자'로 평가절하될 위험이 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "고성능 API·분산 처리·LLM 서빙 아키텍처 레퍼런스 3종을 분석하고 병목 측정 벤치마크를 구축합니다.",
        "기존 포트폴리오 중 장애 복구·성능 개선 수치가 드러나는 시스템 설계 사례를 기술 문서로 정리합니다."
      ],
      day90: [
        "지연시간·비용·신뢰성을 정량 검증한 프로덕션급 AI 백엔드 또는 데이터 파이프라인 토이 프로젝트를 배포합니다.",
        "국내 AI 테크 기업 및 시니어 백엔드 포지션 JD 15건을 분해해 기술 면접·시스템 디자인 대비표를 완성합니다."
      ],
      year1: [
        "핵심 시스템 아키텍처 오너십을 확보하고 기술 블로그·오픈소스 기여로 대외 검증 트랙레코드를 구축합니다.",
        "아키텍처 의사결정 문서(ADR) 중심의 비동기 협업 프로세스를 정착시켜 회의 비중을 최소화합니다."
      ]
    },
    keywords: ["시스템", "아키텍처", "백엔드", "장애", "성능", "개발", "코드", "서버", "자동화", "기술"]
  },
  {
    id: "ml_research_engineer",
    title: "AI 모델·MLOps 엔지니어",
    cluster: "테크·데이터 빌더",
    summary: "파운데이션 모델 파인튜닝, RAG/에이전트 평가 파이프라인, 모델 배포·모니터링을 직접 구현하는 응용 AI 엔지니어링 직무입니다.",
    idealProfile: {
      analyticalDepth: 90, extraversion: 28, structurePreference: 56,
      executionVsPersuasion: 86, riskTolerance: 58, empathyVsObjectivity: 26,
      convergentVsDivergent: 54, craftDepthVsBreadth: 80
    },
    traitImportance: {
      analyticalDepth: 1.9, extraversion: 1.2, structurePreference: 0.9,
      executionVsPersuasion: 1.7, riskTolerance: 0.9, empathyVsObjectivity: 1.0,
      convergentVsDivergent: 1.0, craftDepthVsBreadth: 1.5
    },
    valueAlignment: {
      compVsAutonomy: 54, depthVsInfluence: 26, stabilityVsUpside: 60,
      meaningVsMarket: 74, soloOwnershipVsTeamScale: 52
    },
    energyMatch: {
      preferredRecharge: ["deep_solo_flow", "building_tangible", "clear_metrics"],
      highRiskDrains: ["high_ambiguity_no_goal", "isolated_no_feedback"]
    },
    workEnvironment: { autonomyLevel: 74, socialLoad: 30, ambiguityLoad: 58, scheduleFlexibility: 74 },
    marketReality: {
      koreanSalaryBand: "연 7,000만 ~ 1.6억+ (경력·리서치 역량별)",
      demandTrend: "폭발적 증가",
      scarcity: 86,
      entryBarrier: 82,
      aiAutomationRisk: 15,
      aiAugmentationUpside: 96
    },
    inherentRisks: [
      "매달 쏟아지는 신규 논문·프레임워크를 따라가야 하는 기술 수명 주기 압박이 매우 높습니다.",
      "모델 정확도 향상에만 몰두해 실제 고객 가치와 추론 비용(ROI)을 놓치면 프로젝트가 폐기될 수 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "도메인 특화 평가 데이터셋(Eval Suite) 설계 원리와 LLM/ML 서빙 최적화 기법을 실습합니다.",
        "GitHub에 재현 가능한 모델 벤치마크·추론 비용 절감 리포지토리 1개를 공개합니다."
      ],
      day90: [
        "실제 비즈니스 문제를 푸는 RAG·에이전트 평가 파이프라인을 구축해 정량 정확도/지연시간 리포트를 작성합니다.",
        "AI 스타트업 및 대기업 AI 랩 실무자와의 기술 교류 또는 테크 세미나 발표로 피드백을 수렴합니다."
      ],
      year1: [
        "모델 개발부터 배포·관측성(Observability)까지 전 주기를 책임지는 시니어 AI 빌더 포지션에 안착합니다.",
        "산업 특화 AI 평가 프레임워크 노하우를 자산화해 사내 표준 또는 컨설팅 자산으로 확장합니다."
      ]
    },
    keywords: ["AI", "머신러닝", "모델", "데이터", "알고리즘", "파이프라인", "성능", "연구", "실험"]
  },
  {
    id: "data_platform_engineer",
    title: "데이터 엔지니어·분석 플랫폼 빌더",
    cluster: "테크·데이터 빌더",
    summary: "사내 분산된 로그와 트랜잭션 데이터를 정제해 신뢰 가능한 데이터 웨어하우스와 자동화 파이프라인을 구축하는 직무입니다.",
    idealProfile: {
      analyticalDepth: 88, extraversion: 24, structurePreference: 74,
      executionVsPersuasion: 84, riskTolerance: 38, empathyVsObjectivity: 28,
      convergentVsDivergent: 36, craftDepthVsBreadth: 78
    },
    traitImportance: {
      analyticalDepth: 1.8, extraversion: 1.2, structurePreference: 1.5,
      executionVsPersuasion: 1.6, riskTolerance: 1.0, empathyVsObjectivity: 1.0,
      convergentVsDivergent: 1.1, craftDepthVsBreadth: 1.4
    },
    valueAlignment: {
      compVsAutonomy: 52, depthVsInfluence: 24, stabilityVsUpside: 36,
      meaningVsMarket: 70, soloOwnershipVsTeamScale: 52
    },
    energyMatch: {
      preferredRecharge: ["deep_solo_flow", "building_tangible", "clear_metrics"],
      highRiskDrains: ["isolated_no_feedback", "repetitive_routine"]
    },
    workEnvironment: { autonomyLevel: 70, socialLoad: 28, ambiguityLoad: 34, scheduleFlexibility: 72 },
    marketReality: {
      koreanSalaryBand: "연 6,200만 ~ 1.3억",
      demandTrend: "높음",
      scarcity: 76,
      entryBarrier: 68,
      aiAutomationRisk: 28,
      aiAugmentationUpside: 86
    },
    inherentRisks: [
      "데이터 정합성 오류 발생 시 전사 의사결정과 경영 지표가 흔들려 높은 책임 스트레스를 받습니다.",
      "현업 부서의 잦은 단발성 데이터 추출 요청에 휘둘리면 핵심 플랫폼 고도화가 지연됩니다."
    ],
    roadmapSeed: {
      day30: [
        "SQL 튜닝, dbt/Airflow 기반 ETL·ELT 모델링 및 데이터 품질 테스트 자동화 패턴을 정립합니다.",
        "공개 데이터셋으로 실시간 적재부터 대시보드 자동화까지 이어지는 엔드투엔드 파이프라인을 구축합니다."
      ],
      day90: [
        "데이터 거버넌스·메타데이터 카탈로그·비용 최적화 사례를 포트폴리오 케이스 스터디로 정리합니다.",
        "현업 셀프서비스 분석 환경을 구축할 수 있는 역량을 강조해 중견·대기업·유니콘 데이터팀에 지원합니다."
      ],
      year1: [
        "전사 단일 진실 공급원(SSOT) 아키텍처를 리딩하며 데이터 플랫폼 신뢰도 SLA를 확립합니다.",
        "AI 에이전트가 안전하게 참조할 수 있는 시맨틱 레이어 설계 전문가로 포지션을 확장합니다."
      ]
    },
    keywords: ["데이터", "파이프라인", "대시보드", "자동화", "SQL", "오류", "정제", "로그", "지표"]
  },
  {
    id: "security_red_team_specialist",
    title: "사이버보안 아키텍트·침투분석가",
    cluster: "테크·데이터 빌더",
    summary: "시스템의 취약점을 집요하게 추적해 방어 설계를 구축하고 제로트러스트·AI 보안 위협을 선제 차단하는 고전문성 직무입니다.",
    idealProfile: {
      analyticalDepth: 92, extraversion: 20, structurePreference: 68,
      executionVsPersuasion: 84, riskTolerance: 44, empathyVsObjectivity: 22,
      convergentVsDivergent: 46, craftDepthVsBreadth: 88
    },
    traitImportance: {
      analyticalDepth: 1.9, extraversion: 1.3, structurePreference: 1.2,
      executionVsPersuasion: 1.5, riskTolerance: 0.9, empathyVsObjectivity: 1.1,
      convergentVsDivergent: 0.8, craftDepthVsBreadth: 1.7
    },
    valueAlignment: {
      compVsAutonomy: 50, depthVsInfluence: 22, stabilityVsUpside: 35,
      meaningVsMarket: 66, soloOwnershipVsTeamScale: 45
    },
    energyMatch: {
      preferredRecharge: ["deep_solo_flow", "clear_metrics", "building_tangible"],
      highRiskDrains: ["isolated_no_feedback", "high_ambiguity_no_goal"]
    },
    workEnvironment: { autonomyLevel: 72, socialLoad: 24, ambiguityLoad: 38, scheduleFlexibility: 68 },
    marketReality: {
      koreanSalaryBand: "연 6,800만 ~ 1.5억+",
      demandTrend: "꾸준히 높음",
      scarcity: 85,
      entryBarrier: 82,
      aiAutomationRisk: 16,
      aiAugmentationUpside: 89
    },
    inherentRisks: [
      "보안 사고는 99번 막아도 1번 뚫리면 책임이 집중되는 비대칭 스트레스 구조입니다.",
      "보안 통제를 강화할수록 개발팀·사업팀과 마찰이 발생해 설득 없는 원칙 고수는 고립을 부릅니다."
    ],
    roadmapSeed: {
      day30: [
        "클라우드 인프라(AWS/K8s) 및 LLM 애플리케이션 취약점(OWASP Top 10) 진단 랩을 완주합니다.",
        "CVE 분석 리포트 또는 취약점 재현·패치 가이드를 3건 이상 문서화합니다."
      ],
      day90: [
        "버그바운티 실전 참여 또는 사내 모의 침투 시나리오 기반 자동 점검 스크립트를 구현합니다.",
        "보안 전문 기업·금융권·핀테크·대기업 보안팀 포지션 기준에 맞춘 기술 검증 포트폴리오를 완성합니다."
      ],
      year1: [
        "개발 프로세스 내 보안 자동화(DevSecOps) 및 AI 보안 가드레일 설계 주도권을 확보합니다.",
        "글로벌 보안 인증(OSCP/CISSP 등)과 실전 레드팀 사례를 결합해 희소 몸값을 공고히 합니다."
      ]
    },
    keywords: ["보안", "취약점", "추적", "원인", "시스템", "아키텍처", "방어", "진단", "규칙"]
  },
  {
    id: "quantitative_data_scientist",
    title: "퀀트·의사결정 데이터 사이언티스트",
    cluster: "테크·데이터 빌더",
    summary: "통계 모델링, 인과추론, A/B 실험 설계를 통해 가격·리스크·추천·알고리즘의 최적 해를 도출하는 정량 분석 전문가입니다.",
    idealProfile: {
      analyticalDepth: 94, extraversion: 30, structurePreference: 62,
      executionVsPersuasion: 76, riskTolerance: 50, empathyVsObjectivity: 18,
      convergentVsDivergent: 48, craftDepthVsBreadth: 84
    },
    traitImportance: {
      analyticalDepth: 2.0, extraversion: 1.1, structurePreference: 1.0,
      executionVsPersuasion: 1.3, riskTolerance: 0.9, empathyVsObjectivity: 1.3,
      convergentVsDivergent: 0.9, craftDepthVsBreadth: 1.5
    },
    valueAlignment: {
      compVsAutonomy: 42, depthVsInfluence: 28, stabilityVsUpside: 50,
      meaningVsMarket: 78, soloOwnershipVsTeamScale: 48
    },
    energyMatch: {
      preferredRecharge: ["deep_solo_flow", "clear_metrics", "building_tangible"],
      highRiskDrains: ["isolated_no_feedback", "repetitive_routine"]
    },
    workEnvironment: { autonomyLevel: 72, socialLoad: 30, ambiguityLoad: 44, scheduleFlexibility: 74 },
    marketReality: {
      koreanSalaryBand: "연 6,500만 ~ 1.6억+ (핀테크/금융권 상위)",
      demandTrend: "높음",
      scarcity: 80,
      entryBarrier: 78,
      aiAutomationRisk: 24,
      aiAugmentationUpside: 91
    },
    inherentRisks: [
      "완벽한 모델이 실제 현업의 비즈니스 제약이나 정치적 의사결정에 의해 채택되지 않을 때 좌절감이 큽니다.",
      "노이즈가 큰 현실 데이터에서 잘못된 가정을 세우면 대규모 재무 손실로 직결될 수 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "인과추론(Causal Inference), 베이지안 의사결정, 실험 설계(A/B Test) 심화 케이스 2건을 구현합니다.",
        "단순 예측 정확도가 아닌 '비즈니스 기대수익(EV)' 기준으로 모델을 평가하는 노트북을 공개합니다."
      ],
      day90: [
        "핀테크·커머스·플랫폼 기업의 가격 최적화 또는 이탈 방어 시뮬레이션 프로젝트를 완성합니다.",
        "비전문가 경영진에게 1페이지로 모델 결론과 ROI를 설득하는 시각화 리포팅 훈련을 병행합니다."
      ],
      year1: [
        "핵심 수익·리스크 의사결정 알고리즘의 오너로 자리 잡으며 정량적 성과 트랙레코드를 누적합니다.",
        "AI 에이전트 기반 자동 실험·시뮬레이션 파이프라인을 구축해 분석 생산성을 5배 이상 높입니다."
      ]
    },
    keywords: ["분석", "수치", "통계", "실험", "데이터", "지표", "최적화", "논리", "가설", "모델"]
  },
  {
    id: "indie_saas_micro_founder",
    title: "1인 SaaS·마이크로 소프트웨어 빌더",
    cluster: "테크·데이터 빌더",
    summary: "작지만 절실한 시장 문제를 포착해 AI 코딩 도구로 웹·앱 프로덕트를 직접 개발·배포하고 구독 수익을 쌓는 독립 빌더입니다.",
    idealProfile: {
      analyticalDepth: 74, extraversion: 36, structurePreference: 26,
      executionVsPersuasion: 82, riskTolerance: 78, empathyVsObjectivity: 38,
      convergentVsDivergent: 78, craftDepthVsBreadth: 28
    },
    traitImportance: {
      analyticalDepth: 1.3, extraversion: 0.9, structurePreference: 1.4,
      executionVsPersuasion: 1.5, riskTolerance: 1.6, empathyVsObjectivity: 0.8,
      convergentVsDivergent: 1.4, craftDepthVsBreadth: 1.3
    },
    valueAlignment: {
      compVsAutonomy: 88, depthVsInfluence: 44, stabilityVsUpside: 78,
      meaningVsMarket: 72, soloOwnershipVsTeamScale: 12
    },
    energyMatch: {
      preferredRecharge: ["building_tangible", "autonomy_schedule", "deep_solo_flow", "clear_metrics"],
      highRiskDrains: ["unstable_income", "high_ambiguity_no_goal", "isolated_no_feedback"]
    },
    workEnvironment: { autonomyLevel: 96, socialLoad: 24, ambiguityLoad: 78, scheduleFlexibility: 96 },
    marketReality: {
      koreanSalaryBand: "초기 0원 ~ 월 순수익 500만~3,000만+ (극심한 멱법칙 분포)",
      demandTrend: "급상승 (AI 솔로프리너 확산)",
      scarcity: 74,
      entryBarrier: 48,
      aiAutomationRisk: 14,
      aiAugmentationUpside: 98
    },
    inherentRisks: [
      "초기 PMF(시장 적합성) 달성까지 6~18개월간 무수입·저수입 구간을 버텨야 하는 극심한 현금흐름 리스크가 있습니다.",
      "개발만 좋아하고 고객 유입·결제 전환·마케팅을 외면하면 '아무도 안 쓰는 완벽한 코드'만 남습니다."
    ],
    roadmapSeed: {
      day30: [
        "특정 직군(병원·세무·크리에이터·셀러 등)의 반복 불편 10개를 인터뷰하고 유료 결제 의향 랜딩페이지를 테스트합니다.",
        "AI 코딩 스택으로 2주 내 동작하는 MVP 1호를 배포해 첫 5명의 실사용 피드백을 받습니다."
      ],
      day90: [
        "최초 유료 결제(MRR) 고객 10명 확보를 목표로 가격 정책, 온보딩 퍼널, 자동 결제 시스템을 고도화합니다.",
        "퇴근 후/주말 사이드 프로젝트 또는 6개월 생존 런웨이 안에서 손익분기 실험을 반복합니다."
      ],
      year1: [
        "반복 구독 매출(ARR)이 고정 생활비를 초과하는 시점에 풀타임 전환 또는 복수 마이크로 SaaS 포트폴리오를 완성합니다.",
        "고객 지원·배포·마케팅의 80%를 자동화해 1인 고마진 소프트웨어 자산을 정착시킵니다."
      ]
    },
    keywords: ["1인", "자율", "프로토타입", "SaaS", "직접", "구현", "AI", "출시", "수익", "오너십"]
  },

  // 2. 프로덕트·전략·리서치 (6)
  {
    id: "ai_product_manager",
    title: "AI 프로덕트 매니저(PM)",
    cluster: "프로덕트·전략·리서치",
    summary: "고객 문제 정의, 데이터 가설 검증, 엔지니어·디자인 조율을 통해 시장에 먹히는 AI 제품 로드맵을 책임지는 직무입니다.",
    idealProfile: {
      analyticalDepth: 80, extraversion: 64, structurePreference: 54,
      executionVsPersuasion: 42, riskTolerance: 62, empathyVsObjectivity: 52,
      convergentVsDivergent: 66, craftDepthVsBreadth: 24
    },
    traitImportance: {
      analyticalDepth: 1.5, extraversion: 1.2, structurePreference: 0.9,
      executionVsPersuasion: 1.3, riskTolerance: 1.0, empathyVsObjectivity: 1.0,
      convergentVsDivergent: 1.2, craftDepthVsBreadth: 1.6
    },
    valueAlignment: {
      compVsAutonomy: 52, depthVsInfluence: 72, stabilityVsUpside: 60,
      meaningVsMarket: 72, soloOwnershipVsTeamScale: 68
    },
    energyMatch: {
      preferredRecharge: ["connecting_ideas", "clear_metrics", "building_tangible"],
      highRiskDrains: ["repetitive_routine", "isolated_no_feedback", "rigid_micromanagement"]
    },
    workEnvironment: { autonomyLevel: 68, socialLoad: 72, ambiguityLoad: 72, scheduleFlexibility: 66 },
    marketReality: {
      koreanSalaryBand: "연 6,500만 ~ 1.5억+",
      demandTrend: "매우 높음",
      scarcity: 82,
      entryBarrier: 72,
      aiAutomationRisk: 20,
      aiAugmentationUpside: 93
    },
    inherentRisks: [
      "직접 권한 없이 엔지니어·디자이너·경영진 사이에서 책임을 져야 하는 고밀도 감정·조율 피로가 큽니다.",
      "회의와 슬랙 조율에 쫓기다 보면 정작 깊은 제품 사고 시간이 사라지는 '조율 셔틀' 함정에 빠질 수 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "AI 에이전트/워크플로우 제품을 직접 프로토타이핑하고 사용자 문제·지표·프롬프트 평가 기준을 PRD로 작성합니다.",
        "경쟁 AI 서비스 5종의 리텐션·과금 모델·UX 병목을 해부한 프로덕트 티어다운을 발행합니다."
      ],
      day90: [
        "소규모 팀(개발·디자인)과 협업하거나 노코드+AI로 실제 작동하는 서비스의 가설 실험 및 퍼널 수치를 확보합니다.",
        "기술 이해도와 비즈니스 임팩트를 동시에 보여주는 3대 프로덕트 케이스 스터디를 완성합니다."
      ],
      year1: [
        "핵심 제품 스쿼드의 오너십을 맡아 지표(전환율·리텐션·매출) 개선을 정량적으로 증명합니다.",
        "AI 시대의 제품 평가(Eval-Driven Product) 방법론을 선도하는 시니어 PM으로 도약합니다."
      ]
    },
    keywords: ["프로덕트", "기획", "제품", "고객", "문제", "가설", "실험", "조율", "PM", "로드맵"]
  },
  {
    id: "ux_research_strategist",
    title: "UX 리서처·행동 인사이트 전략가",
    cluster: "프로덕트·전략·리서치",
    summary: "정성 인터뷰와 정량 로그 분석을 결합해 사용자가 진짜 행동하는 이유를 규명하고 제품·서비스 전략을 전환시키는 직무입니다.",
    idealProfile: {
      analyticalDepth: 84, extraversion: 48, structurePreference: 56,
      executionVsPersuasion: 58, riskTolerance: 42, empathyVsObjectivity: 72,
      convergentVsDivergent: 62, craftDepthVsBreadth: 58
    },
    traitImportance: {
      analyticalDepth: 1.6, extraversion: 0.9, structurePreference: 0.9,
      executionVsPersuasion: 1.0, riskTolerance: 0.8, empathyVsObjectivity: 1.6,
      convergentVsDivergent: 1.1, craftDepthVsBreadth: 1.0
    },
    valueAlignment: {
      compVsAutonomy: 62, depthVsInfluence: 46, stabilityVsUpside: 42,
      meaningVsMarket: 44, soloOwnershipVsTeamScale: 46
    },
    energyMatch: {
      preferredRecharge: ["deep_solo_flow", "helping_person", "connecting_ideas"],
      highRiskDrains: ["public_persuasion", "rigid_micromanagement", "meaningless_meetings"]
    },
    workEnvironment: { autonomyLevel: 70, socialLoad: 48, ambiguityLoad: 54, scheduleFlexibility: 72 },
    marketReality: {
      koreanSalaryBand: "연 5,200만 ~ 1.1억",
      demandTrend: "선별적 수요 (시니어/혼합역량 우대)",
      scarcity: 72,
      entryBarrier: 68,
      aiAutomationRisk: 34,
      aiAugmentationUpside: 84
    },
    inherentRisks: [
      "리서치 결과가 현업 로드맵에 반영되지 않고 '좋은 참고자료'로만 묻힐 때 무력감이 큽니다.",
      "단순 인터뷰 요약 업무는 AI 분석 도구에 빠르게 대체되므로 정량 실험·비즈니스 전략 결합이 필수입니다."
    ],
    roadmapSeed: {
      day30: [
        "정성 인터뷰 코딩과 정량 설문·행동 로그를 결합한 혼합 연구 설계 포트폴리오 1건을 재구성합니다.",
        "AI 녹취·클러스터링 도구를 리서치 워크플로우에 통합해 분석 속도를 3배 높이는 템플릿을 만듭니다."
      ],
      day90: [
        "실제 디지털 서비스의 이탈 구간을 짚어내고 개선 프로토타입 검증까지 연결한 인사이트 리포트를 완성합니다.",
        "제품팀의 의사결정 비용을 줄여주는 '비즈니스 임팩트 중심 리서처'로 포지셔닝을 다듬습니다."
      ],
      year1: [
        "단순 조사자가 아닌 제품·서비스 전략 자문 역할로 확장해 경영진·PM과 직접 우선순위를 결정합니다.",
        "독자적인 사용자 행동 리서치 프레임워크를 구축해 사내 표준 또는 외부 자문 역량으로 자산화합니다."
      ]
    },
    keywords: ["인터뷰", "사용자", "심리", "인사이트", "리서치", "공감", "분석", "UX", "맥락"]
  },
  {
    id: "corporate_strategy_director",
    title: "기업 전략·신사업 기획 리더",
    cluster: "프로덕트·전략·리서치",
    summary: "시장 구조 변화, M&A·투자 타당성, 신사업 포트폴리오를 설계해 경영진의 핵심 자원 배분을 이끄는 전략 직무입니다.",
    idealProfile: {
      analyticalDepth: 84, extraversion: 68, structurePreference: 62,
      executionVsPersuasion: 36, riskTolerance: 60, empathyVsObjectivity: 30,
      convergentVsDivergent: 56, craftDepthVsBreadth: 26
    },
    traitImportance: {
      analyticalDepth: 1.7, extraversion: 1.3, structurePreference: 1.0,
      executionVsPersuasion: 1.4, riskTolerance: 1.0, empathyVsObjectivity: 1.3,
      convergentVsDivergent: 1.0, craftDepthVsBreadth: 1.5
    },
    valueAlignment: {
      compVsAutonomy: 36, depthVsInfluence: 86, stabilityVsUpside: 54,
      meaningVsMarket: 82, soloOwnershipVsTeamScale: 84
    },
    energyMatch: {
      preferredRecharge: ["clear_metrics", "connecting_ideas", "persuading_crowd"],
      highRiskDrains: ["repetitive_routine", "isolated_no_feedback", "rigid_micromanagement"]
    },
    workEnvironment: { autonomyLevel: 60, socialLoad: 70, ambiguityLoad: 64, scheduleFlexibility: 52 },
    marketReality: {
      koreanSalaryBand: "연 7,500만 ~ 1.8억+",
      demandTrend: "꾸준함 (대기업·성장 스타트업 핵심)",
      scarcity: 78,
      entryBarrier: 80,
      aiAutomationRisk: 28,
      aiAugmentationUpside: 87
    },
    inherentRisks: [
      "직접 실행 부서가 아닌 경우 '문서만 쓰는 기획실'로 전락해 현장 실행력과 괴리될 위험이 있습니다.",
      "경영진 의중에 맞추는 사내 정치와 장표 보고 피로도가 높아질 경우 번아웃이 발생합니다."
    ],
    roadmapSeed: {
      day30: [
        "목표 산업 2곳의 밸류체인, 유닛 이코노믹스, AI 전환 시나리오를 해부한 전략 메모를 작성합니다.",
        "재무 모델링(3-Statement/DCF/시나리오 시뮬레이션) 실전 감각을 최신 사례로 업데이트합니다."
      ],
      day90: [
        "신사업 타당성 검토부터 파일럿 실행·파트너십 구조화까지 포함된 1페이지 의사결정 백서를 구축합니다.",
        "컨설팅·IB·대기업 전략실·VC 네트워크와의 교류를 통해 핵심 전략 포지션 기회를 탐색합니다."
      ],
      year1: [
        "단순 기획을 넘어 실제 신사업 P&L 파일럿 또는 투자·제휴 딜 클로징 1건 이상을 직접 성사시킵니다.",
        "전사 자원 배분 회의에서 숫자와 실행 시나리오를 동시에 쥐고 조율하는 핵심 전략 리더로 자리매김합니다."
      ]
    },
    keywords: ["전략", "신사업", "경영", "시장", "투자", "기획", "성장", "리스크", "수익", "조직"]
  },
  {
    id: "tech_product_designer",
    title: "프로덕트 디자이너·디자인 시스템 리드",
    cluster: "프로덕트·전략·리서치",
    summary: "복잡한 기술과 비즈니스 요구를 직관적인 사용자 인터페이스와 확장 가능한 디자인 시스템으로 구현하는 직무입니다.",
    idealProfile: {
      analyticalDepth: 64, extraversion: 42, structurePreference: 48,
      executionVsPersuasion: 76, riskTolerance: 50, empathyVsObjectivity: 64,
      convergentVsDivergent: 74, craftDepthVsBreadth: 58
    },
    traitImportance: {
      analyticalDepth: 1.1, extraversion: 0.9, structurePreference: 0.9,
      executionVsPersuasion: 1.4, riskTolerance: 0.8, empathyVsObjectivity: 1.2,
      convergentVsDivergent: 1.5, craftDepthVsBreadth: 1.0
    },
    valueAlignment: {
      compVsAutonomy: 66, depthVsInfluence: 42, stabilityVsUpside: 48,
      meaningVsMarket: 52, soloOwnershipVsTeamScale: 44
    },
    energyMatch: {
      preferredRecharge: ["building_tangible", "connecting_ideas", "deep_solo_flow"],
      highRiskDrains: ["meaningless_meetings", "rigid_micromanagement", "constant_interruptions"]
    },
    workEnvironment: { autonomyLevel: 72, socialLoad: 46, ambiguityLoad: 54, scheduleFlexibility: 74 },
    marketReality: {
      koreanSalaryBand: "연 5,500만 ~ 1.3억",
      demandTrend: "AI 프로덕트 UI 수요 증가",
      scarcity: 70,
      entryBarrier: 66,
      aiAutomationRisk: 32,
      aiAugmentationUpside: 90
    },
    inherentRisks: [
      "이해관계자의 주관적 취향 피드백('느낌이 별로')에 시달리며 끝없는 시안 수정에 지칠 수 있습니다.",
      "단순 시안 제작 역량은 생성형 UI 툴에 의해 빠르게 평준화되므로 시스템 사고와 코드/비즈니스 이해가 필수입니다."
    ],
    roadmapSeed: {
      day30: [
        "AI 네이티브 인터랙션 패턴과 토큰 기반 디자인 시스템 아키텍처를 Figma+코드(HTML/CSS)로 구축합니다.",
        "단순 화면 나열이 아닌 '문제 정의→가설→전환율 개선 결과' 중심의 케이스 스터디 2개를 재편집합니다."
      ],
      day90: [
        "AI 코딩 도구와 결합해 직접 작동하는 인터랙티브 프로토타입을 48시간 내 구현하는 워크플로우를 정립합니다.",
        "제품 지표 개선에 직접 기여한 디자인 의사결정 기록을 포트폴리오 전면에 배치합니다."
      ],
      year1: [
        "개발팀과 디자인 언어를 통합하는 디자인 엔지니어링·시스템 리드 포지션으로 희소성을 확보합니다.",
        "독립 사이드 프로덕트 또는 디자인 시스템 키트를 발행해 대외 레퍼런스를 확장합니다."
      ]
    },
    keywords: ["디자인", "UX", "UI", "프로덕트", "시스템", "인터랙션", "시각", "프로토타입", "사용자"]
  },
  {
    id: "b2b_growth_pm",
    title: "그로스 전략가·퍼널 최적화 리드",
    cluster: "프로덕트·전략·리서치",
    summary: "유입·활성화·전환·리텐션 전 퍼널의 데이터를 해부하고 빠른 실험과 메시지 테스트로 매출 성장을 견인하는 직무입니다.",
    idealProfile: {
      analyticalDepth: 78, extraversion: 62, structurePreference: 40,
      executionVsPersuasion: 48, riskTolerance: 70, empathyVsObjectivity: 40,
      convergentVsDivergent: 72, craftDepthVsBreadth: 24
    },
    traitImportance: {
      analyticalDepth: 1.5, extraversion: 1.1, structurePreference: 1.1,
      executionVsPersuasion: 1.0, riskTolerance: 1.3, empathyVsObjectivity: 0.9,
      convergentVsDivergent: 1.3, craftDepthVsBreadth: 1.5
    },
    valueAlignment: {
      compVsAutonomy: 46, depthVsInfluence: 66, stabilityVsUpside: 70,
      meaningVsMarket: 84, soloOwnershipVsTeamScale: 64
    },
    energyMatch: {
      preferredRecharge: ["clear_metrics", "connecting_ideas", "building_tangible"],
      highRiskDrains: ["repetitive_routine", "rigid_micromanagement", "meaningless_meetings"]
    },
    workEnvironment: { autonomyLevel: 70, socialLoad: 58, ambiguityLoad: 68, scheduleFlexibility: 70 },
    marketReality: {
      koreanSalaryBand: "연 6,000만 ~ 1.4억+ (성과 인센티브 포함)",
      demandTrend: "높음 (매출 직결 역량 우대)",
      scarcity: 78,
      entryBarrier: 62,
      aiAutomationRisk: 29,
      aiAugmentationUpside: 91
    },
    inherentRisks: [
      "매출·전환율 숫자가 매주 실시간으로 평가되므로 단기 성과 압박과 실패 실험 피로도가 높습니다.",
      "장기 브랜드 신뢰보다 단기 자극적 후킹에 치우치면 고객 이탈과 직업적 회의감이 올 수 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "핵심 전환 퍼널(CAC, LTV, Payback, Activation) 시뮬레이터와 실험 백로그 템플릿을 구축합니다.",
        "AI 카피·랜딩 테스트 자동화 파이프라인을 활용해 3가지 서로 다른 가치제안 실험을 설계합니다."
      ],
      day90: [
        "실제 서비스나 테스트 프로젝트에서 전환율·리드 획득 단가를 개선한 정량 실험 리포트 3건을 축적합니다.",
        "퍼포먼스 마케팅을 넘어 제품 온보딩·가격 전략까지 다루는 풀퍼널 그로스 리드로 포지셔닝합니다."
      ],
      year1: [
        "마케팅·세일즈·제품을 잇는 레버리지 오너로서 매출 성장의 핵심 축을 담당합니다.",
        "검증된 그로스 플레이북을 기반으로 고단가 자문이나 공동창업 옵션까지 넓힙니다."
      ]
    },
    keywords: ["전환율", "매출", "퍼널", "실험", "마케팅", "성장", "지표", "고객", "성과"]
  },
  {
    id: "market_intelligence_researcher",
    title: "산업·테크 애널리스트 / 리서치 디렉터",
    cluster: "프로덕트·전략·리서치",
    summary: "방대한 기술·산업·재무 자료를 깊이 파고들어 구조화된 인사이트 리포트와 투자·사업 판단 근거를 생산하는 직무입니다.",
    idealProfile: {
      analyticalDepth: 92, extraversion: 32, structurePreference: 66,
      executionVsPersuasion: 70, riskTolerance: 42, empathyVsObjectivity: 26,
      convergentVsDivergent: 54, craftDepthVsBreadth: 64
    },
    traitImportance: {
      analyticalDepth: 1.9, extraversion: 1.1, structurePreference: 1.1,
      executionVsPersuasion: 1.2, riskTolerance: 0.9, empathyVsObjectivity: 1.2,
      convergentVsDivergent: 1.0, craftDepthVsBreadth: 1.2
    },
    valueAlignment: {
      compVsAutonomy: 58, depthVsInfluence: 48, stabilityVsUpside: 46,
      meaningVsMarket: 72, soloOwnershipVsTeamScale: 46
    },
    energyMatch: {
      preferredRecharge: ["deep_solo_flow", "connecting_ideas", "clear_metrics"],
      highRiskDrains: ["constant_interruptions", "public_persuasion", "repetitive_routine"]
    },
    workEnvironment: { autonomyLevel: 76, socialLoad: 34, ambiguityLoad: 48, scheduleFlexibility: 76 },
    marketReality: {
      koreanSalaryBand: "연 6,000만 ~ 1.4억",
      demandTrend: "전문화·AI 리서치 결합 우대",
      scarcity: 74,
      entryBarrier: 72,
      aiAutomationRisk: 42,
      aiAugmentationUpside: 88
    },
    inherentRisks: [
      "1차 정보 수집과 기초 요약은 생성형 AI가 빠르게 대체하므로 독점적 1차 네트워크와 깊은 해석력이 필수입니다.",
      "분석만 하고 실행 책임이 없어 의사결정 현장에서 영향력이 약화될 위험이 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "집중 연구할 1개 핵심 산업(예: AI 인프라, 헬스테크, 로보틱스)을 선정해 10개 주요 기업 밸류체인을 해부합니다.",
        "AI 리서치 에이전트와 1차 공시/특허 데이터를 결합한 주간 인사이트 브리핑 포맷을 제작합니다."
      ],
      day90: [
        "업계 관계자 5명 이상의 1차 인터뷰와 정량 데이터를 결합한 심층 리포트 2편을 외부에 발행합니다.",
        "증권사 리서치, VC 리서치팀, 대기업 전략정보팀 또는 유료 리서치 뉴스레터로 트랙을 검증합니다."
      ],
      year1: [
        "특정 섹터에서 '이 사람 분석은 반드시 읽는다'는 신뢰 자본과 1차 소스 네트워크를 확립합니다.",
        "리서치 역량을 자문·투자 의사결정·프리미엄 지식 구독 모델로 연결합니다."
      ]
    },
    keywords: ["리서치", "산업", "분석", "리포트", "트렌드", "지식", "정보", "구조화", "글쓰기"]
  },

  // 3. 설득·수익·리더십 (6)
  {
    id: "b2b_enterprise_ae",
    title: "B2B 엔터프라이즈 세일즈·사업개발 리드",
    cluster: "설득·수익·리더십",
    summary: "대형 고객사의 의사결정권자를 직접 설득하고 복합 계약을 설계·클로징해 회사의 핵심 매출을 창출하는 고성과 직무입니다.",
    idealProfile: {
      analyticalDepth: 58, extraversion: 90, structurePreference: 44,
      executionVsPersuasion: 12, riskTolerance: 74, empathyVsObjectivity: 60,
      convergentVsDivergent: 58, craftDepthVsBreadth: 30
    },
    traitImportance: {
      analyticalDepth: 1.0, extraversion: 1.9, structurePreference: 0.9,
      executionVsPersuasion: 2.0, riskTolerance: 1.3, empathyVsObjectivity: 1.1,
      convergentVsDivergent: 0.9, craftDepthVsBreadth: 1.2
    },
    valueAlignment: {
      compVsAutonomy: 24, depthVsInfluence: 84, stabilityVsUpside: 72,
      meaningVsMarket: 88, soloOwnershipVsTeamScale: 74
    },
    energyMatch: {
      preferredRecharge: ["persuading_crowd", "clear_metrics", "helping_person"],
      highRiskDrains: ["public_persuasion", "unstable_income", "constant_interruptions"]
    },
    workEnvironment: { autonomyLevel: 66, socialLoad: 92, ambiguityLoad: 64, scheduleFlexibility: 60 },
    marketReality: {
      koreanSalaryBand: "연 6,500만 ~ 2억+ (기본급 + 성과 커미션)",
      demandTrend: "매우 높음 (특히 AI·SaaS B2B)",
      scarcity: 84,
      entryBarrier: 58,
      aiAutomationRisk: 14,
      aiAugmentationUpside: 85
    },
    inherentRisks: [
      "분기별 매출 쿼터 압박과 대형 딜 무산 시 느끼는 심리적 변동성이 매우 큽니다.",
      "단기 계약 성사를 위해 제품 한계를 과장하면 구축 단계에서 고객·내부팀 모두와 신뢰가 붕괴됩니다."
    ],
    roadmapSeed: {
      day30: [
        "고단가 B2B 솔루션 세일즈 방법론(MEDDPICC)을 학습하고 가상의 엔터프라이즈 고객 제안서 2종을 설계합니다.",
        "AI 세일즈 어시스턴트를 활용해 타깃 산업 임원진 30명의 페인포인트 리서치 및 콜드 아웃리치를 테스트합니다."
      ],
      day90: [
        "실제 비즈니스 개발·제휴·영업 현장에서 파이프라인 구축부터 계약 조건 협상까지 풀사이클 사례를 2건 이상 만듭니다.",
        "제품팀에 고객 피드백을 전달해 수주율을 높이는 '전략적 어카운트 리더' 서사를 정리합니다."
      ],
      year1: [
        "상위 10% 쿼터 달성 트랙레코드를 기반으로 SaaS/AI/글로벌 B2B 세일즈 리더 포지션으로 도약합니다.",
        "고신뢰 C-Level 네트워크를 자산화해 향후 CRO(최고매출책임자) 또는 B2B 창업의 발판을 구축합니다."
      ]
    },
    keywords: ["영업", "세일즈", "설득", "계약", "파트너", "고객", "매출", "협상", "발표", "인센티브"]
  },
  {
    id: "venture_investment_partner",
    title: "벤처캐피탈(VC) 심사역·투자 파트너",
    cluster: "설득·수익·리더십",
    summary: "초기 창업자와 시장의 잠재력을 꿰뚫어 보고 자본을 배분하며 포트폴리오사의 성장과 엑시트를 돕는 투자 전문가입니다.",
    idealProfile: {
      analyticalDepth: 78, extraversion: 82, structurePreference: 36,
      executionVsPersuasion: 24, riskTolerance: 82, empathyVsObjectivity: 46,
      convergentVsDivergent: 72, craftDepthVsBreadth: 22
    },
    traitImportance: {
      analyticalDepth: 1.5, extraversion: 1.6, structurePreference: 1.0,
      executionVsPersuasion: 1.5, riskTolerance: 1.7, empathyVsObjectivity: 0.9,
      convergentVsDivergent: 1.2, craftDepthVsBreadth: 1.5
    },
    valueAlignment: {
      compVsAutonomy: 40, depthVsInfluence: 92, stabilityVsUpside: 84,
      meaningVsMarket: 82, soloOwnershipVsTeamScale: 80
    },
    energyMatch: {
      preferredRecharge: ["connecting_ideas", "persuading_crowd", "clear_metrics"],
      highRiskDrains: ["high_ambiguity_no_goal", "meaningless_meetings", "constant_interruptions"]
    },
    workEnvironment: { autonomyLevel: 76, socialLoad: 84, ambiguityLoad: 82, scheduleFlexibility: 72 },
    marketReality: {
      koreanSalaryBand: "연 7,000만 ~ 2억+ (성과보수·캐리 포함)",
      demandTrend: "고난도 선별 채용",
      scarcity: 88,
      entryBarrier: 86,
      aiAutomationRisk: 18,
      aiAugmentationUpside: 86
    },
    inherentRisks: [
      "투자 성과가 드러나기까지 5~7년이 걸려 단기 자기 효능감 확인이 어렵고, 시장 한파 시 펀드레이징 압박이 큽니다.",
      "타인의 사업을 평가하는 위치에 익숙해지면서 직접 실행 감각이 무뎌질 위험이 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "관심 섹터(AI·바이오·커머스 등) 유망 초기 스타트업 20곳을 분석해 투자 가설(Investment Thesis) 1편을 공개합니다.",
        "재무·밸류에이션·캡테이블 실무와 텀시트 협상 포인트를 정리합니다."
      ],
      day90: [
        "창업자·엔젤·액셀러레이터 커뮤니티에 적극 참여해 딜 소싱 파이프라인과 레퍼런스를 구축합니다.",
        "모의 투자심의위원회(IC) 수준의 리스크 반론·방어 메모 3건을 작성해 현업 심사역에게 피드백을 받습니다."
      ],
      year1: [
        "초기 투자 심사역 또는 대기업 CVC 전략투자팀에 합류해 첫 리드/공동투자 트랙레코드를 확보합니다.",
        "포트폴리오사의 핵심 채용·후속 투자·BD를 실질적으로 돕는 '창업자가 먼저 찾는 투자자'로 자리잡습니다."
      ]
    },
    keywords: ["투자", "VC", "창업", "딜", "네트워크", "네트워킹", "업사이드", "시장", "지분", "리더"]
  },
  {
    id: "executive_headhunter_partner",
    title: "시니어 헤드헌터·경영진 서치 파트너",
    cluster: "설득·수익·리더십",
    summary: "기업의 핵심 인재 공백을 진단하고 고연봉 전문가·임원 후보자의 커리어 욕망을 설득해 최적 매칭을 성사시키는 직무입니다.",
    idealProfile: {
      analyticalDepth: 56, extraversion: 88, structurePreference: 42,
      executionVsPersuasion: 14, riskTolerance: 68, empathyVsObjectivity: 68,
      convergentVsDivergent: 54, craftDepthVsBreadth: 32
    },
    traitImportance: {
      analyticalDepth: 1.0, extraversion: 1.9, structurePreference: 0.9,
      executionVsPersuasion: 1.9, riskTolerance: 1.2, empathyVsObjectivity: 1.3,
      convergentVsDivergent: 0.8, craftDepthVsBreadth: 1.1
    },
    valueAlignment: {
      compVsAutonomy: 40, depthVsInfluence: 76, stabilityVsUpside: 72,
      meaningVsMarket: 76, soloOwnershipVsTeamScale: 48
    },
    energyMatch: {
      preferredRecharge: ["persuading_crowd", "helping_person", "clear_metrics"],
      highRiskDrains: ["unstable_income", "constant_interruptions", "public_persuasion"]
    },
    workEnvironment: { autonomyLevel: 82, socialLoad: 88, ambiguityLoad: 64, scheduleFlexibility: 78 },
    marketReality: {
      koreanSalaryBand: "연 5,000만 ~ 2억+ (성공 보수·커미션 기반)",
      demandTrend: "핵심 AI/임원급 채용 수요 지속",
      scarcity: 74,
      entryBarrier: 52,
      aiAutomationRisk: 30,
      aiAugmentationUpside: 84
    },
    inherentRisks: [
      "성사 수수료 기반 구조가 많아 성사가 막히면 수입 변동성이 크고, 양측 이해관계 조율 스트레스가 높습니다.",
      "단순 이력서 전달 수준에 머물면 플랫폼과 AI 매칭에 밀리므로 임원급 설득·자문 역량이 필수입니다."
    ],
    roadmapSeed: {
      day30: [
        "특정 고성장 산업(AI/핀테크/바이오/리테일)의 핵심 직무 계보도와 연봉 밴드 맵을 구축합니다.",
        "후보자 관점의 커리어 포지셔닝 진단 인터뷰 프레임워크를 설계합니다."
      ],
      day90: [
        "타깃 산업 시니어 인재 50명과 1:1 커리어 커피챗 네트워크를 구축하고 고객사 채용 니즈를 발굴합니다.",
        "단순 매칭을 넘어 레퍼런스 체크·오퍼 협상 클로징 사례를 축적합니다."
      ],
      year1: [
        "특정 직군(예: AI 리더/C-Level)에서 대체 불가능한 서치 파트너 평판을 구축해 고정 리테이너 계약을 확보합니다.",
        "독립 부티크 서치펌 또는 커리어 자문 비즈니스로 레버리지를 확장합니다."
      ]
    },
    keywords: ["인재", "채용", "설득", "네트워킹", "연봉", "협상", "커뮤니케이션", "사람", "매칭"]
  },
  {
    id: "brand_partnership_director",
    title: "전략 제휴·커머셜 파트너십 디렉터",
    cluster: "설득·수익·리더십",
    summary: "서로 다른 기업·플랫폼·IP 간 윈윈 제휴 모델을 기획하고 협상해 신규 매출과 시장 영향력을 확장하는 직무입니다.",
    idealProfile: {
      analyticalDepth: 60, extraversion: 86, structurePreference: 42,
      executionVsPersuasion: 18, riskTolerance: 68, empathyVsObjectivity: 64,
      convergentVsDivergent: 70, craftDepthVsBreadth: 24
    },
    traitImportance: {
      analyticalDepth: 1.0, extraversion: 1.8, structurePreference: 0.9,
      executionVsPersuasion: 1.8, riskTolerance: 1.1, empathyVsObjectivity: 1.2,
      convergentVsDivergent: 1.2, craftDepthVsBreadth: 1.3
    },
    valueAlignment: {
      compVsAutonomy: 44, depthVsInfluence: 84, stabilityVsUpside: 66,
      meaningVsMarket: 78, soloOwnershipVsTeamScale: 78
    },
    energyMatch: {
      preferredRecharge: ["persuading_crowd", "connecting_ideas", "clear_metrics"],
      highRiskDrains: ["meaningless_meetings", "high_ambiguity_no_goal", "constant_interruptions"]
    },
    workEnvironment: { autonomyLevel: 68, socialLoad: 86, ambiguityLoad: 68, scheduleFlexibility: 66 },
    marketReality: {
      koreanSalaryBand: "연 6,500만 ~ 1.5억",
      demandTrend: "플랫폼·커머스·AI 생태계에서 높음",
      scarcity: 76,
      entryBarrier: 64,
      aiAutomationRisk: 18,
      aiAugmentationUpside: 82
    },
    inherentRisks: [
      "양사 이해관계자 합의 지연으로 수개월 준비한 대형 제휴가 무산되는 좌절이 빈번합니다.",
      "성과 측정 기준이 모호하면 '말만 많이 하는 대외협력'으로 오해받기 쉽습니다."
    ],
    roadmapSeed: {
      day30: [
        "산업 내 성공·실패 공동 제휴 사례 5건을 분해해 상호 인센티브(Give & Take) 구조를 정리합니다.",
        "정량 매출/유입 기여도가 명확한 파트너십 제안서 덱 템플릿을 완성합니다."
      ],
      day90: [
        "실제 브랜드·유통·테크 파트너 10곳과 파일럿 공동 캠페인 또는 번들 상품 협상을 진행합니다.",
        "계약 조건과 KPI(공동 매출·CAC 절감)를 숫자로 검증한 제휴 케이스를 만듭니다."
      ],
      year1: [
        "업계 주요 의사결정자 핫라인을 보유한 커머셜 디렉터로 성장해 사업 확장 축을 담당합니다.",
        "대형 제휴 딜 구조를 다각화해 회사 매출의 20% 이상을 파트너십 채널에서 창출합니다."
      ]
    },
    keywords: ["제휴", "파트너십", "협상", "설득", "공동", "매출", "네트워킹", "비즈니스"]
  },
  {
    id: "management_consultant",
    title: "경영 전략·턴어라운드 컨설턴트",
    cluster: "설득·수익·리더십",
    summary: "클라이언트 기업의 복합 난제를 단기간에 구조화해 경영진을 설득하고 조직·수익 구조 혁신을 이끄는 고밀도 문제해결 직무입니다.",
    idealProfile: {
      analyticalDepth: 84, extraversion: 72, structurePreference: 60,
      executionVsPersuasion: 32, riskTolerance: 64, empathyVsObjectivity: 38,
      convergentVsDivergent: 56, craftDepthVsBreadth: 24
    },
    traitImportance: {
      analyticalDepth: 1.7, extraversion: 1.4, structurePreference: 1.0,
      executionVsPersuasion: 1.4, riskTolerance: 1.0, empathyVsObjectivity: 1.1,
      convergentVsDivergent: 1.0, craftDepthVsBreadth: 1.5
    },
    valueAlignment: {
      compVsAutonomy: 24, depthVsInfluence: 86, stabilityVsUpside: 60,
      meaningVsMarket: 84, soloOwnershipVsTeamScale: 82
    },
    energyMatch: {
      preferredRecharge: ["clear_metrics", "persuading_crowd", "connecting_ideas"],
      highRiskDrains: ["meaningless_meetings", "constant_interruptions", "high_ambiguity_no_goal"]
    },
    workEnvironment: { autonomyLevel: 44, socialLoad: 80, ambiguityLoad: 64, scheduleFlexibility: 34 },
    marketReality: {
      koreanSalaryBand: "연 7,500만 ~ 2억+",
      demandTrend: "AI 전환·구조조정 컨설팅 수요 높음",
      scarcity: 80,
      entryBarrier: 80,
      aiAutomationRisk: 30,
      aiAugmentationUpside: 88
    },
    inherentRisks: [
      "극심한 야근·납기 압박과 고객사 내부 저항으로 인해 2~3년 내 체력·정신적 소진이 빠르게 찾아올 수 있습니다.",
      "권고안 제시로 끝나고 실제 실행 결과를 책임지지 못할 때 커리어 공허감이 생깁니다."
    ],
    roadmapSeed: {
      day30: [
        "MECE 문제 분해, 이슈 트리, 재무 임팩트 모델링 기반의 케이스 해결 속도를 집중 훈련합니다.",
        "AI 기반 시장·재무 리서치 워크플로우를 구축해 초기 가설 도출 시간을 절반으로 단축합니다."
      ],
      day90: [
        "실제 중소·중견기업의 손익 개선 또는 AI 도입 로드맵 자문 프로젝트를 1건 이상 수행합니다.",
        "경영진 보고용 10장 이내의 논리 완결형 설득 덱 포트폴리오를 완성합니다."
      ],
      year1: [
        "티어1 컨설팅펌·부티크 전략펌·대기업 내부 컨설팅 조직에서 핵심 프로젝트 매니저(PM) 역할을 확보합니다.",
        "향후 C-Level 전략 임원, PE 오퍼레이션 파트너, 또는 독립 B2B 자문으로의 출구 전략을 설계합니다."
      ]
    },
    keywords: ["컨설팅", "경영", "문제해결", "설득", "리더", "전략", "프로젝트", "임원", "성과"]
  },
  {
    id: "startup_coo_general_manager",
    title: "스타트업 COO·비즈니스 총괄 리더",
    cluster: "설득·수익·리더십",
    summary: "창업자 비전을 실제 조직·매출·오퍼레이션 체계로 전환하고 팀원들의 잠재력을 끌어올려 사업을 스케일업하는 총괄 리더입니다.",
    idealProfile: {
      analyticalDepth: 66, extraversion: 86, structurePreference: 50,
      executionVsPersuasion: 20, riskTolerance: 78, empathyVsObjectivity: 62,
      convergentVsDivergent: 58, craftDepthVsBreadth: 18
    },
    traitImportance: {
      analyticalDepth: 1.2, extraversion: 1.8, structurePreference: 0.9,
      executionVsPersuasion: 1.8, riskTolerance: 1.5, empathyVsObjectivity: 1.1,
      convergentVsDivergent: 1.0, craftDepthVsBreadth: 1.6
    },
    valueAlignment: {
      compVsAutonomy: 40, depthVsInfluence: 94, stabilityVsUpside: 82,
      meaningVsMarket: 80, soloOwnershipVsTeamScale: 92
    },
    energyMatch: {
      preferredRecharge: ["mentoring_leading", "persuading_crowd", "clear_metrics"],
      highRiskDrains: ["constant_interruptions", "high_ambiguity_no_goal", "meaningless_meetings"]
    },
    workEnvironment: { autonomyLevel: 72, socialLoad: 90, ambiguityLoad: 78, scheduleFlexibility: 56 },
    marketReality: {
      koreanSalaryBand: "연 7,000만 ~ 1.8억+ (스톡옵션 포함)",
      demandTrend: "시리즈 A~B 성장 기업 핵심 수요",
      scarcity: 84,
      entryBarrier: 76,
      aiAutomationRisk: 12,
      aiAugmentationUpside: 85
    },
    inherentRisks: [
      "대표이사(CEO)와의 철학 충돌, 자금 경색, 핵심 인력 이탈 등 조직의 모든 위기를 온몸으로 받아내야 합니다.",
      "실무 디테일을 놓치면 조직이 붕괴하고, 너무 개입하면 마이크로매니징으로 팀이 떠나는 아슬아슬한 균형을 요구합니다."
    ],
    roadmapSeed: {
      day30: [
        "매출·채용·운영·재무 KPI를 한눈에 보는 전사 대시보드와 주간 OKR 리듬을 설계합니다.",
        "팀 규모별(10인→30인→100인) 조직 병목과 권한 위임 원칙 플레이북을 정리합니다."
      ],
      day90: [
        "교차 기능 팀(영업·마케팅·운영)을 직접 리딩해 분기 목표 초과 달성 및 프로세스 표준화 성과를 냅니다.",
        "핵심 인재 채용부터 갈등 중재, 투자자 IR 보조까지 경영 총괄 실전 레퍼런스를 확보합니다."
      ],
      year1: [
        "시리즈 A~B 성장 단계 스타트업의 사업총괄(Head of Business/COO)로 안착해 매출 2~3배 성장을 견인합니다.",
        "지분·성과 보상과 함께 차기 CEO 또는 연쇄 창업가로 도약할 수 있는 전방위 경영 자산을 축적합니다."
      ]
    },
    keywords: ["리더", "총괄", "팀", "조직", "성장", "매출", "멘토링", "육성", "사업", "지분"]
  },

  // 4. 크리에이티브·미디어·독립 크리에이터 (6)
  {
    id: "ai_content_studio_director",
    title: "AI 크리에이티브 디렉터·1인 미디어 스튜디오",
    cluster: "크리에이티브·미디어·독립 크리에이터",
    summary: "기획·카피·이미지·영상 생성형 AI 파이프라인을 결합해 소수 정예 또는 1인으로 고감도 브랜드·콘텐츠 IP를 제작하는 직무입니다.",
    idealProfile: {
      analyticalDepth: 54, extraversion: 48, structurePreference: 18,
      executionVsPersuasion: 62, riskTolerance: 74, empathyVsObjectivity: 58,
      convergentVsDivergent: 92, craftDepthVsBreadth: 18
    },
    traitImportance: {
      analyticalDepth: 0.9, extraversion: 0.9, structurePreference: 1.5,
      executionVsPersuasion: 1.1, riskTolerance: 1.4, empathyVsObjectivity: 1.0,
      convergentVsDivergent: 1.9, craftDepthVsBreadth: 1.6
    },
    valueAlignment: {
      compVsAutonomy: 90, depthVsInfluence: 56, stabilityVsUpside: 72,
      meaningVsMarket: 46, soloOwnershipVsTeamScale: 16
    },
    energyMatch: {
      preferredRecharge: ["connecting_ideas", "autonomy_schedule", "building_tangible"],
      highRiskDrains: ["unstable_income", "high_ambiguity_no_goal", "isolated_no_feedback"]
    },
    workEnvironment: { autonomyLevel: 94, socialLoad: 36, ambiguityLoad: 76, scheduleFlexibility: 94 },
    marketReality: {
      koreanSalaryBand: "프로젝트·구독 수익형 연 4,000만 ~ 2억+ (편차 큼)",
      demandTrend: "고감도 AI 콘텐츠 제작 수요 급증",
      scarcity: 78,
      entryBarrier: 44,
      aiAutomationRisk: 22,
      aiAugmentationUpside: 97
    },
    inherentRisks: [
      "기술 툴 진입장벽이 낮아지면서 단순 AI 결과물 시장은 순식간에 레드오션이 되므로 독보적 미감과 서사력이 필수입니다.",
      "플랫폼 알고리즘 변화와 프로젝트 수주 변동성에 따라 월 수입 편차가 크게 발생할 수 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "이미지·영상·사운드 AI 모델과 편집 파이프라인을 결합한 시그니처 비주얼 스타일북 1종을 완성합니다.",
        "일관된 세계관과 캐릭터를 유지한 60초 파일럿 브랜드 필름 또는 시리즈 콘텐츠 3편을 공개합니다."
      ],
      day90: [
        "유료 클라이언트 파일럿 수주 또는 채널 팬덤 1만 명 확보를 목표로 주간 발행 리듬을 고정합니다.",
        "제작 공정을 템플릿·자동화해 1인당 산출량을 기존 스튜디오 5명 수준으로 끌어올립니다."
      ],
      year1: [
        "단건 외주에서 벗어나 브랜드 디렉팅 리테이너 + 오리지널 IP·템플릿 판매의 다중 수익원을 구축합니다.",
        "AI 시대의 미감과 스토리텔링을 대표하는 독립 크리에이티브 스튜디오 브랜드로 자리잡습니다."
      ]
    },
    keywords: ["크리에이티브", "콘텐츠", "브랜드", "영상", "디자인", "아이디어", "AI", "자율", "스튜디오", "팬덤"]
  },
  {
    id: "knowledge_creator_educator",
    title: "지식 크리에이터·실전 강의·뉴스레터 발행인",
    cluster: "크리에이티브·미디어·독립 크리에이터",
    summary: "복잡한 실무 지식과 통찰을 매력적인 콘텐츠·뉴스레터·코호트 강의로 재구성해 개인 브랜드와 반복 수익을 만드는 직무입니다.",
    idealProfile: {
      analyticalDepth: 72, extraversion: 58, structurePreference: 28,
      executionVsPersuasion: 48, riskTolerance: 68, empathyVsObjectivity: 62,
      convergentVsDivergent: 80, craftDepthVsBreadth: 30
    },
    traitImportance: {
      analyticalDepth: 1.2, extraversion: 1.0, structurePreference: 1.3,
      executionVsPersuasion: 1.0, riskTolerance: 1.2, empathyVsObjectivity: 1.1,
      convergentVsDivergent: 1.6, craftDepthVsBreadth: 1.3
    },
    valueAlignment: {
      compVsAutonomy: 88, depthVsInfluence: 68, stabilityVsUpside: 66,
      meaningVsMarket: 44, soloOwnershipVsTeamScale: 18
    },
    energyMatch: {
      preferredRecharge: ["connecting_ideas", "autonomy_schedule", "helping_person"],
      highRiskDrains: ["unstable_income", "public_persuasion", "isolated_no_feedback"]
    },
    workEnvironment: { autonomyLevel: 92, socialLoad: 48, ambiguityLoad: 68, scheduleFlexibility: 92 },
    marketReality: {
      koreanSalaryBand: "초기 부업 ~ 연 5,000만 ~ 2억+ (팬덤·B2B 출강 결합 시)",
      demandTrend: "실전형·AI 활용 교육 수요 지속 성장",
      scarcity: 72,
      entryBarrier: 40,
      aiAutomationRisk: 30,
      aiAugmentationUpside: 90
    },
    inherentRisks: [
      "지속적인 콘텐츠 발행과 수강생 피드백·악성 댓글 대응에서 창작 고갈과 정서적 소진이 올 수 있습니다.",
      "실전 현장 경험이 업데이트되지 않으면 '이론만 파는 강사'로 빠르게 신뢰를 잃습니다."
    ],
    roadmapSeed: {
      day30: [
        "내가 가장 잘 설명할 수 있고 시장이 돈을 내고 배우려는 교집합 주제 1개를 선정해 4회분 뉴스레터/아티클을 발행합니다.",
        "독자의 핵심 질문을 수집해 무료 리드 마그넷(실전 체크리스트/템플릿)을 배포합니다."
      ],
      day90: [
        "이메일/커뮤니티 구독자 500명 이상을 모아 4주 소규모 유료 코호트 워크숍을 파일럿 론칭합니다.",
        "수강생의 실제 변화 사례(후기·산출물)를 축적해 커리큘럼을 고도화합니다."
      ],
      year1: [
        "라이브 코호트 + 녹화 VOD/전자책 + 기업 B2B 특강으로 이어지는 3단 지식 수익 사다리를 완성합니다.",
        "본업 또는 독립 스튜디오와 병행하며 내 이름 자체가 신뢰 보증수표가 되는 개인 미디어 자산을 구축합니다."
      ]
    },
    keywords: ["콘텐츠", "강의", "글쓰기", "지식", "브랜드", "뉴스레터", "자율", "IP", "팬덤"]
  },
  {
    id: "brand_experience_director",
    title: "브랜드 경험(BX)·컨셉 디렉터",
    cluster: "크리에이티브·미디어·독립 크리에이터",
    summary: "브랜드의 철학·언어·시각·공간·디지털 접점을 하나의 일관된 세계관으로 엮어 소비자의 감정적 선택을 이끄는 직무입니다.",
    idealProfile: {
      analyticalDepth: 58, extraversion: 58, structurePreference: 24,
      executionVsPersuasion: 52, riskTolerance: 68, empathyVsObjectivity: 70,
      convergentVsDivergent: 90, craftDepthVsBreadth: 20
    },
    traitImportance: {
      analyticalDepth: 0.9, extraversion: 1.0, structurePreference: 1.4,
      executionVsPersuasion: 1.0, riskTolerance: 1.2, empathyVsObjectivity: 1.3,
      convergentVsDivergent: 1.9, craftDepthVsBreadth: 1.6
    },
    valueAlignment: {
      compVsAutonomy: 78, depthVsInfluence: 64, stabilityVsUpside: 60,
      meaningVsMarket: 34, soloOwnershipVsTeamScale: 34
    },
    energyMatch: {
      preferredRecharge: ["connecting_ideas", "building_tangible", "autonomy_schedule"],
      highRiskDrains: ["high_ambiguity_no_goal", "meaningless_meetings"]
    },
    workEnvironment: { autonomyLevel: 82, socialLoad: 54, ambiguityLoad: 72, scheduleFlexibility: 80 },
    marketReality: {
      koreanSalaryBand: "연 5,500만 ~ 1.4억 (에이전시/인하우스/독립 디렉팅)",
      demandTrend: "차별화 브랜드 경쟁으로 핵심 수요 유지",
      scarcity: 76,
      entryBarrier: 62,
      aiAutomationRisk: 22,
      aiAugmentationUpside: 88
    },
    inherentRisks: [
      "트렌드 감도 유지에 지속적 에너지가 들며, 경영진의 단기 매출 압박과 브랜드 미학 사이의 갈등이 잦습니다.",
      "성과가 단기 숫자로 즉각 증명되지 않아 내부 예산 삭감 1순위가 될 위험이 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "기존 브랜드 2곳의 포지셔닝·언어·비주얼·고객 여정을 전면 재설계한 가상 브랜드 리뉴얼 바이블을 제작합니다.",
        "AI 시안 생성 툴을 활용해 컨셉 무드보드부터 패키지/웹 목업까지 하루 만에 시각화하는 역량을 정비합니다."
      ],
      day90: [
        "신규 스몰 브랜드 또는 스타트업 리브랜딩 파일럿 1건을 총괄해 실제 매출·바이럴 반응 지표를 확보합니다.",
        "스토리텔링과 고객 전환율을 동시에 설득하는 BX 포트폴리오를 완성합니다."
      ],
      year1: [
        "성장 브랜드의 BX 디렉터 또는 독립 브랜드 컨설팅 스튜디오를 운영하며 시그니처 레퍼런스를 3건 이상 쌓습니다.",
        "직접 D2C 브랜드 런칭에 공동창업자/지분 파트너로 참여할 수 있는 협상력을 확보합니다."
      ]
    },
    keywords: ["브랜드", "컨셉", "크리에이티브", "미학", "융합", "스토리", "기획", "디자인", "자율"]
  },
  {
    id: "indie_game_creative_producer",
    title: "인디 게임·인터랙티브 콘텐츠 프로듀서",
    cluster: "크리에이티브·미디어·독립 크리에이터",
    summary: "세계관·게임 메커니즘·아트·AI 상호작용을 통합 설계해 글로벌 스팀/모바일 시장에 독창적 인터랙티브 작품을 출시하는 직무입니다.",
    idealProfile: {
      analyticalDepth: 66, extraversion: 38, structurePreference: 26,
      executionVsPersuasion: 72, riskTolerance: 78, empathyVsObjectivity: 48,
      convergentVsDivergent: 88, craftDepthVsBreadth: 24
    },
    traitImportance: {
      analyticalDepth: 1.1, extraversion: 0.9, structurePreference: 1.2,
      executionVsPersuasion: 1.3, riskTolerance: 1.6, empathyVsObjectivity: 0.8,
      convergentVsDivergent: 1.8, craftDepthVsBreadth: 1.4
    },
    valueAlignment: {
      compVsAutonomy: 88, depthVsInfluence: 48, stabilityVsUpside: 78,
      meaningVsMarket: 34, soloOwnershipVsTeamScale: 24
    },
    energyMatch: {
      preferredRecharge: ["building_tangible", "connecting_ideas", "autonomy_schedule"],
      highRiskDrains: ["unstable_income", "isolated_no_feedback", "high_ambiguity_no_goal"]
    },
    workEnvironment: { autonomyLevel: 90, socialLoad: 34, ambiguityLoad: 76, scheduleFlexibility: 90 },
    marketReality: {
      koreanSalaryBand: "초기 변동 큼 ~ 글로벌 히트 시 수억+ (소규모 팀/퍼블리싱 기준)",
      demandTrend: "글로벌 인디·AI 인터랙티브 시장 확대",
      scarcity: 76,
      entryBarrier: 60,
      aiAutomationRisk: 16,
      aiAugmentationUpside: 95
    },
    inherentRisks: [
      "개발 기간이 길어지면서 스코프가 무한 팽창해 미완성으로 좌초하는 '개발 지옥' 리스크가 매우 높습니다.",
      "흥행 실패 시 수년의 기회비용과 재정적 타격을 고스란히 감당해야 합니다."
    ],
    roadmapSeed: {
      day30: [
        "핵심 코어 루프가 5분 안에 재미를 주는 극초소형 플레이어블 데모(버티컬 슬라이스)를 제작합니다.",
        "아트·사운드·코드 파이프라인에 생성형 AI와 엔진 에셋을 결합해 1~2인 개발 속도를 극대화합니다."
      ],
      day90: [
        "스팀/itch.io 또는 커뮤니티에 데모를 공개해 100명 이상의 플레이테스트 지표(리텐션·위시리스트)를 수집합니다.",
        "인디 게임 지원 사업, 크라우드 펀딩, 또는 퍼블리셔 피칭을 통해 개발 런웨이를 확보합니다."
      ],
      year1: [
        "명확한 완결 스코프 내에서 정식 출시(Launch)를 완주해 글로벌 유저 평가와 매출 트랙레코드를 확보합니다.",
        "성공한 코어 엔진과 팬덤을 기반으로 후속작 또는 스튜디오 IP 확장을 추진합니다."
      ]
    },
    keywords: ["게임", "인터랙티브", "세계관", "창작", "프로토타입", "융합", "자율", "스튜디오"]
  },
  {
    id: "technical_writer_devrel",
    title: "테크니컬 라이터·디벨로퍼 애드보킷(DevRel)",
    cluster: "크리에이티브·미디어·독립 크리에이터",
    summary: "복잡한 AI·개발 도구의 핵심 가치를 명쾌한 문서, 튜토리얼, 샘플 앱, 커뮤니티 콘텐츠로 번역해 개발자 생태계를 키우는 직무입니다.",
    idealProfile: {
      analyticalDepth: 76, extraversion: 58, structurePreference: 48,
      executionVsPersuasion: 56, riskTolerance: 52, empathyVsObjectivity: 58,
      convergentVsDivergent: 70, craftDepthVsBreadth: 32
    },
    traitImportance: {
      analyticalDepth: 1.4, extraversion: 1.0, structurePreference: 0.9,
      executionVsPersuasion: 1.0, riskTolerance: 0.8, empathyVsObjectivity: 1.0,
      convergentVsDivergent: 1.3, craftDepthVsBreadth: 1.3
    },
    valueAlignment: {
      compVsAutonomy: 72, depthVsInfluence: 56, stabilityVsUpside: 50,
      meaningVsMarket: 50, soloOwnershipVsTeamScale: 42
    },
    energyMatch: {
      preferredRecharge: ["building_tangible", "connecting_ideas", "autonomy_schedule"],
      highRiskDrains: ["unstable_income", "constant_interruptions", "high_ambiguity_no_goal"]
    },
    workEnvironment: { autonomyLevel: 82, socialLoad: 52, ambiguityLoad: 54, scheduleFlexibility: 84 },
    marketReality: {
      koreanSalaryBand: "연 5,800만 ~ 1.3억 (글로벌 AI/SaaS 기업 우대)",
      demandTrend: "AI API/SDK 기업 증가로 꾸준한 성장",
      scarcity: 82,
      entryBarrier: 62,
      aiAutomationRisk: 32,
      aiAugmentationUpside: 90
    },
    inherentRisks: [
      "내부에서는 마케팅과 개발 사이 모호한 위치에 놓여 성과 평가 기준이 불명확할 수 있습니다.",
      "단순 매뉴얼 번역은 AI가 대체하므로 직접 샘플 앱을 코딩하고 개발자를 설득하는 실전력이 필수입니다."
    ],
    roadmapSeed: {
      day30: [
        "인기 AI/오픈소스 SDK의 공식 문서를 비평하고 10분 만에 따라 할 수 있는 인터랙티브 튜토리얼 2편을 작성합니다.",
        "기술 개념을 비전공자도 이해할 수 있는 다이어그램·코드 예제로 풀어내는 글쓰기 포트폴리오를 구축합니다."
      ],
      day90: [
        "해외/국내 개발자 커뮤니티에 기술 아티클·오픈소스 샘플 앱을 배포해 조회수·스타 등 반응 지표를 쌓습니다.",
        "AI 스타트업·클라우드 기업의 DevRel 및 테크니컬 라이터 포지션에 지원합니다."
      ],
      year1: [
        "제품 개발팀과 외부 개발자 커뮤니티를 연결해 API 채택률(Adoption)을 끌어올리는 핵심 가교로 자리잡습니다.",
        "영문·국문 이중 언어 기술 콘텐츠 역량을 결합해 글로벌 원격 포지션까지 선택지를 넓힙니다."
      ]
    },
    keywords: ["문서", "기술", "글쓰기", "커뮤니티", "튜토리얼", "개발자", "AI", "번역", "소통"]
  },
  {
    id: "commerce_ip_brand_founder",
    title: "D2C 버티컬 브랜드·커머스 IP 창업가",
    cluster: "크리에이티브·미디어·독립 크리에이터",
    summary: "취향·라이프스타일·니치 문제에 집중한 고감도 제품 브랜드를 직접 기획·소싱·콘텐츠 마케팅해 자산을 키우는 독립 창업 직무입니다.",
    idealProfile: {
      analyticalDepth: 56, extraversion: 58, structurePreference: 22,
      executionVsPersuasion: 50, riskTolerance: 82, empathyVsObjectivity: 60,
      convergentVsDivergent: 84, craftDepthVsBreadth: 18
    },
    traitImportance: {
      analyticalDepth: 0.9, extraversion: 1.0, structurePreference: 1.3,
      executionVsPersuasion: 1.0, riskTolerance: 1.7, empathyVsObjectivity: 1.1,
      convergentVsDivergent: 1.6, craftDepthVsBreadth: 1.5
    },
    valueAlignment: {
      compVsAutonomy: 84, depthVsInfluence: 60, stabilityVsUpside: 84,
      meaningVsMarket: 60, soloOwnershipVsTeamScale: 20
    },
    energyMatch: {
      preferredRecharge: ["building_tangible", "connecting_ideas", "autonomy_schedule"],
      highRiskDrains: ["unstable_income", "constant_interruptions", "high_ambiguity_no_goal"]
    },
    workEnvironment: { autonomyLevel: 92, socialLoad: 50, ambiguityLoad: 82, scheduleFlexibility: 88 },
    marketReality: {
      koreanSalaryBand: "초기 변동 큼 ~ 연 순익 6,000만 ~ 3억+ (재무 관리 역량 좌우)",
      demandTrend: "니치 버티컬 브랜드·공동구매 IP 강세",
      scarcity: 70,
      entryBarrier: 46,
      aiAutomationRisk: 18,
      aiAugmentationUpside: 91
    },
    inherentRisks: [
      "재고 부담, 광고비 상승(ROAS 하락), 환불·CS 대응 등 현금흐름과 운영 리스크가 매우 큽니다.",
      "콘텐츠 감각만 있고 원가·마진·물류 숫자 관리가 약하면 매출이 커질수록 적자가 쌓일 수 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "초과 마진(공헌이익 50% 이상)이 가능한 니치 타깃 문제 1개를 선정하고 소량 MVP/프리오더 수요를 검증합니다.",
        "AI 상세페이지·숏폼 광고 크리에이티브 제작 파이프라인을 세팅해 초기 제작비를 최소화합니다."
      ],
      day90: [
        "광고 의존도를 낮추는 오가닉 콘텐츠·재구매 CRM 루프를 구축해 첫 100명의 진성 고객 데이터를 모읍니다.",
        "현금 회전율(Cash Conversion Cycle)과 재고 리스크를 통제하는 주간 손익 시트를 정착시킵니다."
      ],
      year1: [
        "단일 히트 상품을 넘어 반복 구매가 일어나는 버티컬 브랜드 라인업과 팬 커뮤니티를 완성합니다.",
        "자체 자사몰 중심의 고마진 현금흐름을 바탕으로 팀 확장 또는 브랜드 매각(Exit) 옵션을 확보합니다."
      ]
    },
    keywords: ["브랜드", "커머스", "창업", "마케팅", "제품", "기획", "자율", "오너십", "IP"]
  },

  // 5. 휴먼케어·임상·HR·교육 (5)
  {
    id: "organizational_culture_lead",
    title: "피플·조직문화 파트너(HRBP)",
    cluster: "휴먼케어·임상·HR·교육",
    summary: "구성원의 심리적 안전감, 평가·보상 공정성, 리더십 코칭을 설계해 조직 갈등을 풀고 건강한 성과 문화를 만드는 직무입니다.",
    idealProfile: {
      analyticalDepth: 58, extraversion: 78, structurePreference: 56,
      executionVsPersuasion: 26, riskTolerance: 44, empathyVsObjectivity: 84,
      convergentVsDivergent: 52, craftDepthVsBreadth: 38
    },
    traitImportance: {
      analyticalDepth: 1.0, extraversion: 1.5, structurePreference: 0.9,
      executionVsPersuasion: 1.4, riskTolerance: 0.9, empathyVsObjectivity: 1.8,
      convergentVsDivergent: 0.8, craftDepthVsBreadth: 1.1
    },
    valueAlignment: {
      compVsAutonomy: 46, depthVsInfluence: 70, stabilityVsUpside: 36,
      meaningVsMarket: 34, soloOwnershipVsTeamScale: 78
    },
    energyMatch: {
      preferredRecharge: ["helping_person", "mentoring_leading", "persuading_crowd"],
      highRiskDrains: ["isolated_no_feedback", "repetitive_routine", "high_ambiguity_no_goal"]
    },
    workEnvironment: { autonomyLevel: 54, socialLoad: 86, ambiguityLoad: 54, scheduleFlexibility: 52 },
    marketReality: {
      koreanSalaryBand: "연 5,200만 ~ 1.2억",
      demandTrend: "AI 전환기 조직 재설계·리텐션 수요 증가",
      scarcity: 72,
      entryBarrier: 60,
      aiAutomationRisk: 22,
      aiAugmentationUpside: 80
    },
    inherentRisks: [
      "경영진의 냉정한 인사 결정을 직원들에게 전달해야 하는 '이중 압박(샌드위치)' 감정 소모가 큽니다.",
      "비즈니스 숫자 이해 없이 이상적인 복지·문화만 주장하면 현장 리더들에게 외면받습니다."
    ],
    roadmapSeed: {
      day30: [
        "조직 진단 서베이 설계, 1on1 코칭 프레임워크, 성과관리(OKR/평가) 칼리브레이션 프로세스를 정리합니다.",
        "HR 데이터(이직률·채용 리드타임·몰입도)를 비즈니스 성과와 연결하는 피플 애널리틱스 대시보드를 구상합니다."
      ],
      day90: [
        "현업 팀장 대상 갈등 중재·피드백 코칭 워크숍을 기획·진행하고 개선 지표를 측정합니다.",
        "AI 시대의 직무 재교육(Reskilling) 및 하이브리드 협업 문화 정책안을 포트폴리오화합니다."
      ],
      year1: [
        "사업부 리더들의 전략적 파트너(HRBP)로서 핵심 인재 유지와 조직 확장 병목 해소를 증명합니다.",
        "노동법·보상 설계·조직개발(OD)을 아우르는 CHRO 트랙 역량을 완성합니다."
      ]
    },
    keywords: ["조직", "문화", "HR", "피플", "코칭", "공감", "사람", "갈등", "리더십", "팀"]
  },
  {
    id: "executive_career_coach",
    title: "커리어·리더십 전문 코치",
    cluster: "휴먼케어·임상·HR·교육",
    summary: "고민이 깊은 전문가·창업자·리더와 1:1 심층 대화를 통해 내적 강점과 의사결정 맹점을 짚어주고 성장을 돕는 직무입니다.",
    idealProfile: {
      analyticalDepth: 66, extraversion: 68, structurePreference: 38,
      executionVsPersuasion: 34, riskTolerance: 56, empathyVsObjectivity: 86,
      convergentVsDivergent: 68, craftDepthVsBreadth: 44
    },
    traitImportance: {
      analyticalDepth: 1.1, extraversion: 1.2, structurePreference: 1.0,
      executionVsPersuasion: 1.2, riskTolerance: 0.9, empathyVsObjectivity: 1.9,
      convergentVsDivergent: 1.1, craftDepthVsBreadth: 0.9
    },
    valueAlignment: {
      compVsAutonomy: 80, depthVsInfluence: 62, stabilityVsUpside: 54,
      meaningVsMarket: 24, soloOwnershipVsTeamScale: 26
    },
    energyMatch: {
      preferredRecharge: ["helping_person", "mentoring_leading", "autonomy_schedule"],
      highRiskDrains: ["rigid_micromanagement", "meaningless_meetings", "repetitive_routine"]
    },
    workEnvironment: { autonomyLevel: 88, socialLoad: 64, ambiguityLoad: 56, scheduleFlexibility: 88 },
    marketReality: {
      koreanSalaryBand: "연 4,500만 ~ 1.5억+ (기업 임원 코칭·B2B 확장 시)",
      demandTrend: "경력 전환·번아웃 케어 시장 성장",
      scarcity: 74,
      entryBarrier: 58,
      aiAutomationRisk: 18,
      aiAugmentationUpside: 82
    },
    inherentRisks: [
      "초기 신뢰 트랙레코드가 없으면 단가가 낮고, 내담자의 감정적 무게를 흡수하다 정서적 소진이 올 수 있습니다.",
      "단순 위로에 그치지 않고 현실적 시장·조직 감각을 유지해야 장기 리텐션이 나옵니다."
    ],
    roadmapSeed: {
      day30: [
        "코칭 질문 프레임워크(ICF/행동심리 기반)와 내담자 진단 리포트 템플릿을 체계화합니다.",
        "무료/저가 파일럿 10세션을 진행해 핵심 타깃(예: 테크 리드, 전환기 직장인)의 공통 고민을 정리합니다."
      ],
      day90: [
        "정량·정성 변화가 검증된 코칭 사례 5건과 대외 칼럼·세미나 콘텐츠를 발행합니다.",
        "B2C 유료 프로그램과 함께 기업 인사팀 대상 리더십 코칭 B2B 제안서를 구축합니다."
      ],
      year1: [
        "리테이너 기반 정기 코칭 고객과 기업 워크숍 계약을 결합해 안정적인 독립 수입 구조를 확립합니다.",
        "AI 기반 사전 진단 도구를 코칭 세션에 결합해 고단가 프리미엄 자문 모델을 완성합니다."
      ]
    },
    keywords: ["코칭", "상담", "멘토링", "사람", "심리", "공감", "성장", "커리어", "1:1"]
  },
  {
    id: "clinical_counseling_specialist",
    title: "임상·심리상담 전문가 (디지털 헬스케어 결합)",
    cluster: "휴먼케어·임상·HR·교육",
    summary: "심리 평가와 근거 기반 상담 개입을 통해 개인의 정서 회복과 행동 변화를 돕고 디지털 멘탈케어로 확장하는 전문 직무입니다.",
    idealProfile: {
      analyticalDepth: 72, extraversion: 46, structurePreference: 58,
      executionVsPersuasion: 48, riskTolerance: 34, empathyVsObjectivity: 92,
      convergentVsDivergent: 50, craftDepthVsBreadth: 78
    },
    traitImportance: {
      analyticalDepth: 1.2, extraversion: 0.9, structurePreference: 1.0,
      executionVsPersuasion: 0.9, riskTolerance: 1.1, empathyVsObjectivity: 2.0,
      convergentVsDivergent: 0.8, craftDepthVsBreadth: 1.4
    },
    valueAlignment: {
      compVsAutonomy: 66, depthVsInfluence: 34, stabilityVsUpside: 32,
      meaningVsMarket: 16, soloOwnershipVsTeamScale: 32
    },
    energyMatch: {
      preferredRecharge: ["helping_person", "deep_solo_flow", "autonomy_schedule"],
      highRiskDrains: ["public_persuasion", "unstable_income", "meaningless_meetings"]
    },
    workEnvironment: { autonomyLevel: 72, socialLoad: 54, ambiguityLoad: 42, scheduleFlexibility: 72 },
    marketReality: {
      koreanSalaryBand: "연 4,200만 ~ 1.1억 (자격·임상 경력·센터 운영별)",
      demandTrend: "EAP·디지털 멘탈헬스 수요 지속 증가",
      scarcity: 78,
      entryBarrier: 82,
      aiAutomationRisk: 10,
      aiAugmentationUpside: 78
    },
    inherentRisks: [
      "공인 자격(임상심리전문가, 상담심리사 등) 취득까지 수련 기간과 초기 비용 진입 장벽이 높습니다.",
      "내담자의 트라우마·우울을 매일 마주하며 대리 외상과 정서적 고갈을 겪을 위험이 큽니다."
    ],
    roadmapSeed: {
      day30: [
        "목표 전문 자격 요건(수련 기관·학위·임상 시간) 및 디지털 멘탈케어 플랫폼의 임상 전문가 포지션을 조사합니다.",
        "근거 기반 치료 프로토콜(CBT, ACT 등) 중 주력 특화 영역 1가지를 선정합니다."
      ],
      day90: [
        "수퍼비전 체계 아래 사례 개념화 역량을 축적하고 EAP·비대면 상담 협업 채널을 확보합니다.",
        "상담 기록·예진 자동화 등 윤리 규정을 준수한 AI 보조 툴 활용법을 익힙니다."
      ],
      year1: [
        "자격 수련 완주 또는 디지털 헬스케어 기업 내 임상 리드·특화 센터 파트너로 안착합니다.",
        "정기적인 자기 돌봄과 수퍼비전 루틴을 제도화해 장기 지속 가능한 상담 커리어를 구축합니다."
      ]
    },
    keywords: ["심리", "상담", "임상", "케어", "공감", "치유", "내담자", "멘탈", "인간"]
  },
  {
    id: "edtech_curriculum_architect",
    title: "에듀테크 커리큘럼·학습경험 설계자",
    cluster: "휴먼케어·임상·HR·교육",
    summary: "학습자의 인지 부하와 동기 구조를 분석해 실제 실무 역량이 완성되는 인터랙티브 교육 과정과 AI 튜터링 경험을 설계합니다.",
    idealProfile: {
      analyticalDepth: 70, extraversion: 58, structurePreference: 56,
      executionVsPersuasion: 50, riskTolerance: 46, empathyVsObjectivity: 74,
      convergentVsDivergent: 72, craftDepthVsBreadth: 38
    },
    traitImportance: {
      analyticalDepth: 1.2, extraversion: 1.0, structurePreference: 1.0,
      executionVsPersuasion: 1.0, riskTolerance: 0.9, empathyVsObjectivity: 1.5,
      convergentVsDivergent: 1.3, craftDepthVsBreadth: 1.1
    },
    valueAlignment: {
      compVsAutonomy: 62, depthVsInfluence: 52, stabilityVsUpside: 42,
      meaningVsMarket: 32, soloOwnershipVsTeamScale: 48
    },
    energyMatch: {
      preferredRecharge: ["helping_person", "connecting_ideas", "building_tangible"],
      highRiskDrains: ["repetitive_routine", "meaningless_meetings", "rigid_micromanagement"]
    },
    workEnvironment: { autonomyLevel: 70, socialLoad: 54, ambiguityLoad: 50, scheduleFlexibility: 72 },
    marketReality: {
      koreanSalaryBand: "연 4,800만 ~ 1.0억",
      demandTrend: "기업 AI 리터러시·부트캠프 교육 수요 높음",
      scarcity: 70,
      entryBarrier: 54,
      aiAutomationRisk: 28,
      aiAugmentationUpside: 89
    },
    inherentRisks: [
      "완주율·취업률/성과 전환율 같은 교육 효과 지표 압박과 강사·운영진 간 조율 스트레스가 있습니다.",
      "단순 강의안 제작은 AI가 대체하므로 학습 동기 설계와 프로젝트 기반 피드백 시스템 설계 능력이 필수입니다."
    ],
    roadmapSeed: {
      day30: [
        "성인 학습자 또는 실무자 대상의 4주 문제기반학습(PBL) 커리큘럼 청사진 1종을 설계합니다.",
        "AI 튜터 프롬프트와 자동 루브릭 채점 가이드를 시범 모듈에 적용합니다."
      ],
      day90: [
        "소규모 파일럿 학습 집단을 운영해 완주율 80% 이상과 학습 전후 역량 향상 데이터를 확보합니다.",
        "에듀테크 기업·기업교육(HRD)·대학혁신센터 맞춤형 학습경험 포트폴리오를 완성합니다."
      ],
      year1: [
        "교육 상품 기획부터 학습 데이터 기반 리텐션 개선까지 총괄하는 LXD(학습경험디자인) 리드로 성장합니다.",
        "특정 직무 전환 교육 IP를 구축해 자체 아카데미 또는 기업 교육 자문으로 확장합니다."
      ]
    },
    keywords: ["교육", "커리큘럼", "학습", "성장", "멘토링", "설계", "에듀테크", "강의", "사람"]
  },
  {
    id: "customer_success_lead",
    title: "B2B 고객성공(CS)·리텐션 디렉터",
    cluster: "휴먼케어·임상·HR·교육",
    summary: "B2B 고객사가 솔루션을 실제 업무에 정착시켜 성과를 내도록 밀착 지원하고, 재계약(NRR)과 업셀링을 이끄는 관계 중심 직무입니다.",
    idealProfile: {
      analyticalDepth: 62, extraversion: 76, structurePreference: 54,
      executionVsPersuasion: 28, riskTolerance: 46, empathyVsObjectivity: 78,
      convergentVsDivergent: 52, craftDepthVsBreadth: 36
    },
    traitImportance: {
      analyticalDepth: 1.0, extraversion: 1.5, structurePreference: 0.9,
      executionVsPersuasion: 1.5, riskTolerance: 0.9, empathyVsObjectivity: 1.6,
      convergentVsDivergent: 0.8, craftDepthVsBreadth: 1.1
    },
    valueAlignment: {
      compVsAutonomy: 46, depthVsInfluence: 68, stabilityVsUpside: 46,
      meaningVsMarket: 58, soloOwnershipVsTeamScale: 68
    },
    energyMatch: {
      preferredRecharge: ["helping_person", "clear_metrics", "persuading_crowd"],
      highRiskDrains: ["isolated_no_feedback", "repetitive_routine", "rigid_micromanagement"]
    },
    workEnvironment: { autonomyLevel: 62, socialLoad: 82, ambiguityLoad: 54, scheduleFlexibility: 60 },
    marketReality: {
      koreanSalaryBand: "연 5,500만 ~ 1.2억",
      demandTrend: "SaaS·AI 솔루션 확산에 따라 필수 직군화",
      scarcity: 74,
      entryBarrier: 54,
      aiAutomationRisk: 22,
      aiAugmentationUpside: 84
    },
    inherentRisks: [
      "제품 결함으로 인한 고객 불만을 최전선에서 방어해야 하는 감정 노동이 누적될 수 있습니다.",
      "단순 CS 민원 처리와 전략적 어카운트 성장을 구분하지 못하면 소진되기 쉽습니다."
    ],
    roadmapSeed: {
      day30: [
        "고객 온보딩 30일 플레이북, 헬스 스코어(Health Score) 지표, 이탈 징후 조기 경보 기준을 설계합니다.",
        "AI 챗봇·자동 가이드로 1차 문의를 줄이고 고부가 가치 컨설팅 시간을 확보하는 구조를 구상합니다."
      ],
      day90: [
        "핵심 고객사 QBR(분기 비즈니스 리뷰) 덱을 직접 설계·발표해 확장 계약(Upsell) 사례를 만듭니다.",
        "순매출유지율(NRR) 개선에 기여한 정량 지표 중심의 경력 기술서를 정비합니다."
      ],
      year1: [
        "단순 고객 응대를 넘어 고객사 워크플로우를 혁신하는 B2B 고객성공 본부장급으로 성장합니다.",
        "제품 로드맵과 영업 전략에 가장 강력한 목소리를 내는 고객 데이터 오너로 자리잡습니다."
      ]
    },
    keywords: ["고객", "신뢰", "관계", "지원", "리텐션", "B2B", "설득", "문제해결", "공감"]
  },

  // 6. 운영·재무·AI 네이티브 스페셜리스트 (5)
  {
    id: "ai_workflow_automation_consultant",
    title: "AI 업무자동화·노코드 컨설턴트",
    cluster: "운영·재무·AI 네이티브 스페셜리스트",
    summary: "중소·중견기업과 1인 사업자의 반복 행정·마케팅·CS·데이터 업무를 AI 에이전트와 자동화 툴로 재설계하는 실전 전문가입니다.",
    idealProfile: {
      analyticalDepth: 76, extraversion: 54, structurePreference: 48,
      executionVsPersuasion: 64, riskTolerance: 66, empathyVsObjectivity: 48,
      convergentVsDivergent: 74, craftDepthVsBreadth: 26
    },
    traitImportance: {
      analyticalDepth: 1.4, extraversion: 1.0, structurePreference: 0.9,
      executionVsPersuasion: 1.2, riskTolerance: 1.1, empathyVsObjectivity: 0.9,
      convergentVsDivergent: 1.3, craftDepthVsBreadth: 1.4
    },
    valueAlignment: {
      compVsAutonomy: 76, depthVsInfluence: 50, stabilityVsUpside: 66,
      meaningVsMarket: 74, soloOwnershipVsTeamScale: 24
    },
    energyMatch: {
      preferredRecharge: ["building_tangible", "connecting_ideas", "autonomy_schedule", "clear_metrics"],
      highRiskDrains: ["repetitive_routine", "rigid_micromanagement", "meaningless_meetings"]
    },
    workEnvironment: { autonomyLevel: 86, socialLoad: 48, ambiguityLoad: 64, scheduleFlexibility: 88 },
    marketReality: {
      koreanSalaryBand: "연 5,500만 ~ 1.5억+ (프로젝트 + 월 유지보수 리테이너)",
      demandTrend: "국내 기업 AX 전환 수요 폭발",
      scarcity: 80,
      entryBarrier: 46,
      aiAutomationRisk: 14,
      aiAugmentationUpside: 96
    },
    inherentRisks: [
      "고객사가 자동화 툴을 도입해 놓고 기존 습관 때문에 쓰지 않아 성과 입증이 어려워질 수 있습니다.",
      "외부 API·툴 가격/정책 변경 시 유지보수 공수가 갑자기 증가할 수 있습니다."
    ],
    roadmapSeed: {
      day30: [
        "Make/n8n + LLM API + 사내 메신저/시트를 연동해 주 10시간을 절감하는 표준 자동화 템플릿 3종을 제작합니다.",
        "시간 절감량과 인건비 환산 ROI를 보여주는 3분 데모 영상을 제작합니다."
      ],
      day90: [
        "지인 기업 또는 소상공인·병원·커머스 팀 3곳에 파일럿 자동화를 구축해 정량 절감 리포트를 확보합니다.",
        "단건 구축비 + 월간 모니터링 리테이너 계약 표준안과 장애 복구 가이드를 정비합니다."
      ],
      year1: [
        "특정 업종(예: 병원, 이커머스, 로펌, 마케팅 대행사)의 AX 자동화 1인 컨설팅 에이전시로 자리잡습니다.",
        "구축한 솔루션을 패키지 SaaS로 제품화해 시간당 노동 한계를 돌파합니다."
      ]
    },
    keywords: ["자동화", "AI", "워크플로우", "효율", "노코드", "시스템", "컨설팅", "시간", "절감"]
  },
  {
    id: "fp_and_a_finance_partner",
    title: "FP&A 재무전략·유닛이코노믹스 파트너",
    cluster: "운영·재무·AI 네이티브 스페셜리스트",
    summary: "기업의 현금흐름, 원가 구조, 투자 대비 수익률(ROI)을 정밀 모델링해 지속 가능한 성장과 생존 안전판을 설계하는 직무입니다.",
    idealProfile: {
      analyticalDepth: 90, extraversion: 40, structurePreference: 82,
      executionVsPersuasion: 64, riskTolerance: 28, empathyVsObjectivity: 22,
      convergentVsDivergent: 32, craftDepthVsBreadth: 74
    },
    traitImportance: {
      analyticalDepth: 1.8, extraversion: 0.9, structurePreference: 1.7,
      executionVsPersuasion: 1.1, riskTolerance: 1.3, empathyVsObjectivity: 1.2,
      convergentVsDivergent: 1.0, craftDepthVsBreadth: 1.3
    },
    valueAlignment: {
      compVsAutonomy: 40, depthVsInfluence: 58, stabilityVsUpside: 24,
      meaningVsMarket: 80, soloOwnershipVsTeamScale: 66
    },
    energyMatch: {
      preferredRecharge: ["clear_metrics", "deep_solo_flow", "building_tangible"],
      highRiskDrains: ["repetitive_routine", "meaningless_meetings", "rigid_micromanagement"]
    },
    workEnvironment: { autonomyLevel: 58, socialLoad: 44, ambiguityLoad: 32, scheduleFlexibility: 56 },
    marketReality: {
      koreanSalaryBand: "연 6,500만 ~ 1.5억+",
      demandTrend: "고금리·수익성 중심 경영으로 수요 매우 높음",
      scarcity: 78,
      entryBarrier: 72,
      aiAutomationRisk: 28,
      aiAugmentationUpside: 87
    },
    inherentRisks: [
      "결산·예산 편성 시즌마다 집중되는 마감 야근과 숫자 오류에 대한 무관용 압박이 있습니다.",
      "비용 통제 역할 때문에 공격적 확장을 원하는 사업부·마케팅팀과 잦은 긴장 관계에 놓입니다."
    ],
    roadmapSeed: {
      day30: [
        "단순 회계 결산을 넘어 코호트 LTV/CAC, 공헌이익, 시나리오별 런웨이 예측 모델을 구축합니다.",
        "AI·BI 도구를 연결해 월간 손익 차이(Variance) 분석 리포트를 자동화합니다."
      ],
      day90: [
        "실제 사업 모델(SaaS/커머스/오프라인)의 가격·마진 개선 시뮬레이션 케이스 2건을 완성합니다.",
        "경영진에게 '비용 절감'이 아닌 '자본 효율 극대화'를 제안하는 전략적 재무 파트너 서사를 정리합니다."
      ],
      year1: [
        "사업부 P&L 의사결정에 직접 참여하는 시니어 FP&A 또는 스타트업 CFO 트랙으로 진입합니다.",
        "기업 M&A·투자 유치·IPO 재무 정비 프로젝트 트랙레코드를 확보합니다."
      ]
    },
    keywords: ["재무", "숫자", "손익", "안정", "리스크", "예측", "모델링", "비용", "효율", "체계"]
  },
  {
    id: "supply_chain_ops_architect",
    title: "데이터 기반 오퍼레이션·SCM 아키텍트",
    cluster: "운영·재무·AI 네이티브 스페셜리스트",
    summary: "수요 예측, 재고·물류 최적화, 품질 표준화 프로세스를 정량 데이터로 설계해 대규모 운영 비용과 병목을 줄이는 직무입니다.",
    idealProfile: {
      analyticalDepth: 84, extraversion: 42, structurePreference: 84,
      executionVsPersuasion: 68, riskTolerance: 34, empathyVsObjectivity: 28,
      convergentVsDivergent: 34, craftDepthVsBreadth: 64
    },
    traitImportance: {
      analyticalDepth: 1.6, extraversion: 0.9, structurePreference: 1.8,
      executionVsPersuasion: 1.2, riskTolerance: 1.1, empathyVsObjectivity: 1.1,
      convergentVsDivergent: 1.0, craftDepthVsBreadth: 1.1
    },
    valueAlignment: {
      compVsAutonomy: 42, depthVsInfluence: 52, stabilityVsUpside: 28,
      meaningVsMarket: 74, soloOwnershipVsTeamScale: 68
    },
    energyMatch: {
      preferredRecharge: ["clear_metrics", "building_tangible", "deep_solo_flow"],
      highRiskDrains: ["constant_interruptions", "repetitive_routine", "meaningless_meetings"]
    },
    workEnvironment: { autonomyLevel: 58, socialLoad: 46, ambiguityLoad: 30, scheduleFlexibility: 52 },
    marketReality: {
      koreanSalaryBand: "연 5,800만 ~ 1.3억",
      demandTrend: "커머스·제조·글로벌 물류 AI 최적화 수요 증가",
      scarcity: 74,
      entryBarrier: 64,
      aiAutomationRisk: 24,
      aiAugmentationUpside: 88
    },
    inherentRisks: [
      "현장 공급망 차질(지연·결품·오배송) 발생 시 즉각적인 위기 대응이 필요해 돌발 업무가 생깁니다.",
      "기존 현장 관행을 데이터 기반으로 바꿀 때 협력사·현장 인력의 반발을 조율해야 합니다."
    ],
    roadmapSeed: {
      day30: [
        "수요 예측 오차율(MAPE), 안전재고, 리드타임 최적화를 Python/SQL/BI로 시뮬레이션합니다.",
        "운영 병목 제거(TOC) 이론을 실제 물류·서비스 운영 흐름에 적용한 개선안을 도출합니다."
      ],
      day90: [
        "대시보드 자동화와 발주 알림 체계를 결합해 운영 비용 또는 결품률을 낮춘 실전 사례를 구축합니다.",
        "제조·이커머스·풀필먼트 기업의 Ops/SCM 전략 포지션에 지원합니다."
      ],
      year1: [
        "전사 공급망·운영 효율의 핵심 지표(SLA·원가율)를 책임지는 아키텍트로 자리매김합니다.",
        "AI 수요예측 및 자동 발주 시스템을 사내에 내재화해 경영 성과로 증명합니다."
      ]
    },
    keywords: ["운영", "프로세스", "체계", "표준화", "물류", "최적화", "효율", "안정", "매뉴얼"]
  },
  {
    id: "legal_privacy_tech_specialist",
    title: "AI 거버넌스·테크 컴플라이언스 전문가",
    cluster: "운영·재무·AI 네이티브 스페셜리스트",
    summary: "AI 기본법, 개인정보보호, 저작권, 산업 규제 리스크를 선제 점검해 기업이 안전하게 혁신 제품을 출시하도록 길을 여는 직무입니다.",
    idealProfile: {
      analyticalDepth: 88, extraversion: 42, structurePreference: 86,
      executionVsPersuasion: 58, riskTolerance: 22, empathyVsObjectivity: 32,
      convergentVsDivergent: 32, craftDepthVsBreadth: 78
    },
    traitImportance: {
      analyticalDepth: 1.7, extraversion: 0.9, structurePreference: 1.9,
      executionVsPersuasion: 1.0, riskTolerance: 1.5, empathyVsObjectivity: 1.0,
      convergentVsDivergent: 1.0, craftDepthVsBreadth: 1.4
    },
    valueAlignment: {
      compVsAutonomy: 46, depthVsInfluence: 54, stabilityVsUpside: 20,
      meaningVsMarket: 60, soloOwnershipVsTeamScale: 60
    },
    energyMatch: {
      preferredRecharge: ["deep_solo_flow", "clear_metrics", "helping_person"],
      highRiskDrains: ["repetitive_routine", "rigid_micromanagement", "meaningless_meetings"]
    },
    workEnvironment: { autonomyLevel: 60, socialLoad: 44, ambiguityLoad: 32, scheduleFlexibility: 60 },
    marketReality: {
      koreanSalaryBand: "연 6,200만 ~ 1.5억+ (자격·전문성별)",
      demandTrend: "AI 규제 및 데이터 보호 강화로 급성장",
      scarcity: 84,
      entryBarrier: 74,
      aiAutomationRisk: 20,
      aiAugmentationUpside: 86
    },
    inherentRisks: [
      "항상 '안 된다'고 제동을 거는 부서로 인식되면 사업팀과 갈등이 깊어지고 소외될 수 있습니다.",
      "신기술 속도에 비해 법·제도가 모호해 해석 리스크를 떠안는 부담이 존재합니다."
    ],
    roadmapSeed: {
      day30: [
        "국내 AI 기본법·개인정보보호법 및 글로벌 EU AI Act 핵심 조항을 제품 개발 체크리스트로 변환합니다.",
        "데이터 비식별화·저작권·프롬프트 가드레일 점검 프레임워크를 문서화합니다."
      ],
      day90: [
        "AI 서비스 2종의 개인정보 영향평가(PIA) 및 리스크 완화 대안을 모의 설계해 포트폴리오화합니다.",
        "단순 불가 판정이 아니라 '합법적 우회 출시 경로'를 제안하는 비즈니스 친화적 컴플라이언스 역량을 강조합니다."
      ],
      year1: [
        "테크 기업·금융권·AI 스타트업의 신뢰안전(Trust & Safety)·거버넌스 핵심 담당자로 자리잡습니다.",
        "컴플라이언스 자동 점검 워크플로우를 구축해 전사 제품 출시 속도와 안전성을 동시에 높입니다."
      ]
    },
    keywords: ["규칙", "체계", "법", "컴플라이언스", "리스크", "안정", "검증", "원칙", "보호"]
  },
  {
    id: "medical_clinic_ops_director",
    title: "전문클리닉·웰니스 브랜드 경영·마케팅 총괄",
    cluster: "운영·재무·AI 네이티브 스페셜리스트",
    summary: "의료·웰니스 전문 서비스의 환자 경험, 콘텐츠 브랜딩, 상담 전환, 직원 운영 및 수익 구조를 통합 설계하는 오프라인·디지털 융합 직무입니다.",
    idealProfile: {
      analyticalDepth: 66, extraversion: 72, structurePreference: 56,
      executionVsPersuasion: 32, riskTolerance: 60, empathyVsObjectivity: 68,
      convergentVsDivergent: 66, craftDepthVsBreadth: 24
    },
    traitImportance: {
      analyticalDepth: 1.1, extraversion: 1.4, structurePreference: 1.0,
      executionVsPersuasion: 1.4, riskTolerance: 1.0, empathyVsObjectivity: 1.3,
      convergentVsDivergent: 1.1, craftDepthVsBreadth: 1.4
    },
    valueAlignment: {
      compVsAutonomy: 52, depthVsInfluence: 74, stabilityVsUpside: 54,
      meaningVsMarket: 66, soloOwnershipVsTeamScale: 66
    },
    energyMatch: {
      preferredRecharge: ["helping_person", "clear_metrics", "connecting_ideas"],
      highRiskDrains: ["isolated_no_feedback", "repetitive_routine", "rigid_micromanagement"]
    },
    workEnvironment: { autonomyLevel: 66, socialLoad: 76, ambiguityLoad: 54, scheduleFlexibility: 56 },
    marketReality: {
      koreanSalaryBand: "연 6,000만 ~ 1.5억+ (성과 인센티브/지분 파트너십 시)",
      demandTrend: "프리미엄 웰니스·전문 클리닉 MSO 수요 높음",
      scarcity: 78,
      entryBarrier: 62,
      aiAutomationRisk: 16,
      aiAugmentationUpside: 88
    },
    inherentRisks: [
      "의료법·광고 규제 준수와 현장 직원·원장단·고객 간의 섬세한 감정 조율이 동시에 요구됩니다.",
      "단순 홍보 대행에 그치면 대체 가능하므로 현장 운영·재무·AI CRM까지 통합 장악해야 합니다."
    ],
    roadmapSeed: {
      day30: [
        "지역 기반 전문 서비스의 검색(SEO/GEO)·콘텐츠·예약 전환·재방문 CRM 퍼널 진단 시트를 구축합니다.",
        "AI 자동 블로그·상담 응대·환자 여정 관리 워크플로우 파일럿을 설계합니다."
      ],
      day90: [
        "실제 클리닉·웰니스 센터의 신규 유입 단가 절감 및 상담 동의율 개선 프로젝트 사례를 확보합니다.",
        "의료진의 철학을 해치지 않으면서 매출을 높이는 프리미엄 브랜드 포지셔닝 역량을 증명합니다."
      ],
      year1: [
        "단일 지점 총괄을 넘어 MSO(경영지원회사) 디렉터 또는 다지점 웰니스 브랜드 총괄 파트너로 성장합니다.",
        "오프라인 고신뢰 서비스와 AI 마케팅 자동화를 결합한 독자적 수익 모델을 확립합니다."
      ]
    },
    keywords: ["브랜드", "마케팅", "클리닉", "고객", "매출", "운영", "상담", "자동화", "총괄"]
  }
];

export const CAREER_MAP = Object.fromEntries(CAREERS.map((c) => [c.id, c]));
