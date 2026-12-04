# Auditoria antes de tornar o repositório público (Fase 8c)

Data: 04/12/2026. Base: `main` em `7611131` (após `git pull`, sem alterações pendentes).

Escopo: **todo o histórico que fica visível quando o repositório vira público**, não só a `main`.
Os PRs foram mesclados por *squash*, então os commits originais de cada branch continuam no
GitHub em `refs/pull/1..15/head` e passam a ser públicos junto com o repositório. A varredura
foi feita num clone espelho (`git clone --mirror`), que traz essas referências:

| Referências | Commits |
| --- | ---: |
| `main` | 17 |
| `main` + `refs/pull/*` (tudo o que fica público) | 109 |

Também foram conferidos o corpo e os comentários dos 15 PRs, issues (nenhuma) e releases
(nenhum). Esta auditoria não reescreveu o histórico, não mudou a visibilidade (segue
`PRIVATE`) e não criou release.

---

## 1. Segredos

**Resultado: nenhum segredo encontrado.**

### Ferramenta
[gitleaks](https://github.com/gitleaks/gitleaks) 8.30.1, instalado com
`winget install --id Gitleaks.Gitleaks --source winget`.

| Varredura | Resultado |
| --- | --- |
| `gitleaks git <espelho> --log-opts="--all"` (105 commits com alterações, ~3,2 MB) | no leaks found |
| `gitleaks dir` no diretório de trabalho (~7,5 MB) | no leaks found |

### Conferência manual (`git grep` em todos os 109 commits)

| Item | Como foi procurado | Resultado |
| --- | --- | --- |
| Chave do Google Maps | `AIza[0-9A-Za-z_-]{20,}` | Nenhuma ocorrência. A chave vem de `GOOGLE_MAPS_API_KEY` (app.config.ts), cadastrada só no EAS. |
| Tokens do EAS/Expo | `EXPO_TOKEN`, `EAS_TOKEN`, `expo_…`, `eas_…` | Nenhuma ocorrência. O CI não usa segredos (`permissions: contents: read`). |
| Keystore | arquivos `*.jks`, `*.keystore`, `*.p12`, `*.p8`, `*.pem`, `*.key` em todos os caminhos já versionados | Nunca entraram no histórico; todos estão no `.gitignore`. |
| `credentials.json` | idem | Nunca entrou; está no `.gitignore`. |
| Senhas | `password`, `senha`, `storePassword`, `keyPassword`, `keyAlias` | Só a frase de PROJETO.md "as senhas do atual foram expostas" (sem senha nenhuma; veja R3). |
| Arquivos `.env` | caminhos já versionados | Nunca entraram; `.env*` está no `.gitignore`. |
| Mensagens de commit e PRs | mesmos padrões | Nada. |

Itens públicos por natureza, não secretos: `extra.eas.projectId` e `owner` no app.json, o
identificador `com.leeofernandes.rotacerta` e o nome do pacote do Cadê Meu Ônibus.

---

## 2. Dados pessoais

**Resultado: nenhum dado pessoal indevido no histórico.**

| Item | Resultado |
| --- | --- |
| Idaam, NUPA, Ministério Público, MPAM | Nenhuma ocorrência no conteúdo, nos nomes de arquivo, nas mensagens de commit nem nos PRs. |
| E-mails | Nenhum e-mail no conteúdo (as únicas ocorrências do padrão são `react-logo@2x.png` e `@3x.png`, nomes de arquivo do template). |
| Telefones | Nenhuma ocorrência (padrões `(DDD) 9XXXX-XXXX` e `+55`). |
| CEPs | Nenhuma ocorrência (`69XXX-XXX`). |
| Endereços com número | Só exemplos de teste genéricos ou de lugares públicos ("Rua X, 123", "Av. Eduardo Ribeiro, 520", "Avenida Djalma Batista, 482"). |
| Coordenadas | Todas de pontos públicos (Teatro Amazonas, Arena da Amazônia, Parque do Mindu, Terminal 1, Amazonas Shopping, Ponta Negra, Cidade Nova) ou valores sintéticos arredondados (ex.: `-3.04, -60.0255`, `-3.080001, -60.010002`). |
| Dados de exemplo | Só bairros e locais públicos (src/lib/demo-trips.ts e src/lib/demo-places.ts). |
| Imagens (todas as versões já versionadas) | 14 PNG e 6 GIF extraídos do histórico e conferidos quadro a quadro (folhas de contato): só "Casa (exemplo)", "Trabalho (exemplo)" e viagens fictícias, relógio 09:00, sem notificações. Nenhum PNG tem metadados (só os chunks IHDR, PLTE, pHYs, sBIT, sRGB, IDAT e IEND; sem EXIF nem texto). |
| Logs | Não há logs versionados. Os logs do GitHub Actions ficam públicos, mas só mostram tipos, lint e testes, sem segredos. |
| CSV do Cittamobi | Veja a seção 3. |

### Identidade do autor
- O nome completo aparece no LICENSE, no README ("Autor") e no `APP_CONTACT` (link do GitHub).
  Foi intencional (PR #10, "adota a licença MIT e identifica o autor").
- **E-mails dos commits** (autor e committer, nos 109 commits):

| E-mail | Commits |
| --- | ---: |
| `120425751+leeofernandes1980@users.noreply.github.com` (noreply do GitHub) | 109 como autor; 94 como committer |
| `noreply@github.com` (committer dos *squash merges* feitos pela interface do GitHub) | 15 como committer |

**Nenhum e-mail pessoal aparece.** O `user.email` local e o global já são o noreply, então os
próximos commits seguem assim. As opções (aceitar, usar noreply daqui para frente, reescrever o
histórico) não se aplicam. Para garantir, vale ligar em GitHub → Settings → Emails a opção
"Block command line pushes that expose my email" (R7).

---

## 3. Licenças e atribuições

### 3.1 Licenças das dependências
Resumo gerado do package-lock.json (campo `license` de cada pacote instalado):

| Licença | Produção (602 pacotes) | Desenvolvimento (832 pacotes) |
| --- | ---: | ---: |
| MIT | 531 | 655 |
| ISC | 33 | 77 |
| MPL-2.0 | 12 | — |
| BSD-3-Clause | 5 | 29 |
| Apache-2.0 | 5 | 30 |
| BlueOak-1.0.0 | 3 | 15 |
| BSD-2-Clause | 3 | 10 |
| MIT OR CC0-1.0 / Unlicense / 0BSD / MIT-0 / Python-2.0 / MIT OR Apache-2.0 | 7 | 2 |
| MIT AND Apache-2.0 | 1 | — |
| CC-BY-4.0 | 1 | — |
| BSD-3-Clause OR GPL-2.0 | 1 | — |
| LGPL-3.0-or-later (e combinações) | — | 14 |

- **As 32 dependências diretas de produção são MIT**; as de desenvolvimento são MIT, exceto
  `typescript` e `sharp` (Apache-2.0).
- Pontos de atenção, nenhum incompatível com a licença MIT do projeto:
  - `lightningcss` (MPL-2.0): ferramenta de build do Metro; não é modificada.
  - `caniuse-lite` (CC-BY-4.0): dados usados no build.
  - `node-forge` (BSD-3-Clause **ou** GPL-2.0): dupla licença; vale a BSD.
  - `@expo-google-fonts/material-symbols` (MIT e Apache-2.0).
  - LGPL-3.0: só nos binários do libvips trazidos pelo `sharp`, usado em desenvolvimento
    (`npm run icones`); não entra no app.
- O app não tem uma tela de licenças de terceiros. As licenças MIT/BSD/Apache pedem que o aviso
  acompanhe cópias distribuídas, o que inclui o APK. É prática comum em apps React Native não
  ter essa tela, mas fica como recomendação (R5).

### 3.2 OpenStreetMap (ODbL)
- No app: "Dados de endereço © colaboradores do OpenStreetMap" na busca
  (src/components/address-search.tsx) e "Rota calculada pelo OSRM · Dados © colaboradores do
  OpenStreetMap" no resumo da rota (src/components/route-summary.tsx), visíveis sem interação.
- No README: "Dados de endereços e rotas © colaboradores do OpenStreetMap", com link para
  openstreetmap.org/copyright.
- As
  [diretrizes de atribuição da OSMF](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
  aceitam "© OpenStreetMap contributors" e pedem que geocodificadores e roteadores creditem o
  OpenStreetMap, com **um meio de acessar mais informação** (o link para /copyright atende).
  **Lacuna:** no app o texto não é tocável. Recomendação R4.

### 3.3 Política de uso do Nominatim
[Política](https://operations.osmfoundation.org/policies/nominatim/), conferida em 04/12/2026:

| Exigência | No app |
| --- | --- |
| No máximo 1 req/s, somando todos os usuários do app | Fila de 1 req/s por aparelho (src/lib/http.ts). Atende enquanto houver poucos usuários; o limite é por aplicação. |
| User-Agent próprio | `RotaCerta/1.0 (contato: https://github.com/leeofernandes1980)` |
| Sem autocompletar | Busca só ao tocar em "Buscar" ou no Enter |
| Cache | Cache em memória |
| Atribuição | Atende (3.2) |
| Desligar o serviço a pedido da OSMF **sem atualizar o app** | **Não atende**: não há chave remota. Aceitável num portfólio com poucos usuários; veja R6. |
| Cláusula nova sobre plataformas "no-code/vibe-coding" | Não se aplica: a escolha do Nominatim é deliberada e documentada (PROJETO.md e src/lib/geocoding.ts), com o desenvolvedor responsável. |

### 3.4 Política de uso do servidor de demonstração do OSRM
[Política](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server): no máximo 1 req/s,
uso "razoável e **não comercial**", sem garantia de disponibilidade. Atende: 1 req/s, um
portfólio não comercial, e README e PROJETO.md avisam que o servidor é de demonstração e que o
provedor é trocável (`RouteProvider`). Não foi lida a política da FOSSGIS em alemão, linkada
pela wiki; o app já manda User-Agent e atribuição de qualquer forma.

### 3.5 Google Maps no app
- **Mapa (react-native-maps, Google Maps SDK no Android):** pelas
  [políticas do SDK](https://developers.google.com/maps/documentation/android-sdk/policies), o
  logotipo e a atribuição do Google nunca podem ser escondidos nem cobertos. Nos prints, o
  logotipo "Google" aparece no canto inferior esquerdo do mapa, acima do cartão de resumo.
  Atende.
- **Atalho "Ver linhas de ônibus":** usa
  [Maps URLs](https://developers.google.com/maps/documentation/urls/get-started), que dispensam
  chave e autorização para links ("you don't need permission to link to Google Maps"). O app
  avisa antes de mandar origem e destino.
- **Chave no APK:** está embutida em qualquer APK (veja PROJETO.md). Com o APK público, a
  proteção é a restrição no Google Cloud: pacote, SHA-1 e só a API "Maps SDK for Android". O SKU
  é gratuito e ilimitado, então o risco de custo é baixo. Antes do release, confirme a
  restrição e crie um alerta de orçamento (R2).
- Não foram lidos os Termos de Serviço da Google Maps Platform, linkados pelas políticas.
  Nenhum requisito de "avisos legais" dentro do app apareceu nas páginas lidas.

### 3.6 Estudo da SEINFRA/AM
- Citado com título completo, órgão, departamento, revisão, data e páginas no README ("Fonte:
  …") e no PROJETO.md (seção "Fontes", que diz "O PDF não fica no repositório").
- **Nenhum `.pdf` entrou no histórico** (conferido em todos os caminhos dos 109 commits).

### 3.7 CSV do Cittamobi
- `linhas_onibus_manaus.csv` existe só no diretório local e está no `.gitignore` (linha 48,
  confirmado com `git check-ignore -v`).
- **Nunca entrou no histórico:** nenhum `.csv` em nenhum caminho dos 109 commits. A palavra
  "Cittamobi" só aparece no `.gitignore` e em docs/spikes/onibus-osm.md (como fonte citada,
  sem dados) e no corpo do PR #11.

---

## 4. Coerência do README com o app

| Item | Situação |
| --- | --- |
| Funcionalidades | Batem com o código: rota, comparador com selos e controle Economia ↔ Rapidez, faixa de preço dos apps, aviso de corredor, atalhos do ônibus, gráfico e projeção mensal, registro e histórico com CSV, locais salvos, Ajustes, temas claro e escuro, fontes grandes. |
| "560+ testes" | `npm test`: **27 suítes, 575 testes, todos passando**. Correto. |
| "4 meses de viagens" no modo demonstração | Correto: do 1º dia de 3 meses atrás até hoje (src/lib/demo-trips.ts). |
| Selo do CI | URL correta (`ci.yml`, `branch=main`); última execução na main com sucesso (#15, 03/12). Hoje só aparece para quem está logado; passa a aparecer para todos quando o repositório for público. |
| Imagens | Os 7 caminhos (`assets/images/icon.png` e os 6 arquivos de `docs/imagens/`) existem na `main`. |
| Links internos | `src/lib/routing.ts`, `src/db/connection.ts`, `src/db/migrations.ts`, `src/lib/csv.ts`, `src/lib/http.ts`, `src/constants/cidades.ts`, `docs/spikes/onibus-osm.md`, `PROJETO.md`, `LICENSE` e as âncoras `#como-rodar` e `PROJETO.md#espera-do-ônibus` existem. |
| `releases/latest` | **Hoje dá 404: não há nenhum release.** Veja o bloqueio B1. |
| Comentário no README (linha 21) | `<!-- Troque o link abaixo pelo do APK anexado ao GitHub Release. -->` é uma sobra; `releases/latest` já é o link certo e sempre aponta para o release mais novo. Remover (R8). |
| Legenda do `03-historico.png` | O alt e o LEIA-ME dizem "Histórico do mês com o gasto por modo", mas o print mostra os totais, os destaques e "Últimos 6 meses"; a seção "Por modo" fica abaixo. Ajustar o texto (R8). |

---

## 5. Preparação do release v1.0.0 (não executado)

### APK a anexar
Último build `preview` do EAS:

| Campo | Valor |
| --- | --- |
| Build | `cf4f46b8-df95-4c8e-a8e6-411d838db9d4` (FINISHED, 03/12/2026 22:25 UTC) |
| Versão | 1.0.0, versionCode 1 |
| Commit | `1ef4766`, da branch do PR #15. **O código do app é idêntico ao da `main` (`7611131`)**: entre os dois só mudaram os 6 arquivos de imagem de `docs/imagens/`. |
| Validade do artefato no EAS | **17/12/2026**: baixe o APK antes dessa data. |

### Passos (cada `push`, tag e release exige seu ok)
```bash
# 1. Baixar o APK (o campo artifacts.buildUrl do JSON é o link)
npx eas-cli@latest build:view cf4f46b8-df95-4c8e-a8e6-411d838db9d4 --json
curl -L -o rota-certa-v1.0.0.apk "<artifacts.buildUrl>"
certutil -hashfile rota-certa-v1.0.0.apk SHA256          # anotar nas notas

# 2. Tag anotada na main
git tag -a v1.0.0 7611131 -m "Rota Certa v1.0.0"
git push origin v1.0.0

# 3. Release com o APK anexado (notas abaixo salvas em um arquivo fora do repositório)
gh release create v1.0.0 rota-certa-v1.0.0.apk \
  --verify-tag --title "Rota Certa v1.0.0" --notes-file notas-v1.0.0.md
```
O release pode ser criado com o repositório ainda privado. Assim, quando ele ficar público, o
link `releases/latest` do README já funciona.

### Notas de versão (rascunho)
```markdown
## Rota Certa v1.0.0

Primeira versão pública. Compara custo e tempo de carro próprio, ônibus, carro por app e moto
por app para ir de A até B, e mostra quanto você gasta com transporte por mês.

### Destaques
- Rota no mapa a partir da sua localização ou de locais salvos, com busca de endereço.
- Comparação porta a porta com selos (mais barato, mais rápido, melhor equilíbrio) e controle
  Economia ↔ Rapidez.
- Em Manaus: pico com sentido (bairro→centro de manhã, centro→bairro à tarde) e aviso de
  corredores críticos, segundo o estudo de mobilidade da SEINFRA/AM.
- Registro de viagens, histórico mensal com destaques e exportação em CSV.
- Modo claro e escuro e suporte a fontes grandes.

### Instalação (Android)
1. Baixe `rota-certa-v1.0.0.apk` abaixo.
2. Abra o arquivo e permita a instalação de apps desta fonte.

No iOS, rode pelo Expo Go (veja o README).

### Para avaliar rápido
Este APK é a versão de demonstração. Em **Ajustes → Dados de demonstração**, toque em
**Gerar dados de exemplo** para ver o app com cerca de 4 meses de viagens e locais fictícios
em pontos públicos de Manaus. Os dados ficam marcados e podem ser apagados no mesmo lugar,
sem tocar nos seus.

### Observações
- Os valores são estimativas configuráveis em Ajustes, não preços nem horários reais.
- As rotas vêm do servidor público de demonstração do OSRM, sem dados de trânsito; o trânsito
  entra como fator por horário.
- Dados de endereços e rotas © colaboradores do OpenStreetMap.

SHA-256 do APK: `<hash>`
```

### Modo demonstração ligado: é bom para quem avalia?
**Sim.** Sem dados, o Histórico e os locais salvos abrem vazios, e o avaliador precisaria
registrar várias viagens para ver gráficos, destaques e comparação entre meses. Com o modo
demonstração, basta um toque. Ele também é seguro:
- **não gera nada sozinho**: só cria os dados quando o usuário toca em "Gerar";
- os dados ficam marcados (`exemplo = 1`) e são apagados sem tocar nos reais;
- só traz locais públicos;
- não aparece no perfil `production` (Play Store).

O único custo é a seção "Dados de demonstração" aparecer nos Ajustes de quem usa o APK de
verdade, o que é aceitável num APK de portfólio. As notas acima dizem que é a versão de
demonstração e explicam como usar.

---

## 6. Conclusão

### Bloqueios (impedem publicar)
- **B1. O link de download do README dá 404 enquanto não houver release.** Crie o release
  v1.0.0 (seção 5) **antes** de mudar a visibilidade, ou no mesmo momento. Não é problema de
  segurança, mas a primeira impressão de quem chega pelo portfólio seria um link quebrado.

Nenhum bloqueio de segurança, privacidade ou licença.

### Recomendações
- **R1. Decida sobre o keystore antes de publicar o APK.** O PROJETO.md manda gerar um keystore
  novo antes da Play Store porque as senhas do atual foram expostas. Se o v1.0.0 sair assinado
  com o keystore atual e depois ele for trocado, os próximos APKs **não instalam por cima** do
  v1.0.0 (assinatura diferente). Quem instalou terá de desinstalar e perderá os dados locais.
  Opções:
  - (a) gerar o keystore novo agora, atualizar a SHA-1 da chave do Google Maps e fazer um build
    preview novo para o release;
  - (b) publicar com o atual e aceitar a reinstalação depois.
  Para um portfólio, (b) é aceitável; (a) evita retrabalho.
- **R2. Confira a chave do Google Maps no Google Cloud** antes de distribuir o APK: restrição
  por pacote e SHA-1, só "Maps SDK for Android", e um alerta de orçamento.
- **R3. Reescreva no PROJETO.md a frase "as senhas do atual foram expostas"**, por exemplo como
  "gerar um keystore definitivo antes da Play Store". Ela não contém segredo, mas anuncia
  publicamente uma fragilidade.
- **R4. Torne tocável a atribuição do OpenStreetMap no app**, abrindo
  openstreetmap.org/copyright, para cumprir o "meio de acessar mais informação" das diretrizes
  da OSMF.
- **R5. (Opcional) Tela "Sobre / Licenças"** com as licenças de terceiros e a atribuição do
  OSM e do Google.
- **R6. (Futuro) Chave remota para desligar o Nominatim** sem atualizar o app, como pede a
  política, se o número de usuários crescer. Hoje é aceitável.
- **R7. Ligue "Block command line pushes that expose my email"** no GitHub (Settings → Emails),
  para manter os commits só com o noreply.
- **R8. Ajustes pequenos no README**: remover o comentário da linha 21 e alinhar a legenda do
  `03-historico.png` (e o LEIA-ME) com o que o print mostra.
- **R9. Atualize o PROJETO.md ao publicar.** A regra "Nunca: tornar o repositório público" e o
  comando `gh repo create … --private` ficam desatualizados e podem confundir sessões futuras de
  agentes.
- **R10. Configurações do repositório público:** manter a aprovação de workflows para
  colaboradores de primeira viagem (o padrão do GitHub) e considerar proteger a `main`.

### Pode publicar?
**Sim**, depois de resolver B1, ou seja, com o release v1.0.0 criado antes ou junto da mudança
de visibilidade. O histórico completo, inclusive os commits que só existem nos PRs, não tem
segredos nem dados pessoais. A R1 deve ser decidida antes de gerar o release.
