import { NextResponse } from "next/server";
import { getSchemaPayload } from "@/lib/career-finder/schema/profiling.js";
import {
  verifyCareerFinderAccess,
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

  return NextResponse.json(
    {
      ...getSchemaPayload(),
      directorProfile: {
        ownerEmail: auth.ownerEmail,
        directorName: auth.directorName,
        clinicName: auth.clinicName,
      },
    },
    { status: 200, headers: privateJsonHeaders() }
  );
}
