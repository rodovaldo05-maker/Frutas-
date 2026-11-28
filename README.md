# FRUTO Legacy

RPG 3D de ilhas e frutas de poder, feito em HTML/JavaScript com Three.js e Rapier,
empacotado para Android com Capacitor. A ideia completa está em [IDEIA.md](IDEIA.md) e o
projeto detalhado em [docs/](docs/00-visao-geral.md).

## Estado atual: Fase 1 — base e movimento

Uma ilha de teste (Ilha de Treino) com o corpo base do FRUTO Laboratório (Edição 18), rosto,
controles de celular, teclado e controle, câmera, HUD, menu de pausa e salvamento.
Movimentos: andar, correr, agachar, deslizar, pular (com tolerância de borda e buffer),
salto duplo, esquiva (no chão e no ar), escalar paredes de pedra e troncos, agarrar e
subir bordas, salto na parede, corrida na parede, planar, rolamento contra dano de queda,
nadar, mergulhar (com ar limitado) e escorregar em rampas íngremes.
Cada área da ilha tem uma placa com a dica do movimento, e a missão "Treino de
movimento" (11 objetivos, 1.000 moedas e 500 de experiência) acompanha o aprendizado.
Duas camadas de evolução que somam: cada nível de aventureiro dá 3 pontos de status que
você distribui (Força, Defesa, Fruta, Espada, Vitalidade; cada ponto de Força soma 1 de
fôlego), e o treino pela prática (documento mestre 4.0) sobe Fôlego, Força, Agilidade e
Natação sozinho com o que o personagem realmente faz, com antifarm e marcos, sem poder ser
distribuído. O Correr dobra a velocidade de andar.

Combate base (atualização 2): Atacar com o combo Jab → Direto → Gancho do laboratório,
Defender (segurar) com defesa perfeita e Postura, esquiva que cancela o golpe, hitstop e
números de dano. Na Arena de combate há bonecos de treino e Recrutas que avisam antes de
bater, defendem às vezes e dão experiência e moedas. Lutar treina Força, Resistência
Física, Reflexos e Defesa.

Poderes das frutas (atualização 3): com uma fruta comida aparece a barra de Energia e três
habilidades (teclas 1 · 2 · 3 ou slots da barra) com o gesto do laboratório e efeito real:
projéteis, investidas, áreas, pontos marcados, faixas, cones, muralha, teleporte e raio em
cadeia, que congelam, queimam, puxam, empurram ou lançam. A fruta troca o combo pelos golpes
dela e tem domínio próprio (1 a 100) que libera a segunda e a terceira habilidade.

Armas (atualização 4): o Mestre de Armas, ao lado do Trocador, vende três espadas (Lâmina de
Treino 500, Sabre Rubro 4.000, Lâmina das Marés 15.000). A espada vai para o slot 2: combo
de três cortes com rastro e três habilidades (Z X C) que abrem com a proficiência com espadas,
que é do tipo de arma e não se perde ao trocar de espada. Pontos de Espada aumentam o dano.

Raças (atualização 5): no começo o jogador escolhe Humano, Aquático, Ghoul ou Homem do Céu,
cada um com passivas reais (ex.: 3 saltos extras do Homem do Céu, respirar na água do
Aquático, +20% de dano de fruta do Ghoul, +15% de experiência física do Humano), habilidade
ativa (F ou botão da raça), maestria racial com marcos e partes visuais próprias.

Elementos (atualização 6): no Acampamento Elemental, Recrutas de fogo, gelo e raio deixam o
jogador queimando, congelado, lento ou com choque (3 cargas atordoam) e marcam círculos no chão
para esquivar; a água apaga o fogo. Resistência Elemental e Voo (planando com a asa-delta)
agora treinam pela prática.

Vontade e estilos (atualização 7): o Mestre de Luta ensina estilos de luta para o slot 3
(Combate Básico, Corpo Voltaico, Caratê das Marés: combo, 4 técnicas por maestria e passiva) e
a Vontade de Armadura (+dano, −dano recebido, braços escuros) e de Percepção (esquiva
automática, aviso de ataque), com barra própria (G e H no PC).

Equipamento (atualização 8): armaduras e acessórios em 6 encaixes (cabeça, torso, pernas,
botas, anel, amuleto) com qualidade, peso, durabilidade, conserto, tetos e sinergias de raça;
as peças aparecem no corpo. Loja no Mestre de Armas e itens que caem dos Recrutas.

Porto das Origens (atualização 9): segunda ilha, a leste, com a primeira vila gerada pela
semente (praça com chafariz, avenidas, anel de ruas, 19 casas com porta, Prefeitura, Mercado,
Taverna, Ferreiro e Loja de Frutas) e validada (sem sobreposição, portas com acesso). Cais nas
duas ilhas com Barqueiros que fazem a travessia; mapa e minimapa trocam de ilha.

Bote (atualização 10): o bote do jogador fica amarrado no cais e navega de verdade entre as
ilhas: o analógico aponta o rumo, Correr acelera, o bote para no raso e no cais, balança com as
ondas e deixa esteira; Pular desce no cais ou na praia. Os Barqueiros trazem o bote até o cais
deles. Os avisos de local (placas, área descoberta, ilha) aparecem pequenos no topo por 0,2 s.

Vila viva (atualização 11): relógio do jogo com dia e noite (um dia = 24 minutos, lampiões
acendem à noite); casas mobiliadas com portas que abrem; 10 moradores com nome e ofício que vão
de casa ao trabalho, à taverna ou à praça e voltam pelas ruas; Loja de Frutas com 4 frutas por
dia sorteadas pela tabela de raridade da loja; Mestre de Missões na Prefeitura com 3 missões por
dia (entrega, caça, conversa, recado) e redistribuição de pontos paga.

Forja e profissões (atualização 12): Picareta e Vara de Pesca; mineração em 11 veios e pesca em 4
pontos (cais, praia e lagoa) com maestrias próprias; materiais dos inimigos; Forja da Rosa com 12
receitas, peças com 0 a 3 estrelas e melhorias de +1 a +10 com custo crescente e prévia; venda de
materiais na Mercadora; aba Profissões em Personagem.

Especializações e despertares (atualização 13): duas trilhas por raça na maestria 40 (aprimoradas
na 80) e despertar racial por prova na 100; despertar das frutas no slot 4 depois da Prova do
Despertar (domínio 59), com +30% de dano, recargas mais rápidas e aura; formas híbridas de Lobo,
Besta, Falcão, Fênix e dos dois Dragões (tecla H ou botão Forma) com partes no corpo e bônus.

Primeiro Mar (atualização 14): nove ilhas novas para navegar de bote — Praia dos Saqueadores,
Bosque Sussurrante, Duna Partida, Forte Maré-Alta, Pico Gélido, Porto das Lanternas, Caldeira
Rubra (com lava), Arena do Coliseu Partido e Fenda Celeste — cada uma com bioma próprio,
inimigos por nível (Nv. 25 a 700) e um chefe com barra no topo e recompensas; Capitão
Ferrugem (Nv. 25) no Porto das Origens; Carta do mar no mapa com nomes e faixas de nível.

Polimento e Android (atualização 15): personagens, placas e enfeites juntados em poucas malhas
(menos da metade das chamadas de desenho: 406 → 148 no início, 293 → 112 na vila); limite de
30/60 qps e resolução fixa; aba Acessibilidade com tamanho do texto, modo daltônico, atenuar
clarões e números de dano; vibração ao levar golpes; AAB assinado para a loja.

Combate naval (atualização 16): canhão giratório na proa do bote (Atacar atira, com mira
automática e arco previsto), casco com vida e conserto nos Barqueiros, e 10 navios corsários
patrulhando as ilhas do Primeiro Mar que atacam o bote, afundam e deixam saque.

Zoom com dois dedos (pinça) ou roda do mouse; Comprador de Itens na Ilha de Treino (e na
Mercadora do Porto) para vender armaduras e acessórios que caem dos inimigos.

Segundo Mar (atualização 17): depois de vencer a Guardiã da Fenda Celeste, o Portão das
Correntes abre a travessia com tempestade (chuva, ondas grandes e raios que ferem o casco)
até o Cais das Correntes, o Arquipélago Esmeralda e a Cidadela de Granito (Nv. 700–975).

Visual: guarda-roupa com 8 roupas (3 cores cada) e moradores vestidos; armaduras refeitas peça
por peça com frisos pela qualidade; efeitos das habilidades com brilho, clarões de impacto,
anéis duplos, pilares com miolo e orbes com rastro.

Efeitos do Laboratório Voxel (atualização 18): os efeitos das frutas do HTML do laboratório
nas habilidades do jogo — onda gigante e olho da maré, furacão de areia, nuvem de tempestade,
espinhos e muralha de gelo, pilares de fogo, prismas, ímã, garras, portais, marcas míticas,
carga na mão, contato dos socos e aura da fruta — com reforço de brilho onde ficavam finos.

Bestas marinhas e clima (atualização 19): Serpente de Coral, Mandíbula Cinzenta e Lanterna das
Profundezas surgem no mar aberto com aviso e três fases e são enfrentadas com o canhão; clima
por mar (sol, chuva, tempestade com raios) e destroços à deriva com baú.

M1 das frutas (atualização 20, Prompt Mestre — fases A e C): cada uma das 16 frutas tem
quatro ataques básicos próprios (M1-1 a M1-4, 64 no total, com os nomes do catálogo
oficial: Jab de Pressão, Chute Solar, Mordida Predatória, Esmagamento Dracônico…). Um
clique é um golpe; o próximo clique só entra nos últimos 8 quadros do golpe (guardado por
0,35 s), há 0,65 s para continuar depois da recuperação e, após o M1-4, a sequência volta ao
M1-1. Cada golpe tem ficha quadro a quadro (poses por articulação, quadro de impacto,
colisão, hitstop de 3/4/5/7 quadros, dano 0,85/0,95/1,05/1,25), chutes com a perna guiada,
efeito da fruta disparado pelo evento de impacto, variante na forma híbrida (cauda e asas
acompanham o golpe) e um indicador discreto 1/4 a 4/4. Fichas em
[docs/14-m1-fichas.md](docs/14-m1-fichas.md).

Desempenho (atualização 31): inimigos parados longe do jogador param de pensar e os corpos
longe deixam de ser recalculados a cada quadro (a atualização do jogo caiu de ~3,3 ms para
~1,3 ms por quadro no navegador).

Diárias e conquistas (atualização 30): três missões diárias pelo calendário, com Baú Diário e
sequência de dias, e 28 conquistas com recompensas e títulos para usar.

NPCs com missões (atualização 29): cada uma das 24 ilhas dos três mares tem um NPC com três
missões (caçar o acampamento, o desafio próprio da ilha e o chefe), com "!" e "?" sobre a cabeça,
aba Ilhas na janela de Missões, rastreador e marcas na carta.

Terceiro Mar (atualização 28): as ilhas 19 a 25 — Capital dos Mil Mastros (castelo e docas),
Santuário das Escamas (Sopro Ancestral), Tempestade Eterna (raios e para-raios), Fortaleza do
Horizonte (canhonada), Mar dos Ossos (ilhotas, costelas gigantes e gêiseres), Templo da Aurora
(escada em espiral até o santuário) e a Ilha Oculta (só aparece depois do enigma das pedras
rúnicas, com o chefe mundial Soberano Esquecido) — e os eventos raros Lua de Sangue, Navio
Fantasma e Maré Celeste. Detalhes no [doc 02](docs/02-mundo-e-ilhas.md).

Besta e ícones (0.27.5): as três habilidades da Besta ganharam gestos próprios na forma humana
(chifrada, rugido de peito aberto e pisão com a perna erguida), as formas híbrida e completa
passaram a usar as animações da própria Besta do laboratório e os efeitos ficaram bem mais
fortes (colunas, espinhos de terra, ondas de som, pedras e rachaduras em marfim e carmesim).
Todas as frutas ganharam um reforço de clarão e faíscas no golpe, e as marcas míticas do
Rugido, do Pisão e das habilidades da Fênix e dos Dragões passaram a aparecer. Materiais,
equipamentos e frutas usam os ícones desenhados no lugar dos emojis.

Meditação da fruta (0.27.1, automática na 0.27.2): o Descanso virou meditação em flor de
lótus — a aura da fruta envolve o corpo e a maestria sobe sozinha até o máximo ou até cancelar;
nas oportunidades de respiração, tocar no dourado dobra o progresso. Na 0.27.4, quanto mais
alto, mais rápido (e mais energia), e cada fruta tem condições que multiplicam a meditação
(a Besta ferida e atingida por um raio medita ×6; com a respiração, ×12). Ao subir de nível, o
personagem levita e solta uma explosão de energia na cor da aura. O analógico agora fica
parado onde o dedo toca.

Segundo Mar completo (atualização 27): as ilhas 14 a 18 — Geleira Silente (nevasca e
fogueiras), Ruínas do Sol Poente (quebra-cabeça de espelhos e câmara secreta), Ilha do Bosque
Noturno (névoa e ecos ilusórios que a Percepção desfaz), Bastião Vulcânico (erupções marcadas e
cavernas de magma) e Masmorra do Abismo (andares trancados, chaves e espinhos) — e o Portão do
Abismo, que leva ao Terceiro Mar depois do Carcereiro Sem-Rosto. Detalhes no
[doc 02](docs/02-mundo-e-ilhas.md).

Prompt Mestre concluído (atualização 26): salvo versão 6 com cópia de segurança antes de
migrar e recuperação de salvo corrompido, interface que só atualiza o que muda, toques
robustos com o aparelho ocupado, perda de contexto gráfico tratada e regressão completa. O
relatório dos 17 testes de aceitação está em [docs/15-prompt-mestre-relatorio.md](docs/15-prompt-mestre-relatorio.md).

Meditação e Haki (atualização 25): no Treinamento, Meditação (respirar no ritmo; treina
Concentração e Resistência Mental) e os três Haki — Observação (presença no minimapa,
previsão breve, treino com projéteis "sem visão"), Armamento (revestimento mais barato e
forte, onda curta, penetração parcial) e Rei (Desafio da Vontade e Pulso de Vontade, Y ou 👑).

Treino com pesos (atualização 24): o slot 4 da barra abre o TREINAMENTO — flexões e
agachamentos com pesos 3D (5 a 2.560 kg), séries de 10 repetições (cada uma com um toque e a
animação completa), descanso, fadiga e os atributos novos Constituição, Velocidade,
Impulsão, Precisão e Recuperação. Correr virou o padrão (sem botão de correr) e os botões
secundários da tela (Raça, Forma, Armadura, Percepção) ficam numa fileira sem sobreposição.

Maestria 1–1000 (atualização 23): a maestria de cada fruta vai de 1 a 1000 em seis estágios
(Iniciação a Despertar), com trilhas de afinidade, técnica e sincronia, multiplicador de
ambiente (favorável 1,5x a extremo 2,5x, raro até 4x, teto 4x), Batismo do Trovão para a
Tormenta, 10 marcos de transformação e o despertar da maestria. Salvos antigos migram sozinhos.
As híbridas usam o corpo do personagem no lugar da pele cinza, na proporção da forma, e o
Dragão Oriental completo foi refeito como serpente fina carmim e creme.

Formas de fera do laboratório (atualização 21): Lobo, Falcão, Besta, Fênix e os dois Dragões
usam os corpos híbrido e completo do HTML do Laboratório Voxel (Edição 18), sem mudar os
modelos: Lobo e Besta completos de quatro patas, Falcão e Fênix aves, Dragão Ocidental com
quatro patas e asas. O Dragão Oriental completo é novo: uma serpente celestial articulada de
doze segmentos que paira e ondula, com a cabeça, os chifres, os bigodes e a cauda do
laboratório. Botão Forma (ou H): humana → híbrida (domínio 20) → completa (domínio 50) →
humana. As animações de golpe são novas: na híbrida, os 4 golpes de M1 com cauda, asas e
mandíbula acompanhando; na completa, golpes do próprio animal (patada, mordida, bote, cauda,
chifrada, carga, batida de asa, mergulho, ascensão, garra anterior, ondulação e rugido).

HUD de jogo: status embaixo no centro (moedas, nível, fragmentos, vida, fôlego, energia e
experiência, com botões de voltar ao início e de missões), barra de equipar (1 Fruta, 2
Arma, 3 Estilo, 4 livre e Mochila) e, à direita, a lista de habilidades do item equipado com
Usar, tecla (Z X C V) e cadeado com o domínio necessário. O que falta e a ordem das próximas
atualizações estão em [docs/13-atualizacoes.md](docs/13-atualizacoes.md).

Frutas com tipo (Essência, Elemento, Fera) e raridade própria em 6 ranks (Comum 45%,
Incomum 28%, Rara 16%, Épica 7%, Lendária 3%, Mítica 1%), ficha completa de cada fruta em
`data/frutas.json`, catálogo com filtros e ficha 3D. Roleta com o Mercador de Frutas (×1 e
×10, moedas ou chaves, chances reais exibidas, garantia de Lendária ou melhor em 50 giros,
revelação silhueta → rank → fruta com Pular), Mochila de 60 frutas, Trocador de Fragmentos
(valor da ficha; 10 fragmentos = 1 chave), fruta viva na mão, comer com a animação do laboratório e a fraqueza à água
(usuário de fruta afunda, menos Maré e Geada). Chão suave com textura, sem linhas de
grade, e asa-delta nova com botão para ligar e desligar.

Interfaces no estilo dourado do jogo (doc 10): menu inicial com logo e o personagem ao
vivo, HUD com retrato, vida, fôlego, moedas, fragmentos, minimapa com bússola e
rastreador de missão, botões de ação com ícones, janelas de Pausa, Missões, Mapa da
Ilha (pergaminho, com zoom) e Créditos. A ilha tem árvores em blocos, pinheiros,
coqueiros, arbustos, capim, flores, pedras com musgo (colisão no formato real) e
construções com desenho de pedra, tijolo e tábua.

## Rodar

```bash
npm install
npm run dev        # abre em http://localhost:5173 (também na rede local, para testar no celular)
npm test           # regras, salvamento, relevo e simulação do movimento na ilha
npm run build      # gera dist/
```

## Gerar o APK

Precisa do Android SDK (plataforma 35) e Java 21.

```bash
export ANDROID_HOME=/caminho/do/android-sdk
npm run apk        # build + sync + gradle assembleDebug
# APK em android/app/build/outputs/apk/debug/app-debug.apk
```

## Controles

| Ação | Celular | PC | Controle |
|---|---|---|---|
| Mover | Joystick (lado esquerdo) | WASD | Analógico esquerdo |
| Câmera | Arrastar a tela | Arrastar o mouse | Analógico direito |
| Correr (alterna) | Correr | R | Apertar analógico esquerdo |
| Pular · salto duplo · planar | Pular (segurar caindo plana) | Espaço | A / ✕ |
| Esquiva | Esquiva | Shift | B / ◯ |
| Atacar (combo) | Tocar na tela | Clique ou J | X / ▢ ou RT |
| Defender (segurar) | Escudo | Botão direito ou K | RB / R1 ou LT |
| Equipar Fruta · Arma · Estilo | Barra de baixo | 1 · 2 · 3 · 4 | LB / L1 (próximo) |
| Habilidades do item equipado | Botões Usar (direita) | Z · X · C · V | Direcional ← ↑ → ↓ |
| Agachar · deslizar · mergulhar | Agachar | Ctrl | Apertar analógico direito |
| Status · Mochila · Missões · Mapa | Ícones no alto | P · B · L · M | — |
| Falar (Mercador, Trocador) | Botão Falar | E | Y / △ |
| Asa-delta (liga/desliga) | Botão da asa | U | — |
| Habilidade da raça | Botão da raça | F | Back / Select |
| Vontade de Armadura · Percepção | Botões 🛡 · 👁 | G · H | — |
| Pausa | Engrenagem | Esc | Start |

## Estrutura

```
src/core        laço com passo fixo, eventos, matemática
src/renderer    renderizador, céu, luz, câmera de terceira pessoa
src/physics     Rapier (colisores com etiquetas: escalável, material)
src/terrain     campo de alturas e malha do relevo em pedaços
src/ocean       mar com ondas Gerstner (a mesma onda na GPU e na física)
src/islands     Ilha de Treino
src/characters  corpo do laboratório, rosto, planador
src/animation   animação do laboratório + poses novas (escalar, pendurar, planar...)
src/movement    controlador do personagem, regras e números
src/controls    toque, teclado, mouse e controle
src/ui          menu inicial, HUD, minimapa, janelas, ícones, estilos
src/combat      regras do combate, combate do jogador, poderes, bonecos e Recrutas
src/weapons     espadas (dados, combo, habilidades) e modelo voxel
src/races       quatro raças: dados, passivas, ativas, maestria e partes visuais
src/styles      estilos de luta e Vontade
src/items       armaduras e acessórios (dados, totais, durabilidade) e visual no corpo
src/quests      missão de treino
src/fruits      roleta, mochila, trocador e modelos das frutas
src/progression nível, pontos de status e treino pela prática
src/vfx         poeira dos passos e efeitos dos poderes
src/world       construções, placas e natureza (árvores, pedras)
src/saves       salvamento local (IndexedDB) com versão e migração
src/optimization qualidade automática
data/           catálogo do laboratório (segmentos do corpo, frutas)
tests/          testes (Vitest), incluindo simulação da ilha sem gráficos
android/        projeto Android (Capacitor)
```
