-- ============================================================================
-- Phase 4: Knowledge Base + Legal Compliance Fields + Security & Perf Hardening
-- ============================================================================

-- 1. Non-destructive schema additions
ALTER TABLE public.firms
  ADD COLUMN IF NOT EXISTS governorate TEXT;

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS unified_register_num TEXT,
  ADD COLUMN IF NOT EXISTS entity_national_num TEXT,
  ADD COLUMN IF NOT EXISTS register_expiry_date DATE;

ALTER TABLE public.assemblies
  ADD COLUMN IF NOT EXISTS assembly_type TEXT NOT NULL DEFAULT 'extraordinary',
  ADD COLUMN IF NOT EXISTS user_confirmed BOOLEAN NOT NULL DEFAULT FALSE;

DO $$ BEGIN
  ALTER TABLE public.assemblies
    ADD CONSTRAINT assemblies_assembly_type_check CHECK (assembly_type IN ('ordinary', 'extraordinary'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Seed reference tables if empty / missing
INSERT INTO public.industrial_chambers (chamber_name_ar, keywords) VALUES
('غرفة الصناعات الغذائية', '["أغذية", "غذائية", "ألبان", "عصائر", "معلبات", "حلويات", "مخبوزات", "تصنيع غذائي", "تعبئة مواد غذائية"]'),
('غرفة الصناعات الهندسية', '["هندسية", "أجهزة كهربائية", "سيارات", "تجميع", "آلات", "معدات", "إلكترونيات", "تشكيل معادن", "كهروميكانيكية", "الأجهزة الطبية", "الأجهزة العلمية"]'),
('غرفة الصناعات المعدنية', '["حديد", "صلب", "ألومنيوم", "نحاس", "سبك معادن", "معدنية", "درفلة"]'),
('غرفة الصناعات الكيماوية', '["كيماوية", "بلاستيك", "منظفات", "دهانات", "بويات", "أسمدة", "مطاط", "ورق", "زجاج", "المبيدات"]'),
('غرفة الصناعات النسجية', '["غزل", "نسيج", "منسوجات", "أقمشة", "صباغة", "تجهيز أقمشة", "سجاد"]'),
('غرفة صناعة الملابس الجاهزة والمفروشات المنزلية', '["ملابس جاهزة", "مفروشات", "تفصيل", "تريكو", "أزياء"]'),
('غرفة صناعة الجلود', '["أحذية", "شنط", "مصنوعات جلدية", "جلود"]'),
('غرفة صناعة دباغة الجلود', '["دباغة", "مدابغ", "دبغ جلود"]'),
('غرفة صناعة منتجات الأخشاب والأثاث', '["أثاث", "موبيليا", "أخشاب", "نجارة", "أبواب خشبية"]'),
('غرفة صناعة مواد البناء', '["أسمنت", "سيراميك", "رخام", "جرانيت", "طوب", "جبس", "مواد بناء", "خرسانة جاهزة"]'),
('غرفة صناعة البترول والتعدين', '["بترول", "تعدين", "محاجر", "تكرير", "زيوت معدنية", "غاز طبيعي", "المواد البترولية"]'),
('غرفة صناعة الأدوية ومستحضرات التجميل والمستلزمات الطبية', '["أدوية", "مستحضرات تجميل", "مستلزمات طبية", "مكملات غذائية", "صناعات دوائية"]'),
('غرفة صناعة الحبوب ومنتجاتها', '["مطاحن", "مضارب أرز", "مكرونة", "دقيق", "أعلاف", "حبوب"]'),
('غرفة صناعة الطباعة والتغليف', '["طباعة", "مطابع", "تغليف", "كرتون", "عبوات", "تعبئة وتغليف"]'),
('غرفة صناعة تكنولوجيا المعلومات والاتصالات', '["برمجيات", "تطوير برامج", "تطوير البرمجيات", "تصميم وإنتاج البرامج", "البرامج والتطبيقات", "تكنولوجيا المعلومات", "اتصالات", "تصميم مواقع", "تطبيقات", "نظم المعلومات", "قواعد البيانات"]'),
('غرفة صناعة السينما', '["إنتاج سينمائي", "أفلام", "استوديوهات", "دور عرض", "سينما"]'),
('غرفة صناعة التطوير العقاري', '["تطوير عقاري", "استثمار عقاري", "تشييد وبناء", "مقاولات", "المناطق العمرانية"]'),
('غرفة صناعة الحرف اليدوية', '["حرف يدوية", "خزف", "فخار", "كليم", "أشغال يدوية", "نحاسيات"]'),
('غرفة مقدمي خدمات الرعاية الصحية', '["مستشفيات", "مراكز طبية", "معامل تحاليل", "أشعة", "رعاية صحية"]')
ON CONFLICT (chamber_name_ar) DO UPDATE SET keywords = EXCLUDED.keywords;

INSERT INTO public.egypt_holidays (holiday_date, name_ar, year) VALUES
('2026-01-07', 'عيد الميلاد المجيد', 2026),
('2026-01-25', 'عيد الشرطة وثورة 25 يناير', 2026),
('2026-03-20', 'عيد الفطر المبارك', 2026),
('2026-03-21', 'عيد الفطر المبارك', 2026),
('2026-03-22', 'عيد الفطر المبارك', 2026),
('2026-04-13', 'عيد شم النسيم', 2026),
('2026-04-25', 'عيد تحرير سيناء', 2026),
('2026-05-01', 'عيد العمال', 2026),
('2026-05-26', 'وقفة عرفات', 2026),
('2026-05-27', 'عيد الأضحى المبارك', 2026),
('2026-05-28', 'عيد الأضحى المبارك', 2026),
('2026-05-29', 'عيد الأضحى المبارك', 2026),
('2026-05-30', 'عيد الأضحى المبارك', 2026),
('2026-06-16', 'رأس السنة الهجرية 1448', 2026),
('2026-06-30', 'ثورة 30 يونيو', 2026),
('2026-07-23', 'ثورة 23 يوليو', 2026),
('2026-08-25', 'المولد النبوي الشريف', 2026),
('2026-10-06', 'عيد القوات المسلحة (6 أكتوبر)', 2026),
('2027-01-07', 'عيد الميلاد المجيد', 2027),
('2027-01-25', 'عيد الشرطة وثورة 25 يناير', 2027),
('2027-03-09', 'عيد الفطر المبارك', 2027),
('2027-03-10', 'عيد الفطر المبارك', 2027),
('2027-03-11', 'عيد الفطر المبارك', 2027),
('2027-04-25', 'عيد تحرير سيناء', 2027),
('2027-05-01', 'عيد العمال', 2027),
('2027-05-03', 'عيد شم النسيم', 2027),
('2027-05-15', 'وقفة عرفات', 2027),
('2027-05-16', 'عيد الأضحى المبارك', 2027),
('2027-05-17', 'عيد الأضحى المبارك', 2027),
('2027-05-18', 'عيد الأضحى المبارك', 2027),
('2027-06-06', 'رأس السنة الهجرية 1449', 2027),
('2027-06-30', 'ثورة 30 يونيو', 2027),
('2027-07-23', 'ثورة 23 يوليو', 2027),
('2027-08-14', 'المولد النبوي الشريف', 2027),
('2027-10-06', 'عيد القوات المسلحة (6 أكتوبر)', 2027)
ON CONFLICT (holiday_date) DO NOTHING;

-- 3. Security Hardening
ALTER FUNCTION public.handle_updated_at() SET search_path = '';

-- Restrict activate_subscription_for_tx to service_role only (and guard internally)
CREATE OR REPLACE FUNCTION public.activate_subscription_for_tx(
    p_tx_id UUID,
    p_external_tx_id TEXT DEFAULT NULL,
    p_reviewer_id UUID DEFAULT NULL
)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_tx public.payment_transactions%ROWTYPE;
    v_duration INTERVAL;
BEGIN
    IF current_setting('role', true) <> 'service_role' AND NOT public.is_platform_admin() THEN
        RAISE EXCEPTION 'Forbidden: Only service_role or platform admin can activate subscriptions';
    END IF;

    SELECT * INTO v_tx FROM public.payment_transactions WHERE id = p_tx_id FOR UPDATE;
    IF NOT FOUND THEN RETURN FALSE; END IF;
    IF v_tx.status = 'paid' THEN RETURN TRUE; END IF;

    v_duration := CASE WHEN v_tx.billing_cycle = 'yearly' THEN INTERVAL '365 days' ELSE INTERVAL '30 days' END;

    UPDATE public.payment_transactions
    SET status = 'paid',
        external_tx_id = COALESCE(p_external_tx_id, external_tx_id),
        reviewed_by = COALESCE(p_reviewer_id, reviewed_by),
        reviewed_at = NOW()
    WHERE id = v_tx.id;

    INSERT INTO public.subscriptions (firm_id, plan_id, billing_cycle, status, current_period_start, current_period_end, payment_provider, external_reference)
    VALUES (v_tx.firm_id, v_tx.plan_id, v_tx.billing_cycle, 'active', NOW(), NOW() + v_duration, v_tx.payment_method::text, COALESCE(p_external_tx_id, v_tx.receipt_reference))
    ON CONFLICT (firm_id) DO UPDATE
    SET plan_id = EXCLUDED.plan_id,
        billing_cycle = EXCLUDED.billing_cycle,
        status = 'active',
        current_period_start = NOW(),
        current_period_end = GREATEST(public.subscriptions.current_period_end, NOW()) + v_duration,
        payment_provider = EXCLUDED.payment_provider,
        external_reference = EXCLUDED.external_reference;

    INSERT INTO public.audit_logs (firm_id, user_id, action, entity_type, entity_id, details)
    VALUES (v_tx.firm_id, p_reviewer_id, 'SUBSCRIPTION_ACTIVATED', 'payment_transaction', v_tx.id,
            jsonb_build_object('plan_id', v_tx.plan_id, 'amount_egp', v_tx.amount_egp, 'method', v_tx.payment_method));

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_subscription_for_tx(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_subscription_for_tx(uuid, text, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.consume_download_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_download_token(text) TO service_role;

REVOKE ALL ON FUNCTION public.prevent_user_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.register_new_firm(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_new_firm(text, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_user_firm_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_firm_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated, service_role;

-- 4. Performance Hardening: Fix RLS initplan & Unindexed Foreign Keys
DROP POLICY IF EXISTS "platform_admins_self" ON public.platform_admins;
CREATE POLICY "platform_admins_self" ON public.platform_admins
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "users_update_self_or_owner" ON public.users;
CREATE POLICY "users_update_self_or_owner" ON public.users
  FOR UPDATE TO authenticated
  USING (firm_id = public.get_user_firm_id() AND (id = (select auth.uid()) OR public.get_user_role() = 'owner'))
  WITH CHECK (firm_id = public.get_user_firm_id());

CREATE INDEX IF NOT EXISTS idx_assemblies_calling_manager_id ON public.assemblies(calling_manager_id);
CREATE INDEX IF NOT EXISTS idx_assemblies_company_id ON public.assemblies(company_id);
CREATE INDEX IF NOT EXISTS idx_assemblies_created_by ON public.assemblies(created_by);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_companies_created_by ON public.companies(created_by);
CREATE INDEX IF NOT EXISTS idx_company_annotations_approved_by ON public.company_annotations(approved_by);
CREATE INDEX IF NOT EXISTS idx_company_annotations_company_id ON public.company_annotations(company_id);
CREATE INDEX IF NOT EXISTS idx_documents_assembly_id ON public.documents(assembly_id);
CREATE INDEX IF NOT EXISTS idx_documents_generated_by ON public.documents(generated_by);
CREATE INDEX IF NOT EXISTS idx_download_tokens_created_by ON public.download_tokens(created_by);
CREATE INDEX IF NOT EXISTS idx_download_tokens_document_id ON public.download_tokens(document_id);
CREATE INDEX IF NOT EXISTS idx_download_tokens_firm_id ON public.download_tokens(firm_id);
CREATE INDEX IF NOT EXISTS idx_incorporations_converted_company_id ON public.incorporations(converted_company_id);
CREATE INDEX IF NOT EXISTS idx_incorporations_created_by ON public.incorporations(created_by);
CREATE INDEX IF NOT EXISTS idx_partners_firm_id ON public.partners(firm_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_plan_id ON public.payment_transactions(plan_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_reviewed_by ON public.payment_transactions(reviewed_by);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_user_id ON public.payment_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_id ON public.subscriptions(plan_id);
