DROP POLICY IF EXISTS "Leitura pública da produção" ON public.producao_extrusao;

REVOKE ALL ON public.producao_extrusao FROM anon, authenticated;
REVOKE ALL ON public.vw_producao_calculada FROM anon, authenticated;
REVOKE ALL ON public.vw_producao_extrusao FROM anon, authenticated;

GRANT ALL ON public.producao_extrusao TO service_role;
GRANT SELECT ON public.vw_producao_calculada TO service_role;
GRANT SELECT ON public.vw_producao_extrusao TO service_role;

ALTER TABLE public.producao_extrusao ENABLE ROW LEVEL SECURITY;