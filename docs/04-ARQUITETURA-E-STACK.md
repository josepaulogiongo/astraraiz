# 04 — Arquitetura Técnica, Stack, Save/Sync e Guia de MCPs: AstraRaiz

Este documento define a engenharia do **AstraRaiz** com foco máximo em **custo R$ 0**, **manutenibilidade**, **alta performance em PC e celular**, **testabilidade matemática** e **evolução limpa** (Cloud Sync gratuito, tradução EN e empacotamento nativo no futuro sem reescrever o jogo).

---

## 1. Stack Escolhida (100% Open Source & Gratuita)

| Camada | Tecnologia | Motivo (Economia × Resultado) |
|---|---|---|
| **Linguagem & Build** | **TypeScript (strict) + Vite 6** | Tipagem forte evita bugs sutis em fórmulas idle; HMR instantâneo e bundle mínimo. |
| **UI & Layout** | **React 19 + Tailwind CSS** | Construção rápida e polida de Bottom Sheet mobile, Split View PC, árvore de mutações, mapa galáctico e modais. |
| **Estado de UI** | **Zustand** | Baixíssimo overhead; permite ler estado do motor sem re-renderizar o Canvas a 60fps. |
| **Renderização 2D** | **HTML5 Canvas 2D nativo** | Zero crashes de "WebGL Context Lost" ao minimizar abas no celular; leve, nítido e 60fps com sprite glow offscreen. |
| **Grandes Números** | **`break_eternity.js`** | Padrão de mercado para jogos idle (suporta além de $10^{308}$ sem overflow). |
| **PWA / Offline** | **`vite-plugin-pwa` (Workbox)** | Instala na tela inicial de PC, Android e iPhone; funciona 100% offline com atualização automática. |
| **Áudio** | **Web Audio API nativa** | Síntese procedural com 0 KB de assets de áudio. |
| **QR Code (Save)** | **`qrcode` + `lz-string`** (ou `fflate`) | Comprime o JSON do save em string curta e gera QR Code offline para transferir PC ↔ celular em segundos. |
| **Testes & Simulação** | **Vitest** | Testes unitários do motor + Simulador Headless de 30 dias rodando em < 2s. |
| **Hospedagem** | **Cloudflare Pages** (ou **GitHub Pages**) | Gratuito, HTTPS automático (exigido por PWA), CDN global e deploy automático a cada `git push`. |

---

## 2. Regra de Ouro da Arquitetura: Desacoplamento Total do Motor

> **`src/core/` NÃO PODE importar React, DOM, `window`, Canvas ou IndexedDB.**

Por quê?
1. Permite rodar o **Simulador Headless de Balanceamento (30 dias virtuais)** direto no Node via Vitest em milissegundos.
2. Garante **determinismo** (fácil debugar qualquer save exportado de um jogador!).
3. Permite futuramente trocar UI, empacotar com **Tauri/Capacitor** ou validar saves no servidor (**Cloudflare Workers**) reutilizando o exato mesmo motor TypeScript!

---

## 3. Estrutura de Diretórios

```text
astraraiz/
├── docs/                              # Documentação completa (01 a 05)
├── public/
│   ├── icons/                         # Ícones PWA (192x192, 512x512, maskable, apple-touch)
│   └── favicon.svg                    # Logo vetorial AstraRaiz
├── src/
│   ├── core/                          # [PURO TS] Motor de simulação, fórmulas e regras
│   │   ├── types.ts                   # GameState, SaveData, PlanetId, GuardianId, etc.
│   │   ├── decimal.ts                 # Wrapper/helpers para break_eternity.js + formatação
│   │   ├── formulas.ts                # Custos, PG fechada, marcos, fluxo, prestígios
│   │   ├── simulation.ts              # tick(state, dt), Ressonância, buffers, eventos ativos
│   │   ├── offline.ts                 # Cálculo offline analítico O(1)
│   │   ├── actions.ts                 # Ações puras: buyRoot, upgradeTrunk, breakBarrier, pollinate...
│   │   ├── guardians.ts               # Habilidades ativas, recargas e Sinfonia Bioluminescente
│   │   ├── achievements.ts            # Avaliação de conquistas e desbloqueios do Diário
│   │   └── __tests__/                 # Testes unitários + balance-sim.test.ts (30 dias!)
│   ├── data/                          # [DATA-DRIVEN] Conteúdo balanceável separado da lógica
│   │   ├── biomes.ts                  # 6 biomas subterrâneos + 30 nós + 6 barreiras de solo
│   │   ├── canopy.ts                  # 6 camadas de altitude + 18 ramos + 6 barreiras de céu
│   │   ├── guardians.ts               # Definição dos 12 Guardiões + sinergias
│   │   ├── mutations.ts               # ~28 nós da Árvore de Mutações (4 ramos)
│   │   ├── planets.ts                 # 5 Planetas com modificadores mecânicos + Núcleo Estelar
│   │   ├── achievements.ts            # 45 Conquistas
│   │   └── journal.ts                 # Entradas do Diário Botânico (via chaves i18n)
│   ├── render/                        # [CANVAS 2D] Cena viva desacoplada do React
│   │   ├── TreeCanvasRenderer.ts      # Loop rAF, DPR cap, culling vertical, draw layers
│   │   ├── CameraController.ts        # Câmera vertical com inércia touch/wheel/teclado
│   │   ├── GlowCache.ts               # Sprites radiais offscreen (glow 60fps sem shadowBlur)
│   │   ├── ParticlePool.ts            # Pool fixo de partículas (seiva, esporos, estrelas)
│   │   ├── RootGeometry.ts            # Curvas Bézier determinísticas das raízes e galhos
│   │   └── HitTesting.ts              # Clique/toque em raízes, tronco, copa e eventos raros
│   ├── audio/                         # [WEB AUDIO API]
│   │   └── SoundEngine.ts             # Síntese pentatônica, gotas osmóticas, acordes e ambiente
│   ├── persistence/                   # [SAVE & SYNC]
│   │   ├── SaveProvider.ts            # Interface abstrata (v1 local, v2 nuvem gratuita)
│   │   ├── IndexedDbSaveProvider.ts   # Salva em IndexedDB com backup rotativo + fallback LS
│   │   ├── SaveCodec.ts               # Serialização Decimal → string, compressão + checksum CRC
│   │   └── migrations.ts              # Migrações seguras por schemaVersion
│   ├── i18n/                          # [LOCALIZAÇÃO]
│   │   ├── index.ts                   # Helper t(key, params) tipado e leve
│   │   └── locales/
│   │       └── pt-BR.json             # 100% dos textos da interface, biomas e Diário
│   ├── store/                         # [PONTE CORE ↔ REACT]
│   │   └── useGameStore.ts            # Zustand + loop de simulação + autosave (15s)
│   ├── ui/                            # [REACT + TAILWIND]
│   │   ├── layout/                    # AppShell (Mobile BottomSheet vs Desktop SplitView)
│   │   ├── hud/                       # TopHud, BottleneckBanner, QuickJumpPills, SymphonyButton
│   │   ├── panels/                    # RootsPanel, GuardiansPanel, MutationsPanel, PlanetsPanel
│   │   ├── modals/                    # OfflineModal, PollinateModal, SaveTransferModal (QR), EndingModal
│   │   └── components/                # BuyModeToggle, NumberDisplay, MilestoneBar, JournalView
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── vite.config.ts                     # Configuração Vite + vite-plugin-pwa
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## 4. Schema de Estado, Persistência e Transferência PC ↔ Celular

### 4.1 Estrutura do `GameState` (Serializável)
Todos os campos `Decimal` são serializados como `string` no disco (via `.toString()`) e hidratados via `new Decimal(str)` ao carregar.

```ts
export interface SerializedSave {
  schemaVersion: number;        // Começa em 1 — migrações automáticas se mudar no futuro
  savedAt: number;              // Timestamp UTC (ms) do último tick salvo
  checksum: string;             // Hash curto para detectar código colado incompleto
  settings: {
    locale: 'pt-BR' | 'en-US';
    notation: 'short' | 'scientific' | 'engineering';
    sfxVolume: number;          // 0..1
    ambientVolume: number;      // 0..1
    muted: boolean;
    reducedMotion: boolean;
    batterySaver: boolean;      // Limita Canvas a 30fps e menos partículas
  };
  stats: {
    startedAt: number;
    totalPlayTimeSec: number;
    totalLumenAllTime: string;
    totalPollinations: number;
    eventsCaught: number;
    symphoniesTriggered: number;
    completedAt: number | null; // Timestamp do Final Verdadeiro
  };
  meta: {
    activePlanetId: PlanetId;
    completedPlanets: PlanetId[];
    coreFragments: number;      // 0..5
    cosmicEssence: string;
    pollen: string;
    pollenLifetime: string;
    mutations: Record<string, number>;
    guardians: Record<string, { unlocked: boolean; level: number; cooldownEndAt: number }>;
    assignedGuardians: {
      roots: Record<number, string | null>; // bioma 1..6 -> guardianId
      trunk: (string | null)[];
      canopy: (string | null)[];
    };
    achievements: string[];
    journalUnlocked: string[];
    endlessModeUnlocked: boolean;
    transcendenceCycle: number;
  };
  run: {
    lumen: string;
    lumenRunTotal: string;
    rawSapBuffer: string;
    canopySapBuffer: string;
    starDew: string;
    roots: Record<number, { unlocked: boolean; level: number }>; // 1..30
    trunkLevel: number;
    canopyLevel: number;
    canopyTier: number;         // 1..6
    brokenSoilBarriers: number[];
    brokenSkyBarriers: number[];
    activeBuffs: Array<{ id: string; source: string; multiplier: number; endsAt: number }>;
  };
}
```

### 4.2 Interface `SaveProvider` (Local Agora, Nuvem Grátis Depois)
```ts
export interface SaveProvider {
  readonly id: string;
  load(): Promise<SerializedSave | null>;
  save(data: SerializedSave): Promise<void>;
  clear(): Promise<void>;
}
```
- **v1 (Lançamento):** `IndexedDbSaveProvider` com:
  - Autosave silencioso a cada **15 segundos** + `visibilitychange` + `pagehide` (essencial no iOS Safari!).
  - **Slot Principal + Slot Backup (`save_primary`, `save_backup`)** alternados para que uma queda de bateria durante gravação nunca corrompa o progresso.
  - **Transferência PC ↔ Celular:** `SaveCodec` comprime com `lz-string` + prefixo `ASTRA1:` + checksum. O modal permite **Copiar Código**, **Colar Código**, **Baixar/Carregar `.json`** ou **Gerar/Ler QR Code** (ou compartilhar código via WhatsApp/Telegram para si mesmo).
- **v2 (Fase 7 Opcional — Cloud Sync 100% Gratuito):**
  - Implementa `CloudflareSyncProvider` falando com um **Cloudflare Worker + D1 (SQLite na borda)** no plano gratuito da Cloudflare (5 milhões de leituras/dia e 100 mil requisições/dia grátis!).
  - Login ultra-simples (código mágico por e-mail ou código de sincronização anônimo de 12 caracteres) com resolução de conflito por timestamp + prévia "Qual save manter?".

---

## 5. PWA & Empacotamento Nativo Futuro

### 5.1 Configuração PWA (`vite-plugin-pwa`)
- `registerType: 'autoUpdate'` (ou banner gentil *"Nova versão do AstraRaiz disponível — Atualizar"*).
- `display: 'standalone'`, `orientation: 'any'`, `theme_color: '#090714'`, `background_color: '#090714'`.
- Precache completo de HTML, JS, CSS e ícones SVG — o jogo abre instantaneamente no avião ou sem sinal de internet!

### 5.2 Caminho Futuro para `.exe` e `.apk` (Sem Reescrever Nada)
Caso um dia queira distribuir executável nativo ou publicar em lojas:
- **PC (`.exe` / `.dmg` / `.AppImage`):** envolver a pasta `dist/` com **Tauri 2** (binário ~5–10 MB, 100% gratuito, sem Electron pesado).
- **Android / iOS (`.apk` / `.ipa`):** envolver a pasta `dist/` com **Capacitor** (100% gratuito para build local `.apk`; apenas publicar oficialmente na Google Play / App Store cobra taxa das próprias lojas).

---

## 6. Análise Honesta de Custos (R$ 0) e MCPs Gratuitos

### 6.1 Planilha de Custos
| Item | Solução | Custo |
|---|---|---|
| Código, bibliotecas e engine | React, TS, Vite, Canvas 2D, `break_eternity.js`, Vitest | **R$ 0** |
| Arte e animações | Canvas 2D procedural bioluminescente + ícones SVG | **R$ 0** |
| Áudio e música ambiente | Web Audio API procedural | **R$ 0** |
| Hospedagem pública + HTTPS (PWA) | Cloudflare Pages ou GitHub Pages | **R$ 0** |
| Cloud Sync futuro (Fase 7) | Cloudflare Workers + D1 (Free Tier) | **R$ 0** |
| **TOTAL** | | **R$ 0,00** |

### 6.2 Precisa de algum MCP?
- **Obrigatório: NENHUM.** Todo o desenvolvimento, testes de balanceamento (`Vitest`), build PWA e deploy podem ser feitos perfeitamente só com as ferramentas locais + terminal + navegador já integrados.
- **Opcionais e 100% Gratuitos (úteis na fase de implementação):**
  1. **Context7** *(plugin gratuito do Marketplace)* — consulta documentação atualizada de pacotes (`vite-plugin-pwa`, `zustand`, `break_eternity.js`, Tailwind v4) direto no contexto do agente para evitar APIs desatualizadas.
  2. **Chrome DevTools** *(plugin gratuito do Marketplace)* — útil na Fase 2 e Fase 6 para medir FPS do Canvas, inspecionar memória e validar layout/PWA em emulação mobile.
  3. **Plugin Cloudflare** *(você já tem as skills da Cloudflare disponíveis!)* — excelente na Fase 6 para publicar o PWA grátis no Cloudflare Pages e na Fase 7 se decidir ligar Cloud Sync grátis com Workers + D1.
