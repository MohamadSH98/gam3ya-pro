# جمعياتي برو (v3.0) — الدليل المبسط للتشغيل والتجربة الفورية

منصة SaaS متكاملة لمكاتب المحاماة في مصر لأتمتة مستندات تأسيس وتعديل كافة الأشكال القانونية الـ 7 (ش.ذ.م.م، شخص واحد، مساهمة، تضامن، توصية بسيطة، تحول منشأة فردية لشركة أموال وفق تعديلات نوفمبر 2026، وفرع شركة أجنبية/مكتب تمثيل)، مع بوابات الدفع المصرية (إنستاباي، فودافون كاش، كروت ميزة) ووضع الذكاء الاصطناعي المزدوج (Gemini عبر الإنترنت الآن، وOllama المحلي لاحقاً).

## 1. التجربة السريعة خلال 3 دقائق (بدون أي حسابات)
```bash
npm install
npm run test
npm run dev
```
ثم افتح المتصفح على: `http://localhost:3000/demo` لتجربة النماذج الـ 7 وتحميل ملفات Word المضغوطة فوراً.

## 2. التشغيل الكامل عبر الإنترنت (بدون Ollama)
1. نفّذ الأمر `npm run setup` (سيُنشئ ملف `.env.local` ويولّد مفتاح تشفير AES-256 عشوائياً).
2. أضف مفاتيحك المجانية داخل `.env.local`:
   - `GEMINI_API_KEY`: من `aistudio.google.com` (واترك `AI_PROVIDER=gemini`).
   - `NEXT_PUBLIC_SUPABASE_URL` و `NEXT_PUBLIC_SUPABASE_ANON_KEY`: من مشروعك المجاني في `supabase.com` بعد تشغيل ملف `supabase/schema.sql` في SQL Editor.
   - `R2_*`: من Bucket خاص (Private) في Cloudflare R2.
   - `NEXT_PUBLIC_INSTAPAY_IPA` و `NEXT_PUBLIC_VODAFONE_CASH_NUMBER`: لاستقبال الاشتراكات فوراً.
3. أعد تشغيل السيرفر (`npm run dev`) وادخل `http://localhost:3000/register`.

## 3. النشر أونلاين مجاناً على Vercel
- ارفع المشروع على مستودع Private في GitHub ← استورده في `vercel.com` ← انسخ قيم `.env.local` في Environment Variables ← اضغط Deploy.

## 4. التحويل لاحقاً إلى Ollama المحلي (للسرية المطلقة)
- فقط غيّر سطراً واحداً في `.env.local`: `AI_PROVIDER=ollama` وشغّل `ollama pull qwen3.5:9b` و `ollama pull qwen2.5vl:3b`.
