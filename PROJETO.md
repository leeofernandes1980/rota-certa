# Rota Certa — contexto do projeto
App mobile (Android e iOS) de locomoção urbana, projeto de portfólio profissional.
Cidade de referência: Manaus/AM, mas o app deve funcionar em qualquer cidade.

## Objetivo
Ajudar o usuário a decidir como ir de A até B comparando custo e tempo entre:
carro próprio, ônibus, app de corrida (carro) e moto por app.
Também registrar os deslocamentos e mostrar quanto ele gasta com transporte por mês.

## Stack
- Expo SDK 58 + React Native + TypeScript (strict) + Expo Router (rotas em src/app)
- Testes no Expo Go (não usar libs que exijam development build sem avisar antes)
- Persistência: expo-sqlite (dados) e expo-sqlite/kv-store (configurações)
- Mapa: react-native-maps | Localização: expo-location
- Geocodificação: Nominatim (OpenStreetMap) | Rotas: OSRM — APIs gratuitas, sem chave

## Regras de código
- Siga o AGENTS.md e consulte a documentação versionada do Expo antes de usar qualquer API
- Interface 100% em português do Brasil; valores em R$ formatados com Intl (pt-BR)
- Lógica de negócio (cálculos) em src/lib, pura e testável, separada das telas
- Componentes reutilizáveis em src/components; sem código fora de tela dentro de src/app
- Suporte a modo claro e escuro usando src/constants/theme.ts
- Antes de concluir qualquer tarefa: rodar `npx tsc --noEmit` e `npx expo lint` sem erros
- Toda lógica nova em src/lib e src/db deve vir com testes no repositório; rodar npm test antes de concluir.
- No terminal do Windows (PowerShell) use npm.cmd e npx.cmd

## Git e GitHub — fluxo obrigatório
Você (agente) cuida de todo o Git. Use o terminal com git e GitHub CLI (gh).

### Pode fazer SEM perguntar
- `git status`, `git diff`, `git log`, `git pull`, `git fetch`
- Criar branch por fase: `feat/fase-N-descricao-curta` (ex.: feat/fase-2-ajustes)
- `git add` e `git commit` ao concluir cada etapa que passou no tsc e no lint
- Mensagens em Conventional Commits em português
  (ex.: "feat: adiciona tela de ajustes", "fix: corrige cálculo da tarifa", "docs: atualiza README")
- Criar o repositório no GitHub se ele ainda não existir, SEMPRE PRIVADO:
  `gh repo create rota-certa --private --source=. --remote=origin --description "App de locomoção urbana: compara custo e tempo entre carro, ônibus e apps de corrida"`
  (sem a flag --push)

### SEMPRE perguntar antes e esperar meu "ok" explícito
- Qualquer `git push`
- Abrir Pull Request (`gh pr create`)
- Merge de PR (`gh pr merge`)
- Qualquer comando destrutivo: `git push --force`, `git reset --hard`, `git rebase`,
  apagar branch remota, alterar visibilidade do repositório

Ao pedir autorização, mostre: branch atual, lista dos commits que vão subir
(`git log origin/main..HEAD --oneline`) e o título/descrição do PR.

### Nunca
- Tornar o repositório público
- Commitar segredos (.env, chaves de API, credenciais). Garanta que .env* está no .gitignore

### Ao terminar cada fase
1. Rodar tsc e lint
2. Commitar na branch da fase
3. Me perguntar: "Posso fazer push da branch X e abrir PR para main?"
4. Após o merge autorizado: voltar para main e rodar `git pull`
5. Após o merge confirmado e o git pull, comparar a branch da fase com a main
   (git diff main feat/fase-N-...) e, se não houver diferença, apagar a branch local
   com git branch -D sem perguntar.
