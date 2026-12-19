# 03 — Direção Visual Bioluminescente, UX e Áudio Procedural: AstraRaiz

Este documento garante que **AstraRaiz** tenha visual marcante, sensação tátil viciante ("juice"), leitura impecável em telas pequenas de celular e telas largas de PC — tudo com **R$ 0 em assets pagos** usando **Canvas 2D procedural + SVGs nítidos + React UI + Web Audio API**.

---

## 1. Identidade Visual: "Bioluminescência Orgânica & Cósmica"

Em vez de gráficos cartoon genéricos ou tabelas frias de texto, o jogo adota uma estética inspirada em *Ori*, *Hollow Knight* (silhuetas limpas + luz viva) e *Monument Valley* (gradientes atmosféricos ricos):
- **Fundo escuro atmosférico** que valoriza o brilho neon natural da seiva, esporos, cristais e estrelas (também economiza bateria em telas OLED de celular!).
- **Efeito Bioluminescente em Canvas 2D:** uso controlado de gradientes radiais pré-renderizados em *sprites offscreen* (em vez de `shadowBlur` caro por partícula!) + `globalCompositeOperation = 'lighter'` para luz aditiva fluida a **60fps no celular**.
- **Hierarquia Clara:** tudo que produz ou transporta energia **brilha e pulsa**; o terreno e as camadas inativas ficam em tons mais profundos e dessaturados para os olhos encontrarem imediatamente o gargalo e os eventos clicáveis.

### 1.1 Paletas de Cores por Camada

#### Camadas Subterrâneas (Raízes — Descendo)
| Bioma | Fundo Principal | Destaque Bioluminescente | Partículas / Detalhe |
|---|---|---|---|
| **1. Solo Fértil** | `#141B16` → `#1E2A20` | `#4ADE80` (Verde Esmeralda) | Raízes finas com pontos de clorofila |
| **2. Gruta Micelial** | `#111629` → `#1A2242` | `#22D3EE` (Ciano Micelial) | Esporos lentos subindo em espiral |
| **3. Aquífero Cristalino** | `#0B2230` → `#10344A` | `#38BDF8` / `#A5F3FC` (Turquesa) | Bolhas luminosas + reflexos prismáticos |
| **4. Veios de Magma** | `#231012` → `#3B1614` | `#FB923C` / `#FACC15` (Âmbar Magma) | Fagulhas quentes + fissuras pulsantes |
| **5. Manto Etéreo** | `#1C102E` → `#2E174D` | `#C084FC` / `#E879F9` (Violeta Éter) | Partículas flutuando em gravidade reversa |
| **6. Fissura Cósmica** | `#090714` → `#180C2E` | `#F472B6` / `#FDE047` (Ouro Estelar) | Poeira estelar + rifts gravitacionais |

#### Camadas da Copa (Céu → Espaço — Subindo)
| Altitude | Céu / Fundo | Brilho da Copa | Detalhes |
|---|---|---|---|
| **1. Sub-bosque** | `#0F2027` → `#1E3A3A` | `#86EFAC` | Vaga-lumes suaves, névoa baixa |
| **2. Nuvens** | `#172554` → `#2563EB` | `#FDE68A` | Camadas de nuvens parallax + raios solares |
| **3. Estratosfera** | `#0B1120` → `#1E1B4B` | `#34D399` / `#818CF8` | Faixas de aurora boreal animadas |
| **4. Termosfera** | `#060918` → `#0F172A` | `#67E8F9` | Estrelas cintilantes + anéis de pólen |
| **5. Órbita Baixa** | `#03050F` → `#090D1E` | `#FBBF24` | Curvatura brilhante do planeta abaixo |
| **6. Coroa Estelar** | `#020208` → `#140B29` | `#FEF08A` / `#F472B6` | Nebulosa dourada + **Núcleo Estelar** pulsante |

#### Cores Semânticas da UI
- **Lumen (Moeda):** `#FACC15` (Ouro Luminoso)
- **Seiva Bruta:** `#34D399` (Esmeralda Viva)
- **Orvalho Estelar:** `#38BDF8` (Ciano Celeste)
- **Pólen Ancestral:** `#FB923C` (Âmbar Outonal)
- **Essência Cósmica:** `#C084FC` (Violeta Estelar)
- **Alerta de Gargalo / Ação:** `#F59E0B` (Âmbar) / `#EF4444` (Saturação crítica)

---

## 2. Arquitetura da Cena em Canvas 2D

### 2.1 Sistema de Câmera Vertical Contínua
O mundo inteiro vive em um único eixo vertical $Y$:
- $Y = 0$: **Linha do Solo** (onde o Tronco emerge da terra — ponto inicial da câmera!).
- $Y > 0$ (para baixo): **Profundidades** (os 30 Nós de Raiz + 6 Barreiras de Solo).
- $Y < 0$ (para cima): **Céu & Espaço** (as 6 Camadas da Copa + 6 Barreiras de Altitude + Núcleo Estelar).

**Controles fluídos em ambos os dispositivos:**
- **Celular (Touch):** arrastar verticalmente com inércia/amortecimento natural + toque nos nós, tronco, copa e eventos raros.
- **PC (Mouse/Teclado):** roda do mouse (scroll suave), arrastar com botão esquerdo, ou teclas `W`/`S` e setas `↑`/`↓`.
- **Pílulas de Salto Rápido (sempre acessíveis na lateral do Canvas):**
  - `✨ Copa` (salta para o topo ativo da árvore)
  - `🌳 Tronco` (salta para a linha do solo / coração do xilema)
  - `🌱 Raízes` (salta para o nó de raiz mais profundo)
  - `⚡ Gargalo` (salta automaticamente para o setor que está limitando a produção agora!)

### 2.2 Elementos Animados que Refletem a Simulação Real
1. **Tronco & Vasos de Xilema:** O tronco central tem 3 a 5 veias translúcidas (curvas Bézier orgânicas) onde **orbes luminosos de seiva sobem continuamente**.
   - **Frequência e velocidade dos orbes** escalam com `C_tronco` real!
   - Quando a *Ressonância Harmônica* está ativa, uma aura dourada-esmeralda envolve todo o tronco.
   - Quando uma *Sinfonia Bioluminescente* (combo de Guardiões) dispara, ondas de choque luminosas percorrem da raiz mais funda até o topo da copa!
2. **Nós de Raiz:** Cada nó desbloqueado cresce organicamente para a esquerda e direita do eixo central com ramificações geradas deterministicamente por seed (cada nó tem silhueta única!) + barra de progresso de marco sutil e ícone do Guardião residente.
3. **Copa em Crescimento:** Conforme a copa sobe camadas, galhos luminosos se abrem, flores desabrocham em cada pulso de conversão de Lumen e frutos de Orvalho Estelar cintilam nas pontas.
4. **Feedback Tátil ("Juice"):**
   - Números flutuantes suaves (`+4,2 K`) ao tocar/pulsar ou em gotas críticas (com limite de pool para nunca poluir a tela).
   - Micro-shake sutil de câmera (desligável em Acessibilidade) ao romper uma Barreira Estratégica + explosão de partículas do bioma!

### 2.3 Orçamento de Performance Mobile (60fps Sem Esquentar o Celular)
- `DPR = Math.min(window.devicePixelRatio || 1, 2)` (evita renderizar em 3×/4× desnecessário em celulares high-DPI).
- **Culling vertical:** desenha apenas biomas, raízes, galhos e partículas visíveis dentro do viewport atual + margem de 200px.
- **Object Pooling:** zero `new Particle()` dentro do loop de animação — pool fixo de até 250 partículas (reduzível para 80 no *Modo Economia de Bateria*).
- **Glow pré-assado (Sprite Cache):** 6 texturas radiais pequenas (32×32px) geradas uma única vez em `<canvas>` offscreen e desenhadas com `drawImage()` — **10× mais rápido** que `ctx.shadowBlur` em celulares!
- **Pausa automática de renderização** quando `document.hidden === true` (o motor calcula a diferença exata ao voltar).

---

## 3. UX Responsiva: Mobile Portrait vs. PC Desktop

A mesma base React + Tailwind se adapta nativamente aos dois formatos sem parecer "site esticado" nem "jogo apertado":

### 3.1 Mobile Portrait (`< 900px`)
```
┌──────────────────────────────────┐
│ ✨ 14,8M LM  💧 320 ORV  [⚡Gargalo] │  ← HUD Superior Compacto (2 linhas máx)
├──────────────────────────────────┤
│                                  │
│         CENA CANVAS 2D           │  ← 60%–75% da tela livre para ver/tocar
│      (Árvore-Mundo Viva)         │     + Pílulas laterais (Copa/Tronco/Raiz)
│                                  │     + Botão flutuante [Sinfonia]
├──────────────────────────────────┤
│  ═══ (arrastar gaveta) ═══       │  ← Bottom Sheet retrátil (3 alturas:
│  [Raízes][Guardiões][Mutações]   │     fechada / média / expandida)
│  [x1][x10][Marco][Máx]           │  ← Seletor de compra sempre acessível
│  • Nó 8 — Fungo Brilhante [Lv 42]│  ← Botões grandes (min 48×48px de toque!)
└──────────────────────────────────┘
```

### 3.2 PC Desktop (`≥ 900px`)
```
┌───────────────────────────────────────────────┬──────────────────────────────┐
│ ✨ 14,8M LM (+240K/s) | 💧 320 | ⚡ Ressonância │ [Raízes][Guardiões][Mutações]│
├───────────────────────────────────────────────┼──────────────────────────────┤
│                                               │ [Planetas] [Diário] [Config] │
│                                               ├──────────────────────────────┤
│                 CENA CANVAS 2D                │ Seletor: [x1][x10][Marco][Máx]│
│             (Árvore-Mundo expandida)          │                              │
│                                               │ • Tronco / Xilema (Lv 84)    │
│    [Copa] [Tronco] [Raízes] [⚡ Gargalo]      │   [Evoluir — 1,2M LM]        │
│                                               │                              │
│                                               │ • Copa / Nuvens (Lv 79)      │
│                                               │   [Evoluir — 980K LM]        │
│                                               │                              │
│                                               │ • Nós de Raiz (scroll)       │
└───────────────────────────────────────────────┴──────────────────────────────┘
```

**Atalhos de Teclado no PC:**
- `W` / `S` ou `↑` / `↓`: mover câmera pela árvore.
- `Espaço`: pulsar manualmente o setor visível (ou disparar *Sinfonia* quando pronta).
- `1`–`6`: alternar abas do painel lateral.
- `B`: ir direto ao gargalo atual.
- `Shift` (segurar): pré-visualiza compra `Máx` temporariamente.

---

## 4. Áudio Procedural via Web Audio API (R$ 0 e Zero Downloads Pesados)

Todo o áudio do **AstraRaiz** é sintetizado em tempo real com um módulo leve (`src/audio/SoundEngine.ts`) usando a **Web Audio API nativa do navegador**:
- **Zero arquivos MP3/OGG pesados** → PWA instala em menos de 1 segundo mesmo no 4G!
- **Escala Musical Pentatônica (Lídio / Dó Maior suave):** todas as notas de upgrade, coleta e pulso respeitam a mesma escala musical harmônica — clicar em 15 upgrades seguidos soa como uma melodia cristalina relaxante, **nunca** um "bip" chato!

### 4.1 Catálogo de Sons Sintetizados
| Evento | Síntese Procedural |
|---|---|
| **Pulso / Toque na Raiz ou Tronco** | Oscilador `sine` com pitch envelope rápido (efeito gota d'água osmótica). |
| **Upgrade Comprado** | Nota ascendente na escala pentatônica (sobe 1 degrau a cada compra em sequência rápida!). |
| **Marco Atingido (Lv 10/25/50/100)** | Arpejo curto de 3 notas cristalinas com leve delay. |
| **Evento Raro Capturado** | Sinos brilhantes (`triangle` + harmônico de oitava). |
| **Barreira Rompida** | Sub-bass ressonante curto + acorde luminoso em expansão. |
| **Sinfonia Bioluminescente** | Pad harmônico crescente conectando grave (Raízes), médio (Tronco) e agudo (Copa). |
| **Polinização / Despertar Final** | Progressão coral sintética etérea com filtro passa-baixa abrindo suavemente. |
| **Ambiente Opcional (Ligável)** | Drone suave e respiração orgânica que altera sua tônica conforme o bioma/altitude em foco na câmera! |

- **Controles:** Volume de SFX, Volume de Ambiente, botão de Mute rápido no topo e inicialização segura após o primeiro toque do usuário (respeitando políticas de autoplay do Safari iOS / Chrome).

---

## 5. Acessibilidade e Qualidade de Vida

- **Redução de Movimento (`prefers-reduced-motion` + toggle interno):** desliga camera shake, reduz velocidade de partículas e suaviza flashes.
- **Modo Economia de Bateria (Mobile):** limita renderização a 30fps e reduz partículas mantendo a simulação econômica 100% intacta.
- **Notação Numérica Clara:** opção entre Curta (`K/M/B/T`), Científica (`1,25e18`) e Engenharia (`125e15`), sempre com `tabular-nums` no CSS para os números nunca tremerem horizontalmente ao atualizar!
- **Contraste AA/AAA:** todos os textos de custo, nível e barra de progresso têm contraste mínimo ≥ 4.5:1 sobre cartões translúcidos escuros.
