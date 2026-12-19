# 🌳✨ AstraRaiz

> **Um jogo incremental/idle bioluminescente de expansão vertical dupla — das profundezas da terra até o despertar de um Núcleo Estelar.**

**AstraRaiz** combina a sensação tátil e viciante de equilíbrio de gargalos e expansão por camadas de *Idle Miner Tycoon* com uma premissa inédita, visual vivo em 2D bioluminescente, progressão em **3 camadas de evolução**, **zero anúncios/paywalls** e um **Final Verdadeiro** projetado para **2 a 4 semanas de jornada** (30–60h somando jogo ativo + progresso offline), seguido de um **Modo Infinito** opcional.

---

## 🎯 Resumo das Decisões do Projeto

| Dimensão | Decisão Fechada |
|---|---|
| **Conceito Central** | **Árvore-Mundo**: raízes cavam biomas subterrâneos (para baixo), o tronco bombeia seiva sob pressão (gargalo logístico) e a copa cresce atravessando a atmosfera até o espaço (para cima) para despertar o Núcleo Estelar. |
| **Plataforma & Custo** | **Web App Instalável (PWA) — 100% gratuito** (roda no PC, Android e iPhone direto no navegador ou instalado offline em tela cheia; arquitetura pronta para empacotar em `.exe`/`.apk` via Tauri/Capacitor no futuro). |
| **Duração até Zerar** | **2 a 4 semanas** (30–60 horas reais contando tempo ativo + progresso offline) até o Final Verdadeiro + **Modo Infinito** desbloqueável após os créditos. |
| **Ritmo (Idle vs. Ativo)** | **Híbrido Inteligente**: começa tátil, desbloqueia rapidamente **Simbiotes/Guardiões** que automatizam tudo (inclusive 100% offline), enquanto jogar ativamente rende mais com combos de habilidades, eventos raros na tela e ajuste fino de gargalos. |
| **Camadas de Evolução** | **3 Camadas Progressivas**: (1) Expansão Vertical Raízes/Tronco/Copa → (2) Prestígio **Polinização** (Pólen Ancestral + Árvore de Mutações) → (3) Prestígio **Semente Estelar** (5 Planetas com regras únicas até despertar o Núcleo Estelar). |
| **Filosofia de Barreiras** | **100% Gratuito, Sem Anúncios e Sem Paywalls**: barreiras entre biomas e altitudes são desafios estratégicos de fluxo/sinergia, nunca esperas artificiais de relógio. |
| **Visual & Áudio** | **2D Vetorial Bioluminescente em Canvas** (procedural + SVGs nítidos + UI moderna) + **Áudio Procedural via Web Audio API** (R$ 0 de assets, leve e fluido no celular). |
| **Save & Sync PC/Celular** | **Local-First (`IndexedDB`) + Exportar/Importar por Código/QR Code** na v1, com interface `SaveProvider` desacoplada pronta para **Cloud Sync gratuito** (Cloudflare Workers + D1) em fase posterior. |
| **Stack Técnica** | React + TypeScript + Vite (`vite-plugin-pwa`) + HTML5 Canvas 2D + Zustand + Tailwind CSS + `break_eternity.js` + Vitest. |
| **Idioma** | **Português (`pt-BR`) nativo** com arquitetura `i18n` (`src/i18n/locales/pt-BR.json`) pronta para tradução futura (`en-US`). |
| **Custo Total & MCPs** | **R$ 0,00** (desenvolvimento, áudio, arte procedural, hospedagem gratuita no Cloudflare Pages ou GitHub Pages). **Nenhum MCP pago é necessário.** |

---

## 📚 Mapa da Documentação

Leia e execute na ordem abaixo:

1. **[`docs/01-GDD.md`](./docs/01-GDD.md)** — *Game Design Document Completo*: pilares, core loop de gargalos (Raízes → Tronco → Copa), Simbiotes/Guardiões, eventos ativos, 6 biomas subterrâneos, 6 altitudes da copa, 10 barreiras estratégicas, Polinização, 5 Planetas, Final Verdadeiro, Modo Infinito, Conquistas e Diário Botânico.
2. **[`docs/02-MATEMATICA-E-BALANCEAMENTO.md`](./docs/02-MATEMATICA-E-BALANCEAMENTO.md)** — *Economia, Fórmulas e Curva de 2–4 Semanas*: aritmética de grandes números (`break_eternity.js`), equações de gargalo em tempo real, algoritmo offline $O(1)$, fórmulas de prestígio, tabela de ritmo dia-a-dia e simulador headless de balanceamento em Vitest.
3. **[`docs/03-DIRECAO-VISUAL-UX-AUDIO.md`](./docs/03-DIRECAO-VISUAL-UX-AUDIO.md)** — *Visual Bioluminescente, UX Mobile/Desktop e Áudio Procedural*: paletas por bioma/altitude, câmera vertical dupla em Canvas 2D, partículas de seiva, layout responsivo (Bottom Sheet no celular / Split View no PC), síntese de áudio via Web Audio API e acessibilidade.
4. **[`docs/04-ARQUITETURA-E-STACK.md`](./docs/04-ARQUITETURA-E-STACK.md)** — *Arquitetura Técnica, PWA, Save/Sync e Guia de MCPs Gratuitos*: árvore de pastas, desacoplamento do motor (`src/core/`), schema de save com versionamento, QR Code, deploy gratuito, preparação para Cloud Sync/Tauri/Capacitor e recomendações honestas de MCPs.
5. **[`docs/05-ROADMAP-E-PROMPTS.md`](./docs/05-ROADMAP-E-PROMPTS.md)** — *Plano de Execução em Fases + Prompts Prontos*: milestones detalhados da Fase 0 à Fase 7 com critérios de validação e prompts prontos para copiar e colar na próxima conversa.

---

## 🌐 Jogue Agora (HTTPS Gratuito + PWA Offline)

- **Link principal (Cloudflare Pages):** https://astraraiz.pages.dev/
- **Espelho (GitHub Pages):** https://josepaulogiongo.github.io/astraraiz/
- **Custo de hospedagem:** **R$ 0,00** (publicado com HTTPS automático, cabeçalhos imutáveis em `public/_headers` e fallback SPA em `public/_redirects`).
- **Auto-deploy opcional via GitHub Actions:** workflows prontos em [`docs/cloudflare-pages-workflow.yml`](./docs/cloudflare-pages-workflow.yml) e [`docs/github-pages-workflow.yml`](./docs/github-pages-workflow.yml).
- **Modo Debug (Dev/Teste do Final):** adicione `?debug=1` à URL para acessar o painel de teste rápido do Final Verdadeiro e Modo Infinito.

### ✅ Auditoria Fase 6 (Produção — `https://astraraiz.pages.dev`)
- **Lighthouse Desktop:** **Performance 100 · Acessibilidade 100 · Boas Práticas 100 · SEO 100** (`FCP 0.3s`, `LCP 0.3s`, `TBT 0ms`, `CLS 0`).
- **Lighthouse Mobile:** **Performance 97–100 · Acessibilidade 100 · Boas Práticas 100 · SEO 100** (`FCP 1.0s`, `LCP 1.0s`, `CLS 0`).
- **PWA & Offline Real:** `manifest.webmanifest` completo (`id`, `standalone`, `display_override`, ícones `192`/`512`/`maskable`), Service Worker com **20 entradas únicas** (`1077.39 KiB`) sem duplicatas, `sw.js` servido com `no-cache, no-store, must-revalidate` e carregamento offline verificado com `0` erros.
- **Mobile & Acessibilidade:** validado em `390×844`, `375×667`, `844×390` (landscape) e `1440×900` sem overflow horizontal; `batterySaver` reduz DPR para `1.25`, limita a 30fps e desativa `backdrop-filter`; `reducedMotion` congela animações no Canvas e CSS; heap estável (~5,8 MB).

### 📲 Como Instalar como App (Offline)
- **PC (Chrome / Edge):** clique no ícone de instalação na barra de endereços (`Instalar AstraRaiz`).
- **Android (Chrome):** menu `⋮` → **Instalar app** / **Adicionar à tela inicial**.
- **iPhone / iPad (Safari):** botão **Compartilhar** → **Adicionar à Tela de Início**.

---

## 🛠️ Desenvolvimento & Build

```bash
npm ci
npm test        # 18 suites, 70 testes + Simulador Headless de 30 dias
npm run build   # TypeScript strict + Vite + PWA Service Worker
npm run preview # Pré-visualização local do build de produção
```

### Deploy Gratuito no Cloudflare Pages (CLI local)
```bash
npm run deploy:cf   # build + deploy para https://astraraiz.pages.dev
```
Ou conecte o repositório `josepaulogiongo/astraraiz` no painel Cloudflare Pages (`Build command: npm run build`, `Output directory: dist`). Os arquivos `public/_headers`, `public/_redirects` e `public/robots.txt` já estão configurados.

---

## 🚀 Status do Projeto

Todas as fases **0 a 6** estão concluídas:
- **Camada 1:** 6 Biomas subterrâneos (30 nós), 6 Camadas da Copa, 10 Barreiras Estratégicas, 12 Guardiões, Sinfonia Bioluminescente, 3 Eventos Raros e Áudio Procedural (Web Audio API).
- **Camada 2:** Polinização (`POL`), Árvore de Mutações (4 ramos, 28 nós), Auto-Comprador Inteligente, Auto-Quebra de Barreiras, IndexedDB com backup rotativo + transferência por Código/JSON/QR Code, 45 Conquistas e Diário Botânico.
- **Camada 3:** 5 Planetas com mecânicas únicas (*Gaia*, *Cristália*, *Ignis-IV*, *Vespera*, *Nebulosa Éter* com ciclo lunar/solar/etéreo de 5 min), Essência Cósmica (`COS`), Fluxo Estelar Passivo, Mapa Galáctico SVG animado, **Ritual do Despertar do Núcleo Estelar** interativo e **Modo Infinito (Transcendência / NG+)** com Desafios.
- **Balanceamento:** Simulador headless de 30 dias (`src/core/__tests__/balance-sim.test.ts`) validando 1ª Polinização em `2.08h`, Gaia em `7.67 dias`, Final Verdadeiro em `24.01 dias` e zero deadlocks (`maxStall = 16h`).
