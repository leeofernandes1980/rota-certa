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
- **Rotas** (src/lib/routing.ts): servidor público do OSRM (router.project-osrm.org). O pedido
  inclui os passos da rota (`steps=true`), de onde saem os nomes das ruas.
  - É um servidor de **demonstração**: sem garantia de disponibilidade, sem SLA e **sem dados de
    trânsito** (o tempo é de via livre; o app avisa "Tempo sem considerar o trânsito").
  - Serve ao portfólio. Em produção, troca-se o provedor: as telas só conhecem a interface
    `RouteProvider`, então basta implementar outra (OpenRouteService, Mapbox, OSRM próprio) e
    trocar `routeProvider` no fim de src/lib/routing.ts.
  - Política de uso: https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server
- **Mapa**: react-native-maps, incluído no Expo Go (Google Maps no Android, Apple Maps no iOS),
  sem chave para testar. No app compilado, o Android precisa de chave; veja "Chave do Google
  Maps" abaixo.
- **Atalhos do ônibus** (src/lib/onibus-links.ts): só abrem outros apps, sem integração de dados.
  - "Ver linhas de ônibus" abre o Google Maps em modo transporte público pelo link documentado
    (Maps URLs, sem chave). Como a origem e o destino vão no link, o app avisa antes da primeira
    vez e só abre depois do aceite.
  - "Previsão em tempo real" abre o app da cidade (em Manaus, o Cadê Meu Ônibus). No Android, pelo
    pacote, com expo-intent-launcher (incluído no Expo Go); se não der, a Play Store. O Android 11+
    só deixa abrir pacotes declarados em `manifestQueries` (expo-build-properties, no app.json),
    o que vale no app compilado. No Expo Go (Android), testado em 02/12/2026, o botão abriu o
    Cadê Meu Ônibus instalado. No iOS o app não publica um link
    próprio: o botão abre a App Store, que mostra "Abrir" se ele estiver instalado.
- **Apps de corrida** (src/lib/apps-de-corrida.ts): botões "Conferir preço no [app]" nos cartões
  de carro e moto por app, só para os apps marcados em Ajustes (padrão: Uber e 99). Só abrem
  os apps: **nada de API de preço nem raspagem** (os termos da API do Uber proíbem usá-la para
  comparar preços com concorrentes).
  - Uber: link universal `https://m.uber.com/ul/?action=setPickup` com `pickup[...]` e
    `dropoff[...]` (latitude, longitude, nickname e formatted_address; coordenadas com 6 casas e
    ponto decimal). "Minha localização" vira `pickup=my_location`. O destino só aparece no app
    com nickname ou formatted_address, por isso o nickname cai para o endereço ou as
    coordenadas. **Nunca usar `client_id`**: o repositório é público e o Uber proíbe expor
    credenciais em código aberto.
  - 99 (`com.taxis99`) e inDrive (`sinet.startup.inDriver`): não publicam link com destino. O
    endereço do destino vai para a área de transferência (expo-clipboard), o app avisa
    "Endereço copiado: <endereço resumido>. Toque em “Para onde?” e cole." e abre o app pelo
    pacote (declarado em `manifestQueries`); sem o app, a Play Store. No iOS só copia e o aviso
    pede para abrir o app ("Abra a 99, toque em…"). O aviso fica 10 s na tela
    (`DURACAO_AVISO_COPIA_MS`) e é anunciado pelo leitor de tela; o resumo usa as duas primeiras
    partes do endereço, com até 48 caracteres.
  - O que é copiado: o endereço; sem ele, o nome com a cidade da viagem ("Trabalho, Manaus");
    fora das cidades configuradas, nada: o app avisa para digitar o destino (o nome sozinho
    levaria a outro lugar).
  - Os pontos saem da rota da Comparar (`pontosDaCorrida`), que lê **todos** os parâmetros da
    Rota com `readComparisonParams` (src/lib/route-endpoints.ts), sem lista à mão na tela: a
    Fase 9a teve um bug em que a tela não repassava os endereços e a origem atual (a 99 recebia
    o nome do local; o Uber, sem `formatted_address`). O teste "da tela Rota ao app de corrida"
    cobre esse caminho.
  - Antes da primeira vez, aviso "A origem e o destino serão enviados ao app escolhido."
    (src/lib/aviso-unico.ts, o mesmo mecanismo do Google Maps).
  - **O link não vai para log nenhum** (nem em desenvolvimento): ele leva a rota do usuário. A
    montagem é coberta pelos testes; no aparelho, o intent aparece no logcat do sistema
    (`adb logcat -d | Select-String "m.uber.com"`).
  - Pacotes conferidos na Play Store em 04/12/2026. A documentação atual do Uber não mostra mais
    o `m.uber.com/ul`; o formato segue a especificação desta fase (conferir no aparelho a cada
    build).
- Atribuição obrigatória: "© colaboradores do OpenStreetMap" onde aparecem endereços ou rotas.
- **Política de privacidade**: [docs/privacidade.md](docs/privacidade.md), aberta no GitHub por
  Ajustes → "Sobre o app" (`URL_POLITICA_PRIVACIDADE`, src/constants/app.ts). Ao mudar um serviço
  externo, os dados enviados ou as permissões, atualize a política.

## Dados locais (SQLite)
- Migrações em src/db/migrations.ts: só acrescentar no fim da lista, nunca alterar uma publicada.
- **Dinheiro sempre em centavos inteiros** (colunas `*_centavos`), garantido também por
  `CHECK (typeof(x) = 'integer')` no banco. Conversões de/para reais ficam em src/lib/currency.ts.
- **Viagens (`trips`) guardam só os nomes de origem e destino**, copiados no registro, nunca
  coordenadas: o histórico continua legível se um local for excluído e o app não guarda
  trajetos do usuário. As coordenadas só passam entre as telas Rota, Comparar e Registrar, para
  a estimativa saber o sentido da viagem.
- **Ajustes salvos têm versão** (`SETTINGS_VERSION` em src/lib/settings.ts). O app salva todos os
  ajustes juntos; por isso, ao mudar um padrão ou um campo, aumente a versão e escreva a migração,
  tratando como "não mudado" o campo igual ao padrão antigo.
  Um grupo novo (como `rideApps`) não exige versão nova: sem o campo salvo, vale o padrão.
- **Cotações (`quotes`, migração 4)**: o preço que o usuário viu no app de corrida, registrado
  em "Quanto deu no [app]?" ao voltar para o Rota Certa (src/lib/cotacoes.ts). O cartão só
  aparece se houver uma pendência (app, modo, rota e horário) criada pelo botão "Conferir
  preço" e o Rota Certa tiver ido ao segundo plano e voltado; não a cada volta ao primeiro
  plano. A pendência vence em 30 minutos e é limpa ao salvar ou ignorar. Colunas: id, criado_em, app, modo (`app_carro` ou
  `app_moto`), distancia_m, duracao_s, horario (minutos do dia), valor_centavos e
  estimativa_centavos (o valor central estimado da corrida inteira). **Sem coordenadas**: a rota
  é identificada pela distância e pela duração sem trânsito. A Comparar mostra "Cotado agora"
  com a cotação mais nova de cada app na mesma rota e no mesmo modo, até 15 minutos.
  - **Migração 5** acrescenta `exemplo` (0 ou 1, como em `trips`) e `viagem_s`: os segundos de
    viagem com trânsito, sem a espera pelo motorista, que são os minutos da fórmula da tarifa.
    Sem eles a calibração não teria o tempo de cada corrida (a duração gravada é a sem
    trânsito). As cotações da versão 4 ficam com `viagem_s` nulo e fora da calibração.
  - Ajustes → **Minhas cotações** (src/app/cotacoes.tsx) lista, corrige o valor, exclui uma ou
    todas e exporta em CSV (`gerarCsvCotacoes`, mesmas regras do CSV de viagens).
- **Telas abertas recarregam sozinhas**: os hooks (use-trips, use-places, use-quotes) ouvem a
  tabela com `ouvirTabela` (src/db/ouvir-tabela.ts), que junta o `addDatabaseChangeListener` do
  expo-sqlite e o aviso `mudancasNoBanco` (src/db/avisos.ts). O listener pode avisar por linha
  antes do commit de `withExclusiveTransactionAsync` (que grava em outra conexão), e `DELETE`
  sem `WHERE` pode pular o update hook pela otimização de truncate do SQLite. Quem grava chama
  `mudancasNoBanco.avisar([...])` depois de concluir (gerar e apagar dados de exemplo, excluir
  todas as cotações). Gravação nova nesses moldes deve avisar também. `useObservedQuery`
  enfileira essas leituras por conexão: em WAL, um cursor aberto antes do commit pode manter
  os dados antigos para outros SELECTs na mesma conexão. A recarga espera o cursor fechar
  e só publica o resultado da consulta mais recente de cada assinante.
- Datas em ISO 8601 UTC; meses e dias calculados no fuso do aparelho (src/lib/calendar.ts).
- Dados de demonstração ficam marcados (`exemplo = 1`, em `trips`, desde a versão 3 em
  `places` e desde a versão 5 em `quotes`) e podem ser apagados sem tocar nos reais. Viagens
  (src/lib/demo-trips.ts), locais (src/lib/demo-places.ts) e cotações (src/lib/demo-quotes.ts)
  são gerados e apagados juntos, numa transação só (src/db/demo-data.ts). As 26 cotações de
  exemplo saem de uma tarifa conhecida (3,50 + 1,75/km + 0,22/min), com tarifa dinâmica só nos
  picos dos dias úteis (+10% às 7h, +20% às 17h, +4% às 18h), a 99 8% abaixo do Uber, ruído de
  ±1% e 1 valor fora do padrão (× 2,5), com semente fixa: os prints mostram a calibração de nível 2, o comparativo por app e a dica de horário.
  Os locais de exemplo ficam em pontos públicos de Manaus (Arena da Amazônia, Teatro Amazonas,
  Parque do Mindu), para os prints nunca mostrarem endereços reais; se o usuário já tem Casa ou
  Trabalho, o de exemplo entra como "Outro".

## Comparador — premissas (estimativas ajustáveis)
A comparação (src/lib/comparador.ts) parte só da rota de carro (distância e duração sem
trânsito) e dos Ajustes. Os números abaixo são estimativas, não dados reais; ficam em
constantes nomeadas para serem calibrados (ou trocados por dados de verdade) depois.

- **Trânsito**: duração sem trânsito × fator do horário e do sentido (pico 1,6; contrafluxo 1,25;
  fora do pico 1,15; picos 07:00–09:00 e 17:00–19:00, com o início dentro do pico e o fim fora).
  Tudo editável em Ajustes. Veja "Pico com sentido" abaixo.
- **Ônibus**: sem dados de linhas, o trajeto leva **1,5×** o tempo do carro com trânsito, por
  causa das paradas (`FATOR_PARADAS_ONIBUS`), mais caminhada (padrão 6 min) e espera no ponto
  (veja "Espera do ônibus"). Custa uma tarifa; com baldeação pode haver outra (o app avisa).
- **Moto por app**: sofre só **40%** do atraso do trânsito (`ATRASO_TRANSITO_MOTO`):
  duração × (1 + (fator − 1) × 0,4).
- **Apps**: bandeirada + km × R$/km + minutos (com trânsito) × R$/min, com corrida mínima. O
  preço aparece como faixa de **−10% a +25%** (`FAIXA_APP`), pela tarifa dinâmica, sem ficar
  abaixo da corrida mínima.
- **Classificação**: custo e tempo normalizados de 0 a 1 e combinados pela preferência
  Economia ↔ Rapidez (0 = só economia, 1 = só rapidez). Empates (no centavo e no minuto) dão
  o selo a todos os empatados.
- **Dividir a corrida** (1 a 4 pessoas, estado da tela, não salvo): carro próprio e carro por
  app são divididos, e o cartão mostra também o total. Ônibus é sempre por pessoa (cada um paga
  a tarifa) e **moto por app também** (leva um passageiro só: cada pessoa pega a sua). A
  classificação, o gráfico e a projeção mensal usam o custo por pessoa.
- **Projeção mensal**: custo da viagem × 2 (ida e volta, com a volta igual à ida) × dias por
  mês (padrão 22).

## Orçamento mensal de apps (src/lib/orcamento.ts)
- Ajustes → "Orçamento mensal de apps": grupo `appBudget` (`enabled`, `monthlyCentavos`),
  **desligado por padrão**, valor em centavos inteiros (R$ 1,00 a R$ 100.000,00). É um grupo
  novo: não exigiu versão nova dos ajustes.
- **Gasto do mês** = viagens `app_carro` e `app_moto` do mês do calendário do aparelho (o mesmo
  de todo o histórico; o aparelho de referência está em America/Manaus), com o valor pago
  quando informado e a estimativa quando não. O cartão mostra as duas partes à parte.
- **Níveis**: normal abaixo de 80%, alerta a partir de 80% (`PERCENTUAL_ALERTA`) e excedido a
  partir de 100% (`PERCENTUAL_EXCEDIDO`), comparados em inteiros (79,9% ainda é normal). O
  percentual exibido arredonda para baixo (99,6% aparece como 99%). Cor neutra
  (`textSecondary`) → `warning` → `danger`, sempre com o nível também em texto. Aviso **só
  dentro do app**: nada de notificação nem permissão nova.
- **Projeção**: ritmo = gasto ÷ dias decorridos (contando hoje); o fechamento usa
  `projetarPeloRitmo` (src/lib/insights.ts), o mesmo cálculo de "No ritmo atual, o mês deve
  fechar em…". Só aparece a partir do 5º dia (`DIA_MINIMO_PROJECAO`) **ou** com 3 corridas de
  app no mês (`MIN_VIAGENS_PROJECAO_ORCAMENTO`), e nunca sem corridas. Se o ritmo passa do
  orçamento: "No ritmo atual, você passa do orçamento no dia X", com X o primeiro dia em que
  ritmo × dia > orçamento (fechar exatamente no orçamento não é passar). Senão, ou se o
  orçamento já foi atingido: "No ritmo atual, você fecha o mês em R$ Y".
- **Comparar**: com o orçamento ligado, os cartões de app mostram "Esta corrida leva você a N%
  do orçamento do mês" = (gasto do mês + custo central da corrida **por pessoa**) ÷ orçamento.
- O cartão do Histórico só aparece no mês em andamento.

## Calibração

As cotações reais ajustam a estimativa dos apps de corrida (src/lib/calibracao.ts, estatística
em src/lib/estatistica.ts; tudo puro, sem dependência nova). Tela: Ajustes → Calibrar tarifas.
Cada modo (carro por app, moto por app) é calibrado à parte.

### Decisão de modelagem: pico é tarifa dinâmica, não tarifa
No pico o trânsito alonga a corrida **e** a tarifa dinâmica sobe ao mesmo tempo. Uma regressão
com todas as cotações atribui a dinâmica ao R$/min: na primeira versão desta fase, os dados de
exemplo davam 0,36/min para uma tarifa real de 0,21/min (+71%), e esse valor iria para os
Ajustes. Por isso:
- A **tarifa base** (nível 2: bandeirada, R$/km e R$/min) é ajustada **só com as cotações fora
  dos horários de pico** dos Ajustes (padrão 07:00–09:00 e 17:00–19:00), com a mesma regra
  semiaberta do comparador (`isHorarioDePico`: o início conta como pico, o fim não). Vale para
  dias úteis e fim de semana, como no comparador.
- O **pico** aparece à parte, como dinâmica: "No pico, suas corridas saem X% acima da base
  (N corridas)" = mediana(valor ÷ previsão da base) no pico ÷ a mesma mediana fora do pico − 1
  (`DinamicaNoPico`), a estatística do "Quando sai mais caro" (mediana da razão, mínimo de
  `MIN_COTACOES_POR_FAIXA` = 3 cotações em cada grupo). Sem nível 2, a base é a estimativa dos
  ajustes atuais (a divisão pela mediana fora do pico normaliza). Não altera os Ajustes: o
  comparador já mostra os apps como faixa de −10% a +25%.
- O **nível 1** continua usando todas as cotações válidas: é um fator médio, sem pretensão de
  separar componentes.
- Teste com dados sintéticos com dinâmica de +25% no pico e corridas 50% mais lentas no pico
  (tarifa real 3,20 + 1,62/km + 0,21/min, ruído de ±0,5%): o nível 2 recupera
  **3,231 + 1,624/km + 0,2070/min** e o pico sai **+25,1%**. Com todas as cotações juntas, a
  mesma regressão daria **0,515/min** (o teste confere que fica acima de 1,4 × 0,21).

### Diferença entre apps
Se um app mais barato aparece mais em corridas rápidas (ou lentas), a regressão confunde o
desconto do app com o R$/min. Antes do nível 2, cada valor é dividido pelo fator do seu app
(`normalizarPorApp`: mediana de valor ÷ previsto no app sobre a de todas), em 3 iterações de
regressão → fatores → regressão. A tarifa fica no nível de um app típico das suas corridas.
Apps com menos de 3 cotações ficam com fator 1; com um app só, o fator é 1 e os valores não
mudam. Os fatores são medidos só entre as cotações fora do pico (as mesmas da regressão), então
a dinâmica do pico não entra no fator de nenhum app. A previsão da validação não usa o app (os
Ajustes têm uma tarifa só).
- Teste: a 99 10% mais barata em 3 das 5 corridas rápidas e 2 das 7 lentas. Com a
  normalização, 3,206 + 1,614/km + 0,2084/min (real 3,20 + 1,62 + 0,21); sem ela, 0,309/min.
- Se um app aparecesse **só** nas corridas rápidas, desconto e R$/min seriam indistinguíveis:
  nenhum método separa os dois, e a validação leave-one-out é a proteção.

### Pontos usados
- Saem do cálculo as cotações **sem `viagem_s`** (gravadas antes da migração 5) e as em que a
  estimativa com os ajustes atuais cai na **corrida mínima**: o preço delas não informa
  bandeirada, R$/km nem R$/min.
- A estimativa é recalculada com os ajustes **atuais** (`bandeirada + km × R$/km + min ×
  R$/min`), não a gravada na hora: depois de uma atualização, a comparação continua justa.

### Níveis
| Nível | Quando | Modelo | Ao atualizar |
| --- | --- | --- | --- |
| 0 | menos de `MIN_COTACOES_NIVEL_1` = 5 válidas | nenhum | nada |
| 1 | 5 ou mais (pico e fora do pico) | fator pessoal = mediana(valor ÷ estimativa) | multiplica bandeirada, R$/km e R$/min |
| 2 | `MIN_COTACOES_NIVEL_2` = 8 ou mais **fora do pico**, com dados variados | valor = bandeirada + a·km + b·min | substitui os três |

- **Dados variados** (sobre as cotações fora do pico): amplitude de distância ≥
  `AMPLITUDE_MINIMA_KM` = 5 km **e** número de condição da matriz de projeto [1, km, min] <
  `CONDICAO_MAXIMA` = 30. O número de condição é √(λmáx/λmín) de XᵀX com as colunas
  normalizadas (norma 1), autovalores por Jacobi. Com ritmo quase fixo (min/km), km e minutos
  andam juntos e o número passa de 80; com corridas de ritmos variados fica entre 10 e 20.
- O nível 2 exige 8 cotações, não 5: com 3 parâmetros, 5 pontos deixam 2 graus de liberdade, e
  o corte de outliers e o leave-one-out (que ajusta com uma a menos) ficam instáveis.
- **Coeficientes não negativos** (NNLS por subconjuntos ativos): com 3 parâmetros há 2³ − 1 = 7
  subconjuntos; para cada um, mínimos quadrados só com as colunas dele (as outras valem 0); fica
  o de menor soma dos quadrados entre os que dão todos os coeficientes ≥ 0. Exato e simples de
  conferir, ao contrário de um método iterativo. Se o R$/km sair 0 (os Ajustes exigem R$/km > 0),
  fica o nível 1.
- A corrida mínima e a espera pelo motorista nunca mudam. Valores arredondados aos centavos.

### Robustez (outliers)
Ajusta, calcula os resíduos **relativos** (valor ÷ previsto − 1; no nível 1, a razão
valor ÷ estimativa), marca como fora do padrão quem fica além de ±`LIMITE_OUTLIER_MAD` = 3 MAD
escalonados (× 1,4826, equivalente ao desvio-padrão numa normal) da mediana, e reajusta **uma
vez** sem eles. A dispersão tem piso de `PISO_DISPERSAO_RELATIVA` = 5%: com dados quase
perfeitos, o MAD seria minúsculo e marcaria variações normais (ex.: um app 8% mais barato).
- No nível 1 o corte é feito **dentro de cada grupo** (pico e fora do pico): a dinâmica desloca
  a razão do grupo inteiro, e um corte único marcaria o grupo menor como fora do padrão. No
  nível 2, as cotações fora do pico são julgadas pela regressão e as do pico, pelo fator.
- Por que resíduo relativo: com o absoluto, as corridas longas (R$ 40, R$ 50) tinham resíduos
  maiores só pelo tamanho e eram marcadas por engano.
- Por que corte por MAD e não Huber/IRLS: dá uma lista clara de "cotações fora do padrão" para
  mostrar em Minhas cotações, e é conferível à mão. Um valor × 10 não desloca o ajuste (teste).

### Validação leave-one-out
Cada cotação é prevista por um modelo ajustado **sem ela** (no mesmo nível do ajuste completo,
ou no nível 1 se sem ela os dados perderem a variedade), **no domínio do modelo**: só as
cotações fora do pico no nível 2 (a tarifa base não pretende prever o pico); todas no nível 1.
Compara-se o MAPE (erro absoluto médio percentual) dessas previsões com o dos ajustes atuais,
nas mesmas cotações (fora os outliers, que dominariam as duas médias). Só sugere atualizar se
MAPE calibrado ≤ MAPE atual × (1 − `MELHORA_MINIMA_RELATIVA`), com `MELHORA_MINIMA_RELATIVA` =
0,1 (10% relativos). "Atualizar ajustes" pede confirmação e guarda os valores anteriores no
kv-store (`calibracao-tarifas-anteriores.v1`, por modo) para o "Desfazer".

Nos dados de exemplo (26 cotações, 14 na base): **3,23 + 1,67/km + 0,23/min** para o gerador
3,50 + 1,75/km + 0,22/min (a base fica no nível de um app típico, entre o Uber e a 99, 8% mais
barata), pico **+13%** (gerador: +10% às 7h, +20% às 17h, +4% às 18h) e MAPE de 11,2% para
7,1%.

### Comparativo por app (informativo)
Com pelo menos `MIN_COTACOES_POR_APP` = 5 cotações de cada app no modo (fora outliers e
corrida mínima), compara a média de valor ÷ estimativa de cada um com a do primeiro na ordem
Uber, 99, inDrive. A razão desconta a diferença de distância e tempo das corridas. Não altera
os ajustes.

### "Quando sai mais caro para você" e a dica na Comparar (src/lib/horarios-caros.ts)
- Razão valor ÷ estimativa gravada (a que o app mostrou na hora) por faixa de 1 hora e por tipo
  de dia (útil × fim de semana, no fuso do aparelho; feriados contam como dia útil). Carro e
  moto juntos. Cada faixa usa a mediana e só aparece com `MIN_COTACOES_POR_FAIXA` = 3 cotações,
  com o N visível (aba Histórico).
- Dica na Comparar: compara a faixa da partida com a hora seguinte (a que cai em 20 a 60 min).
  Só aparece se as duas tiverem 3 cotações e a seguinte for pelo menos `DIFERENCA_MINIMA_DICA`
  = 10% mais barata na mediana. A saída sugerida é o início da hora seguinte, ou 20 minutos
  depois da partida se o início estiver mais perto. Às 23h não olha o dia seguinte. Sem dados,
  nada é mostrado. A dica usa o horário de **partida** da Comparar ("Agora" ou um horário
  escolhido), e não o relógio: escolher 17:10 mostra a dica das 17h.
- O botão "Comparar saindo às HH:MM" só troca o horário de partida da tela
  (`partidaDaDica`); não grava viagem, cotação nem ajuste.

### Limitações conhecidas
- A amostra é do próprio usuário (rotas e horários que ele usa): a calibração pode errar mais
  em rotas muito diferentes. Com poucas cotações fora do pico e ruído de alguns por cento, os
  coeficientes têm incerteza grande; a validação leave-one-out é que decide se vale sugerir.
- Dinâmica fora do pico (chuva, eventos) entra na tarifa base como ruído.
- Os apps não publicam a fórmula; nenhum preço é obtido por API ou raspagem.

## Trânsito por cidade e espera do ônibus

### Configuração por cidade (src/constants/cidades.ts)
Cada cidade traz o centro de referência, os horários de pico e o sentido congestionado, os
corredores críticos e o app de previsão de ônibus, cada dado com a fonte. Só Manaus está
configurada. Viagens fora das cidades configuradas (origem ou destino a mais de 25 km do centro,
no caso de Manaus) usam o comportamento geral: pico cheio, sem sentido, sem corredores e sem o
botão de previsão. Os horários de pico de Manaus são o padrão dos Ajustes em qualquer cidade.

### Pico com sentido (src/lib/transito.ts)
Pico usualmente das 7h às 9h e das 17h às 19h; de manhã o congestionamento é maior no sentido
bairro→centro e, no fim da tarde, centro→bairro (estudo da SEINFRA/AM, p. 52).
- **Sentido da viagem**: compara a distância em linha reta da origem e do destino ao centro
  (Teatro Amazonas). Só há sentido se a diferença for de pelo menos 500 m
  (`DIFERENCA_MINIMA_METROS`) **e** 25% da linha reta entre origem e destino
  (`DIFERENCA_MINIMA_RELATIVA`); abaixo disso a viagem é transversal.
- **Fator**: no sentido congestionado, o do pico; no outro, o do contrafluxo; sem sentido
  definido, o do pico (estimativa conservadora).
- Os limites e o fator 1,25 são estimativas nossas, não vêm do estudo.

### Corredores críticos (src/lib/corredores.ts)
Avenidas com tráfego intenso nos horários de pico, segundo o estudo da SEINFRA/AM:

| Corredor | Página |
| --- | --- |
| Av. Djalma Batista | p. 3 e p. 52 |
| Av. Constantino Nery | p. 3 e p. 52 |
| Av. Torquato Tapajós | p. 3 e p. 52 |
| Av. Governador José Lindoso | p. 3 |

A Av. Max Teixeira não entra: no estudo ela aparece só como corredor da Zona Norte (p. 51) e na
proposta de BRT/BRS (p. 66), não como via de tráfego intenso no pico.

Os nomes das ruas da rota são comparados sem acentos, maiúsculas, pontuação e o
prefixo "Av."/"Avenida"; "Rua X" não conta como "Av. X". O aviso não muda o tempo estimado: em
destaque no pico, discreto fora dele.
- No OpenStreetMap, "Avenida Governador José Lindoso" vale para a avenida inteira, e "Avenida das
  Flores" é outra via: o aviso vale para toda a Governador José Lindoso e não inclui a Avenida das
  Flores.

### Espera do ônibus
Espera = **metade do intervalo entre ônibus** (`FRACAO_ESPERA_ONIBUS`): o modelo clássico de quem
chega ao ponto em um momento qualquer e os ônibus passam a intervalos regulares. Padrão de 15 min
de intervalo (7,5 min de espera). Ônibus atrasados ou agrupados fazem a espera real ser maior.

**Validação de exemplo: T1 → Amazonas Shopping.** Google Maps em modo transporte público (teste
manual): **~24 min** porta a porta (3 min de caminhada, ônibus a cada 15 min, 13 min de viagem).
Rota de carro do OSRM: 4,4 km e 244 s sem trânsito. Valores com os Ajustes padrão:

| Horário | Antes | Depois |
| --- | --- | --- |
| Fora do pico (fator 1,15) | 10 + 15 + 7,0 = **32,0 min** | 6 + 7,5 + 7,0 = **20,5 min** |
| Pico da manhã (contrafluxo; antes, pico cheio) | 10 + 15 + 9,8 = **34,8 min** | 6 + 7,5 + 7,6 = **21,1 min** |
| Pico da tarde (no sentido) | 10 + 15 + 9,8 = **34,8 min** | 6 + 7,5 + 9,8 = **23,3 min** |

(caminhada + espera + viagem.) O erro no total caiu de +8 a +11 min para −0,7 a −3,5 min. Parte do
acerto vem de **erros que se compensam**: a caminhada do modelo é maior que a do Google (6 contra
3 min) e a viagem é menor (7 a 10 contra 13 min). É um único exemplo, sem o horário do teste
registrado: serve de referência, não calibra o fator 1,5 das paradas.

**Coleta de 02/12/2026** (mesmo trajeto, depois da mudança; porta a porta):

| Horário | Google Maps | Cadê Meu Ônibus | Modelo |
| --- | --- | --- | --- |
| Fora do pico (~15h) | 16 min | 13 min (1 a pé + linha 540 + 2 a pé) | 20,5 min |
| Pico da tarde (~18h) | 17 min (linha 652) | 13 a 15 min | 23,3 min |

Nesse dia o modelo ficou de 4,5 a 10 min acima, e mais longe no pico.
- **O pico quase não afetou o ônibus neste trajeto** (1 min no Google). Hipótese: a faixa azul
  (BRS) da Av. Constantino Nery (estudo SEINFRA/AM, p. 59). O modelo aplica ao ônibus o fator
  cheio do carro.
- **Em pontos com várias linhas** (como o T1), a espera real é menor que metade do intervalo de
  uma linha só. O usuário deve informar em Ajustes o intervalo efetivo (de quanto em quanto tempo
  passa algum ônibus que serve), não o de uma linha.

**Ideia futura (não implementada):** ônibus em trecho com BRS sofre só parte do atraso do pico,
como a moto (`ATRASO_TRANSITO_MOTO`). Fica para depois porque o estudo não quantifica o efeito da
faixa e aponta falta de fiscalização (p. 58).

### Fontes
- **"Estudo de Mobilidade Urbana – Manaus/AM", SEINFRA/AM (Secretaria de Estado de Infraestrutura do Amazonas), Departamento de Mobilidade, REV00, agosto de 2025**:
  - p. 3 (prefácio): Djalma Batista, Constantino Nery, Torquato Tapajós e Governador José Lindoso
    como avenidas com tráfego intenso nos horários de pico.
  - p. 52: tráfego especialmente intenso na Djalma Batista, Constantino Nery e Torquato Tapajós
    nos picos, usualmente entre 7h e 9h e entre 17h e 19h; de manhã, mais pronunciado no sentido
    bairro-centro e, no fim da tarde, no sentido centro-bairro.
  - p. 58: falta de fiscalização das faixas exclusivas de ônibus.
  - p. 59: faixa azul (BRS) na Av. Constantino Nery.
  - O PDF não fica no repositório.
- **OpenStreetMap** (© colaboradores): coordenada do centro e nomes das vias.
- **Google Maps** e **Cadê Meu Ônibus**: só como comparação manual na validação acima; nenhum
  dado deles entra no app.
- Spike de dados de ônibus: [docs/spikes/onibus-osm.md](docs/spikes/onibus-osm.md) (não há dados
  abertos de linhas e paradas utilizáveis).

## Identidade e build (EAS)
- **Identificador**: `com.leeofernandes.rotacerta` (Android `package` e iOS `bundleIdentifier`).
  Versão em `app.json` (`appVersionSource: "local"` no eas.json): a cada envio às lojas, aumente
  `android.versionCode` e `ios.buildNumber`.
- **Ícone e splash**: a fonte é assets/brand/icone.svg (grupos `fundo` e `simbolo`). Depois de
  mudá-lo, rode `npm run icones` (scripts/gerar-icones.mjs, com sharp) para regerar os PNGs de
  assets/images. O splash não aparece igual no Expo Go: confira num build preview.
- **Perfis do eas.json**: `preview` gera APK instalável (distribuição interna, ambiente
  `preview` das variáveis); `production` gera AAB para a Play Store (ambiente `production`).
  Build: `npx eas-cli@latest build -p android --profile preview`.
- **Permissões do Android**: só localização (enquanto em uso), internet e vibração.
  `android.blockedPermissions` (app.json) remove READ/WRITE_EXTERNAL_STORAGE, que o
  expo-file-system declara até o Android 12 (o CSV exportado fica no cache do app, lido pelo
  expo-sharing sem permissão), e SYSTEM_ALERT_WINDOW, do template, que só serve ao modo de
  desenvolvimento. Ao acrescentar uma biblioteca nativa, confira com
  `npx expo config --type introspect`.
- **Modo demonstração**: a seção "Dados de demonstração" dos Ajustes aparece em `__DEV__` ou com
  `EXPO_PUBLIC_MODO_DEMO=true` (src/lib/demo-mode.ts). A variável existe só no ambiente
  `preview` do EAS (visibilidade plaintext); o `production` não a define. Como toda
  `EXPO_PUBLIC_*`, ela entra no bundle na hora do build: mudar o valor exige um build novo.
- **Capturas para o README**: scripts/capturar-tela.ps1 (print via `adb exec-out screencap`),
  scripts/gravar-tela.ps1 (vídeo via `adb shell screenrecord`) e scripts/video-para-gif.ps1
  (ffmpeg: 360 px, 12 fps, paleta otimizada, até ~5 MB), com saída em docs/imagens/. Os vídeos
  brutos (docs/imagens/videos/) ficam fora do Git. Roteiro e nomes dos arquivos em
  docs/imagens/LEIA-ME.md.
  - Os scripts exigem o **PowerShell 7** (`pwsh -NoProfile -File scripts/...`): no Windows
    PowerShell 5.1 falham (`ProcessStartInfo.ArgumentList` não existe). Nunca `cmd /c`.
- **Testes no aparelho por adb** (usuário de teste, com os locais de exemplo):
  - App em primeiro plano: `adb shell dumpsys activity activities | Select-String "ResumedActivity:"`
    (neste Android a linha é `ResumedActivity:`, não `mResumedActivity`).
  - Apps de corrida logados: nenhum toque, digitação ou print com eles em primeiro plano. Para
    voltar ao Rota Certa, use **HOME** e reabra pelo ícone: o BACK fica dentro do Uber.
  - A área de transferência não é legível pelo shell (`cmd clipboard` não existe): cole com
    `adb shell input keyevent 279` (PASTE) num campo do Rota Certa e leia pelo uiautomator.
- **Minificação (R8)**: o template do SDK 58 liga `android.enableMinifyInReleaseBuilds`, então o
  APK/AAB passa pelo R8 e o Expo Go não. O react-native-maps traz o WorkManager 2.9.1 com o Room
  2.5.0, cuja regra ProGuard não preserva o construtor do banco gerado; no modo completo do R8 o
  app fechava ao abrir (`Failed to create an instance of class androidx.work.impl.WorkDatabase`).
  Por isso o app.json acrescenta, em `expo-build-properties` (`extraProguardRules`),
  `-keep class * extends androidx.room.RoomDatabase { <init>(); }`, a mesma regra do Room 2.6+.
  Crash que só acontece no build: capture com `adb logcat -d -b crash`.

### Chave do Google Maps
No Android, o react-native-maps usa o Google Maps SDK, que exige uma chave no manifesto do app.
O Expo Go já vem compilado com a configuração dele, por isso o mapa aparece sem chave nossa; o
APK é um app novo, com o nosso pacote, e sem chave o mapa fica em branco (só o logotipo do
Google). O iOS usa o Apple Maps e não precisa de chave.

- A chave vem da variável **`GOOGLE_MAPS_API_KEY`**, lida em app.config.ts e passada ao plugin
  `react-native-maps` (`androidGoogleMapsApiKey`). Nunca vai para o repositório.
- Fica nas variáveis de ambiente do EAS, nos ambientes `preview` e `production`, com
  visibilidade **sensitive** (não `secret`: o EAS CLI também resolve o app config na máquina
  local, e variáveis `secret` não são lidas fora dos servidores do Expo).
- A chave vai dentro do APK de qualquer forma; a proteção real é a restrição no Google Cloud
  (só o pacote `com.leeofernandes.rotacerta` com a SHA-1 do certificado do EAS, só a API
  "Maps SDK for Android").
- **Keystore (avaliado em 04/12/2026):** mantido o atual. Risco baixo: o arquivo `.jks` existe
  só no EAS (nunca entrou no repositório) e trocá-lo impediria atualizar por cima os APKs já
  instalados. Gerar um keystore novo apenas se houver suspeita de vazamento do arquivo; nesse
  caso, atualizar a SHA-1 na chave do Google Maps. Na Play Store, usar o Play App Signing (a
  chave de assinatura do app fica com o Google; a do EAS vira chave de upload, substituível).
- Restrições da chave conferidas em 04/12/2026: pacote + SHA-1 + só "Maps SDK for Android".
- Custo (tabela do Google conferida em 02/12/2026): o SKU "Maps SDK" (mapas nativos em
  Android/iOS) tem uso gratuito ilimitado, mas o projeto do Google Cloud precisa ter
  **faturamento ativado**.

## Área segura (src/components/screen.tsx)
- Toda tela usa `Screen`, com a variante de quem cuida de cada borda: `tab` (a barra de abas
  nativa já aplica o recuo inferior; o `Screen` aplica o do topo), `stack` (o cabeçalho cuida do
  topo; o `Screen`, do rodapé) e `standalone` (fora das abas e sem cabeçalho, como a tela de
  erro: topo e rodapé).
- **Android, rodapé fora das abas:** o recuo inferior é `marginBottom` da própria rolagem, não
  padding do conteúdo. O app é edge-to-edge e a barra do sistema fica por cima da janela (véu
  translúcido em 3 botões); com padding, só o fim do conteúdo ficava acima dela, e no meio da
  rolagem um botão podia ficar cortado atrás da barra (bug do "Atualizar ajustes" na Calibrar
  tarifas, na posição inicial da tela). A tela Rota tem rodapé fixo próprio, acima do recuo.
- **Auditoria da Fase 9c** (05/12/2026, Expo Go no usuário 10, dados de exemplo): 13 telas e
  modais × navegação por 3 botões e por gestos × fonte 1,0 e 2,0 (máxima do Android 15), uma
  combinação no tema escuro. Critério: nenhum texto ou botão abaixo do topo da barra (ou da
  barra de abas), no início e no fim da rolagem. No Expo Go, trocar a navegação ou a fonte
  recria o app (volta ao Início); no APK, trocar a navegação não recria.
  - Alternar a navegação por adb: `adb shell cmd overlay enable-exclusive --user 10 --category
    com.android.internal.systemui.navbar.gestural` (ou `.threebutton`); fonte:
    `adb shell settings --user 10 put system font_scale 2.0`. Anote o estado antes e restaure.
- **Teclado (correção da Fase 9c):** no Android a tela não encolhe com o teclado (app
  edge-to-edge) e o `automaticallyAdjustKeyboardInsets` só vale no iOS; um campo baixo ficava
  coberto. Ao abrir o teclado, o `Screen` mede o campo em foco e rola até ele com folga
  (`rolagemAteCampo`, src/lib/layout.ts, com testes). O limite é o menor entre o topo do teclado e
  a base da área visível (no Expo Go a barra de abas sobe junto com o teclado). Medidas com
  `measure` (pageY), não `measureInWindow`, que no Android desconta a barra de status. No Android
  arrastar não fecha o teclado, e as rolagens usam `keyboardShouldPersistTaps="handled"` para o
  primeiro toque em "Salvar" já salvar.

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

### A main é protegida (ruleset do GitHub)
- **Nenhum commit direto na main, nem de documentação.** Toda mudança vai por branch + PR.
- Merge **só com o CI verde** (checks obrigatórios "Tipos, lint e testes" e "Segredos
  (gitleaks)") e **só por squash** (`gh pr merge --squash`). O ruleset exige PR (0 aprovações), histórico linear e bloqueia force
  push e exclusão da main. Nunca contornar as regras (ex.: `--admin`).
- Configuração do repositório (Settings → General → Pull Requests): só squash, auto-merge
  ligado e exclusão automática da branch remota depois do merge (o GitHub apaga; não é preciso
  `git push origin --delete`).
- Tipos de branch, com descrição curta em kebab-case:
  - `feat/`: funcionalidade (ex.: feat/fase-2-ajustes)
  - `fix/`: correção de bug
  - `docs/`: só documentação
  - `chore/`: dependências, configuração, build
  - `test/`: só testes

### Pode fazer SEM perguntar
- `git status`, `git diff`, `git log`, `git pull`, `git fetch`
- Criar branch a partir da main atualizada, com um dos tipos acima
- `git add` e `git commit` na branch ao concluir cada etapa que passou no tsc e no lint
- Mensagens em Conventional Commits em português
  (ex.: "feat: adiciona tela de ajustes", "fix: corrige cálculo da tarifa", "docs: atualiza README")

### SEMPRE perguntar antes e esperar meu "ok" explícito
- Qualquer `git push`
- Abrir Pull Request (`gh pr create`)
- Merge de PR (`gh pr merge`), inclusive o auto-merge (`gh pr merge --auto --squash`)
- Qualquer comando destrutivo: `git push --force`, `git reset --hard`, `git rebase`,
  apagar branch remota, alterar visibilidade do repositório

Ao pedir autorização, mostre: branch atual, lista dos commits que vão subir
(`git log origin/main..HEAD --oneline`) e o título/descrição do PR.

### Repositório público
O repositório (github.com/leeofernandes1980/rota-certa) é público, como vitrine do portfólio,
desde a v1.0.0, depois da auditoria em [docs/auditoria-publicacao.md](docs/auditoria-publicacao.md).
Tudo o que entra no histórico, inclusive os commits das branches de PR (`refs/pull/*`, que
continuam visíveis depois do squash), e os textos de PRs e issues ficam públicos.

### Nunca
- Commitar segredos (.env, chaves de API, keystores, credenciais). Garanta que .env* está no
  .gitignore
- Commitar dados pessoais: endereços ou coordenadas reais do usuário, e-mails pessoais,
  telefones; prints e GIFs só com dados de demonstração
- Commitar dados de terceiros sem licença para redistribuir (ex.: o CSV do Cittamobi)

### Proteção contra segredos (gitleaks)
- **Em cada clone, uma vez:** `git config core.hooksPath .githooks`. O pre-commit exige o gitleaks
  (`winget install --id Gitleaks.Gitleaks`) e bloqueia o commit sem ele.
- As regras ficam em .gitleaks.toml (as padrão, mais senhas em texto e senhas de keystore) e
  valem para o hook e para o job "Segredos (gitleaks)" do CI, que varre o histórico.
- Achado verdadeiro: trocar o segredo primeiro. Nunca usar `--no-verify`.

### Relatórios
Relatórios só afirmam o que foi verificado. Antes de citar um teste, confirme que ele existe no
arquivo e que aparece na saída do jest (cite o nome exato). Se um script de edição falhar no
meio, rode `git status` e `git diff` antes de relatar.

### Ao terminar cada fase ou mudança
1. Rodar tsc e lint
2. Commitar na branch
3. Me perguntar: "Posso fazer push da branch X e abrir PR para main?"
4. Com meu ok para o merge: logo depois de abrir o PR, rodar `gh pr merge --auto --squash`,
   em vez de acompanhar o CI manualmente. O GitHub só faz o merge se o CI ficar verde; se o
   CI falhar, o PR fica aberto: corrigir na branch e pedir ok para o novo push.
5. Depois do merge (`gh pr view` mostra `MERGED`), voltar para main e rodar `git pull`. A
   branch remota já foi apagada pelo GitHub.
6. Comparar a branch com a main (git diff main <branch>) e, se não houver diferença, apagar a
   branch local com git branch -D sem perguntar.
