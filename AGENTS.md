<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Production data is read only through server functions in `src/lib/producao.functions.ts` (service-role client inside handlers); anon/authenticated have no grants or policies on the table or views, so the public key can't read the DB directly. Don't add a public SELECT policy back.
- Dashboard reads production data from the `vw_producao_calculada` view (recalculated per-record `prod_serra_kgh`, plus `timestamp` and a real `data_producao` date parsed from text `data_apontamento`), never filtering dates on the raw text column — text dates can't be range-filtered.
- KPI math lives in pure functions in `src/lib/extrusao.ts` with tests beside it, so formulas stay verifiable and reusable by future charts.
- Global filters live in URL search params on `/` (validated by `parseFiltros`), so views are shareable. Only the date range is queried (loader prefetches per range); all categorical filters (including profile type and business unit) are normalized and applied in memory via `aplicarFiltros`/`opcoesCascata`, so filters react instantly and cascade.
- `data_producao` in both views (`vw_producao_calculada`, `vw_producao_extrusao`) must parse every `data_apontamento` format the import script writes (dd/mm/yyyy and yyyy-mm-dd seen so far), or dates silently become null.
- The PDF summary is built from data with jsPDF + autotable in `src/lib/relatorio-pdf.ts`, loaded via dynamic import from the export dialog, so it stays out of SSR and the main bundle and isn't a DOM screenshot.

- Screen and PDF production charts share `producaoComProdutividade`; volume uses the selected weight metric, while each press productivity always uses net weight and time to prevent formula drift.
- KPI interactions use `KpiFiltroCard` to offer explicit category selectors while preserving aggregate totals; this avoids assigning arbitrary categories to metrics.
