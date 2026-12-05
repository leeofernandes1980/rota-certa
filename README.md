<div align="center">

<img src="assets/images/icon.png" alt="Ícone do Rota Certa" width="96" height="96">

# Rota Certa

**Compara custo e tempo de carro, ônibus, carro por app e moto por app para ir de A até B, e
mostra quanto você gasta com transporte por mês.**

[![CI](https://github.com/leeofernandes1980/rota-certa/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/leeofernandes1980/rota-certa/actions/workflows/ci.yml)

Android e iOS · Expo SDK 58 · React Native · TypeScript estrito

</div>

Projeto de portfólio. A cidade de referência é Manaus (AM), com pico com sentido e corredores
críticos do estudo de mobilidade da SEINFRA/AM, mas o app funciona em qualquer cidade.

## Download

**[Baixar o APK para Android](https://github.com/leeofernandes1980/rota-certa/releases/latest)**

- APK de demonstração (perfil `preview` do EAS). Em Ajustes → Dados de demonstração, toque em
  "Gerar dados de exemplo" para ver o app com 4 meses de viagens e locais fictícios.
- Para instalar, o Android pede para permitir a instalação de apps desta fonte.
- No iOS, rode pelo Expo Go (veja [Como rodar](#como-rodar)).

## Galeria

<table>
  <tr>
    <td align="center"><img src="docs/imagens/01-rota.png" alt="Rota de carro entre Casa e Trabalho no mapa" width="200"></td>
    <td align="center"><img src="docs/imagens/02-comparar.png" alt="Comparação de custo e tempo no pico, com aviso de corredor crítico" width="200"></td>
    <td align="center"><img src="docs/imagens/03-historico.png" alt="Histórico do mês com totais, destaques e os últimos 6 meses" width="200"></td>
    <td align="center"><img src="docs/imagens/04-ajustes-escuro.png" alt="Tela de Ajustes no modo escuro" width="200"></td>
  </tr>
  <tr>
    <td align="center">Rota no mapa</td>
    <td align="center">Comparar no pico</td>
    <td align="center">Histórico de gastos</td>
    <td align="center">Ajustes, modo escuro</td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/imagens/comparar.gif" alt="Troca do horário de partida: os tempos e o aviso de corredor mudam com o pico" width="270"></td>
    <td align="center"><img src="docs/imagens/registrar.gif" alt="Registro de uma viagem e o histórico atualizado" width="270"></td>
  </tr>
  <tr>
    <td align="center">Trocar o horário: pico, fora do pico e contrafluxo</td>
    <td align="center">Registrar a viagem e ver o histórico</td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/imagens/fase9b-calibrar-tarifas.png" alt="Calibrar tarifas: 25 cotações usadas de 26, erro médio de 11,2% hoje e 7,1% calibrado, com a nova bandeirada, preço por km e por minuto" width="200"></td>
    <td align="center"><img src="docs/imagens/fase9c-orcamento-historico.png" alt="Histórico com o cartão do orçamento de apps: R$ 56,93 de R$ 300,00, 18%, e a projeção de passar do orçamento no dia 27" width="200"></td>
    <td align="center"><img src="docs/imagens/fase9a-dividir.png" alt="Comparar dividindo com 3 pessoas: valores por pessoa e o total da viagem" width="200"></td>
  </tr>
  <tr>
    <td align="center">Calibrar tarifas pelas cotações</td>
    <td align="center">Orçamento mensal de apps</td>
    <td align="center">Dividir a viagem</td>
  </tr>
</table>

Mais prints da Fase 9 (cotação no app, dica de horário, minhas cotações e orçamento na
comparação) estão em [docs/imagens](docs/imagens/LEIA-ME.md#prints-da-fase-9).

Os prints usam dados de demonstração: locais em pontos públicos de Manaus (Arena da Amazônia,
Teatro Amazonas, Parque do Mindu) e viagens fictícias. Nenhum endereço real aparece.

## Funcionalidades

- **Rota no mapa**: origem (sua localização ou um local salvo) e destino (um local salvo ou um
  endereço buscado), com o caminho de carro, a distância e o tempo estimado.
- **Comparar opções**: custo e tempo porta a porta de carro próprio, ônibus, carro por app e
  moto por app, conforme o horário de partida e, em Manaus, o sentido da viagem no pico.
  - Selos "Mais barato", "Mais rápido" e "Melhor equilíbrio", com um controle
    Economia ↔ Rapidez que define o que pesa mais para você.
  - Faixa de preço nos apps, por causa da tarifa dinâmica.
  - Aviso quando a rota passa por um corredor crítico de trânsito da cidade.
  - Atalhos para ver as linhas no Google Maps e a previsão em tempo real no Cadê Meu Ônibus.
  - **Conferir o preço real** no Uber, na 99 ou no inDrive (os escolhidos nos Ajustes): o Uber
    abre com origem e destino preenchidos; na 99 e no inDrive, o endereço do destino é copiado
    e um aviso diz onde colar ("Toque em “Para onde?” e cole.").
  - **Cotação**: ao voltar do app de corrida, "Quanto deu no [app]?" guarda o preço visto, que
    aparece como "Cotado agora" por 15 minutos, ao lado da faixa estimada.
  - **Dica de horário**: se as suas cotações mostram que sair um pouco depois costuma sair pelo
    menos 10% mais barato, a Comparar avisa ("Saindo às 18:00, suas corridas costumam sair
    cerca de 15% mais baratas (base: 8 corridas)"). Sem dados suficientes, não mostra nada.
  - **Dividir a corrida** com até 4 pessoas: carro próprio e carro por app aparecem por pessoa,
    com o total da corrida; ônibus e moto já são por pessoa.
  - Gráfico de custo por viagem e projeção mensal (ida e volta, dias por mês).
- **Registro de viagens e histórico**: o gasto do mês por modo (o valor pago, quando informado,
  ou o estimado), destaques, os últimos 6 meses e exportação em CSV.
  - **Quando sai mais caro para você**: o preço nos apps em relação à estimativa, por faixa de
    1 hora, em dias úteis e no fim de semana (só faixas com pelo menos 3 cotações, com o N).
  - **Orçamento mensal de apps** (opcional, nos Ajustes): barra com o gasto do mês em carro e
    moto por app (quanto é pago e quanto é estimado), alerta a partir de 80% e aviso ao atingir
    o valor, só dentro do app, e a projeção ("No ritmo atual, você passa do orçamento no dia
    26"). Na Comparar, cada app mostra "Esta corrida leva você a N% do orçamento do mês".
- **Minhas cotações**: os preços vistos nos apps, com a estimativa e a diferença; corrigir,
  excluir, excluir todas e exportar em CSV (portabilidade, LGPD).
- **Calibrar tarifas**: as cotações ajustam a estimativa dos apps, por modo. Com 5 corridas, um
  fator pessoal; com corridas variadas fora do pico, bandeirada, preço por km e por minuto por
  regressão robusta, e o pico à parte, como tarifa dinâmica ("No pico, suas corridas saem 13%
  acima da base"). A sugestão só aparece se reduzir o erro numa validação leave-one-out, e dá para
  desfazer. Também compara os apps ("a 99 saiu em média 8% abaixo do Uber").
- **Locais salvos**: casa, trabalho e outros endereços frequentes.
- **Ajustes**: carro (motor, consumo, combustível ou energia, estacionamento), ônibus (tarifa,
  intervalo e caminhada), apps de carro e de moto, trânsito (fatores e horários de pico) e o
  orçamento mensal de apps.
- Interface em português, com modo claro e escuro e suporte a fontes grandes.

## Destaques técnicos

- **Arquitetura desacoplada.** As telas conhecem só a interface `RouteProvider`
  ([src/lib/routing.ts](src/lib/routing.ts)): trocar o OSRM por OpenRouteService, Mapbox ou um
  servidor próprio é implementar uma interface. Os repositórios e as migrações recebem a conexão
  do banco por injeção (`DatabaseConnection`, [src/db/connection.ts](src/db/connection.ts)); no
  app é o expo-sqlite, nos testes é o SQLite embutido do Node, em memória, com SQL de verdade.
- **Regras de negócio puras.** Comparador, trânsito, corredores, calendário e moeda ficam em
  `src/lib`, sem React, e são testados à parte das telas.
- **Migrações versionadas.** O banco sobe de versão por `PRAGMA user_version`, cada migração na
  sua transação, só acrescentadas no fim da lista
  ([src/db/migrations.ts](src/db/migrations.ts)). Os ajustes salvos também têm versão e migração.
- **Dinheiro em centavos, garantido pelo banco.** Todo valor é inteiro em centavos, e o SQLite
  recusa outro tipo com `CHECK (typeof(x) = 'integer')`.
- **Estatística sem dependências.** Mediana, MAD, mínimos quadrados não negativos e número de
  condição implementados e testados em [src/lib/estatistica.ts](src/lib/estatistica.ts); a
  calibração ([src/lib/calibracao.ts](src/lib/calibracao.ts)) é validada com dados sintéticos
  de coeficientes conhecidos.
- **710+ testes automatizados e CI.** Jest com jest-expo; tipos, lint e testes rodam no GitHub
  Actions a cada push e pull request.
- **Acessibilidade.** Layout e ícones acompanham a fonte ampliada do sistema; os controles têm
  contraste mínimo de 3:1 (WCAG 1.4.11) nos temas claro e escuro, e os elementos interativos têm
  rótulos para leitores de tela.
- **Privacidade.** O histórico guarda só os nomes de origem e destino, nunca coordenadas: o app
  não guarda trajetos do usuário. Antes de abrir o Google Maps com origem e destino, o app avisa.
  Política de privacidade completa: [docs/privacidade.md](docs/privacidade.md).
- **Proteção contra CSV injection.** Na exportação, células que começam com `=`, `+`, `-` ou `@`
  são neutralizadas, como recomenda a OWASP ([src/lib/csv.ts](src/lib/csv.ts)).
- **Respeito às políticas do Nominatim e do OSRM.** No máximo 1 requisição por segundo por
  serviço, User-Agent com contato, cache em memória, tempo máximo de espera e busca de endereço
  só quando o usuário toca em "Buscar" ([src/lib/http.ts](src/lib/http.ts)).

## Decisões baseadas em dados

Antes de pôr linhas e paradas de ônibus no app, um spike mediu o que o OpenStreetMap tem em
Manaus ([relatório completo](docs/spikes/onibus-osm.md), dados de 02/12/2026):

- **Linhas:** 2 relações de ônibus em toda a cidade, de umas 220 linhas, e nenhuma com paradas.
  Nos 5 pares de origem e destino testados, o OSM achou **0** linhas, mesmo onde o IMMU confirma
  que elas existem.
- **Paradas:** 346 no OSM, cerca de 10% das que a cidade tem; 20 dos 57 bairros não têm nenhuma.
- **Consulta ao vivo (Overpass):** a política desencoraja apps que só consomem dados, e as
  respostas levaram de 35 a 46 s ou deram erro.

**Decisão:** não mostrar "linhas entre A e B" nem "parada mais próxima" com esses dados; o
ônibus segue estimado pelo comparador, e o app oferece atalhos para o Google Maps e para o app
de previsão da cidade.

## Validação do modelo

Trajeto **T1 → Amazonas Shopping**, de ônibus, porta a porta, com os Ajustes padrão (coleta de
02/12/2026):

| Horário | Rota Certa | Google Maps | Cadê Meu Ônibus |
| --- | ---: | ---: | ---: |
| Fora do pico (~15h) | 20,5 min | 16 min | 13 min |
| Pico da tarde (~18h) | 23,3 min | 17 min (linha 652) | 13 a 15 min |

O modelo ficou de 4,5 a 10 min acima, e mais longe no pico. Limitações:

- **É um trajeto só**, em um dia: serve de referência, não calibra o modelo.
- **O pico quase não afetou o ônibus** (1 min no Google). A hipótese é a faixa azul (BRS) da
  Av. Constantino Nery; o modelo aplica ao ônibus o fator de trânsito cheio do carro.
- **Em pontos com várias linhas**, como o T1, a espera real é menor que metade do intervalo de
  uma linha. Em Ajustes, o usuário deve informar o intervalo efetivo de "algum ônibus que serve".
- Google Maps e Cadê Meu Ônibus foram só comparação manual: nenhum dado deles entra no app.

Detalhes e a validação anterior no [PROJETO.md](PROJETO.md#espera-do-ônibus).

## Como as estimativas são calculadas

O comparador parte da rota de carro (distância e tempo sem trânsito) e dos seus Ajustes. Os
valores são **estimativas**, não preços nem horários reais:

- **Trânsito:** o tempo sem trânsito é multiplicado por um fator do horário e do sentido. Em
  Manaus, o pico da manhã (07:00–09:00) pesa no sentido bairro→centro e o da tarde
  (17:00–19:00), no centro→bairro; quem vai no contrafluxo tem fator menor (padrão 1,25).
- **Ônibus:** sem dados de linhas, o trajeto leva 1,5× o tempo do carro com trânsito (paradas),
  mais caminhada e espera no ponto (metade do intervalo entre ônibus); custa uma tarifa.
- **Moto por app:** sofre só 40% do atraso causado pelo trânsito.
- **Apps:** bandeirada + km + minutos, com corrida mínima, mostrados como faixa de −10% a +25%.
  As cotações reais podem calibrar esses valores (Ajustes → Calibrar tarifas).
- **Carro próprio:** combustível (ou energia) e estacionamento; não inclui IPVA, seguro,
  manutenção e depreciação.
- **Corredores críticos:** Av. Djalma Batista, Constantino Nery, Torquato Tapajós e Governador
  José Lindoso. O aviso não muda o tempo estimado.

Fonte: **"Estudo de Mobilidade Urbana – Manaus/AM", SEINFRA/AM (Secretaria de Estado de
Infraestrutura do Amazonas), Departamento de Mobilidade, REV00, agosto de 2025**: horários de
pico e sentido (p. 52) e corredores (p. 3 e p. 52). O fator do contrafluxo e os limites do
sentido são estimativas do projeto. Premissas completas no [PROJETO.md](PROJETO.md).

## Roadmap

- ~~**Fase 9b: "Minhas cotações"**~~ (feito): lista, edição, exclusão e CSV das cotações,
  calibração da tarifa, "Quando sai mais caro para você" e a dica de horário.
- **Calibração:** com mais dados, calibrar também o fator de trânsito pelas cotações.
- ~~**Fase 9c: orçamento e área segura**~~ (feito): orçamento mensal de apps (Ajustes,
  cartão com barra e projeção no Histórico, peso de cada corrida na Comparar) e auditoria da
  área segura de todas as telas e modais, com navegação por gestos e por 3 botões e fonte
  padrão e máxima. Correção do teclado nos formulários: no Android a tela não encolhe com o
  teclado e o `automaticallyAdjustKeyboardInsets` só vale no iOS, então a rolagem agora leva o
  campo em foco para cima do teclado.
- **Depois da Fase 9c:** usar a dinâmica observada no pico para ajustar a faixa estimada dos
  apps (hoje −10% a +25%), com N mínimo.
- **Deep links da 99 e do inDrive:** os dois não têm link público com destino; o app copia o
  endereço e o usuário cola. Se as empresas publicarem deep links, integrar.
- **v1.1: atribuição do OpenStreetMap tocável.** O texto "© colaboradores do OpenStreetMap" da
  busca e da rota passa a abrir openstreetmap.org/copyright, como pedem as diretrizes de
  atribuição da OSMF. Exige um build novo.
- **BRS no modelo do ônibus:** em trechos com faixa exclusiva, o ônibus sofreria só parte do
  atraso do pico, como a moto. Depende de quantificar o efeito da faixa, que o estudo da
  SEINFRA/AM não traz.
- **GTFS oficial de Manaus:** linhas, paradas e horários reais no lugar da estimativa do ônibus.
  Pedido feito via Lei de Acesso à Informação, em andamento.
- **Outras cidades:** a configuração por cidade ([src/constants/cidades.ts](src/constants/cidades.ts))
  já separa centro, picos, corredores e app de ônibus; falta pesquisar e preencher as fontes.
- **Acessibilidade:** rótulo "Comparar" cortado na barra de abas nativa com fonte máxima.
- **Testes de componentes de interface:** hoje os testes cobrem as regras de negócio e o banco;
  problemas de layout (como texto cortado com fontes de sistema do Android) ainda são conferidos
  no aparelho.
- **Publicação na Play Store:** fora do escopo (projeto de portfólio).

## Tecnologias

- [Expo](https://expo.dev) SDK 58, React Native e TypeScript (modo estrito)
- [Expo Router](https://docs.expo.dev/router/introduction/): navegação por arquivos em `src/app`
- expo-sqlite (dados) e expo-sqlite/kv-store (ajustes)
- react-native-maps (mapa) e expo-location (localização)
- `@react-native-community/slider` e `@react-native-community/datetimepicker`
- expo-intent-launcher (abrir o app de previsão de ônibus no Android)
- Jest com jest-expo; GitHub Actions; EAS Build para o APK

## Como rodar

Pré-requisitos: [Node.js](https://nodejs.org) LTS e o app [Expo Go](https://expo.dev/go) no
celular (Android ou iOS).

```bash
npm install
npx expo start
```

Leia o QR code com o Expo Go (Android) ou com a câmera (iOS). O celular e o computador precisam
estar na mesma rede.

> No PowerShell do Windows, use `npm.cmd` e `npx.cmd` no lugar de `npm` e `npx`.

Plataformas suportadas: **Android e iOS**. A versão web não é suportada.

## Verificações

```bash
npx tsc --noEmit   # tipos
npx expo lint      # lint
npm test           # testes
```

## Estrutura

```
src/
  app/          telas e navegação (Expo Router)
  components/   componentes reutilizáveis
  constants/    tema (cores claras e escuras), dados do app e configuração por cidade
  db/           banco SQLite: migrações e repositórios
  hooks/        hooks de React
  lib/          regras de negócio puras e testadas (rotas, comparador, trânsito...)
scripts/        ícones e capturas de tela para a documentação
docs/           spike de dados de ônibus e imagens do README
```

## Serviços externos

O app não tem servidor próprio. Usa APIs públicas e gratuitas, sem chave:

- **[Nominatim](https://nominatim.org)** (OpenStreetMap): busca de endereços.
- **[OSRM](https://project-osrm.org)**: rotas de carro. O servidor público é de demonstração, sem
  garantia de disponibilidade e sem dados de trânsito: o tempo da rota é de via livre, e o
  trânsito entra no comparador como fator estimado por horário.

Os atalhos do ônibus e dos apps de corrida só abrem outros apps, sem integração de dados: o
preço real vem do próprio app, e o usuário registra o valor se quiser. Não há API de preço nem
raspagem (os termos da API do Uber proíbem usá-la para comparar preços com concorrentes).

Dados de endereços e rotas © colaboradores do [OpenStreetMap](https://www.openstreetmap.org/copyright).

## Documentação do projeto

- [PROJETO.md](PROJETO.md): o contexto, as premissas, as regras de código e o fluxo de Git.
- [docs/privacidade.md](docs/privacidade.md): a política de privacidade, com todos os dados que
  saem do aparelho.

## Autor

[Izael Alencar Fernandes (Leeo)](https://github.com/leeofernandes1980)

## Licença

Este projeto é distribuído sob a licença MIT. Consulte o arquivo [LICENSE](LICENSE).
