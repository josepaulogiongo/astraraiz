# 01 — Game Design Document (GDD): AstraRaiz

## 1. Visão Geral e Fantasia do Jogador

### 1.1 Elevador Pitch
**AstraRaiz** é um jogo incremental/idle bioluminescente de **expansão vertical dupla** (PC + Celular via PWA gratuito). Você cultiva uma Árvore-Mundo cujas **raízes** perfuram biomas subterrâneos cada vez mais profundos, cujo **tronco** bombeia seiva luminosa sob pressão (criando um quebra-cabeça vivo de gargalos logísticos inspirado em *Idle Miner Tycoon*) e cuja **copa** cresce para cima atravessando nuvens, estratosfera e órbita até alcançar e despertar o **Núcleo Estelar**.

Ao contrário de jogos idle infinitos sem propósito ou clones mobile cheios de anúncios e esperas artificiais, **AstraRaiz** possui:
- **Zero paywalls e zero anúncios** — toda barreira é vencida com estratégia, equilíbrio de fluxo e sinergia.
- **Sensação de evolução exponencial massiva** com 3 camadas progressivas de prestígio.
- **Um Final Verdadeiro épico** projetado para **2 a 4 semanas** (30–60h reais entre jogo ativo e progresso offline), seguido de um **Modo Infinito** desbloqueável.

### 1.2 Pilares de Design
1. **Verticalidade Dupla Viva:** Rolar para baixo revela profundezas misteriosas; rolar para cima revela a copa conquistando os céus. O jogador *vê* sua evolução no cenário, não apenas em planilhas.
2. **Gargalos Claros e Satisfatórios:** Três elos conectados (**Raízes → Tronco → Copa**) transformam cada upgrade numa decisão tática imediata. Resolver um gargalo aumenta visivelmente o fluxo luminoso subindo pelo tronco.
3. **Respeito ao Tempo (Híbrido Inteligente):** Automação completa via Guardiões (incluindo progresso offline justo) combinada com habilidades ativas sinérgicas e eventos na tela que tornam sessões ativas empolgantes.
4. **Curiosidade Contínua ("O que vem depois?"):** Cada barreira desbloqueada revela nova paleta visual, novo som ambiente, nova mecânica ou nova entrada no Diário Botânico.
5. **Fim Memorável + Infinito Opcional:** O jogo entrega fechamento emocional e mecânico ao despertar o Núcleo Estelar, mas recompensa quem quiser continuar escalando no Modo Infinito.

---

## 2. Core Loop: A Cadeia de Gargalos (Raízes → Tronco → Copa)

O loop fundamental adapta e evolui o triângulo viciante do *Idle Miner* (Poços → Elevador → Armazém) para um organismo vivo em expansão bilateral:

```
┌──────────────────────────────────────────────────────────────────────┐
│  COPA (Conversão Solar / Estelar — cresce PARA CIMA)                │
│  Recebe Seiva Bruta do Buffer da Copa e sintetiza em LUMEN (moeda)  │
│  + gera Fotossíntese / Luz Estelar para nutrir Barreiras de Altitude│
└───────────────────────────────▲──────────────────────────────────────┘
                                │  Vazão do Tronco (C_tronco)
┌───────────────────────────────┴──────────────────────────────────────┐
│  TRONCO / XILEMA (Transporte Osmótico — o coração do gargalo)       │
│  Bombeia Seiva Bruta do Buffer Subterrâneo até a Copa.              │
│  Upgrades: Pressão (velocidade de subida) + Calibre (volume/pulso)  │
└───────────────────────────────▲──────────────────────────────────────┘
                                │  Extração das Raízes (P_raiz)
┌───────────────────────────────┴──────────────────────────────────────┐
│  RAÍZES (Extração em Camadas — cresce PARA BAIXO)                   │
│  Até 30 Nós de Raiz distribuídos em 6 Biomas Subterrâneos.          │
│  Cada nó extrai Seiva Bruta + Minerais/Essências do seu bioma.      │
└──────────────────────────────────────────────────────────────────────┘
```

### 2.1 Recursos Principais
| Recurso | Sigla | Onde nasce | Uso principal |
|---|---|---|---|
| **Seiva Bruta** | `SEIVA` | Extraída pelos Nós de Raiz (acumula no Buffer Subterrâneo até o Tronco bombear) | Matéria-prima bombeada pelo Tronco até a Copa. |
| **Lumen** | `LM` | Sintetizado pela Copa ao processar Seiva Bruta | Moeda base da Camada 1: evolui Raízes, Tronco, Copa, contrata Guardiões e abre novos nós. |
| **Orvalho Estelar** | `ORV` | Gerado pelas camadas superiores da Copa e por eventos raros na tela | Catalisador secundário exigido por Barreiras Estratégicas de altitude e upgrades de sinergia. |
| **Pólen Ancestral** | `POL` | Conquistado ao realizar **Polinização** (Prestígio 1) | Compra nós permanentes na **Árvore de Mutações**. |
| **Essência Cósmica** | `COS` | Conquistada ao lançar uma **Semente Estelar** em um novo Planeta (Prestígio 2) | Evolui o **Núcleo Estelar**, desbloqueia Relíquias Planetárias e habilita o Final Verdadeiro. |

### 2.2 Diagnóstico Visual de Gargalo (UX Chave)
Na barra superior e no próprio tronco, o jogo exibe um **Indicador de Fluxo** em tempo real:
- **Raízes sobrando (Buffer Subterrâneo enchendo):** o nó subterrâneo pulsa em **âmbar** com o aviso *"Tronco sobrecarregado — aumente Vazão do Tronco!"*.
- **Tronco sobrando (Buffer da Copa acumulando):** a coroa pulsa em **ciano intenso** com o aviso *"Copa saturada — evolua Conversão da Copa!"*.
- **Copa com fome (Buffers vazios):** as raízes pulsam em **esmeralda** com o aviso *"Falta Seiva — fortaleça suas Raízes!"*.
- **Fluxo Equilibrado (diferença ≤ 15% entre os 3 elos):** ativa automaticamente o bônus **Ressonância Harmônica (+20% Lumen global)** — premiando jogadores que realmente gerenciam a cadeia!

### 2.3 Início Tátil → Automação Rápida (Primeiros 5 Minutos)
1. **Minuto 0–1:** O jogador começa com 1 Raiz rasa, 1 Canal de Xilema e 1 Broto na Copa. Clicar/tocar na Raiz extrai um pulso imediato, tocar no Tronco bombeia seiva luminosa visivelmente para cima, tocar na Copa floresce e libera Lumen.
2. **Minuto 1–3:** Com os primeiros Lumens, o jogador contrata seus 3 primeiros **Simbiotes/Guardiões** (um para Raízes, um para Tronco, um para Copa). A partir daí a automação contínua liga para sempre!
3. **Minuto 3–15:** O jogador cava até o Nó 5, encontra a primeira **Barreira Estratégica (Rocha Calcária)**, aprende a equilibrar o fluxo e usar a primeira habilidade ativa de Guardião para rompê-la — experimentando o ciclo completo logo na primeira sessão.

---

## 3. Sistema de Simbiotes / Guardiões (Automação + Combos Ativos)

Inspirado nos Gerentes/Super Managers de *Idle Miner*, mas **100% conquistado jogando** (sem gacha pago e sem pay-to-win). Guardiões são criaturas bioluminescentes simbióticas alocadas em **Slots**:
- **Slots de Raízes** (1 por Bioma desbloqueado, até 6 ativos simultaneamente)
- **Slot do Tronco** (1 slot base, expansível para 2 via Mutação)
- **Slots da Copa** (1 slot base, expansível para 3 via Mutação)

### 3.1 Papéis e Exemplos de Guardiões (12 Guardiões Desbloqueáveis na Campanha)
Cada Guardião possui um **Passivo Permanente** (funciona online e offline) + uma **Habilidade Ativa** (recarga de 3 a 10 min, que pode ser combinada em **Sinergia de Combo**!):

| Guardião | Setor | Passivo | Habilidade Ativa | Sinergia / Combo |
|---|---|---|---|---|
| **Micélio Batedor** | Raízes | Automatiza coleta +15% extração | *Pulso Micelial*: 4× extração por 45s | Com *Bomba de Âmbar*, dobra a velocidade da seiva |
| **Tatu-Cristal** | Raízes | -15% custo de upgrades nas Raízes | *Perfuração Harmônica*: causa dano direto em Barreiras de Solo por 30s | Reduz requisito de Barreira em até 25% |
| **Verme-Magma** | Raízes (Profundo) | +40% produção nos biomas 4–6 | *Sobrecarga Térmica*: 8× extração por 30s, mas exige +50% vazão do tronco | Combina com *Válvula Abissal* para pico massivo |
| **Nautilus Osmótico** | Tronco | Automatiza bombeamento +20% vazão | *Pressão Máxima*: 5× velocidade e calibre do tronco por 40s | Drena Buffer Subterrâneo inteiro em segundos |
| **Válvula Abissal** | Tronco | +25% bônus de Ressonância Harmônica | *Vórtice Ascendente*: iguala vazão do tronco à produção das raízes +50% por 35s | Elimina temporariamente gargalo do tronco |
| **Sapo-Prisma** | Tronco | +10% chance de gota crítica (3× valor) | *Chuva Prismática*: 100% de gotas críticas no tronco por 25s | Multiplica diretamente com *Flor Solar* |
| **Mariposa-Lumen** | Copa | Automatiza conversão +15% Lumen | *Florada Instantânea*: 4× taxa de conversão e valor do Lumen por 45s | Fecha o trio clássico Raiz → Tronco → Copa |
| **Beija-Estrela** | Copa | +30% geração de Orvalho Estelar | *Néctar Celeste*: converte 10% do Buffer da Copa instantaneamente em Orvalho + 6× Lumen por 20s | Ótimo para romper Barreiras de Altitude |
| **Coruja-Eclipse** | Copa | +25% eficiência de Progresso Offline | *Memória Noturna*: concede instantaneamente 15 min de produção offline | Recarga longa (20 min), excelente em sessões curtas |
| **Golem de Raiz** | Flexível | -20% custo de todos os upgrades do setor | *Enraizamento*: 3× eficiência do setor + gera desconto cumulativo por 60s | Ideal antes de gastar muito Lumen |
| **Medusa-Éter** | Flexível | +15% velocidade de recarga de todos os Guardiões | *Elo Simbiótico*: dispara imediatamente 30% do efeito de todos os outros Guardiões alocados | Multiplicador de fim de jogo |
| **Fênix-Semente** | Global (Camada 3) | +20% ganho de Pólen e Essência Cósmica | *Aurora Estelar*: 10× produção global por 30s | Desbloqueada após o 2º Planeta |

### 3.2 Combos de Sinergia (Recompensa de Jogo Ativo)
Se o jogador ativar **2 ou 3 Guardiões de setores diferentes** dentro de uma janela de 10 segundos (ex: Raízes + Tronco + Copa juntos), dispara o estado **SINFONIA BIOLUMINESCENTE**:
- Efeito visual especial no Canvas (auras conectando raízes até o topo da copa) + acorde harmônico no áudio procedural.
- **+50% multiplicador extra** (2 setores) ou **+150% multiplicador extra** (3 setores) durante a sobreposição!
- O jogo também oferece um botão de conveniência destravável via Mutação: **"Disparar Sinfonia"** (1 clique ativa o combo configurado).

### 3.3 Eventos Raros Ativos na Tela
A cada 2–5 minutos durante jogo ativo, surgem elementos clicáveis/tocáveis flutuando na cena (com aviso sutil de áudio e brilho):
1. **Esporo Bioluminescente** (sobe pelas raízes): tocar dá 3–5 min de Lumen instantâneo ou 1 carga de Orvalho Estelar.
2. **Cometa de Orvalho** (cruza o céu da Copa): tocar ativa 3× produção global por 60s.
3. **Nó de Ressonância** (pulsa num ponto do tronco): sequência rápida de 3 toques no ritmo dá recarga reduzida (-20%) nos Guardiões ativos.

---

## 4. Camada 1 — Expansão Vertical Dupla (Raízes + Copa + Barreiras)

### 4.1 Os 6 Biomas Subterrâneos (Expansão para Baixo — 30 Nós de Raiz)
Cada bioma contém **5 Nós de Raiz** (Profundidade 1 a 30). Ao final de cada bioma há uma **Barreira Estratégica de Solo** (sem cronômetro pago — vencida atingindo metas reais de fluxo/energia).

| # | Bioma Subterrâneo | Profundidade | Atmosfera / Paleta | Barreira Estratégica ao Final |
|---|---|---|---|---|
| 1 | **Solo Fértil** | Nós 1–5 | Terra úmida, verde-musgo, brilho esmeralda suave | **Laje Calcária**: acumular fluxo mínimo de Seiva/s + gastar Lumen acumulado. |
| 2 | **Gruta Micelial** | Nós 6–10 | Rochas índigo, fungos ciano e esporos flutuantes | **Teia de Esporos Densa**: manter *Ressonância Harmônica* ativa por 60s contínuos (ou pagar energia equivalente) + Orvalho Estelar. |
| 3 | **Aquífero Cristalino** | Nós 11–15 | Cavernas submersas turquesa com prismas refratando luz | **Selo de Quartzo**: exigir pressão mínima do Tronco (nível/vazão alvo) para pressurizar a fissura. |
| 4 | **Veios de Magma** | Nós 16–20 | Basalto negro com rios de lava âmbar/laranja pulsante | **Crosta Vulcânica**: combinar produção de Seiva + pico de conversão da Copa durante um combo ativo (ou potência equivalente). |
| 5 | **Manto Etéreo** | Nós 21–25 | Rocha translúcida violeta com gravidade invertida | **Membrana Dimensional**: exigir um mínimo de Mutações da Polinização + alta vazão combinada. |
| 6 | **Fissura Cósmica** | Nós 26–30 | Abismo estrelado subterrâneo, ouro estelar e magenta | **Coração Planetário**: alimentar simultaneamente Seiva + Lumen + Orvalho para estabilizar o núcleo do planeta (libera Semente Estelar). |

### 4.2 As 6 Camadas da Copa (Expansão para Cima — 6 Estágios + 18 Ramos)
Conforme a árvore cresce, a Copa não é apenas um "armazém estático" — ela **cresce fisicamente para cima**, desbloqueando 6 altitudes (3 ramos evoluíveis por altitude) com novas conversões e bônus globais:

| # | Camada da Copa | Altitude | Visual / Céu | Bônus Estrutural | Barreira de Altitude |
|---|---|---|---|---|---|
| 1 | **Sub-bosque** | 0–50 m | Crepúsculo suave, vaga-lumes | Conversão básica de Seiva → Lumen | **Dossel Fechado** (meta de Lumen/s) |
| 2 | **Copa das Nuvens** | 50–500 m | Céu azul-profundo, névoa dourada | Desbloqueia geração de **Orvalho Estelar** | **Frente de Tempestade** (vazão do tronco + Orvalho) |
| 3 | **Estratosfera** | 500 m–30 km | Azul-escuro + aurora boreal | +Multiplicador de fotossíntese por Guardião ativo | **Camada de Ozônio Denso** (manter combo/pico de Lumen) |
| 4 | **Termosfera** | 30–400 km | Céu estrelado, satélites naturais de pólen | Desbloqueia *Condensadores Solares* (bônus passivo de Orvalho) | **Cinturão de Radiação** (requer adaptação via Mutação) |
| 5 | **Órbita Baixa** | 400–5.000 km | Curvatura do planeta visível, anéis luminosos | Multiplica globalmente a extração de todos os biomas | **Poço Gravitacional** (alto fluxo equilibrado) |
| 6 | **Coroa Estelar** | Espaço Profundo | Nebulosa dourada e o **Núcleo Estelar** dormente | Canaliza energia planetária direto para o Núcleo Estelar | **Despertar Planetário** (conclui o planeta atual!) |

---

## 5. Camada 2 — Prestígio 1: Polinização (Outono Ancestral)

Quando o avanço na Camada 1 desacelera (normalmente após romper o Bioma 2/3 na primeira run, entre **2h e 4h de jogo**), o jogador libera a **Polinização**: a Árvore-Mundo entra num breve outono luminoso, libera uma nuvem de esporos dourados pelos céus e renasce exponencialmente mais forte.

### 5.1 O que Reseta vs. O que Permanece
- **Reseta:** Níveis dos Nós de Raiz, Tronco, Copa, Seiva, Lumen, Orvalho e Barreiras da run atual.
- **Permanece PARA SEMPRE:** Todos os **Guardiões** desbloqueados e seus níveis, **Pólen Ancestral**, **Árvore de Mutações**, **Conquistas**, **Diário Botânico**, **Planetas concluídos** e **Essência Cósmica**.

### 5.2 Árvore de Mutações (4 Ramos — ~28 Nós Únicos)
Comprada com **Pólen Ancestral (`POL`)**, garantindo que cada nova run seja dramaticamente mais rápida e divertida (eliminando tarefas repetitivas via Qualidade de Vida!):
1. **Ramo da Raiz (Extração):** multiplicadores de produção, redução de custo exponencial, começar novas runs já com Nós 1–5 abertos.
2. **Ramo do Xilema (Fluxo):** aumento de calibre/pressão, 2º Slot de Guardião no Tronco, ampliação do bônus de *Ressonância Harmônica* (+20% → +50% → +100%).
3. **Ramo da Copa (Luz):** multiplicador de Lumen, geração passiva de Orvalho, 2º e 3º Slots de Guardião na Copa, aumento do ganho de Pólen.
4. **Ramo da Simbiose (QoL & Automação Avançada):**
   - **Auto-Comprador Inteligente** (compra upgrades automaticamente conforme regra escolhida: "Seguir Gargalo", "Barato Primeiro" ou "Desligado").
   - **Auto-Quebra de Barreiras** já vencidas em runs anteriores.
   - **Botão Sinfonia** (dispara combo de Guardiões em 1 clique).
   - **Progresso Offline 100% → 125%** (até 72h acumuláveis).

---

## 6. Camada 3 — Prestígio 2: Semente Estelar (5 Planetas) e Final Verdadeiro

Ao alcançar o **Coração Planetário (Bioma 6)** e a **Coroa Estelar (Copa 6)** no primeiro planeta, a árvore forja sua primeira **Semente Estelar**. O jogador pode lançá-la no cosmos para colonizar novos mundos — cada um com **identidade visual própria** e uma **regra mecânica única** que muda como você equilibra Raízes, Tronco e Copa!

### 6.1 Os 5 Mundos da Jornada
| # | Planeta | Modificador Único (Twist Mecânico) | Recompensa Permanente ao Completar |
|---|---|---|---|
| 1 | **Gaia Primordial** | *Equilíbrio Clássico*: curva padrão ideal para aprender todas as camadas. | **1º Fragmento do Núcleo** + desbloqueia Viagem Planetária e Essência Cósmica. |
| 2 | **Cristália** | *Seiva Densa*: Raízes produzem **3× mais**, mas o Tronco exige **2× mais pressão** (foco total em otimizar Xilema e Guardiões de Tronco). | **2º Fragmento** + *Refração Eterna* (todas as gotas críticas valem 5× globalmente). |
| 3 | **Ignis-IV** | *Sobrecarga Solar*: Copa converte **4× mais rápido**, mas a Ressonância Harmônica exige precisão maior (≤ 10%) para entregar **3× Lumen**. | **3º Fragmento** + desbloqueia a Guardiã **Fênix-Semente**. |
| 4 | **Vespera Gravitacional** | *Gravidade Invertida*: custos escalam mais rápido, mas **Polinizações são 3× mais potentes** — exige ciclo rápido e estratégico de Mutações. | **4º Fragmento** + *Auto-Polinização Opcional* e 2× velocidade de recarga de Guardiões. |
| 5 | **Nebulosa Éter** | *Convergência Total*: todos os modificadores anteriores alternam em fases celestes (Ciclo Lunar/Solar/Etéreo a cada 5 min), testando domínio completo do jogo! | **5º Fragmento do Núcleo** — libera o **Ritual do Despertar Final**! |

*(Nota: O jogador pode alternar entre planetas já colonizados se quiser farmar Essência Cósmica, e cada planeta concluído permanece gerando um **Fluxo Estelar Passivo** visível no mapa galáctico!)*

### 6.2 O Final Verdadeiro: "O Despertar do Núcleo Estelar"
Quando os **5 Fragmentos do Núcleo** são reunidos e a **Ponte Estelar** atinge 100% de carga:
1. O jogo desbloqueia a sequência interativa final no Canvas: a câmera sobe desde a Fissura Cósmica, atravessa toda a árvore pulsando com a energia somada dos 5 mundos, e converge no **Núcleo Estelar** no topo do espaço.
2. O jogador ativa os 5 pulsos finais (sincronizados com um crescendo musical na Web Audio API) e o Núcleo floresce numa **Galáxia-Árvore**.
3. Tela de **Vitória / Créditos da Jornada** exibindo estatísticas completas: tempo total, maior vazão de seiva, total de Lumen gerado, número de Polinizações, Guardião favorito e data de conclusão.
4. **Pós-Final — Modo Infinito (Transcendência):** O jogador pode continuar jogando com escalonamento infinito de **Ciclos Cósmicos (NG+)**, desafios opcionais (ex: *Speedrun Planetário*, *Sem Guardiões Ativos*) e busca por 100% das Conquistas!

---

## 7. Meta-Progressão: Conquistas e Diário Botânico

### 7.1 Conquistas (45 Marcos)
Cada conquista concede **+3% multiplicador global cumulativo** (dando um motivo mecânico real para caçá-las!) e cobre:
- Profundidade e Altitude atingidas.
- Equilíbrio perfeito (*Ressonância Harmônica* sustentada).
- Combos de *Sinfonia Bioluminescente*.
- Polinizações e Mutações máximas.
- Velocidade de conclusão de planetas e segredos (ex: capturar 50 Esporos Bioluminescentes).

### 7.2 Diário Botânico (Narrativa Ambiental Leve)
Sem paredes de texto obrigatórias: sempre que o jogador rompe uma Barreira de Bioma, atinge uma nova camada da Copa ou chega a um novo Planeta, desbloqueia uma entrada curta (2–3 parágrafos poéticos) no **Diário Botânico** contando a origem da Árvore-Mundo e o mistério do Núcleo Estelar — criando vínculo emocional e vontade genuína de descobrir o desfecho.
