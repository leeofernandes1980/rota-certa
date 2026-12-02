# Spike: dados de ônibus do OpenStreetMap em Manaus

- **Data da coleta:** 02/12/2026 (base do OSM: 2026-12-02 18:03–18:06 UTC)
- **Perguntas:** o OSM serve para (a) achar as paradas mais próximas de um ponto e (b) listar
  linhas que ligam origem e destino?
- **Escopo:** só investigação. Nenhum código do app mudou.

## Resposta curta

| Pergunta | Decisão | Motivo principal |
| --- | --- | --- |
| (b) Linhas que ligam A e B | **Não implementar com o OSM** | Há **1** linha numerada em toda a cidade, de umas 220, e nenhuma linha tem paradas |
| (a) Parada mais próxima | **Não implementar como "parada mais próxima"** | O OSM tem cerca de 10% das paradas; em 20 dos 57 bairros mapeados não há nenhuma |
| Consulta ao vivo ao Overpass | **Não usar no app** | A política desencoraja esse uso, e as respostas levaram de 35 a 46 s ou deram erro |

O que o OSM tem de bom são os **terminais e as estações** (T1 a T7 e E1 a E4 estão mapeados). Se
um dia (a) entrar, deve ser reduzida a isso, com arquivo gerado por pipeline (seção 6).

## 1. O que existe no OSM

Área: município de Manaus (`boundary=administrative`, `admin_level=8`). As relações foram
conferidas com uma segunda consulta, por retângulo da mancha urbana, que também procurou tags
alternativas (`share_taxi`, `route_master`, `type=network` etc.). O resultado foi o mesmo.

### Paradas

| Item | Quantidade |
| --- | ---: |
| `highway=bus_stop` | 336 (316 nós, 20 vias) |
| `public_transport=platform` + `bus=yes` | 255 (227 nós, 28 vias) |
| Têm as duas marcações | 245 |
| **Paradas distintas (união)** | **346** |
| Com `name` | 140 (29 são genéricos, como "Ponto de ônibus") |
| Com as linhas que atendem (`route_ref`) | **1** (`407;409`) |
| Com `shelter` / `bench` | 62 / 49 |
| Pares a menos de 10 m (possíveis duplicatas) | 13 |

- **Idade:** 255 das 346 (74%) não são editadas desde antes de 2022. Só 53 foram editadas em 2025
  ou 2026. Edição mais recente: 11/11/2026.
- **Comparação com a cidade:** um relatório da SMTU de 2018, citado em [artigo da ANTP][antp],
  fala em 986 paradas com abrigo e 2.358 sem abrigo, ou seja, umas 3.344. O OSM teria **cerca de
  10%**. É um número antigo e de segunda mão; não achei total oficial mais novo.

### Linhas (`route=bus`)

| Item | Quantidade |
| --- | ---: |
| Relações `route=bus` | **2** |
| Com `ref` (número da linha) | **1** (linha 440) |
| Com paradas como membros, em qualquer ordem | **0** |
| `route_master` | 0 |

| Relação | Última edição | Conteúdo |
| --- | --- | --- |
| [2214989][r440] (linha 440) | 28/08/2026 (v51) | 45 vias, 11,8 km, sem paradas |
| [6520942][r652] (sem nome nem número) | 22/08/2016 (v1) | 1 via |

**Data recente não quer dizer linha conferida.** A edição de 2026 na 440 veio de um ajuste de
conversões proibidas na rua Barão do Rio Branco ([changeset 188173608][cs], feito por imagem de
satélite). A relação foi criada em 2012, tem 14 quebras entre vias consecutivas e não passa a menos
de 5,4 km do T1, embora a 440 vá até o Centro segundo o Cittamobi e o Moovit.

### Terminais e estações

| Item | Quantidade |
| --- | ---: |
| `public_transport=station` | 47 (12 são portos, 35 de ônibus) |
| `amenity=bus_station` | 38 (inclui as 35 acima) |

- **Bom:** T1 a T7 e E1 a E4 aparecem. Cada lugar costuma ter vários objetos (o T6 tem 4), e o T7
  e a E1 estão só como plataformas e paradas, então é preciso agrupar.
- **Ruim:** entre os 38 há uma garagem de empresa e 3 paradas comuns perto da Nilton Lins. Há
  também nomes com erro ("Temrinal 7 - Tarumã").

## 2. Cobertura: até que distância fica a parada mapeada?

Sorteei 400 pontos em cada um dos 57 bairros com limite no OSM e medi a distância em linha reta até
a parada ou estação mais próxima. Faltam alguns bairros, como o Jorge Teixeira.

| Recorte | Até 400 m | Até 800 m |
| --- | ---: | ---: |
| Todos os 57 bairros | 17% | 37% |
| Sem Tarumã, Tarumã-Açu, Distrito Industrial I e Lago Azul | 23% | 49% |

| Bairro | Paradas | Distância mediana | Até 400 m |
| --- | ---: | ---: | ---: |
| Da Paz | 33 | 178 m | 88% |
| Centro | 22 | 257 m | 68% |
| Parque Dez de Novembro | 33 | 277 m | 67% |
| Compensa | 11 | 403 m | 50% |
| Cidade Nova | 12 | 683 m | 21% |
| Distrito Industrial I | 1 | 1.442 m | 3% |
| Ponta Negra | 4 | 2.025 m | 4% |
| Colônia Antônio Aleixo | 0 | 4.457 m | 0% |

- **20 bairros não têm nenhuma parada** e outros 15 têm uma ou duas. Educandos, São Jorge, Armando
  Mendes, Betânia e Zumbi dos Palmares estão entre os zerados.
- **Nove bairros reúnem 246 das 346 paradas (71%):** Novo Aleixo, Parque Dez, Flores, Da Paz,
  Alvorada, Tarumã, Centro, Chapada e São Geraldo.
- A medida é por área, não por população, e inclui mata e áreas vazias. Serve para comparar
  bairros; não é "porcentagem dos passageiros".

## 3. Cinco pares reais

Pontos: os que o Nominatim devolve para cada nome, como no app. Para bairros, é um ponto central.
Distâncias em linha reta.

| Par | Parada mais próxima da origem | Parada mais próxima do destino | Linhas OSM que atendem as duas, em ordem |
| --- | --- | --- | ---: |
| Cidade Nova → Distrito Industrial | 795 m (plataforma do T3) | 348 m (sem nome; a segunda fica a 2,9 km) | **0** |
| Ponta Negra → Centro | 1.521 m (sem nome, editada em 2018) | 129 m (Colégio Santa Dorotéia) | **0** |
| T1 → Amazonas Shopping | 70 m (plataforma A do T1; parada comum a 311 m) | 127 m (Amazonas Shopping C/B) | **0** |
| Jorge Teixeira → Centro | 2.150 m (sem nome, editada em 2014) | 129 m (Colégio Santa Dorotéia) | **0** |
| Compensa → Manauara Shopping | 198 m (Ponto de ônibus) | 271 m (Av. Humberto Calderaro 03) | **0** |

Afrouxei o critério para "o traçado passa a até 800 m dos dois pontos", sem exigir paradas, e o
resultado continua **0 nos cinco**. A 440 não chega a menos de 1,9 km de nenhum dos pontos.

**O zero é falta de dados, não de ônibus.** O IMMU confirma linhas em pelo menos dois pares
([comunicado de 10/06/2026][expressas]): o Expresso Leste para no Amazonas Shopping e no T1, e a
640 e o Expresso Norte ligam o T4 ("Terminal Jorge Teixeira" no OSM) ao T1.

## 4. Três linhas conhecidas: OSM × IMMU

| Linha | O que o IMMU divulgou | No OSM |
| --- | --- | --- |
| **640** | Em operação normal, no corredor T4 / T3 / E4 a E1 / T1 ([10/06/2026][expressas]) | **Não existe** |
| **A204** | Parque Mosaico / Planalto / E2-Arena; desde 19/03/2026 passa pela av. José Moacir Teberga de Toledo ([16/03/2026][a204]) | **Não existe** |
| **005** | Vivenda Verde / T7 / Campos Sales; novo trajeto em [19/02/2026][l005a] e extensão à comunidade Kokama desde 24/08/2026 ([19/08/2026][l005b]) | **Não existe** |

Não dá para dizer que o OSM está desatualizado nessas linhas: ele simplesmente não as tem. E a rede
muda bastante. Só nos comunicados lidos, de fevereiro a outubro de 2026, houve 4 linhas novas
(003, A456, 061 e C-902) e mudanças em várias outras.

## 5. Arquivo `linhas_onibus_manaus.csv` (catálogo do Cittamobi)

Recebido durante o spike e lido com `codigo_linha` como texto
(`pd.read_csv(..., dtype={"codigo_linha": "string"})`), o que preserva os 66 códigos que começam
com zero.

**Conteúdo:** 264 trajetos de 221 códigos, com número da linha e um resumo como "Terminal 4 /
Terminal 3 / Cidade Nova / ... / Centro". Estrutura limpa: sem vazios, sem duplicatas exatas e
códigos padronizados. Uns 9 trajetos têm prefixo sobrando (ex.: "642.1 - Hotel Ibis").

| Uso | Serve? | Por quê |
| --- | --- | --- |
| (a) Paradas próximas | **Não** | Não tem coordenadas nem paradas |
| (b) Linhas entre A e B | **Não, como está** | O resumo cita poucos lugares; buscar por nome erra muito |
| Conferir quais números de linha existem | Parcialmente | É quase completo, mas defasado |
| Publicar no app ou no repositório | **Não, sem autorização** | Os termos proíbem cópia e divulgação |

**Nos cinco pares, por busca de texto com sinônimos** (Cidade Nova = T3, Jorge Teixeira = T4 etc.):

| Par | Linhas achadas | Observação |
| --- | ---: | --- |
| Cidade Nova → Distrito Industrial | 0 | Pode exigir baldeação |
| Ponta Negra → Centro | 1 | 120 |
| T1 → Amazonas Shopping | 0 | **Falso negativo:** o Expresso Leste atende os dois |
| Jorge Teixeira → Centro | 9 | Só 1 sem o sinônimo do T4 |
| Compensa → Manauara Shopping | 0 | Só a 409 cita o Manauara, e não a Compensa |

**Atualização:** `data_consulta` é o dia da cópia, não a data do dado.
- Nenhum trajeto cita T6 ou T7, e o IMMU cita o T7 desde pelo menos [maio de 2025][t7].
- De 74 códigos citados nos comunicados lidos (2025–2026), 63 estão no CSV (85%). Faltam 003, 023,
  061, 340, 341, 342, 343, 344, 354, A205 e C-902. A 344 pode ter sido extinta em 2025.
- 640 e A204: compatíveis com o IMMU nos pontos principais. **005: defasada** (aparece terminando em
  E2 ou E3, sem T7). Expresso Norte e Expresso Leste não aparecem.

**Licença:** os [termos do Cittamobi][citta] vedam uso comercial, reservam os direitos sobre as bases
de dados e proíbem "reproduzir, divulgar, copiar, ceder" o conteúdo sem autorização expressa.
Distribuir o arquivo no app se encaixa nisso. Recomendo **não versionar** o CSV e usá-lo só como referência pessoal. (Leitura
dos termos, não parecer jurídico.)

## 6. Recomendação

### Formato: ao vivo ou pipeline?

| | Consulta ao vivo (Overpass) | Arquivo gerado por pipeline |
| --- | --- | --- |
| Política | [Servidor principal][wiki]: "strongly discouraged" para apps que só consomem dados. O [manual][manual] cita app com a instância pública como backend entre os usos problemáticos | Poucas consultas por mês, ou extrato da Geofabrik |
| Resposta medida | 4 erros 502 em 9 tentativas; os 5 sucessos levaram 35–46 s (o app desiste em 10 s) | Imediata, offline |
| Alternativa | private.coffee aceita qualquer projeto, mas não respondeu em 2 tentativas (40 s e 60 s) | — |
| Tamanho | — | 384 pontos: 26 KB (6 KB com gzip) |
| Outras cidades | Funciona em qualquer uma | Precisa de um arquivo por cidade |

As medições são de uma tarde e de uma única rede; a política, sozinha, já decide a favor do
pipeline.

### O que fazer

1. **(b) Não implementar com o OSM.** Não há filtro ou algoritmo que compense a falta das linhas.
2. **(a) Não implementar agora.** Uma "parada mais próxima" a 2 km, com uma parada real na esquina,
   é pior que não mostrar nada.
3. **Manter o ônibus do comparador como está** (1,5× o carro + caminhada e espera dos Ajustes). Não
   usar distâncias do OSM no tempo de caminhada.
4. **Alternativa barata para o usuário:** botão "Ver linhas de ônibus" que abre o Google Maps em
   modo transporte público, por link documentado e sem chave
   (`https://www.google.com/maps/dir/?api=1&origin=…&destination=…&travelmode=transit`). Funciona em
   qualquer cidade onde o Google tenha os dados. **Testar antes** se há dados para Manaus, o que não
   verifiquei. Avisar que origem e destino vão para o Google.
5. **Caminho certo para (b):** pedir ao IMMU, pela Lei de Acesso à Informação, o GTFS ou as paradas
   e os itinerários, com permissão de uso. O [Mobility Database][mdb] não tem feed de Manaus (são 28
   do Brasil em 8.072, parte deles de bicicletas). Não verifiquei outros catálogos.

### Se (a) entrar no futuro, em versão reduzida

- **Conteúdo:** terminais e estações agrupados e revisados à mão, mais as paradas do OSM como
  camada "mapeadas". Sem lista de linhas.
- **Pipeline:** GitHub Action mensal, com 1 consulta e recuo exponencial. Grava um JSON com a data
  do dado, falha se a contagem cair mais de 10% e abre PR para revisão.
- **Licença:** o JSON é base derivada do OSM e fica sob **ODbL**, separado do código MIT, com
  "© colaboradores do OpenStreetMap" e link para
  [corrigir o mapa](https://www.openstreetmap.org/fixthemap).

Avisos sugeridos:

| Onde | Texto |
| --- | --- |
| Título | "Paradas mapeadas por perto" (nunca "parada mais próxima") |
| Lista ou mapa | "Mapa colaborativo e incompleto: pode haver paradas mais perto que não aparecem aqui." |
| Nada em 800 m | "Nenhuma parada mapeada por perto. Isso não significa que não haja ônibus." |
| Distância | "Em linha reta. O caminho a pé pode ser maior." |
| Rodapé | "Dados de DD/MM/AAAA © colaboradores do OpenStreetMap. Confirme linhas e horários com o IMMU ou no app Cadê Meu Ônibus." |

**Quando reavaliar** (limites sugeridos): GTFS oficial disponível; ou, no OSM, mais de 2.000 paradas
para (a) e mais de 70% das linhas com `ref` e paradas ordenadas para (b).

## 7. Limitações deste spike

- Retrato de um único dia, sem conferência em campo.
- Distâncias em linha reta; para bairros, o ponto central do Nominatim pode cair longe das ruas
  mais usadas (caso da Ponta Negra).
- O total de paradas é de 2018 e o de linhas (223) é de [notícia de 2024][av2024].
- O IMMU não publica lista de linhas que eu tenha encontrado. Comparei com comunicados, que citam
  só as linhas alteradas; a amostra não é aleatória.
- Não procurei linhas reais para Cidade Nova → Distrito e Compensa → Manauara fora do CSV.

## Apêndice: como repetir

Foram 5 consultas bem-sucedidas ao Overpass (uma delas de status), em sequência, com User-Agent
genérico, pausa entre elas, recuo exponencial nos erros e análise offline. No Nominatim, 9 buscas a
no máximo 1 por 1,5 s.

```
[out:json][timeout:180];
area["boundary"="administrative"]["admin_level"="8"]["name"="Manaus"]->.m;
(nwr(area.m)["highway"="bus_stop"];
 nwr(area.m)["public_transport"~"^(platform|stop_position|station)$"];
 nwr(area.m)["amenity"="bus_station"];
 nwr(area.m)["highway"="platform"];);
out meta center;
```

```
[out:json][timeout:240];
area["boundary"="administrative"]["admin_level"="8"]["name"="Manaus"]->.m;
rel(area.m)["type"="route"]["route"~"^(bus|minibus|share_taxi|trolleybus)$"]->.r;
.r out meta geom;
rel(br.r)["type"="route_master"]; out meta;
node(r.r); out meta;
```

Dados de mapa © colaboradores do [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL.

[antp]: https://files.antp.org.br/2019/10/9/parada-de-onibus-com-uso-de-materiais-alternativos-2.pdf
[r440]: https://www.openstreetmap.org/relation/2214989
[r652]: https://www.openstreetmap.org/relation/6520942
[cs]: https://www.openstreetmap.org/changeset/188173608
[expressas]: https://www.manaus.am.gov.br/noticia/noticia-transporte/prefeitura-immu-linhas-expressas/
[a204]: https://www.manaus.am.gov.br/noticia/nota/prefeitura-immu-linhas-de-onibus-parquemosaico/
[l005a]: https://www.manaus.am.gov.br/semcom/prefeitura-immu-onibus-zonaoeste/
[l005b]: https://www.manaus.am.gov.br/noticia/noticia-transporte/prefeitura-immu-linha-005/
[t7]: https://www.manaus.am.gov.br/noticia/nota/alteracao-linhas-onibus/
[citta]: https://www.cittamobi.com.br/home/termos/
[wiki]: https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances
[manual]: https://dev.overpass-api.de/overpass-doc/en/preface/commons.html
[mdb]: https://mobilitydatabase.org
[av2024]: https://amazonasvirtual.com.br/2024/prefeitura-de-manaus-entrega-mais-15-onibus-novos-com-ar-condicionado
