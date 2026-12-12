import { NextResponse } from "next/server";
import { SUPPORTED_PROVIDERS } from "@/lib/career-finder/engine/llmConnector.js";
import {
  verifyCareerFinderAccess,
  getServerAiKeyBundle,
  privateJsonHeaders,
} from "@/lib/career-finder/serverAuthStore";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  const { serverConfigured, defaultServerProvider, maskedHints } = getServerAiKeyBundle();
  return NextResponse.json(
    {
      providers: SUPPORTED_PROVIDERS,
      serverConfigured,
      defaultServerProvider,
      maskedHints,
    },
    { status: 200, headers: privateJsonHeaders() }
  );
}
