import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { validateAssemblyCompliance } from "@/lib/legal/validator";
import { generateAssemblyDocumentsBundle } from "@/lib/docx/generator";
import { sanitizeFileName } from "@/lib/utils";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import type { AssemblyInput } from "@/types/legal";

export async function POST(request: Request) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
    }
    if (!auth.isAdmin) {
      return NextResponse.json({ error: "هذه الخدمة مخصصة لمدير المنصة." }, { status: 403 });
    }

    const hdrs = await headers();
    const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "demo-local";
    const rl = await checkRateLimit("download", `demo:${ip}`);
    if (!rl.success) {
      return NextResponse.json({ error: "تجاوزت حد التجربة المؤقت." }, { status: 429 });
    }

    const input = (await request.json()) as AssemblyInput;
    const report = validateAssemblyCompliance(input);
    if (!report.isValid) {
      return NextResponse.json({ error: "توجد أخطاء قانونية مانعة.", report }, { status: 400 });
    }

    const { zipBuffer, zipFileName } = await generateAssemblyDocumentsBundle(input, report);
    const safeName = sanitizeFileName(zipFileName);

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "فشل التوليد التجريبي.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
