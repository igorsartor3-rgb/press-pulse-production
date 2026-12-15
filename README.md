# Press Pulse Production

Crie um dashboard moderno de monitoramento industrial para o setor de Extrusão de Alumínio. 

O aplicativo deve se conectar à tabela "producao_extrusao" do Supabase.

Quero uma interface limpa, estilo painel corporativo (Dark Mode ou Clean Professional), contendo:

1. Um cabeçalho com o título "Dashboard ESAF - Extrusão" e seletores de filtro globais no topo para: Período (Data Inicial e Final), Prensa (opções: P1, P2 ou Todas) e Turno (1, 2, 3 ou Todos).

2. Uma seção de KPIs principais (cards de resumo) exibindo:

   - Peso Bruto Total (kg)

   - Peso Líquido Total (kg)

   - Média de Produtividade da Serra (Kg/h)

   - Eficiência Média da Serra (%)

3. Uma estrutura pronta para receber gráficos e tabelas detalhadas logo abaixo.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://press-pulse-production.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/024c6e14-c816-4137-8a54-cb04c9b19252).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
