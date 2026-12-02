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
- Plataformas-alvo: Android e iOS. Web não é suportada (expo-sqlite exige wasm e o mapa usa
  react-native-maps); não corrigir o bundle web sem pedido explícito.
- Persistência: expo-sqlite (dados) e expo-sqlite/kv-store (configurações)
- Mapa: react-native-maps | Localização: expo-location
- Geocodificação: Nominatim (OpenStreetMap) | Rotas: OSRM — APIs gratuitas, sem chave

## Serviços externos
As APIs gratuitas são chamadas com as mesmas proteções (src/lib/http.ts): User-Agent do app,
no máximo 1 requisição por segundo por serviço, tempo máximo de espera, cache em memória e
erros com mensagem em português.

- **Busca de endereço** (src/lib/geocoding.ts): Nominatim, só quando o usuário toca em "Buscar".
- **Rotas** (src/lib/routing.ts): servidor público do OSRM (router.project-osrm.org).
  - É um servidor de **demonstração**: sem garantia de disponibilidade, sem SLA e **sem dados de
    trânsito** (o tempo é de via livre; o app avisa "Tempo sem considerar o trânsito").
  - Serve ao portfólio. Em produção, troca-se o provedor: as telas só conhecem a interface
    `RouteProvider`, então basta implementar outra (OpenRouteService, Mapbox, OSRM próprio) e
    trocar `routeProvider` no fim de src/lib/routing.ts.
  - Política de uso: https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server
- **Mapa**: react-native-maps, incluído no Expo Go (Google Maps no Android, Apple Maps no iOS),
  sem chave para testar. Para publicar nas lojas com Google Maps, é preciso uma chave de API no
  plugin `react-native-maps` do app.json (veja a doc do SDK 58: sdk/map-view).
- Atribuição obrigatória: "© colaboradores do OpenStreetMap" onde aparecem endereços ou rotas.

## Dados locais (SQLite)
- Migrações em src/db/migrations.ts: só acrescentar no fim da lista, nunca alterar uma publicada.
- **Dinheiro sempre em centavos inteiros** (colunas `*_centavos`), garantido também por
  `CHECK (typeof(x) = 'integer')` no banco. Conversões de/para reais ficam em src/lib/currency.ts.
- **Viagens (`trips`) guardam só os nomes de origem e destino**, copiados no registro, nunca
  coordenadas: o histórico continua legível se um local for excluído e o app não guarda
  trajetos do usuário.
- Datas em ISO 8601 UTC; meses e dias calculados no fuso do aparelho (src/lib/calendar.ts).
- Dados de demonstração ficam marcados (`exemplo = 1`) e podem ser apagados sem tocar nos reais.

## Comparador — premissas (estimativas ajustáveis)
A comparação (src/lib/comparador.ts) parte só da rota de carro (distância e duração sem
trânsito) e dos Ajustes. Os números abaixo são estimativas, não dados reais; ficam em
constantes nomeadas para serem calibrados (ou trocados por dados de verdade) depois.

- **Trânsito**: duração sem trânsito × fator do horário (pico 1,6; fora do pico 1,15; picos
  06:30–08:30 e 17:00–19:30, com o início dentro do pico e o fim fora). Tudo editável em Ajustes.
- **Ônibus**: sem dados de linhas, o trajeto leva **1,5×** o tempo do carro com trânsito, por
  causa das paradas (`FATOR_PARADAS_ONIBUS`), mais caminhada e espera no ponto. Custa uma
  tarifa; com baldeação pode haver outra (o app avisa).
- **Moto por app**: sofre só **40%** do atraso do trânsito (`ATRASO_TRANSITO_MOTO`):
  duração × (1 + (fator − 1) × 0,4).
- **Apps**: bandeirada + km × R$/km + minutos (com trânsito) × R$/min, com corrida mínima. O
  preço aparece como faixa de **−10% a +25%** (`FAIXA_APP`), pela tarifa dinâmica, sem ficar
  abaixo da corrida mínima.
- **Classificação**: custo e tempo normalizados de 0 a 1 e combinados pela preferência
  Economia ↔ Rapidez (0 = só economia, 1 = só rapidez). Empates (no centavo e no minuto) dão
  o selo a todos os empatados.
- **Projeção mensal**: custo da viagem × 2 (ida e volta, com a volta igual à ida) × dias por
  mês (padrão 22).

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
