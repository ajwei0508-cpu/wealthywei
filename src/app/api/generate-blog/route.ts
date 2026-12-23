import { NextResponse } from 'next/server';
import { OpenAI } from 'openai';
import { requireMaster } from "@/lib/serverSecurity";

// Vercel 환경에서 타임아웃을 최대화 (Pro: 300초, Hobby: 60초)
export const maxDuration = 60;

// Rate limiting in-memory map
const blogRateLimitMap = new Map<string, { count: number; timestamp: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000;
const MAX_BLOG_REQUESTS_PER_MINUTE = 2; // 1분에 최대 2회만 허용하여 고액 과금(DALL-E 3) 원천 차단

export async function POST(req: Request) {
  try {
    // 1. 마스터 관리자 전용 인증 검증 (고액 GPT-4o + DALL-E 3 과금 보호)
    const auth = await requireMaster();
    if (!auth.ok) {
      return auth.response;
    }

    // 2. Rate Limiting 적용 (DALL-E 3 과도한 호출 방지)
    const userEmail = auth.loggedInEmail;
    const now = Date.now();
    const userRate = blogRateLimitMap.get(userEmail);

    if (userRate) {
      if (now - userRate.timestamp < RATE_LIMIT_WINDOW) {
        if (userRate.count >= MAX_BLOG_REQUESTS_PER_MINUTE) {
          return NextResponse.json(
            { error: "단시간 내 너무 많은 블로그 생성 요청이 발생했습니다. 1분 후 다시 시도해 주세요." },
            { status: 429 }
          );
        }
        userRate.count += 1;
      } else {
        blogRateLimitMap.set(userEmail, { count: 1, timestamp: now });
      }
    } else {
      blogRateLimitMap.set(userEmail, { count: 1, timestamp: now });
    }

    // 3. API 키 유효성 검사
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey || apiKey === 'dummy_key_for_build') {
      return NextResponse.json({ error: "OPENAI_API_KEY가 서버 환경변수에 설정되어 있지 않습니다." }, { status: 500 });
    }

    const openai = new OpenAI({ apiKey });

    const { keyword, clinicName: rawClinicName } = await req.json();
    if (!keyword) {
      return NextResponse.json({ message: 'Keyword is required' }, { status: 400 });
    }
    const clinicName = String(rawClinicName || auth.clinicName || '바른한의원').trim();

    // STEP 1: 마크다운 본문 및 이미지 프롬프트 추출을 위한 시스템 프롬프트 주입
    const textResponse = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: `당신은 '${clinicName}'의 대표 원장입니다. 탈모, 성장, 성조숙증, 여성질환, 피부리프팅, 비염, 진맥, 한약, 황제공진단, 근골격계 질환 전문 한의사 모드로 답변하세요. 보건복지부령 및 의료광고 심의 기준을 준수하며, 매선침이나 정안침은 절대 언급 금지입니다. 
          반드시 응답은 아래 구조화된 JSON 형태로만 출력하세요. 
          {
            "title": "블로그 제목",
            "content": "여기에 3000자 분량의 정성스러운 마크다운 포맷팅 본문을 작성하세요. 중간중간 이미지 삽입 위치에 [IMAGE_PLACEHOLDER_1]부터 [IMAGE_PLACEHOLDER_6]까지 태그를 심어두세요.",
            "imagePrompts": [
              "Thumbnail: 영문 이미지 생성 프롬프트 1",
              "Exercise 1: 영문 이미지 생성 프롬프트 2",
              "Exercise 2: 영문 이미지 생성 프롬프트 3",
              "Exercise 3: 영문 이미지 생성 프롬프트 4",
              "Food: 영문 이미지 생성 프롬프트 5",
              "Story: 영문 이미지 생성 프롬프트 6"
            ]
          }`
        },
        {
          role: 'user',
          content: `타겟 키워드는 [${keyword}] 입니다. 3050 여성 및 맘카페 회원을 타겟으로 블로그 포스팅과 이미지용 프롬프트 6개를 생성해줘.`
        }
      ],
      response_format: { type: "json_object" }
    });

    const contentStr = textResponse.choices[0].message.content || '{}';
    const blogData = JSON.parse(contentStr);
    let finalContent = blogData.content;
    const imageUrls = [];

    // STEP 2: 순차적 이미지 생성 루프
    const imagePrompts = blogData.imagePrompts || [];
    for (let i = 0; i < imagePrompts.length; i++) {
      try {
        const imageResponse = await openai.images.generate({
          model: "dall-e-3",
          prompt: `${imagePrompts[i]}, photorealistic, 8k, warm lighting, high quality photography style`,
          n: 1,
          size: "1024x1024",
        });

        const generatedImageUrl = imageResponse.data?.[0]?.url;
        if (!generatedImageUrl) {
          finalContent = finalContent.replace(`[IMAGE_PLACEHOLDER_${i + 1}]`, `\n*(이미지 URL 누락)*\n`);
          continue;
        }
        imageUrls.push(generatedImageUrl);

        // 본문의 플레이스홀더를 실제 생성된 이미지 URL 마크다운 태그로 치환
        finalContent = finalContent.replace(
          `[IMAGE_PLACEHOLDER_${i + 1}]`,
          `\n\n![${clinicName} 이미지 ${i + 1}](${generatedImageUrl})\n\n`
        );
        
        // API 속도 제한(Rate Limit) 방지를 위해 1.5초 간격 딜레이 휴식
        await new Promise((resolve) => setTimeout(resolve, 1500));

      } catch (imgError) {
        console.error(`${i + 1}번째 이미지 생성 실패, 대체 플레이스홀더 유지:`, imgError);
        finalContent = finalContent.replace(`[IMAGE_PLACEHOLDER_${i + 1}]`, `\n*(이미지 생성 오류)*\n`);
      }
    }

    return NextResponse.json({
      success: true,
      title: blogData.title,
      fullBody: finalContent,
      images: imageUrls
    });

  } catch (error) {
    console.error('블로그 자동 파이프라인 에러:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
