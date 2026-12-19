# 02 — Matemática, Fórmulas e Balanceamento: AstraRaiz

Este documento define o modelo matemático completo do **AstraRaiz** para sustentar números astronomicamente grandes com estabilidade, gargalos reais e divertidos, cálculo offline instantâneo e uma curva calibrada para **2 a 4 semanas (30–60h reais entre jogo ativo + offline)** até o Final Verdadeiro.

---

## 1. Aritmética de Grandes Números (`break_eternity.js`)

JavaScript nativo (`number` IEEE-754) perde precisão acima de $2^{53}$ e estoura em `Infinity` em $1.79 \times 10^{308}$. Como um jogo com 3 camadas de prestígio + Modo Infinito ultrapassa facilmente $10^{308}$, **toda quantidade econômica, taxa de produção, custo e multiplicador** no motor (`src/core/`) DEVE usar `Decimal` da biblioteca **`break_eternity.js`** (licença MIT, gratuita, rápida e padrão da indústria idle).

### 1.1 Formatação para o Jogador (Configurável)
| Faixa | Padrão Amigável (Curto) | Notação Científica (Opcional) |
|---|---|---|
| `< 1.000` | `842` ou `12,4` | `842` |
| `10³` – `10³³` | `1,25 K`, `4,80 M`, `9,10 B`, `2,30 T`, `5,40 Qa`, `1,10 Qi`, `3,20 Sx`, `8,00 Sp`, `4,50 Oc`, `2,10 No`, `6,70 Dc` | `1,25e3`, `4,80e6`... |
| `≥ 10³⁶` | `1,42e36` (transição automática para científica limpa) ou sufixos `aa, ab, ac...` (opção do jogador) | `1,42e36` |

*(Formatação localizada para `pt-BR` usando vírgula decimal via `Intl.NumberFormat` ou formatador rápido customizado.)*

---

## 2. Equações do Core Loop (Cadeia de Gargalos)

A simulação roda em passos discretos `dt` (em segundos, tipicamente `dt = 0.05` a `0.1` s — 10 a 20 ticks/segundo — desacoplado dos 60fps do Canvas!).

### 2.1 Produção dos Nós de Raiz ($P_{\text{raiz}}$)
Existem 30 nós de raiz ($i \in \{1, \dots, 30\}$), agrupados em 6 biomas (5 nós por bioma).

- **Custo de Desbloqueio do Nó $i$:**
  $$\text{UnlockCost}(i) = 15 \times 12^{(i - 1)}$$
  *(Ajustado por salto de barreira entre biomas: cada início de novo bioma recebe um fator extra $\times 4$ já compensado pela produção base $\times 8$ daquele bioma.)*

- **Custo do Upgrade do Nó $i$ no nível $L$ ($L \ge 1$):**
  $$\text{Cost}_{\text{raiz}}(i, L) = \text{BaseCost}(i) \times r_{\text{raiz}}^{(L - 1)} \times (1 - d_{\text{custo}})$$
  onde:
  - $r_{\text{raiz}} = 1.135$ (taxa geométrica por nível — permite upgrades frequentes e satisfatórios).
  - $d_{\text{custo}} \in [0, 0.5]$ é o desconto cumulativo de Guardiões/Mutações.
  - Compra em lote (`x1`, `x10`, `x100`, `Próx. Marco`, `Máx`) usa a soma fechada da PG (nunca loop!):
    $$\text{Cost}_{k}(L) = \text{Cost}(L) \times \frac{r^k - 1}{r - 1}$$

- **Produção de Seiva do Nó $i$ no nível $L$:**
  $$P_i(L) = \text{BaseProd}(i) \times L \times M_{\text{marco}}(L) \times M_{\text{bioma}} \times M_{\text{global}}$$
  onde:
  - $\text{BaseProd}(i) = 2 \times 7.2^{(i - 1)}$ (cresce ligeiramente menos que o custo para incentivar upgrades e marcos, mas torna cada novo nó imediatamente protagonista!).
  - **Multiplicador de Marcos ($M_{\text{marco}}(L)$)** — o grande segredo dopaminérgico do *Idle Miner*:
    - Nível 10: `×2`
    - Nível 25: `×2` (cumulativo `×4`)
    - Nível 50: `×3` (cumulativo `×12`)
    - Nível 100: `×4` (cumulativo `×48`)
    - A cada +100 níveis (200, 300, 400...): `×3` cumulativo!
    - *(No UI, uma barra de progresso de marco em cada nó mostra o quão perto está do próximo salto multiplicador!)*

- **Produção Total de Raízes:**
  $$P_{\text{raiz}} = \sum_{i \text{ desbloqueado}} P_i(L_i)$$

### 2.2 Vazão do Tronco ($C_{\text{tronco}}$) e Conversão da Copa ($C_{\text{copa}}$)
O **Tronco** e a **Copa** possuem níveis contínuos ($L_T, L_C$) com a mesma mecânica de marcos (10, 25, 50, 100, 200...) e upgrades de estágio (as 6 camadas de altitude da Copa multiplicam $C_{\text{copa}}$ e a taxa de conversão Seiva → Lumen).

- **Vazão Máxima do Tronco (Seiva/s):**
  $$C_{\text{tronco}} = 3.0 \times L_T \times 1.075^{L_T / 10} \times M_{\text{marco}}(L_T) \times M_{\text{tronco}} \times M_{\text{global}}$$
  *(Com upgrade dividido ou unificado entre Pressão e Calibre — recomendação: **1 trilha principal de Vazão** + **sub-upgrades de Calibre/Pressão a cada 25 níveis** para não poluir a tela mobile!)*

- **Capacidade de Conversão da Copa (Seiva consumida/s → Lumen/s):**
  $$C_{\text{copa}} = 3.0 \times L_C \times 1.075^{L_C / 10} \times M_{\text{marco}}(L_C) \times M_{\text{altitude}} \times M_{\text{copa}} \times M_{\text{global}}$$
  - Valor de conversão por unidade de Seiva: $V_{\text{lumen}} = 1.0 \times M_{\text{valorCopa}} \times M_{\text{ressonancia}} \times M_{\text{critico}}$.

### 2.3 Dinâmica de Fluxo em Tempo Real (Tick `dt`)
A cada tick de duração $\Delta t$:

1. **Extração entra no Buffer Subterrâneo ($B_{\text{sub}}$):**
   $$B_{\text{sub}} \leftarrow B_{\text{sub}} + P_{\text{raiz}} \cdot \Delta t$$
2. **Tronco bombeia do Buffer Subterrâneo para o Buffer da Copa ($B_{\text{copa}}$):**
   $$\text{bombeado} = \min\left(B_{\text{sub}},\; C_{\text{tronco}} \cdot \Delta t\right)$$
   $$B_{\text{sub}} \leftarrow B_{\text{sub}} - \text{bombeado}, \qquad B_{\text{copa}} \leftarrow B_{\text{copa}} + \text{bombeado}$$
3. **Copa converte do Buffer da Copa em Lumen ($LM$):**
   $$\text{convertido} = \min\left(B_{\text{copa}},\; C_{\text{copa}} \cdot \Delta t\right)$$
   $$B_{\text{copa}} \leftarrow B_{\text{copa}} - \text{convertido}$$
   $$LM \leftarrow LM + \text{convertido} \cdot V_{\text{lumen}}$$

> **Cap de Buffer (Segurança Anti-Exploit):** $B_{\text{sub}}$ e $B_{\text{copa}}$ têm teto suave de `3600 s` (1 hora) de produção atual da camada geradora — evita estocar infinitamente sem evoluir o tronco, mas dá margem generosa para usar combos como *Vórtice Ascendente* e drenar um grande reservatório!

### 2.4 Ressonância Harmônica (Bônus de Equilíbrio)
Medimos o desequilíbrio relativo entre os 3 elos:
$$\delta = \frac{\max(P_{\text{raiz}}, C_{\text{tronco}}, C_{\text{copa}}) - \min(P_{\text{raiz}}, C_{\text{tronco}}, C_{\text{copa}})}{\max(P_{\text{raiz}}, C_{\text{tronco}}, C_{\text{copa}})}$$
- Se $\delta \le 0.15$ (ou $\le 0.10$ em *Ignis-IV*): **Ressonância Harmônica ATIVA!**
  - Bônus base: `+20% Lumen` (expansível via Mutações para `+50%` → `+100%`, e até `3×` em *Ignis-IV*).
- Identificação automática do gargalo (exibida no HUD):
  - Gargalo = `argmin(P_raiz, C_tronco, C_copa)`.

---

## 3. Cálculo de Progresso Offline Exato em $O(1)$

Quando o jogador retorna após $\Delta t_{\text{off}}$ segundos fora (limitado ao teto offline — base **12 horas**, expansível via Mutações até **72 horas**):

Não simulamos tick a tick (que travaria celulares). Usamos a **solução analítica por regime de fluxo**:

1. **Taxa efetiva estacionária do sistema ($R_{\text{eff}}$):**
   $$R_{\text{eff}} = \min(P_{\text{raiz}},\; C_{\text{tronco}},\; C_{\text{copa}})$$
2. **Drenagem inicial de buffers acumulados antes de sair:**
   - Caso $C_{\text{copa}} > R_{\text{eff}}$, parte do $B_{\text{copa}}$ é drenada em taxa $(C_{\text{copa}} - \min(P_{\text{raiz}}, C_{\text{tronco}}))$ até zerar ou acabar $\Delta t_{\text{off}}$.
   - Analogamente para $B_{\text{sub}}$ se $C_{\text{tronco}} > P_{\text{raiz}}$.
3. **Ganho Offline Total de Lumen:**
   $$\Delta LM_{\text{off}} = \left(R_{\text{eff}} \cdot \Delta t_{\text{off}} + \text{drenagem}_{\text{buffers}}\right) \cdot V_{\text{lumen,passivo}} \cdot E_{\text{offline}}$$
   onde:
   - $E_{\text{offline}}$ começa em **`0.85` (85%)** (justo desde o primeiro minuto, sem punir quem fecha o app!), sobe para **`1.00` (100%)** cedo na Árvore de Mutações e pode chegar a **`1.25` (125%)** com Guardião *Coruja-Eclipse* + Mutação avançada.
   - Orvalho Estelar passivo e recargas de Guardiões também avançam proporcionalmente por $\Delta t_{\text{off}}$.
4. **Modal "Bem-vindo de volta":** Mostra tempo fora, Lumen ganho, Orvalho gerado, status do gargalo durante o offline e um botão único **"Coletar"** (zero anúncios de "ver vídeo para dobrar"!).

---

## 4. Fórmulas das Camadas de Prestígio

### 4.1 Camada 2 — Polinização (**Pólen Ancestral**, `POL`)
Baseada no **Lumen Total Acumulado na Run Atual** ($LM_{\text{run}}$), começando a gerar Pólen a partir de $LM_{\text{min}} = 10^9$ (1 B de Lumen — atingido por volta de 2h a 4h na 1ª run):

$$\text{PolenGanho} = \left\lfloor \left(\frac{LM_{\text{run}}}{10^9}\right)^{0.38} \times M_{\text{polen}} \right\rfloor$$

- **Por que expoente `0.38`?**
  - Na 1ª Polinização ($LM_{\text{run}} \approx 10^{10}$ – $10^{11}$), rende **3 a 10 Pólens** — o suficiente para comprar 2–3 Mutações transformadoras imediatamente e sentir a 2ª run **3× a 5× mais rápida**!
  - Impede que esperar 10× mais tempo dê apenas +10% (expoente `0.38` premia empurrar um pouco mais fundo, mas torna polinizar regularmente sempre ótimo).
- **Bônus Passivo do Pólen não gasto (opcional/suave):** cada Pólen acumulado (total histórico de Pólen ganho) dá `+5% produção global` (além dos efeitos fortes da Árvore de Mutações) para que o jogador nunca se arrependa de gastar Pólen.

### 4.2 Camada 3 — Semente Estelar (**Essência Cósmica**, `COS`)
Desbloqueada ao romper o **Coração Planetário (Bioma 6)** e a **Coroa Estelar (Copa 6)** do planeta atual:

$$\text{EssenciaGanha} = \left\lfloor \left(\frac{\text{PolenTotalPlaneta}}{10^4}\right)^{0.45} \times M_{\text{planeta}} \times M_{\text{cos}} \right\rfloor$$

- Além da `COS`, a primeira conclusão de cada um dos **5 Planetas** entrega **1 Fragmento do Núcleo Estelar** (5/5 = habilita o Ritual do Despertar Final) + uma **Relíquia Permanente** específica do planeta!

---

## 5. Curva de Pacing (Alvo: 2 a 4 Semanas / 30–60h Reais)

| Período | Marco do Jogador | Escala de Lumen | O que acontece de novo |
|---|---|---|---|
| **Dia 1 (0h – 3h)** | Biomas 1–2, Copa 1–2, primeiros 3–4 Guardiões | $10^0 \to 10^{10}$ | Aprende Raízes→Tronco→Copa, rompe 1ª e 2ª Barreiras, faz a **1ª Polinização**! |
| **Dias 2–4 (Semana 1)** | Biomas 3–4, Copa 3–4, combos de *Sinfonia*, Auto-Comprador | $10^{10} \to 10^{24}$ | 4 a 8 Polinizações; desbloqueia novos slots de Guardião e Mutações de QoL. |
| **Dias 5–9 (Fim Sem. 1 / Início Sem. 2)** | Biomas 5–6, Copa 5–6 em **Gaia Primordial** | $10^{24} \to 10^{45}$ | Rompe o Coração Planetário, forja a **1ª Semente Estelar** e conquista o **1º Fragmento do Núcleo**! |
| **Semana 2 (Dias 10–14)** | Planeta 2 (**Cristália**) + início do Planeta 3 (**Ignis-IV**) | $10^{45} \to 10^{85}$ | Modificadores planetários forçam novas builds de Guardiões e Mutações; fluxo passivo de Gaia ajuda! |
| **Semana 3 (Dias 15–21)** | Conclusão de **Ignis-IV** + Planeta 4 (**Vespera Gravitacional**) | $10^{85} \to 10^{145}$ | Desbloqueia *Fênix-Semente* e Auto-Polinização opcional; aceleração cósmica empolgante. |
| **Semana 4 (Dias 22–28)** | Planeta 5 (**Nebulosa Éter**) + Carga da Ponte Estelar | $10^{145} \to 10^{220}$ | Domina os ciclos alternados de Éter, reúne 5/5 Fragmentos e ativa o **Despertar do Núcleo Estelar (Final Verdadeiro)**! |
| **Pós-Final** | **Modo Infinito (Transcendência)** | $10^{220} \to 10^{1000+}$ | Ciclos Cósmicos infinitos, desafios de prestígio e 100% Conquistas. |

---

## 6. Simulador Headless de Balanceamento (Obrigatório em Vitest)

Um dos maiores erros em jogos idle é balancear "no chute" e criar paredes impossíveis de 5 dias ou curvas quebradas que acabam em 20 minutos. Como nosso `src/core/` é 100% puro e desacoplado de React/Canvas, incluiremos um **Simulador Headless (`src/core/__tests__/balance-sim.test.ts`)**:

- Simula um **Jogador Bot Realista** (ex: entra 3 vezes ao dia por 15 min ativos + 8h offline por bloco, investindo sempre no gargalo atual, comprando Guardiões, fazendo Polinização quando ganho de Pólen $\ge 2\times$ o atual).
- Executa **30 dias virtuais em < 2 segundos** no Vitest!
- Valida automaticamente os **Invariantes de Balanceamento**:
  1. 1ª Polinização atingível entre **1,5h e 5h** de jogo.
  2. Conclusão de Gaia (Planeta 1) entre **4 e 10 dias** virtuais.
  3. Final Verdadeiro (5/5 Planetas) entre **18 e 35 dias** virtuais (dentro da meta de 2–4 semanas!).
  4. Nenhum `NaN`, `Infinity` ou gargalo travado sem saída por mais de 48h virtuais.
