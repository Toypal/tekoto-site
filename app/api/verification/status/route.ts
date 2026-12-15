import { json } from "../../../../lib/checkout";
import { verificationRecord } from "../../../../lib/verification";

export async function GET(request: Request) {
  const row = await verificationRecord(request);
  return json({
    configured: true,
    emailMatched: !!row?.email_verified_at,
    email: row?.email || null,
    phone: row?.phone || null,
  });
}
