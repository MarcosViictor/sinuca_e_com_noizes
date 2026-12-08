# Sinuca é com Noizes (PWA)

Aplicação web progressiva (PWA) mobile-first para registro gamificado de partidas de sinuca em duplas (2x2).

## Regras de Negócio

- **Vitória normal**: `+1 pt` para cada vencedor e `+1 pt` no ranking da dupla.
- **Derrota normal**: `0 pt`.
- **Vitória de Capote**: `+3 pts` para cada vencedor e limpa todas as marcas de capote ativas deles.
- **Derrota de Capote**: `-7 pts` para cada perdedor + **marca de capote ativa por 1 ano** (só sai antes se o jogador aplicar um capote).
- **Fluxo da Roda**: mesário abre a roda, registra quantas partidas quiser em rascunho (`draft`) e clica em **Finalizar e computar** para gravar pontos e marcas atomicamente.
- **Rankings**: Individual e Duplas com filtros `Mensal`, `Anual` e `Hoje`.
- **Desempate**: maior pontuação → mais vitórias → mais vitórias de capote → menos capotes sofridos → maior aproveitamento.
- **Soft Delete (Estorno)**: partidas canceladas recebem `canceled_at` e revertem pontos e marcas de capote.

## Acesso: Visitante vs Mesário

- **Sem login (Visitante)**: acesso somente leitura aos Rankings e Mural de Capotes.
- **Com login (Mesário)**: inicia rodas, cadastra/edita jogadores e fotos, registra partidas, estorna lançamentos, exporta backup `.json` e finaliza a roda.

## Configuração do Supabase (Banco Virgem)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Abra o **SQL Editor**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run** (cria tabelas, RLS, RPCs, views e o bucket `avatars` no Storage).
3. Em **Authentication → Providers → Email**, desative **Allow new users to sign up** e crie os logins dos mesários manualmente em **Authentication → Users → Add user**.
4. Copie `.env.example` para `.env` (local) ou configure no painel de deploy (Vercel / Cloudflare Pages):
   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-anon-publica
   ```

## Keep-Alive do Supabase Free

O workflow `.github/workflows/supabase-keepalive.yml` executa uma consulta leve a cada 5 dias para evitar pausa por inatividade. Adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em **Settings → Secrets and variables → Actions** no GitHub.

## Desenvolvimento e Testes

```bash
npm install
npm run dev
npm test
npm run build
```
