-- Phase 3A: firm-scoped incorporation drafts and generated packs.
CREATE TABLE IF NOT EXISTS public.incorporations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL CHECK (entity_type IN (
        'sole_proprietorship', 'one_person', 'llc', 'jsc',
        'general_partnership', 'limited_partnership'
    )),
    law_type TEXT NOT NULL CHECK (law_type IN ('law_159', 'law_72', 'commercial_law')),
    proposed_name_ar TEXT NOT NULL,
    trade_name_ar TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'generated', 'converted_to_company')),
    converted_company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    zip_storage_path TEXT,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.incorporations
    ADD COLUMN IF NOT EXISTS zip_encryption_iv TEXT,
    ADD COLUMN IF NOT EXISTS zip_encryption_auth_tag TEXT;

CREATE INDEX IF NOT EXISTS idx_incorporations_firm_created
    ON public.incorporations(firm_id, created_at DESC);

ALTER TABLE public.incorporations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "incorporations_select" ON public.incorporations;
CREATE POLICY "incorporations_select" ON public.incorporations
    FOR SELECT USING (firm_id = public.get_user_firm_id());
DROP POLICY IF EXISTS "incorporations_insert" ON public.incorporations;
CREATE POLICY "incorporations_insert" ON public.incorporations
    FOR INSERT WITH CHECK (firm_id = public.get_user_firm_id());
DROP POLICY IF EXISTS "incorporations_update" ON public.incorporations;
CREATE POLICY "incorporations_update" ON public.incorporations
    FOR UPDATE USING (firm_id = public.get_user_firm_id())
    WITH CHECK (firm_id = public.get_user_firm_id());
DROP POLICY IF EXISTS "incorporations_delete" ON public.incorporations;
CREATE POLICY "incorporations_delete" ON public.incorporations
    FOR DELETE USING (firm_id = public.get_user_firm_id());

DROP TRIGGER IF EXISTS set_updated_at_incorporations ON public.incorporations;
CREATE TRIGGER set_updated_at_incorporations
    BEFORE UPDATE ON public.incorporations
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
