CREATE OR REPLACE VIEW public.vw_producao_calculada
WITH (security_invoker = true) AS
SELECT id,
    prensa_id,
    turno,
    produto,
    op,
    unidade_negocio,
    ferramenta,
    ferramenta_base,
    liga,
    tipo_perfil,
    real_perc,
    vida_util_ferramenta,
    data_apontamento,
    data_sequencia,
    cor,
    fusao,
    hora,
    tarugo_1_qtd,
    tarugo_2_qtd,
    tempo_min,
    peso_bruto_kg,
    peso_liquido_kg,
    peso_liquido_nominal_kg,
    prod_prensa_kgh,
    CASE
        WHEN tempo_min > 0 THEN round(peso_liquido_kg * 60.0 / tempo_min::numeric, 2)
        ELSE 0::numeric
    END AS prod_serra_kgh,
    "timestamp",
    CASE
        WHEN data_apontamento ~ '^\d{2}/\d{2}/\d{4}$' THEN to_date(data_apontamento, 'DD/MM/YYYY')
        WHEN data_apontamento ~ '^\d{4}-\d{2}-\d{2}' THEN to_date(left(data_apontamento, 10), 'YYYY-MM-DD')
        ELSE NULL::date
    END AS data_producao
FROM public.producao_extrusao;

REVOKE ALL ON public.vw_producao_calculada FROM anon, authenticated;
GRANT SELECT ON public.vw_producao_calculada TO anon, authenticated;
GRANT ALL ON public.vw_producao_calculada TO service_role;