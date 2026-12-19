# 05 — Roadmap de Execução e Prompts Prontos: AstraRaiz

Este documento organiza o desenvolvimento do **AstraRaiz** em **fases incrementais testáveis** — evitando tentar construir o jogo inteiro de uma vez só (o que costuma gerar bugs de balanceamento e UI quebrada). Ao final de cada fase você já tem algo jogável, testado e verificável!

---

## 1. Roadmap em Fases (Milestones)

### Fase 0 — Fundação do Repositório & PWA
**Objetivo:** Projeto rodando localmente com TypeScript strict, Tailwind, Vitest, i18n e PWA configurados.
- Inicializar Vite + React + TypeScript (`strict: true`) + Tailwind CSS + Zustand + `break_eternity.js` + `vite-plugin-pwa` + Vitest.
- Criar árvore de pastas definida em `docs/04-ARQUITETURA-E-STACK.md`.
- Configurar `src/i18n/` com `pt-BR.json` inicial e função `t()`.
- Criar ícones SVG básicos do **AstraRaiz** + `manifest` PWA.
- **Critério de Pronto:** `npm run build` gera PWA válido sem erros; `npm test` executa limpo.

### Fase 1 — Motor de Simulação Pura (`src/core/`)
**Objetivo:** Todo o coração econômico e de gargalos funcionando 100% testado antes de desenhar 1 pixel!
- Implementar `decimal.ts` (wrapper + formatador `pt-BR` curto/científico/engenharia).
- Implementar `formulas.ts` (custos, compra em lote via PG fechada, marcos Lv 10/25/50/100+, vazão do tronco, conversão da copa, Ressonância Harmônica).
- Implementar `simulation.ts` (`tick(state, dt)`, buffers com cap suave, detecção de gargalo).
- Implementar `offline.ts` (cálculo analítico $O(1)$ com drenagem de buffers).
- Implementar `actions.ts` (cliques táteis iniciais, desbloquear/evoluir raízes, tronco, copa).
- **Critério de Pronto:** Suite de testes unitários em Vitest cobrindo gargalos, PG fechada (`x1`/`x10`/`Marco`/`Máx`), Ressonância Harmônica, offline $O(1)$ de 12h/72h e ausência de `NaN`/`Infinity`.

### Fase 2 — Vertical Slice Jogável (Canvas 2D Bioluminescente + UI Mobile/Desktop)
**Objetivo:** O jogo já parece e *soa* vivo no PC e no celular (Biomas 1–2 + Copa 1–2 jogáveis!).
- Implementar `TreeCanvasRenderer.ts`, `CameraController.ts` (touch + mouse + teclado), `GlowCache.ts`, `ParticlePool.ts` e `RootGeometry.ts`.
- Implementar cena viva: solo, raízes crescendo para baixo, tronco com orbes de seiva subindo em tempo real, copa crescendo para cima, indicadores visuais de gargalo.
- Implementar `AppShell` responsivo (**Bottom Sheet no Mobile** + **Split View no PC**), `TopHud`, `QuickJumpPills`, `BuyModeToggle` e painel de upgrades.
- Integrar `useGameStore.ts` (loop de simulação 15 ticks/s + rAF 60fps desacoplado).
- **Critério de Pronto:** Dá para jogar do minuto 0 ao minuto 30 confortavelmente tanto em viewport mobile (`390×844`) quanto desktop (`1440×900`), a 60fps liso.

### Fase 3 — Camada 1 Completa + Guardiões + Combos + Eventos + Áudio Procedural
**Objetivo:** Completar toda a experiência de expansão vertical e o "juice" tátil.
- Popular os **6 Biomas Subterrâneos (30 nós)**, **6 Camadas da Copa** e as **10 Barreiras Estratégicas** em `src/data/`.
- Implementar os **12 Guardiões** (passivos, automação online/offline, habilidades ativas, recargas e **Sinfonia Bioluminescente**).
- Implementar **Eventos Raros Ativos na Tela** (Esporo Bioluminescente, Cometa de Orvalho, Nó de Ressonância) com hit-testing no Canvas.
- Implementar `SoundEngine.ts` (Web Audio API pentatônica, gotas, acordes de barreira e ambiente opcional).
- **Critério de Pronto:** Fluxo completo da Camada 1 jogável com som, combos e todas as barreiras sem nenhuma espera artificial.

### Fase 4 — Camada 2 (Polinização & Mutações) + Save/Sync + Conquistas + Diário
**Objetivo:** Entregar o primeiro grande salto de prestígio, persistência à prova de falhas e meta-progressão.
- Implementar **Polinização** (`POL`) + **Árvore de Mutações** (4 ramos, ~28 nós, incluindo Auto-Comprador Inteligente, Auto-Quebra de Barreiras e Botão Sinfonia).
- Implementar `IndexedDbSaveProvider.ts` (autosave 15s + `pagehide` + slot backup), `SaveCodec.ts` (comprimido + checksum) e `SaveTransferModal` (**Copiar/Colar Código + Exportar `.json` + QR Code**).
- Implementar `OfflineModal` ("Bem-vindo de volta" sem anúncios!).
- Implementar as **45 Conquistas** (+3% cada) e o **Diário Botânico** desbloqueado organicamente.
- **Critério de Pronto:** Recarregar a página ou transferir o save do PC para o celular via código/QR preserva 100% do progresso; Polinização reseta corretamente e acelera visivelmente a 2ª run.

### Fase 5 — Camada 3 (5 Planetas + Final Verdadeiro + Modo Infinito) & Simulação de 30 Dias
**Objetivo:** Fechar o arco épico completo e calibrar a matemática para durar de 2 a 4 semanas.
- Implementar os **5 Planetas** em `src/data/planets.ts` com seus modificadores mecânicos únicos (*Gaia*, *Cristália*, *Ignis-IV*, *Vespera*, *Nebulosa Éter*) + Fluxo Estelar Passivo + Essência Cósmica (`COS`) + Mapa Galáctico.
- Implementar o **Ritual do Despertar do Núcleo Estelar** (sequência animada interativa no Canvas + crescendo musical + Tela de Vitória/Estatísticas).
- Implementar **Modo Infinito (Transcendência / NG+)** pós-final.
- Rodar o **Simulador Headless de Balanceamento (`balance-sim.test.ts`)** simulando 30 dias virtuais e ajustar constantes em `src/data/` até atingir com precisão os alvos de pacing (1ª Polinização em 2–4h, Gaia em 5–9 dias, Final em 18–35 dias).
- **Critério de Pronto:** Simulador headless passa em todos os invariantes; é possível testar o Final Verdadeiro (via comando/flag de debug em modo dev) e entrar no Modo Infinito sem bugs.

### Fase 6 — Polimento Final, Performance Mobile, Auditoria PWA e Deploy Gratuito
**Objetivo:** Publicar o jogo online gratuitamente, pronto para instalar no PC, Android e iPhone.
- Testar em viewports mobile reais/emulados (toque, safe-areas iOS/notch, `batterySaver`, `reducedMotion`).
- Rodar auditoria de performance (FPS, memória, Lighthouse PWA = 100%, modo offline real).
- Configurar deploy gratuito automático no **Cloudflare Pages** (ou **GitHub Pages**).
- **Critério de Pronto:** Link HTTPS público abrindo e instalando como app offline no celular e no PC com custo R$ 0.

### Fase 7 (Opcional Pós-Lançamento) — Expansões Gratuitas
- **Cloud Sync Gratuito:** Implementar `CloudflareSyncProvider` (Cloudflare Workers + D1 Free Tier) plugando na interface `SaveProvider` já existente.
- **Tradução Inglês (`en-US`):** Adicionar `src/i18n/locales/en-US.json`.
- **Empacotamento Nativo:** Gerar `.exe` (Tauri) ou `.apk` (Capacitor) se desejar distribuir fora do navegador.

---

## 2. Prompts Prontos para a Próxima Conversa

> **Como usar:** Abra a pasta `projetos_github/web/astraraiz` em uma nova conversa e cole o prompt da fase desejada. Avance uma fase (ou par de fases) por conversa/etapa para manter a qualidade impecável!

### Prompt 1 — Iniciar o Projeto (Fase 0 + Fase 1)
```text
Vamos começar a construir o jogo AstraRaiz!
Antes de escrever qualquer código, leia toda a documentação em `README.md` e na pasta `docs/` (`01-GDD.md` até `05-ROADMAP-E-PROMPTS.md`).

Neste primeiro ciclo, execute rigorosamente a **Fase 0 (Fundação & PWA)** e a **Fase 1 (Motor de Simulação Pura em `src/core/`)** seguindo todas as regras de arquitetura:
1. `src/core/` deve ser 100% puro TypeScript (sem importar React, DOM ou Canvas) usando `break_eternity.js`.
2. Implemente todas as fórmulas de `docs/02-MATEMATICA-E-BALANCEAMENTO.md` (custos, PG fechada para x1/x10/x100/Marco/Máx, marcos, gargalo Raízes→Tronco→Copa, Ressonância Harmônica e progresso offline analítico O(1)).
3. Crie uma bateria completa de testes unitários com Vitest validando cada fórmula e o progresso offline.
4. Ao final, rode `npm test` e `npm run build` e me mostre o resultado.
```

### Prompt 2 — Vertical Slice Visual & Jogável (Fase 2)
```text
Agora vamos executar a **Fase 2 (Canvas 2D Bioluminescente + UX Responsiva Mobile/Desktop)** seguindo `docs/03-DIRECAO-VISUAL-UX-AUDIO.md` e `docs/04-ARQUITETURA-E-STACK.md`.

Entregue um Vertical Slice lindo e jogável (Biomas 1–2 e Copa 1–2) com:
1. Cena em Canvas 2D com GlowCache offscreen, ParticlePool, câmera vertical contínua (touch + scroll + teclado), pílulas de salto rápido (Copa/Tronco/Raízes/Gargalo), raízes orgânicas e orbes luminosos de seiva subindo pelo tronco proporcionalmente à vazão real.
2. Interface responsiva (Bottom Sheet no mobile < 900px e Split View no PC >= 900px), HUD com diagnóstico claro de gargalo, seletor de compra em lote e `tabular-nums`.
3. Tudo em PT-BR passando por `src/i18n/locales/pt-BR.json`.
4. Verifique no navegador em viewport desktop e mobile para garantir visual impecável e 60fps.
```

### Prompt 3 — Camada 1 Completa, Guardiões, Eventos e Áudio (Fase 3)
```text
Vamos executar a **Fase 3** de `docs/05-ROADMAP-E-PROMPTS.md`:
1. Implemente todos os 6 Biomas Subterrâneos (30 nós), 6 Camadas da Copa e as 10 Barreiras Estratégicas descritas em `docs/01-GDD.md` (zero espera artificial!).
2. Implemente os 12 Simbiotes/Guardiões com passivos, automação, habilidades ativas, recargas e a sinergia **Sinfonia Bioluminescente**.
3. Implemente os 3 Eventos Raros ativos no Canvas (Esporo Bioluminescente, Cometa de Orvalho, Nó de Ressonância).
4. Implemente o `SoundEngine.ts` com Web Audio API procedural (escala pentatônica, gotas osmóticas, acordes e controle de volume/mute).
5. Adicione testes em Vitest para Guardiões, Sinfonia e Barreiras, e valide tudo rodando.
```

### Prompt 4 — Polinização, Save/QR Code, Conquistas e Diário (Fase 4)
```text
Vamos executar a **Fase 4** de `docs/05-ROADMAP-E-PROMPTS.md`:
1. Implemente a Camada 2 (**Polinização**, Pólen Ancestral e os 4 ramos da **Árvore de Mutações**, incluindo Auto-Comprador Inteligente, Auto-Quebra de Barreiras e Botão Sinfonia).
2. Implemente `IndexedDbSaveProvider` (autosave 15s + `pagehide` + slot backup), `SaveCodec` (compressão + checksum), modal de transferência PC↔Celular com **Código + `.json` + QR Code** e o **Modal de Progresso Offline** (zero anúncios).
3. Implemente as 45 Conquistas (+3% cumulativo) e o **Diário Botânico**.
4. Teste persistência, migração de schema e Polinização via Vitest + validação no navegador.
```

### Prompt 5 — 5 Planetas, Final Verdadeiro, Modo Infinito e Balanceamento (Fase 5 + Fase 6)
```text
Vamos executar a **Fase 5** e a **Fase 6** de `docs/05-ROADMAP-E-PROMPTS.md`:
1. Implemente os **5 Planetas** com seus modificadores únicos, Essência Cósmica, Fluxo Estelar Passivo, Mapa Galáctico, o **Ritual do Despertar do Núcleo Estelar (Final Verdadeiro)** com sequência animada + tela de estatísticas e o **Modo Infinito (Transcendência)**.
2. Implemente e execute o **Simulador Headless de 30 dias (`balance-sim.test.ts`)** no Vitest, ajustando constantes em `src/data/` até bater exatamente a curva alvo de 2 a 4 semanas (1ª Polinização 2–4h, Gaia 5–9 dias, Final 18–35 dias).
3. Faça a auditoria final de performance mobile, modo offline PWA (`npm run build`) e prepare o deploy gratuito no Cloudflare Pages (ou GitHub Pages).
```
