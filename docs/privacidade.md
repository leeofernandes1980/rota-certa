# Política de privacidade do Rota Certa

Última atualização: 5 de dezembro de 2026.

O Rota Certa é um app gratuito, de código aberto, que compara custo e tempo de ir de um lugar a
outro de carro próprio, ônibus, carro por app e moto por app, e registra quanto você gasta com
transporte. Ele é mantido por um desenvolvedor independente como projeto de portfólio
([código-fonte](https://github.com/leeofernandes1980/rota-certa)).

**Resumo:** o app não tem conta nem login, não tem anúncios, não usa ferramentas de análise nem
de rastreamento e não vende dados. O que você registra fica só no seu aparelho. Para calcular rotas
e buscar endereços, o app envia aos serviços abaixo só o necessário para cada pedido.

## O que fica no seu aparelho

Ficam num banco de dados local, no próprio aparelho, e não são enviados para nenhum servidor do
desenvolvedor (o app não tem servidor próprio):

- **Locais salvos** (como Casa e Trabalho): nome, endereço e coordenadas.
- **Viagens registradas**: data, forma de transporte, valores e os **nomes** da origem e do
  destino. As viagens não guardam coordenadas nem o trajeto.
- **Cotações**: o preço que você anotou de um app de corrida, com o app, a distância, a duração e
  o horário. Sem coordenadas nem endereços.
- **Ajustes**: preços, consumo do carro, horários de pico, orçamento e preferências.

Você pode apagar esses dados a qualquer momento: excluindo itens no app, limpando os dados do app
nas configurações do sistema ou desinstalando o app.

## Localização

O app pede permissão de localização **só enquanto está em uso** (nunca em segundo plano) e só
quando você escolhe usar sua posição, por exemplo como origem da rota. A localização é usada
para:

- calcular a rota a partir de onde você está;
- mostrar o endereço da sua posição, com o serviço de endereços do próprio sistema (no Android,
  do Google; no iOS, da Apple);
- dar prioridade a resultados próximos na busca de endereços. Nesse caso o app envia só uma área
  aproximada, arredondada a cerca de 1 km.

Sua posição não é gravada no histórico nem enviada ao desenvolvedor. Você pode negar ou retirar a
permissão; o app continua funcionando com endereços digitados.

## Serviços externos

O Rota Certa **não tem servidor próprio**: nenhum dado é enviado ao desenvolvedor. Para
funcionar, o app se comunica diretamente com os serviços abaixo, e só com eles. Cada um recebe
também o endereço IP do aparelho, como em qualquer acesso à internet, e trata os dados conforme a
própria política:

| Serviço | O que recebe | Para quê |
| --- | --- | --- |
| Nominatim, da Fundação OpenStreetMap | O texto que você buscou e, se houver, a área aproximada (cerca de 1 km) | Buscar endereços ([política](https://osmfoundation.org/wiki/Privacy_Policy)) |
| Serviço de endereços do sistema (Google no Android, Apple no iOS) | As coordenadas da sua posição, só quando você usa sua localização | Mostrar o endereço de onde você está ([Google](https://policies.google.com/privacy), [Apple](https://www.apple.com/legal/privacy/)) |
| Servidor de rotas OSRM (FOSSGIS e.V.) | As coordenadas da origem e do destino | Calcular a rota de carro ([condições de uso](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server)) |
| Google Maps (Android) ou Apple Maps (iOS) | A região do mapa exibida na tela. No Android, o componente de mapa do Google também coleta por conta própria dados do aparelho (modelo e versão do sistema), relatórios de falha do mapa, interações com o mapa e um identificador próprio do componente, que não identifica você | Mostrar o mapa e a rota ([Google](https://policies.google.com/privacy), [Apple](https://www.apple.com/legal/privacy/)) |

## Quando você abre outro app

Alguns botões abrem outros apps. Nada é enviado sem um toque seu, e os que levam a origem ou o
destino avisam antes, na primeira vez:

- **Conferir preço** no Uber: o link que abre o app leva a origem e o destino (coordenadas, nome
  e endereço do local). Se a origem for "Minha localização", vai só a indicação `my_location`, e
  o Uber obtém a posição por conta própria. Sem o app instalado, o link abre o site do Uber.
- **Conferir preço** na 99 ou no inDrive: o endereço do destino (ou, sem endereço, o nome do local
  com a cidade, como "Trabalho, Manaus") é copiado para a área de transferência, para você colar
  no app. Nada vai no link.
- **Ver linhas de ônibus**: as coordenadas da origem e do destino vão no link que abre o Google
  Maps (ou o site, sem o app).
- **Previsão em tempo real**: abre o app de ônibus da cidade (em Manaus, o Cadê Meu Ônibus) ou a
  página dele na loja de apps, sem enviar origem, destino nem outro dado seu.

Depois disso, o que acontece com os dados segue a política de cada um desses apps e sites.

## Exportar dados

Ao tocar em "Exportar", o app gera um arquivo CSV com suas viagens ou cotações e abre o menu de
compartilhamento do sistema. Você escolhe para onde o arquivo vai.

## Crianças

O app não é direcionado a crianças e não coleta dados de forma intencional de menores de 13 anos.

## Seus direitos (LGPD)

Como os dados ficam no seu aparelho, você mesmo pode consultá-los, corrigi-los, exportá-los e
apagá-los pelo app. O desenvolvedor não tem acesso a eles. Para dúvidas sobre esta política,
abra uma [issue no repositório do projeto](https://github.com/leeofernandes1980/rota-certa/issues).

## Mudanças nesta política

Mudanças serão publicadas neste arquivo, com a data de atualização no topo. O histórico completo
fica no [repositório](https://github.com/leeofernandes1980/rota-certa/commits/main/docs/privacidade.md).
