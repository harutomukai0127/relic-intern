import { aiAvailable, AiError, groupCards, GroupRequest } from "@/lib/server/ai";

export async function POST(req: Request) {
  if (!aiAvailable()) {
    return Response.json({ error: "AIが設定されていません（ANTHROPIC_API_KEY 未設定）。", code: "no_key" }, { status: 503 });
  }
  const parsed = GroupRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "リクエストの形式が正しくありません。" }, { status: 400 });
  }
  try {
    return Response.json(await groupCards(parsed.data));
  } catch (e) {
    const status = e instanceof AiError ? e.status : 500;
    console.error("[group]", e);
    return Response.json({ error: e instanceof Error ? e.message : "エラーが発生しました。" }, { status });
  }
}
