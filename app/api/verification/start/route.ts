import { json } from "../../../../lib/checkout";

// Code delivery is intentionally unavailable: TekoTo uses double-entry matching.
export async function POST() {
  return json({ error: "Email codes are not used" }, 410);
}
