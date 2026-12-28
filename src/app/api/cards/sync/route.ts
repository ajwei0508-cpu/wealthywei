import { NextRequest, NextResponse } from "next/server";
import { parseAnyPastedCardData, classifyMerchant, getCardCompany } from "@/utils/cardParser";
import {
  getServerTransactions,
  appendServerTransactions,
  saveServerTransactions,
  deleteServerTransactions,
} from "@/lib/cardStorage";
import { Transaction } from "@/types/cardExpense";
import { privateJsonResponse, requireClinicAuth } from "@/lib/serverSecurity";

// GET /api/cards/sync - Returns tenant-isolated transactions (Director/Master only)
export async function GET() {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const transactions = await getServerTransactions(auth.clinicEmail);
    return privateJsonResponse({
      success: true,
      count: transactions.length,
      transactions,
      lastUpdated: Date.now(),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load transactions" },
      { status: 500 }
    );
  }
}

// POST /api/cards/sync - Authenticated transaction ingestion
export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const rawText = await req.text();
    let body: any = {};

    try {
      body = JSON.parse(rawText);
    } catch {
      body = { text: rawText };
    }

    if (typeof body === "string") {
      body = { text: body };
    }

    let parsedTxs: Transaction[] = [];

    if (body.text || body.message || body.sms) {
      const textToParse = String(body.text || body.message || body.sms);
      parsedTxs = parseAnyPastedCardData(textToParse, [], body.cardName || "개인카드");
    } else if (Array.isArray(body.transactions)) {
      parsedTxs = body.transactions.map((tx: any) => ({
        id: "tx_api_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
        date: tx.date || new Date().toISOString().split("T")[0],
        time: tx.time,
        merchant: tx.merchant || "가맹점 미상",
        amount: Number(tx.amount) || 0,
        category: tx.category || classifyMerchant(tx.merchant || ""),
        cardName: tx.cardName ? getCardCompany(tx.cardName) : body.cardName || "개인카드",
        installment: tx.installment || "일시불",
        status: tx.status || "승인",
        sourceType: "auto_api",
        createdAt: Date.now(),
      }));
    } else if (body.merchant && body.amount) {
      parsedTxs = [
        {
          id: "tx_api_" + Date.now(),
          date: body.date || new Date().toISOString().split("T")[0],
          time: body.time,
          merchant: body.merchant,
          amount: Number(body.amount) || 0,
          category: body.category || classifyMerchant(body.merchant),
          cardName: body.cardName ? getCardCompany(body.cardName) : "개인카드",
          installment: body.installment || "일시불",
          status: body.status || "승인",
          sourceType: "auto_api",
          createdAt: Date.now(),
        },
      ];
    }

    if (parsedTxs.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "유효한 카드 결제 내역을 감지하지 못했습니다. 날짜와 결제 금액이 포함된 텍스트나 명세서를 전송해주세요.",
        },
        { status: 400 }
      );
    }

    const { added, totalCount } = await appendServerTransactions(auth.clinicEmail, parsedTxs);

    return privateJsonResponse({
      success: true,
      type: "auto_sync_persisted",
      count: added.length,
      totalCount,
      transactions: added,
      message: `${added.length}건의 카드 결제 내역이 서버에 안전하게 저장되었습니다.`,
    });
  } catch (error: any) {
    console.error("Card sync API error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "서버 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

// DELETE /api/cards/sync - Authenticated tenant-isolated deletion
export async function DELETE(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const clearAll = searchParams.get("clearAll") === "true";

    if (clearAll) {
      await saveServerTransactions(auth.clinicEmail, []);
      return NextResponse.json({ success: true, message: "모든 내역이 초기화되었습니다." });
    }

    if (id) {
      await deleteServerTransactions(auth.clinicEmail, [id]);
      return NextResponse.json({ success: true, message: "해당 내역이 삭제되었습니다." });
    }

    const body = await req.json().catch(() => ({}));
    if (Array.isArray(body.ids)) {
      await deleteServerTransactions(auth.clinicEmail, body.ids);
      return NextResponse.json({ success: true, message: `${body.ids.length}건이 삭제되었습니다.` });
    }

    return NextResponse.json({ success: false, error: "삭제할 id가 필요합니다." }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
