import fs from "fs";
import path from "path";
import crypto from "crypto";

const root = process.cwd();
const examplePath = path.join(root, ".env.example");
const envPath = path.join(root, ".env.local");

if (fs.existsSync(envPath)) {
  console.log("✔ .env.local موجود بالفعل ولم يتم استبداله.");
  process.exit(0);
}

const masterKey = crypto.randomBytes(32).toString("hex");
let template = fs.readFileSync(examplePath, "utf8");
template = template.replace(
  "ENCRYPTION_MASTER_KEY=0000000000000000000000000000000000000000000000000000000000000000",
  `ENCRYPTION_MASTER_KEY=${masterKey}`
);

fs.writeFileSync(envPath, template, "utf8");
console.log("✔ تم إنشاء ملف .env.local بنجاح مع مفتاح تشفير AES-256 عشوائي قوي.");
console.log("➡ افتح .env.local وأكمل مفاتيح Supabase و R2 وبوابة الدفع Paymob/InstaPay.");
