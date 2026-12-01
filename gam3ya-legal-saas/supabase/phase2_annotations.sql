CREATE TABLE IF NOT EXISTS public.company_annotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    assembly_id UUID NOT NULL REFERENCES public.assemblies(id) ON DELETE CASCADE,
    annotation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    summary_ar TEXT NOT NULL,
    amendment_types JSONB NOT NULL DEFAULT '[]'::jsonb,
    before_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    after_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    approved_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.assemblies
    ADD COLUMN IF NOT EXISTS synced_to_company_at TIMESTAMPTZ;
-- schema.sql already defines assemblies.status; no duplicate approval_status is added.

CREATE UNIQUE INDEX IF NOT EXISTS idx_company_annotations_assembly_id
    ON public.company_annotations(assembly_id);
CREATE INDEX IF NOT EXISTS idx_company_annotations_company_date
    ON public.company_annotations(firm_id, company_id, annotation_date DESC);

ALTER TABLE public.company_annotations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'company_annotations'
          AND policyname = 'company_annotations_select'
    ) THEN
        CREATE POLICY "company_annotations_select"
            ON public.company_annotations
            FOR SELECT
            USING (firm_id = public.get_user_firm_id());
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'company_annotations'
          AND policyname = 'company_annotations_insert'
    ) THEN
        CREATE POLICY "company_annotations_insert"
            ON public.company_annotations
            FOR INSERT
            WITH CHECK (firm_id = public.get_user_firm_id());
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_and_sync_assembly(
    p_assembly_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_firm_id UUID := public.get_user_firm_id();
    v_assembly public.assemblies%ROWTYPE;
    v_company public.companies%ROWTYPE;
    v_partner JSONB;
    v_partner_data RECORD;
    v_partner_id UUID;
    v_kept_partner_ids UUID[] := ARRAY[]::UUID[];
    v_amendments JSONB;
    v_new_partners JSONB;
    v_company_updates JSONB := '{}'::jsonb;
    v_amendment_types JSONB := '[]'::jsonb;
    v_summary_parts TEXT[] := ARRAY[]::TEXT[];
    v_sync_partners BOOLEAN := FALSE;
    v_expected_shares BIGINT;
    v_actual_shares BIGINT;
    v_new_capital NUMERIC;
    v_new_share_count INTEGER;
    v_new_share_value NUMERIC;
    v_before_snapshot JSONB;
    v_after_snapshot JSONB;
    v_partner_rows JSONB;
    v_annotation_id UUID;
    v_snapshot_id TEXT;
    v_snapshot_partner_id UUID;
BEGIN
    IF auth.uid() IS NULL OR v_firm_id IS NULL THEN
        RAISE EXCEPTION 'غير مصرح.';
    END IF;

    SELECT * INTO v_assembly
    FROM public.assemblies
    WHERE id = p_assembly_id
      AND firm_id = v_firm_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الجمعية غير موجودة أو غير تابعة لمكتبك.';
    END IF;

    IF v_assembly.synced_to_company_at IS NOT NULL THEN
        RETURN jsonb_build_object('already_synced', TRUE);
    END IF;

    SELECT * INTO v_company
    FROM public.companies
    WHERE id = v_assembly.company_id
      AND firm_id = v_firm_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الشركة المرتبطة بالجمعية غير موجودة أو غير تابعة لمكتبك.';
    END IF;

    v_amendments := COALESCE(v_assembly.amendments, '{}'::jsonb);
    IF jsonb_typeof(v_amendments) <> 'object' THEN
        RAISE EXCEPTION 'بيانات التعديلات المحفوظة في الجمعية غير صالحة.';
    END IF;

    IF COALESCE((v_amendments->>'legal_form_transformation')::BOOLEAN, FALSE)
       OR COALESCE((v_amendments->>'change_nationality')::BOOLEAN, FALSE)
       OR COALESCE((v_amendments->>'increase_obligations')::BOOLEAN, FALSE)
       OR COALESCE((v_amendments->>'dissolution_or_merger')::BOOLEAN, FALSE) THEN
        RAISE EXCEPTION 'تتضمن الجمعية تعديلاً لا يمكن ترحيله آلياً إلى أعمدة سجل الشركة الحالية.';
    END IF;

    IF COALESCE((v_amendments->>'modify_name')::BOOLEAN, FALSE) THEN
        IF NULLIF(BTRIM(v_amendments->>'new_name_ar'), '') IS NULL THEN
            RAISE EXCEPTION 'تعذر ترحيل تعديل اسم الشركة لعدم وجود الاسم الجديد.';
        END IF;
        v_company_updates := v_company_updates || jsonb_build_object('name_ar', BTRIM(v_amendments->>'new_name_ar'));
        v_amendment_types := v_amendment_types || jsonb_build_array(jsonb_build_object('type', 'modify_name', 'label', 'تعديل اسم الشركة'));
        v_summary_parts := array_append(v_summary_parts, 'تعديل اسم الشركة');
    END IF;

    IF COALESCE((v_amendments->>'modify_address')::BOOLEAN, FALSE) THEN
        IF NULLIF(BTRIM(v_amendments->>'new_address'), '') IS NULL THEN
            RAISE EXCEPTION 'تعذر ترحيل تعديل المركز الرئيسي لعدم وجود العنوان الجديد.';
        END IF;
        v_company_updates := v_company_updates || jsonb_build_object('address', BTRIM(v_amendments->>'new_address'));
        v_amendment_types := v_amendment_types || jsonb_build_array(jsonb_build_object('type', 'modify_address', 'label', 'تعديل المركز الرئيسي'));
        v_summary_parts := array_append(v_summary_parts, 'تعديل المركز الرئيسي');
    END IF;

    IF COALESCE((v_amendments->>'modify_purpose')::BOOLEAN, FALSE) THEN
        IF NULLIF(BTRIM(v_amendments->>'new_purpose_text'), '') IS NULL THEN
            RAISE EXCEPTION 'تعذر ترحيل تعديل غرض الشركة لعدم وجود الغرض الجديد.';
        END IF;
        v_company_updates := v_company_updates || jsonb_build_object('purpose_text', BTRIM(v_amendments->>'new_purpose_text'));
        v_amendment_types := v_amendment_types || jsonb_build_array(jsonb_build_object('type', 'modify_purpose', 'label', 'تعديل غرض الشركة'));
        v_summary_parts := array_append(v_summary_parts, 'تعديل غرض الشركة');
    END IF;

    IF COALESCE((v_amendments->>'modify_auditor')::BOOLEAN, FALSE) THEN
        IF NULLIF(BTRIM(v_amendments->>'new_auditor'), '') IS NULL THEN
            RAISE EXCEPTION 'تعذر ترحيل تعديل مراقب الحسابات لعدم وجود الاسم الجديد.';
        END IF;
        v_company_updates := v_company_updates || jsonb_build_object('current_auditor', BTRIM(v_amendments->>'new_auditor'));
        v_amendment_types := v_amendment_types || jsonb_build_array(jsonb_build_object('type', 'modify_auditor', 'label', 'تعديل مراقب الحسابات'));
        v_summary_parts := array_append(v_summary_parts, 'تعديل مراقب الحسابات');
    END IF;

    IF COALESCE((v_amendments->>'modify_shares')::BOOLEAN, FALSE) THEN
        v_sync_partners := TRUE;
        v_amendment_types := v_amendment_types || jsonb_build_array(jsonb_build_object('type', 'modify_shares', 'label', 'تعديل هيكل الشركاء/المساهمين'));
        v_summary_parts := array_append(v_summary_parts, 'تعديل هيكل الشركاء/المساهمين');
    END IF;
    IF COALESCE((v_amendments->>'modify_management')::BOOLEAN, FALSE) THEN
        v_sync_partners := TRUE;
        v_amendment_types := v_amendment_types || jsonb_build_array(jsonb_build_object('type', 'modify_management', 'label', 'تعديل الإدارة والتوقيع'));
        v_summary_parts := array_append(v_summary_parts, 'تعديل الإدارة والتوقيع');
    END IF;

    IF v_amendments ? 'capital_increase'
       AND jsonb_typeof(v_amendments->'capital_increase') = 'object' THEN
        v_new_share_count := (v_amendments->'capital_increase'->>'new_share_count')::INTEGER;
        v_new_share_value := (v_amendments->'capital_increase'->>'new_share_value')::NUMERIC;
        v_new_capital := (v_amendments->'capital_increase'->>'new_capital')::NUMERIC;
        IF v_new_capital <= 0
           OR v_new_share_count <= 0
           OR v_new_share_value <= 0
           OR v_new_capital <> ROUND(v_new_capital, 2)
           OR v_new_share_value <> ROUND(v_new_share_value, 2)
           OR v_new_capital <> (v_new_share_count::NUMERIC * v_new_share_value) THEN
            RAISE EXCEPTION 'بيانات زيادة رأس المال والقيمة الاسمية غير متطابقة.';
        END IF;
        v_company_updates := v_company_updates || jsonb_build_object(
            'capital', v_new_capital,
            'total_shares', v_new_share_count,
            'share_value', v_new_share_value
        );
        v_sync_partners := TRUE;
        v_amendment_types := v_amendment_types || jsonb_build_array(jsonb_build_object('type', 'capital_increase', 'label', 'زيادة رأس المال'));
        v_summary_parts := array_append(v_summary_parts, 'زيادة رأس المال');
    ELSIF COALESCE((v_amendments->>'capital_modification')::BOOLEAN, FALSE) THEN
        RAISE EXCEPTION 'لا توجد بيانات زيادة/تخفيض رأس المال المعتمدة لترحيلها إلى سجل الشركة.';
    END IF;

    IF COALESCE((v_amendments->>'has_in_kind_shares')::BOOLEAN, FALSE) THEN
        IF NOT (v_amendments ? 'capital_increase') THEN
            RAISE EXCEPTION 'لا توجد بيانات زيادة رأس مال مرتبطة بالحصة العينية لترحيلها.';
        END IF;
        v_amendment_types := v_amendment_types || jsonb_build_array(jsonb_build_object('type', 'has_in_kind_shares', 'label', 'تقديم حصة عينية'));
        v_summary_parts := array_append(v_summary_parts, 'تقديم حصة عينية');
    END IF;

    IF jsonb_array_length(v_amendment_types) = 0 THEN
        RAISE EXCEPTION 'لا توجد تعديلات مسجلة قابلة للاعتماد والترحيل من هذه الجمعية.';
    END IF;

    SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY p.created_at, p.id), '[]'::jsonb)
    INTO v_partner_rows
    FROM public.partners p
    WHERE p.company_id = v_company.id
      AND p.firm_id = v_firm_id;

    v_before_snapshot := jsonb_build_object(
        'company', to_jsonb(v_company),
        'partners', v_partner_rows
    );

    UPDATE public.companies
    SET name_ar = CASE WHEN v_company_updates ? 'name_ar' THEN v_company_updates->>'name_ar' ELSE name_ar END,
        address = CASE WHEN v_company_updates ? 'address' THEN v_company_updates->>'address' ELSE address END,
        capital = CASE WHEN v_company_updates ? 'capital' THEN (v_company_updates->>'capital')::NUMERIC(18, 2) ELSE capital END,
        total_shares = CASE WHEN v_company_updates ? 'total_shares' THEN (v_company_updates->>'total_shares')::INTEGER ELSE total_shares END,
        share_value = CASE WHEN v_company_updates ? 'share_value' THEN (v_company_updates->>'share_value')::NUMERIC(18, 2) ELSE share_value END,
        purpose_text = CASE WHEN v_company_updates ? 'purpose_text' THEN v_company_updates->>'purpose_text' ELSE purpose_text END,
        current_auditor = CASE WHEN v_company_updates ? 'current_auditor' THEN v_company_updates->>'current_auditor' ELSE current_auditor END
    WHERE id = v_company.id
      AND firm_id = v_firm_id
    RETURNING * INTO v_company;

    IF v_sync_partners THEN
        v_new_partners := v_assembly.new_partners_snapshot;
        IF jsonb_typeof(v_new_partners) <> 'array' OR jsonb_array_length(v_new_partners) = 0 THEN
            RAISE EXCEPTION 'بيانات الشركاء بعد التعديل غير صالحة.';
        END IF;

        SELECT COALESCE(SUM((value->>'shares')::BIGINT), 0)
        INTO v_actual_shares
        FROM jsonb_array_elements(v_new_partners) AS snapshot_rows(value);
        v_expected_shares := COALESCE(v_new_share_count, v_company.total_shares)::BIGINT;
        IF v_actual_shares <> v_expected_shares THEN
            RAISE EXCEPTION 'مجموع حصص الشركاء بعد التعديل لا يساوي إجمالي الحصص/الأسهم المعتمد.';
        END IF;

        FOR v_partner IN SELECT value FROM jsonb_array_elements(v_new_partners)
        LOOP
            SELECT * INTO v_partner_data
            FROM jsonb_to_record(v_partner) AS row_data(
                partner_type TEXT,
                partner_role_type TEXT,
                full_name TEXT,
                gender TEXT,
                nationality TEXT,
                is_foreign BOOLEAN,
                id_type TEXT,
                id_number TEXT,
                id_expiry_date DATE,
                birth_date DATE,
                address TEXT,
                commercial_register_number TEXT,
                legal_representative_name TEXT,
                legal_representative_title TEXT,
                legal_representative_id TEXT,
                legal_representative_nationality TEXT,
                is_beneficial_owner BOOLEAN,
                beneficial_owner_name TEXT,
                beneficial_owner_id TEXT,
                shares INTEGER,
                percentage NUMERIC(6, 3),
                is_manager BOOLEAN,
                has_full_authority BOOLEAN,
                authority_type TEXT,
                authority_details TEXT
            );

            IF NULLIF(BTRIM(v_partner_data.full_name), '') IS NULL
               OR COALESCE(v_partner_data.shares, -1) < 0
               OR COALESCE(v_partner_data.partner_type, 'natural') NOT IN ('natural', 'legal')
               OR COALESCE(v_partner_data.gender, 'male') NOT IN ('male', 'female')
               OR COALESCE(v_partner_data.authority_type, 'sole') NOT IN ('sole', 'joint', 'limited') THEN
                RAISE EXCEPTION 'بيانات أحد الشركاء أو المساهمين بعد التعديل غير صالحة.';
            END IF;

            v_snapshot_id := v_partner->>'id';
            v_partner_id := NULL;
            v_snapshot_partner_id := CASE
                WHEN v_snapshot_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                THEN v_snapshot_id::UUID
                ELSE NULL
            END;

            SELECT p.id INTO v_partner_id
            FROM public.partners p
            WHERE p.company_id = v_company.id
              AND p.firm_id = v_firm_id
              AND (
                    (v_snapshot_partner_id IS NOT NULL AND p.id = v_snapshot_partner_id)
                    OR (COALESCE(v_partner_data.partner_type, 'natural') = 'natural'
                        AND NULLIF(v_partner_data.id_number, '') IS NOT NULL
                        AND p.id_number = v_partner_data.id_number)
                    OR (COALESCE(v_partner_data.partner_type, 'natural') = 'legal'
                        AND NULLIF(v_partner_data.commercial_register_number, '') IS NOT NULL
                        AND p.commercial_register_number = v_partner_data.commercial_register_number)
                    OR (NULLIF(v_partner_data.id_number, '') IS NULL
                        AND NULLIF(v_partner_data.commercial_register_number, '') IS NULL
                        AND p.partner_type::TEXT = COALESCE(v_partner_data.partner_type, 'natural')
                        AND LOWER(p.full_name) = LOWER(v_partner_data.full_name))
              )
            ORDER BY
                CASE
                    WHEN v_snapshot_partner_id IS NOT NULL
                         AND p.id = v_snapshot_partner_id THEN 0
                    WHEN COALESCE(v_partner_data.partner_type, 'natural') = 'natural'
                         AND NULLIF(v_partner_data.id_number, '') IS NOT NULL
                         AND p.id_number = v_partner_data.id_number THEN 1
                    ELSE 2
                END,
                p.is_current DESC
            LIMIT 1
            FOR UPDATE;

            IF v_partner_id IS NULL THEN
                INSERT INTO public.partners (
                    company_id, firm_id, partner_type, partner_role_type, full_name, gender,
                    nationality, is_foreign, id_type, id_number, id_expiry_date, birth_date,
                    address, commercial_register_number, legal_representative_name,
                    legal_representative_title, legal_representative_id,
                    legal_representative_nationality, is_beneficial_owner,
                    beneficial_owner_name, beneficial_owner_id, shares, percentage,
                    is_manager, has_full_authority, authority_type, authority_details, is_current
                ) VALUES (
                    v_company.id, v_firm_id,
                    COALESCE(v_partner_data.partner_type, 'natural')::public.partner_type,
                    COALESCE(v_partner_data.partner_role_type, 'partner'),
                    BTRIM(v_partner_data.full_name),
                    COALESCE(v_partner_data.gender, 'male'),
                    COALESCE(v_partner_data.nationality, 'مصري'),
                    COALESCE(v_partner_data.is_foreign, FALSE),
                    COALESCE(v_partner_data.id_type, 'national_id'),
                    NULLIF(v_partner_data.id_number, ''),
                    v_partner_data.id_expiry_date,
                    v_partner_data.birth_date,
                    NULLIF(v_partner_data.address, ''),
                    NULLIF(v_partner_data.commercial_register_number, ''),
                    NULLIF(v_partner_data.legal_representative_name, ''),
                    NULLIF(v_partner_data.legal_representative_title, ''),
                    NULLIF(v_partner_data.legal_representative_id, ''),
                    COALESCE(v_partner_data.legal_representative_nationality, 'مصري'),
                    COALESCE(v_partner_data.is_beneficial_owner, TRUE),
                    NULLIF(v_partner_data.beneficial_owner_name, ''),
                    NULLIF(v_partner_data.beneficial_owner_id, ''),
                    COALESCE(v_partner_data.shares, 0),
                    COALESCE(v_partner_data.percentage, 0),
                    COALESCE(v_partner_data.is_manager, FALSE),
                    COALESCE(v_partner_data.has_full_authority, FALSE),
                    COALESCE(v_partner_data.authority_type, 'sole'),
                    NULLIF(v_partner_data.authority_details, ''),
                    TRUE
                )
                RETURNING id INTO v_partner_id;
            ELSE
                UPDATE public.partners
                SET partner_type = COALESCE(v_partner_data.partner_type, 'natural')::public.partner_type,
                    partner_role_type = COALESCE(v_partner_data.partner_role_type, 'partner'),
                    full_name = BTRIM(v_partner_data.full_name),
                    gender = COALESCE(v_partner_data.gender, 'male'),
                    nationality = COALESCE(v_partner_data.nationality, 'مصري'),
                    is_foreign = COALESCE(v_partner_data.is_foreign, FALSE),
                    id_type = COALESCE(v_partner_data.id_type, 'national_id'),
                    id_number = NULLIF(v_partner_data.id_number, ''),
                    id_expiry_date = v_partner_data.id_expiry_date,
                    birth_date = v_partner_data.birth_date,
                    address = NULLIF(v_partner_data.address, ''),
                    commercial_register_number = NULLIF(v_partner_data.commercial_register_number, ''),
                    legal_representative_name = NULLIF(v_partner_data.legal_representative_name, ''),
                    legal_representative_title = NULLIF(v_partner_data.legal_representative_title, ''),
                    legal_representative_id = NULLIF(v_partner_data.legal_representative_id, ''),
                    legal_representative_nationality = COALESCE(v_partner_data.legal_representative_nationality, 'مصري'),
                    is_beneficial_owner = COALESCE(v_partner_data.is_beneficial_owner, TRUE),
                    beneficial_owner_name = NULLIF(v_partner_data.beneficial_owner_name, ''),
                    beneficial_owner_id = NULLIF(v_partner_data.beneficial_owner_id, ''),
                    shares = COALESCE(v_partner_data.shares, 0),
                    percentage = COALESCE(v_partner_data.percentage, 0),
                    is_manager = COALESCE(v_partner_data.is_manager, FALSE),
                    has_full_authority = COALESCE(v_partner_data.has_full_authority, FALSE),
                    authority_type = COALESCE(v_partner_data.authority_type, 'sole'),
                    authority_details = NULLIF(v_partner_data.authority_details, ''),
                    is_current = TRUE
                WHERE id = v_partner_id
                  AND company_id = v_company.id
                  AND firm_id = v_firm_id;
            END IF;

            v_kept_partner_ids := array_append(v_kept_partner_ids, v_partner_id);
        END LOOP;

        UPDATE public.partners
        SET is_current = FALSE
        WHERE company_id = v_company.id
          AND firm_id = v_firm_id
          AND NOT (id = ANY(v_kept_partner_ids));
    END IF;

    SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY p.created_at, p.id), '[]'::jsonb)
    INTO v_partner_rows
    FROM public.partners p
    WHERE p.company_id = v_company.id
      AND p.firm_id = v_firm_id;

    v_after_snapshot := jsonb_build_object(
        'company', to_jsonb(v_company),
        'partners', v_partner_rows
    );

    INSERT INTO public.company_annotations (
        firm_id, company_id, assembly_id, annotation_date, summary_ar,
        amendment_types, before_snapshot, after_snapshot, approved_by
    ) VALUES (
        v_firm_id, v_company.id, v_assembly.id, CURRENT_DATE,
        'تم اعتماد وترحيل التعديلات التالية إلى سجل الشركة: ' || array_to_string(v_summary_parts, '، ') || '.',
        v_amendment_types, v_before_snapshot,
        v_after_snapshot, auth.uid()
    )
    RETURNING id INTO v_annotation_id;

    UPDATE public.assemblies
    SET synced_to_company_at = NOW()
    WHERE id = v_assembly.id
      AND firm_id = v_firm_id;

    RETURN jsonb_build_object(
        'already_synced', FALSE,
        'annotation_id', v_annotation_id,
        'before_snapshot', v_before_snapshot,
        'after_snapshot', v_after_snapshot
    );
END;
$$;

REVOKE ALL ON FUNCTION public.approve_and_sync_assembly(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_and_sync_assembly(UUID) TO authenticated;
