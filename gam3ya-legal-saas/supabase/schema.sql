-- ============================================================================
-- منصة جمعياتي برو — قاعدة البيانات الشاملة والمحصّنة أمنياً وقانونياً
-- تدعم كافة الأشكال القانونية (ش.ذ.م.م، شخص واحد، مساهمة، تضامن، توصية بسيطة،
-- تحول منشأة فردية، فرع شركة أجنبية ومكتب تمثيل) + بوابات الدفع المصرية
-- (إنستاباي + فودافون كاش + كروت ميزة / Paymob) + عزل RLS + منع تصعيد الصلاحيات
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. الأنواع الثابتة (Enums)
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('owner', 'lawyer', 'secretary'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    CREATE TYPE company_type AS ENUM (
        'llc',                  -- شركة ذات مسئولية محدودة
        'opc',                  -- شركة الشخص الواحد
        'jsc',                  -- شركة المساهمة المصرية
        'partnership_general',  -- شركة التضامن
        'partnership_limited',  -- شركة التوصية البسيطة
        'sole_to_corp',         -- تحول منشأة فردية إلى شركة أموال (تعديلات نوفمبر 2026)
        'foreign_branch'        -- فرع شركة أجنبية / مكتب تمثيل
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE TYPE law_type AS ENUM ('law_159_1981', 'law_72_2017', 'law_17_1999'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE partner_type AS ENUM ('natural', 'legal'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE assembly_status AS ENUM ('draft', 'validated', 'generated', 'archived'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE subscription_status AS ENUM ('trialing', 'active', 'past_due', 'canceled', 'expired'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_method_type AS ENUM ('instapay_gateway', 'instapay_direct', 'vodafone_cash_wallet', 'vodafone_cash_direct', 'meeza_card', 'visa_mastercard'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_tx_status AS ENUM ('pending', 'under_review', 'paid', 'failed', 'rejected', 'refunded'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. جدول مديري المنصة (Super Admins لمراجعة واعتماد تحويلات إنستاباي وفودافون كاش المباشرة)
CREATE TABLE IF NOT EXISTS public.platform_admins (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. جدول باقات الاشتراك الشهري/السنوي
CREATE TABLE IF NOT EXISTS public.subscription_plans (
    id TEXT PRIMARY KEY,
    name_ar TEXT NOT NULL,
    price_egp_monthly INTEGER NOT NULL DEFAULT 0,
    price_egp_yearly INTEGER NOT NULL DEFAULT 0,
    max_companies_per_month INTEGER,
    max_users INTEGER NOT NULL DEFAULT 1,
    ocr_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    features JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. جدول مكاتب المحاماة
CREATE TABLE IF NOT EXISTS public.firms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    address TEXT,
    branding_settings JSONB NOT NULL DEFAULT '{
        "logo_r2_key": null,
        "header_text": "",
        "footer_text": "",
        "font_family": "Traditional Arabic"
    }'::jsonb,
    fixed_data JSONB NOT NULL DEFAULT '{
        "secretary": "",
        "teller1": "",
        "teller2": "",
        "delegates": "",
        "default_new_auditor": "",
        "security_agent": "",
        "bar_card_number": ""
    }'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. جدول اشتراكات المكاتب
CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firm_id UUID NOT NULL UNIQUE REFERENCES public.firms(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL REFERENCES public.subscription_plans(id),
    billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
    status subscription_status NOT NULL DEFAULT 'trialing',
    current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    current_period_end TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    payment_provider TEXT,
    external_reference TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. جدول معاملات الدفع (إنستاباي + فودافون كاش + كروت ميزة / Paymob) مع Idempotency
CREATE TABLE IF NOT EXISTS public.payment_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    plan_id TEXT NOT NULL REFERENCES public.subscription_plans(id),
    billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
    amount_egp INTEGER NOT NULL CHECK (amount_egp > 0),
    payment_method payment_method_type NOT NULL,
    provider TEXT NOT NULL, -- 'paymob' | 'direct_transfer'
    merchant_order_id TEXT NOT NULL UNIQUE,
    external_tx_id TEXT UNIQUE, -- يمنع تكرار التفعيل عند إعادة إرسال Webhook
    payer_identifier TEXT,      -- حساب إنستاباي (IPA) أو رقم فودافون كاش
    receipt_reference TEXT,     -- رقم مرجع التحويل
    status payment_tx_status NOT NULL DEFAULT 'pending',
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. جدول المستخدمين
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    role user_role NOT NULL DEFAULT 'lawyer',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. جدول الشركات (كافة الأشكال القانونية الـ 7)
CREATE TABLE IF NOT EXISTS public.companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    name_ar TEXT NOT NULL,
    name_en TEXT,
    company_type company_type NOT NULL DEFAULT 'llc',
    law_type law_type NOT NULL DEFAULT 'law_159_1981',
    is_public_subscription BOOLEAN NOT NULL DEFAULT FALSE,
    is_holding_company BOOLEAN NOT NULL DEFAULT FALSE,
    is_rep_office BOOLEAN NOT NULL DEFAULT FALSE, -- لمكاتب التمثيل الأجنبية (م 174-177)
    target_transformed_type TEXT DEFAULT 'llc',   -- للتحول من منشأة فردية (تعديلات نوفمبر 2026)
    register_number TEXT NOT NULL,
    register_office TEXT NOT NULL,
    register_date DATE,
    address TEXT NOT NULL,
    contract_date DATE,
    notarization_number TEXT,
    capital NUMERIC(18, 2) NOT NULL DEFAULT 0,
    authorized_capital NUMERIC(18, 2),            -- رأس المال المرخص به لشركات المساهمة (بحد أقصى 10 أمثال المصدر)
    paid_up_percentage NUMERIC(5, 2) DEFAULT 100, -- نسبة السداد (10% عند التأسيس لشركة المساهمة)
    total_shares INTEGER NOT NULL DEFAULT 0,
    share_value NUMERIC(18, 2) NOT NULL DEFAULT 0,
    current_auditor TEXT,
    purpose_text TEXT NOT NULL DEFAULT '',
    purpose_activities JSONB NOT NULL DEFAULT '[]'::jsonb,
    article_mapping JSONB NOT NULL DEFAULT '{
        "name": 2,
        "purpose": 3,
        "address": 4,
        "duration": 5,
        "capital": 6,
        "management_appointment": 12,
        "management_powers": 13,
        "auditor": 38
    }'::jsonb,
    invitation_notice_days INTEGER NOT NULL DEFAULT 15,
    status TEXT NOT NULL DEFAULT 'active',
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. جدول الشركاء / المساهمين / أعضاء مجلس الإدارة / مديري الفروع
CREATE TABLE IF NOT EXISTS public.partners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    partner_type partner_type NOT NULL DEFAULT 'natural',
    partner_role_type TEXT NOT NULL DEFAULT 'partner' CHECK (
        partner_role_type IN ('partner', 'owner', 'shareholder', 'board_chairman', 'board_member', 'general_partner', 'limited_partner', 'branch_manager')
    ),
    full_name TEXT NOT NULL,
    gender TEXT NOT NULL DEFAULT 'male' CHECK (gender IN ('male', 'female')),
    nationality TEXT NOT NULL DEFAULT 'مصري',
    is_foreign BOOLEAN NOT NULL DEFAULT FALSE,
    id_type TEXT DEFAULT 'national_id' CHECK (id_type IN ('national_id', 'passport')),
    id_number TEXT,
    id_expiry_date DATE,
    birth_date DATE,
    address TEXT,
    commercial_register_number TEXT,
    legal_representative_name TEXT,
    legal_representative_title TEXT,
    legal_representative_id TEXT,
    legal_representative_nationality TEXT DEFAULT 'مصري',
    is_beneficial_owner BOOLEAN NOT NULL DEFAULT TRUE,
    beneficial_owner_name TEXT,
    beneficial_owner_id TEXT,
    shares INTEGER NOT NULL DEFAULT 0 CHECK (shares >= 0),
    percentage NUMERIC(6, 3) NOT NULL DEFAULT 0,
    is_manager BOOLEAN NOT NULL DEFAULT FALSE,
    has_full_authority BOOLEAN NOT NULL DEFAULT FALSE,
    authority_type TEXT DEFAULT 'sole' CHECK (authority_type IN ('sole', 'joint', 'limited')),
    authority_details TEXT,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. جدول الجمعيات والقرارات والتعديلات
CREATE TABLE IF NOT EXISTS public.assemblies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    assembly_date DATE NOT NULL,
    assembly_time TEXT NOT NULL DEFAULT '11:00 صباحاً',
    assembly_location TEXT,
    meeting_number INTEGER NOT NULL DEFAULT 1 CHECK (meeting_number IN (1, 2)),
    invitation_date DATE,
    is_100_percent_waiver BOOLEAN NOT NULL DEFAULT FALSE,
    is_blank_template BOOLEAN NOT NULL DEFAULT FALSE,
    include_incorporation_pack BOOLEAN NOT NULL DEFAULT FALSE,
    calling_manager_id UUID REFERENCES public.partners(id) ON DELETE SET NULL,
    amendments JSONB NOT NULL DEFAULT '{}'::jsonb,
    old_partners_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    new_partners_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    share_transfers JSONB NOT NULL DEFAULT '[]'::jsonb,
    voting_summary JSONB NOT NULL DEFAULT '{
        "attending_partners_count": 0,
        "total_partners_count": 0,
        "attending_shares_percentage": 100,
        "approval_shares_percentage": 100,
        "quorum_met": true
    }'::jsonb,
    validation_warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
    status assembly_status NOT NULL DEFAULT 'draft',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. جدول المستندات المولدة والمشفرة
CREATE TABLE IF NOT EXISTS public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assembly_id UUID NOT NULL REFERENCES public.assemblies(id) ON DELETE CASCADE,
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    doc_type TEXT NOT NULL,
    file_name TEXT NOT NULL,
    r2_object_key TEXT NOT NULL,
    encryption_iv TEXT NOT NULL,
    encryption_auth_tag TEXT NOT NULL,
    file_size_bytes BIGINT,
    version INTEGER NOT NULL DEFAULT 1,
    generated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. جدول روابط التحميل المؤقتة بالإيميل
CREATE TABLE IF NOT EXISTS public.download_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    recipient_email TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    max_downloads INTEGER NOT NULL DEFAULT 3,
    download_count INTEGER NOT NULL DEFAULT 0,
    revoked_at TIMESTAMPTZ,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. سجل الأمان غير القابل للتعديل
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id UUID,
    ip_address TEXT,
    user_agent TEXT,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. الجداول المرجعية
CREATE TABLE IF NOT EXISTS public.industrial_chambers (
    id SERIAL PRIMARY KEY,
    chamber_name_ar TEXT NOT NULL UNIQUE,
    keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.egypt_holidays (
    id SERIAL PRIMARY KEY,
    holiday_date DATE NOT NULL UNIQUE,
    name_ar TEXT NOT NULL,
    year INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- الفهارس
CREATE INDEX IF NOT EXISTS idx_users_firm_id ON public.users(firm_id);
CREATE INDEX IF NOT EXISTS idx_companies_firm_id ON public.companies(firm_id);
CREATE INDEX IF NOT EXISTS idx_partners_company_id ON public.partners(company_id);
CREATE INDEX IF NOT EXISTS idx_assemblies_firm_id ON public.assemblies(firm_id);
CREATE INDEX IF NOT EXISTS idx_documents_firm_id ON public.documents(firm_id);
CREATE INDEX IF NOT EXISTS idx_payment_tx_firm ON public.payment_transactions(firm_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_status ON public.payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_firm_created ON public.audit_logs(firm_id, created_at DESC);

-- الدوال والـ Triggers
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS set_updated_at_firms ON public.firms;
CREATE TRIGGER set_updated_at_firms BEFORE UPDATE ON public.firms FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_subscriptions ON public.subscriptions;
CREATE TRIGGER set_updated_at_subscriptions BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_payment_tx ON public.payment_transactions;
CREATE TRIGGER set_updated_at_payment_tx BEFORE UPDATE ON public.payment_transactions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_users ON public.users;
CREATE TRIGGER set_updated_at_users BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_companies ON public.companies;
CREATE TRIGGER set_updated_at_companies BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_partners ON public.partners;
CREATE TRIGGER set_updated_at_partners BEFORE UPDATE ON public.partners FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_assemblies ON public.assemblies;
CREATE TRIGGER set_updated_at_assemblies BEFORE UPDATE ON public.assemblies FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE FUNCTION public.get_user_firm_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT firm_id FROM public.users WHERE id = auth.uid() AND is_active = TRUE LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS user_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT role FROM public.users WHERE id = auth.uid() AND is_active = TRUE LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS(SELECT 1 FROM public.platform_admins WHERE user_id = auth.uid());
$$;

-- منع تصعيد الصلاحيات (Privilege Escalation Guard)
CREATE OR REPLACE FUNCTION public.prevent_user_privilege_escalation()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_caller_role user_role;
BEGIN
    IF NEW.firm_id IS DISTINCT FROM OLD.firm_id THEN
        RAISE EXCEPTION 'Forbidden: firm_id is immutable';
    END IF;
    IF auth.uid() IS NULL THEN RETURN NEW; END IF;
    v_caller_role := public.get_user_role();
    IF v_caller_role IS DISTINCT FROM 'owner' THEN
        IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
            RAISE EXCEPTION 'Forbidden: Only firm owner can modify role or active status';
        END IF;
    END IF;
    IF OLD.role = 'owner' AND (NEW.role IS DISTINCT FROM 'owner' OR NEW.is_active = FALSE) THEN
        IF (SELECT COUNT(*) FROM public.users WHERE firm_id = OLD.firm_id AND role = 'owner' AND is_active = TRUE AND id <> OLD.id) = 0 THEN
            RAISE EXCEPTION 'Forbidden: Firm must retain at least one active owner';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_user_privilege_escalation ON public.users;
CREATE TRIGGER guard_user_privilege_escalation BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.prevent_user_privilege_escalation();

-- تسجيل مكتب جديد + فترة إطلاق مجانية لمدة 90 يوماً
CREATE OR REPLACE FUNCTION public.register_new_firm(p_firm_name TEXT, p_owner_name TEXT, p_phone TEXT DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_user_email TEXT;
    v_existing_firm UUID;
    v_new_firm_id UUID;
    v_plan_id TEXT;
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
    SELECT firm_id INTO v_existing_firm FROM public.users WHERE id = v_user_id;
    IF v_existing_firm IS NOT NULL THEN RAISE EXCEPTION 'User already belongs to a firm'; END IF;
    SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;

    INSERT INTO public.firms (name, email, phone) VALUES (p_firm_name, v_user_email, p_phone) RETURNING id INTO v_new_firm_id;
    INSERT INTO public.users (id, firm_id, full_name, email, phone, role) VALUES (v_user_id, v_new_firm_id, p_owner_name, v_user_email, p_phone, 'owner');
    SELECT CASE WHEN EXISTS (SELECT 1 FROM public.subscription_plans WHERE id = 'launch_free_3m')
        THEN 'launch_free_3m' ELSE 'trial' END
    INTO v_plan_id;
    INSERT INTO public.subscriptions (firm_id, plan_id, status, current_period_start, current_period_end)
    VALUES (v_new_firm_id, v_plan_id, 'trialing', NOW(), NOW() + INTERVAL '90 days');

    INSERT INTO public.audit_logs (firm_id, user_id, action, entity_type, entity_id, details)
    VALUES (v_new_firm_id, v_user_id, 'FIRM_REGISTERED', 'firm', v_new_firm_id, jsonb_build_object('firm_name', p_firm_name));
    RETURN v_new_firm_id;
END;
$$;

-- تفعيل الاشتراك ذرياً بعد تأكيد الدفع (Paymob Webhook أو اعتماد إنستاباي من مدير المنصة)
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
    SELECT * INTO v_tx FROM public.payment_transactions WHERE id = p_tx_id FOR UPDATE;
    IF NOT FOUND THEN RETURN FALSE; END IF;
    -- Idempotency: إذا كانت مدفوعة مسبقاً لا نعيد التمديد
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

-- استهلاك التوكن المؤقت للتحميل الخارجي
CREATE OR REPLACE FUNCTION public.consume_download_token(p_token_hash TEXT)
RETURNS TABLE (document_id UUID, firm_id UUID, file_name TEXT, r2_object_key TEXT, encryption_iv TEXT, encryption_auth_tag TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_token_row public.download_tokens%ROWTYPE;
BEGIN
    SELECT * INTO v_token_row FROM public.download_tokens
    WHERE token_hash = p_token_hash AND revoked_at IS NULL AND expires_at > NOW() AND download_count < max_downloads
    FOR UPDATE;
    IF NOT FOUND THEN RETURN; END IF;
    UPDATE public.download_tokens SET download_count = download_count + 1 WHERE id = v_token_row.id;
    INSERT INTO public.audit_logs (firm_id, action, entity_type, entity_id, details)
    VALUES (v_token_row.firm_id, 'SHARED_DOC_DOWNLOADED', 'document', v_token_row.document_id, jsonb_build_object('recipient_email', v_token_row.recipient_email));
    RETURN QUERY SELECT d.id, d.firm_id, d.file_name, d.r2_object_key, d.encryption_iv, d.encryption_auth_tag
    FROM public.documents d WHERE d.id = v_token_row.document_id AND d.firm_id = v_token_row.firm_id;
END;
$$;

-- تفعيل RLS على كل الجداول
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.firms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assemblies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.download_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.industrial_chambers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.egypt_holidays ENABLE ROW LEVEL SECURITY;

-- سياسات RLS
CREATE POLICY "platform_admins_self" ON public.platform_admins FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "plans_read_auth" ON public.subscription_plans FOR SELECT TO authenticated USING (is_active = TRUE);
CREATE POLICY "firms_select_own" ON public.firms FOR SELECT USING (id = public.get_user_firm_id());
CREATE POLICY "firms_update_owner_only" ON public.firms FOR UPDATE USING (id = public.get_user_firm_id() AND public.get_user_role() = 'owner') WITH CHECK (id = public.get_user_firm_id());
CREATE POLICY "subscriptions_select_own" ON public.subscriptions FOR SELECT USING (firm_id = public.get_user_firm_id() OR public.is_platform_admin());

-- معاملات الدفع: المكتب يقرأ وينشئ معاملاته بحالة pending/under_review فقط؛ التفعيل لمدير المنصة أو Webhook فقط
CREATE POLICY "payment_tx_select" ON public.payment_transactions FOR SELECT USING (firm_id = public.get_user_firm_id() OR public.is_platform_admin());
CREATE POLICY "payment_tx_insert" ON public.payment_transactions FOR INSERT WITH CHECK (
    firm_id = public.get_user_firm_id() AND status IN ('pending', 'under_review')
);
CREATE POLICY "payment_tx_update_admin" ON public.payment_transactions FOR UPDATE USING (public.is_platform_admin());

CREATE POLICY "users_select_same_firm" ON public.users FOR SELECT USING (firm_id = public.get_user_firm_id());
CREATE POLICY "users_update_self_or_owner" ON public.users FOR UPDATE USING (firm_id = public.get_user_firm_id() AND (id = auth.uid() OR public.get_user_role() = 'owner')) WITH CHECK (firm_id = public.get_user_firm_id());

CREATE POLICY "companies_select" ON public.companies FOR SELECT USING (firm_id = public.get_user_firm_id());
CREATE POLICY "companies_insert" ON public.companies FOR INSERT WITH CHECK (firm_id = public.get_user_firm_id());
CREATE POLICY "companies_update" ON public.companies FOR UPDATE USING (firm_id = public.get_user_firm_id()) WITH CHECK (firm_id = public.get_user_firm_id());
CREATE POLICY "companies_delete_owner" ON public.companies FOR DELETE USING (firm_id = public.get_user_firm_id() AND public.get_user_role() = 'owner');

CREATE POLICY "partners_select" ON public.partners FOR SELECT USING (firm_id = public.get_user_firm_id());
CREATE POLICY "partners_insert" ON public.partners FOR INSERT WITH CHECK (firm_id = public.get_user_firm_id());
CREATE POLICY "partners_update" ON public.partners FOR UPDATE USING (firm_id = public.get_user_firm_id()) WITH CHECK (firm_id = public.get_user_firm_id());
CREATE POLICY "partners_delete_owner_or_lawyer" ON public.partners FOR DELETE USING (firm_id = public.get_user_firm_id() AND public.get_user_role() IN ('owner', 'lawyer'));

CREATE POLICY "assemblies_select" ON public.assemblies FOR SELECT USING (firm_id = public.get_user_firm_id());
CREATE POLICY "assemblies_insert" ON public.assemblies FOR INSERT WITH CHECK (firm_id = public.get_user_firm_id());
CREATE POLICY "assemblies_update" ON public.assemblies FOR UPDATE USING (firm_id = public.get_user_firm_id()) WITH CHECK (firm_id = public.get_user_firm_id());
CREATE POLICY "assemblies_delete_restricted" ON public.assemblies FOR DELETE USING (firm_id = public.get_user_firm_id() AND (public.get_user_role() = 'owner' OR status = 'draft'));

CREATE POLICY "documents_select" ON public.documents FOR SELECT USING (firm_id = public.get_user_firm_id());
CREATE POLICY "documents_insert" ON public.documents FOR INSERT WITH CHECK (firm_id = public.get_user_firm_id());
CREATE POLICY "documents_delete_owner" ON public.documents FOR DELETE USING (firm_id = public.get_user_firm_id() AND public.get_user_role() = 'owner');

CREATE POLICY "tokens_select_own" ON public.download_tokens FOR SELECT USING (firm_id = public.get_user_firm_id());
CREATE POLICY "tokens_insert_own" ON public.download_tokens FOR INSERT WITH CHECK (firm_id = public.get_user_firm_id());
CREATE POLICY "tokens_update_revoke" ON public.download_tokens FOR UPDATE USING (firm_id = public.get_user_firm_id()) WITH CHECK (firm_id = public.get_user_firm_id());

CREATE POLICY "audit_logs_select_same_firm" ON public.audit_logs FOR SELECT USING (firm_id = public.get_user_firm_id());
CREATE POLICY "audit_logs_insert_same_firm" ON public.audit_logs FOR INSERT WITH CHECK (firm_id = public.get_user_firm_id());

CREATE POLICY "chambers_read_authenticated" ON public.industrial_chambers FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "holidays_read_authenticated" ON public.egypt_holidays FOR SELECT TO authenticated USING (TRUE);

-- البيانات الأولية للباقات (شاملة خصم سنوي شهرين مجاناً)
INSERT INTO public.subscription_plans (id, name_ar, price_egp_monthly, price_egp_yearly, max_companies_per_month, max_users, ocr_enabled, features) VALUES
('launch_free_3m', 'باقة الإطلاق المجانية (3 أشهر)', 0, 0, NULL, 20, TRUE, '["وصول غير محدود إلى الشركات والجمعيات وملفات التأسيس", "قراءة المستندات بالذكاء الاصطناعي دون حدود", "كافة خصائص المنصة مجاناً لمدة 90 يوماً"]'),
('trial', 'الباقة التجريبية (7 أيام)', 0, 0, 2, 1, TRUE, '["توليد حتى شركتين", "كافة الأشكال القانونية الـ 7", "فحص قانوني شامل (تعديلات 2026)", "قراءة مستندات بـ Local AI"]'),
('basic', 'الباقة الأساسية', 299, 2990, 10, 2, TRUE, '["حتى 10 جمعيات/ملفات شهرياً", "كافة النماذج الـ 7 + حزمة التأسيس", "دفع عبر إنستاباي / فودافون كاش / ميزة", "تشفير AES-256-GCM ومشاركة مؤقتة"]'),
('pro', 'الباقة المتقدمة', 599, 5990, 30, 5, TRUE, '["حتى 30 جمعية/ملف شهرياً", "حتى 5 محامين وسكرتارية", "Local AI OCR مفتوح بالكامل", "سجل أمان كامل وتقارير امتثال"]'),
('enterprise', 'باقة المكاتب الكبرى', 999, 9990, NULL, 20, TRUE, '["ملفات وجمعيات غير محدودة", "حتى 20 مستخدم بصلاحيات RBAC", "دعم فني وأولوية قصوى", "دعم استضافة Local AI خاصة"]')
ON CONFLICT (id) DO UPDATE SET
    price_egp_monthly = EXCLUDED.price_egp_monthly,
    price_egp_yearly = EXCLUDED.price_egp_yearly,
    features = EXCLUDED.features;

UPDATE public.subscription_plans
SET name_ar = 'باقة الإطلاق المجانية (3 أشهر)',
    max_companies_per_month = NULL,
    max_users = 20,
    ocr_enabled = TRUE,
    features = '["وصول غير محدود إلى الشركات والجمعيات وملفات التأسيس", "قراءة المستندات بالذكاء الاصطناعي دون حدود", "كافة خصائص المنصة مجاناً لمدة 90 يوماً"]',
    is_active = TRUE
WHERE id = 'launch_free_3m';

-- الغرف الصناعية الـ 19 + عطلات مصر 2026-2027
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
('غرفة صناعة تكنولوجيا المعلومات والاتصالات', '["برمجيات", "تطوير برامج", "تكنولوجيا المعلومات", "اتصالات", "تصميم مواقع", "تطبيقات", "نظم المعلومات", "قواعد البيانات"]'),
('غرفة صناعة السينما', '["إنتاج سينمائي", "أفلام", "استوديوهات", "دور عرض", "سينما"]'),
('غرفة صناعة التطوير العقاري', '["تطوير عقاري", "استثمار عقاري", "تشييد وبناء", "مقاولات", "المناطق العمرانية"]'),
('غرفة صناعة الحرف اليدوية', '["حرف يدوية", "خزف", "فخار", "كليم", "أشغال يدوية", "نحاسيات"]'),
('غرفة مقدمي خدمات الرعاية الصحية', '["مستشفيات", "مراكز طبية", "معامل تحاليل", "أشعة", "رعاية صحية"]')
ON CONFLICT (chamber_name_ar) DO NOTHING;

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
