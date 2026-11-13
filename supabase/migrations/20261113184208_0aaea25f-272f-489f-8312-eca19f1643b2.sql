ALTER TABLE public.producao_extrusao ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.producao_extrusao FROM anon, authenticated;
GRANT SELECT ON public.producao_extrusao TO anon, authenticated;
GRANT ALL ON public.producao_extrusao TO service_role;

DROP POLICY IF EXISTS "Leitura pública da produção" ON public.producao_extrusao;
CREATE POLICY "Leitura pública da produção"
ON public.producao_extrusao
FOR SELECT
TO anon, authenticated
USING (true);

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.vw_producao_extrusao FROM anon, authenticated;
GRANT SELECT ON public.vw_producao_extrusao TO anon, authenticated;