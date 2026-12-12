import { connection } from "next/server";
import { aiAvailable, MODEL } from "@/lib/server/ai";

export async function GET() {
  await connection();
  return Response.json({ available: aiAvailable(), model: aiAvailable() ? MODEL : null });
}
