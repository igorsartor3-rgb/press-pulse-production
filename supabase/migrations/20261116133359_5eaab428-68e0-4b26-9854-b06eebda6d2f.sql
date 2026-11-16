CREATE OR REPLACE VIEW public.vw_producao_extrusao
WITH (security_invoker = true) AS
SELECT
  p.*,
  CASE
    WHEN p.data_apontamento ~ '^\d{2}/\d{2}/\d{4}$' THEN to_date(p.data_apontamento, 'DD/MM/YYYY')
    WHEN p.data_apontamento ~ '^\d{4}-\d{2}-\d{2}' THEN to_date(left(p.data_apontamento, 10), 'YYYY-MM-DD')
    ELSE NULL
  END AS data_producao
FROM public.producao_extrusao p;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.vw_producao_extrusao FROM anon, authenticated;
GRANT SELECT ON public.vw_producao_extrusao TO anon, authenticated;
GRANT ALL ON public.vw_producao_extrusao TO service_role;