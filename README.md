# Rota Certa

App mobile de locomoção urbana para Android e iOS. Ajuda a decidir como ir de A até B
comparando custo e tempo entre carro próprio, ônibus, carro por app e moto por app.

Projeto de portfólio, feito com Expo e React Native. A cidade de referência é Manaus (AM),
mas o app funciona em qualquer cidade.

## Funcionalidades

**Prontas**
- **Rota no mapa**: escolha a origem (sua localização ou um local salvo) e o destino (um
  local salvo ou um endereço buscado) e veja o caminho de carro no mapa, com distância e tempo
  estimado.
- **Comparar opções**: custo e tempo porta a porta de carro próprio, ônibus, carro por app e
  moto por app para a rota escolhida, considerando o horário de partida (pico ou fora do pico).
  - Selos "Mais barato", "Mais rápido" e "Melhor equilíbrio", com um controle
    Economia ↔ Rapidez que define o que pesa mais para você.
  - Faixa de preço nos apps, por causa da tarifa dinâmica.
  - Gráfico de custo por viagem e projeção mensal (ida e volta, dias por mês), com quanto você
    economiza em relação à opção mais cara.
- **Locais salvos**: casa, trabalho e outros endereços frequentes, cadastrados pela busca de
  endereço ou pela localização atual. Tocar num local oferece "Ir para cá" e "Editar".
- **Ajustes**: dados do carro (motor, consumo, preço do combustível ou da energia,
  estacionamento), ônibus (tarifa, espera e caminhada), apps de corrida de carro e de moto
  (preços e espera pelo motorista) e trânsito (fatores e horários de pico). Tudo fica salvo no
  aparelho.
- Interface em português, com modo claro e escuro e suporte a fontes grandes de acessibilidade.

**Em desenvolvimento**
- Registro das viagens feitas, histórico e gasto mensal real com transporte.

## Como as estimativas são calculadas

O comparador parte da rota de carro (distância e tempo sem trânsito) e dos seus Ajustes. Os
valores são **estimativas**, não preços nem horários reais:

- O tempo sem trânsito é multiplicado por um fator do horário (pico ou fora do pico).
- Ônibus: sem dados de linhas, o trajeto leva 1,5× o tempo do carro com trânsito (paradas),
  mais caminhada e espera no ponto; custa uma tarifa.
- Moto por app: sofre só 40% do atraso causado pelo trânsito.
- Apps: bandeirada + km + minutos, com corrida mínima, mostrados como faixa de −10% a +25%.
- Carro próprio: só combustível (ou energia) e estacionamento; não inclui IPVA, seguro,
  manutenção e depreciação.

Todas as premissas estão em `src/lib/comparador.ts` e no [PROJETO.md](PROJETO.md), e os
fatores e tempos podem ser ajustados no app.

## Tecnologias

- [Expo](https://expo.dev) SDK 58, React Native e TypeScript (modo estrito)
- [Expo Router](https://docs.expo.dev/router/introduction/): navegação por arquivos em `src/app`
- expo-sqlite (locais salvos) e expo-sqlite/kv-store (ajustes)
- react-native-maps (mapa) e expo-location (localização)
- `@react-native-community/slider` e `@react-native-community/datetimepicker` (controles da
  comparação)
- Jest com jest-expo para os testes; GitHub Actions para a integração contínua

## Como rodar

Pré-requisitos: [Node.js](https://nodejs.org) LTS e o app
[Expo Go](https://expo.dev/go) no celular (Android ou iOS).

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

As três rodam no GitHub Actions a cada push e pull request.

## Estrutura

```
src/
  app/          telas e navegação (Expo Router)
  components/   componentes reutilizáveis
  constants/    tema (cores claras e escuras) e dados do app
  db/           banco SQLite: migrações e repositórios
  hooks/        hooks de React
  lib/          regras de negócio puras e testadas (rotas, comparador, ajustes...)
```

## Serviços externos

O app usa APIs públicas e gratuitas, sem chave:

- **[Nominatim](https://nominatim.org)** (OpenStreetMap): busca de endereços.
- **[OSRM](https://project-osrm.org)**: cálculo de rotas de carro. O servidor público é de
  demonstração, sem garantia de disponibilidade e sem dados de trânsito: o tempo da rota é de
  via livre, e o trânsito entra no comparador só como fator estimado por horário. Em produção,
  o provedor de rotas pode ser trocado (veja `src/lib/routing.ts`).

Para respeitar as políticas de uso, o app faz no máximo uma requisição por segundo a cada
serviço, identifica-se no User-Agent e guarda os resultados em cache.

Dados de endereços e rotas © colaboradores do [OpenStreetMap](https://www.openstreetmap.org/copyright).

## Documentação do projeto

O [PROJETO.md](PROJETO.md) reúne o contexto, as regras de código e o fluxo de Git do projeto.

## Autor

[Izael Alencar Fernandes (Leeo)](https://github.com/leeofernandes1980)

## Licença

Este projeto é distribuído sob a licença MIT. Consulte o arquivo [LICENSE](LICENSE).
