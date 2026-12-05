# Imagens do README

Prints e GIFs da vitrine, gerados com os scripts de `scripts/` (celular no USB, com a Depuração
USB ativada). Os vídeos brutos ficam em `docs/imagens/videos/`, fora do Git; só os PNG e os GIF
vão para o repositório.

## Arquivos que o README espera

| Arquivo | Conteúdo |
| --- | --- |
| `01-rota.png` | (a) rota Casa → Trabalho no mapa |
| `02-comparar.png` | (b) comparação no pico, com o aviso de corredor |
| `03-historico.png` | (c) histórico do mês: totais, destaques e os últimos 6 meses |
| `04-ajustes-escuro.png` | (d) Ajustes no modo escuro |
| `comparar.gif` | (b) troca de horário na comparação |
| `registrar.gif` | (c) registrar uma viagem e vê-la no histórico |
| `fase9b-calibrar-tarifas.png` | Calibrar tarifas (veja [Prints da Fase 9](#prints-da-fase-9)) |
| `fase9c-orcamento-historico.png` | cartão do orçamento de apps no Histórico |
| `fase9a-dividir.png` | Comparar dividindo a viagem com 3 pessoas |

## Prints da Fase 9

Tirados no APK preview, num usuário separado do Android, só com os dados de exemplo (Casa →
Trabalho, 6,2 km) e com `-BarraLimpa`. Os três marcados com **README** aparecem na Galeria; os
demais ficam só aqui.

| Arquivo | Legenda |
| --- | --- |
| `fase9a-quanto-deu.png` | De volta do app de corrida, o cartão "Quanto deu no Uber?" pede o preço que o app mostrou. |
| `fase9a-cotado-agora.png` | A cotação salva (R$ 15,90, valor de exemplo) aparece como "Cotado agora (Uber)" ao lado da faixa estimada. |
| `fase9a-dividir.png` | **README.** Dividindo com 3 pessoas: valores por pessoa, com o total da viagem. |
| `fase9b-calibrar-tarifas.png` | **README.** Calibrar tarifas: 25 cotações usadas de 26 (1 fora do padrão, de propósito no demo), erro médio de 11,2% para 7,1%. |
| `fase9b-dica-de-horario.png` | Na Comparar, a dica de horário: saindo às 18:00, as corridas costumam sair 13% mais baratas. |
| `fase9b-minhas-cotacoes.png` | Minhas cotações: preço no app, estimativa na hora e a diferença, com a cotação fora do padrão marcada. |
| `fase9b-quando-sai-mais-caro.png` | No Histórico, "Quando sai mais caro para você": preço no app em relação à estimativa, por horário. |
| `fase9c-orcamento-historico.png` | **README.** Cartão do orçamento de apps no Histórico: R$ 56,93 de R$ 300,00 (18%) e a projeção do mês. |
| `fase9c-orcamento-comparar.png` | Com o orçamento ligado, os cartões de app na Comparar dizem a que % do orçamento a corrida leva. |

Para refazer "Quanto deu" e "Cotado agora": toque em "Conferir preço no Uber", volte com o
botão Início **sem tocar em nada no app de corrida**, digite um valor plausível e salve. Depois,
exclua essa cotação em Minhas cotações, para o demo voltar às 26 cotações de exemplo.

## Antes de gravar

1. Instale o APK preview (com `EXPO_PUBLIC_MODO_DEMO=true`) num aparelho **sem locais salvos**.
2. Em Ajustes → Dados de demonstração, toque em **Gerar dados de exemplo** (cria Casa, Trabalho
   e Parque do Mindu em pontos públicos e cerca de 4 meses de viagens).
3. Acenda e desbloqueie a tela. Para não aparecer nada pessoal, use `-BarraLimpa` (relógio
   09:00, bateria cheia, sem notificações).
4. **Grave num usuário separado do Android** se o seu tiver dados reais no app. Instale o app
   só nele, sem reinstalar no principal: `adb shell pm install-existing --user <id>
   com.leeofernandes.rotacerta` (o id sai de `adb shell pm list users`). Os scripts capturam o
   usuário em primeiro plano, mudam só as configurações dele e restauram tudo no fim.
5. Se a tela apagar no meio (o tempo de tela do usuário pode ser curto), os scripts avisam;
   acenda com `adb shell input keyevent KEYCODE_WAKEUP` ou aumente o tempo de tela nesse usuário.

## Roteiro

> **Antes de gravar:** negar a localização ao Rota Certa neste perfil, não registrar viagens a
> partir de "Minha localização" e não abrir Google Maps nem Cadê Meu Ônibus durante a gravação
> (eles mostram a posição real).

**(a) Traçar a rota e ver o mapa** — print
- Na tela Início, troque a **Origem** para **Casa (exemplo)**. Não use "Minha localização": ela
  mostraria a sua posição real no mapa.
- Em **Destino**, escolha **Trabalho (exemplo)** e espere o mapa desenhar a rota (6,2 km pela
  Av. Constantino Nery).
- `./scripts/capturar-tela.ps1 -Nome 01-rota -BarraLimpa`

**(b) Comparar, trocar o horário e ver o aviso de corredor** — print e GIF (~15 s)
- Na rota, toque em **Comparar opções** e escolha a partida **07:30**: pico no sentido do
  centro, com o aviso da Av. Constantino Nery em destaque.
- Print: `./scripts/capturar-tela.ps1 -Nome 02-comparar -BarraLimpa`
- GIF: `./scripts/gravar-tela.ps1 -Segundos 15 -Nome comparar -BarraLimpa`; durante a gravação,
  toque em **12:00** (fora do pico: os tempos caem e o aviso fica discreto), depois em **18:00**
  (contrafluxo) e arraste o controle Economia ↔ Rapidez para ver os selos mudarem.
- `./scripts/video-para-gif.ps1 -Entrada docs/imagens/videos/comparar.mp4`

**(c) Registrar a viagem e ver o histórico** — GIF (~12 s) e print
- GIF: `./scripts/gravar-tela.ps1 -Segundos 15 -Nome registrar -BarraLimpa`; na comparação,
  toque em **Registrar esta viagem**, salve e abra a aba Histórico (o mês aparece com a viagem
  nova no topo e o gasto por modo).
- `./scripts/video-para-gif.ps1 -Entrada docs/imagens/videos/registrar.mp4`
- Print do histórico: `./scripts/capturar-tela.ps1 -Nome 03-historico -BarraLimpa`

**(d) Ajustes e modo escuro** — print
- O app segue o tema do sistema. Ligue o escuro pelo adb: `adb shell cmd uimode night yes`
- Abra a aba Ajustes e role até "Trânsito".
- `./scripts/capturar-tela.ps1 -Nome 04-ajustes-escuro -BarraLimpa`
- Volte ao claro: `adb shell cmd uimode night no`

## Compressão dos prints

O `capturar-tela.ps1` comprime cada print logo depois da captura, com `scripts/comprimir-png.mjs`
(sharp com a libimagequant, a mesma biblioteca do pngquant: paleta de até 256 cores, sem perda
visível). Os prints ficam abaixo de ~300 KB; o do mapa é o maior. Requer Node.js e
`npm install`; para guardar o PNG original, use `-SemCompressao`.

Para comprimir à mão (por exemplo, um print tirado de outro jeito):

- Todos os PNG desta pasta: `npm run imagens:comprimir`
- Só alguns: `node scripts/comprimir-png.mjs docs/imagens/01-rota.png`

Rodar de novo num arquivo já comprimido não muda nada.

## Depois de gravar

Em Ajustes → Dados de demonstração, toque em **Apagar dados de exemplo**: saem as viagens e os
locais de exemplo, e os seus dados ficam como estavam.

Se um GIF passar de 5 MB, corte o trecho: `-Inicio 1 -Duracao 10` (segundos).
