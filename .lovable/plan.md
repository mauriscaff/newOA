
## Reformulação OceanStor — novo dashboard escuro + organização

### Objetivo
Substituir o frontend HTML/JS atual por uma **single-page app React** moderna, escura, focada em densidade de informação útil (estilo Grafana/Datadog), consumindo `dashboard_api.py` que já existe. Em paralelo, reformular os relatórios HTML/PDF e limpar o repositório.

---

### 1. Identidade visual (design system)

- **Tema**: dark mode permanente, fundo `#0B0F17` (quase preto azulado), superfícies em camadas (`#111827`, `#1A2332`).
- **Accent**: teal/ciano `#00B4D8` (puxando pro azul Huawei) + paleta semântica: verde saúde, amarelo warning, vermelho crítico, roxo para performance.
- **Tipografia**: Inter (UI) + JetBrains Mono (números, IDs, IOPS).
- **Componentes base**: shadcn/ui já instalado (Card, Badge, Tabs, Table, Tooltip, Sheet).
- **Gráficos**: Recharts com tema escuro custom (linhas finas, gradientes suaves, grid quase invisível).
- **Princípios anti-poluição**: hierarquia clara (1 número grande por card), sem bordas duplas, ícones lucide só onde agregam, animações sutis.

### 2. Estrutura de navegação

Sidebar fixa à esquerda, colapsável, com:
- 🏠 **Overview** — todos os storages
- 💾 **Storages** → seleciona um → abas internas (Performance / Capacidade / Hardware)
- 📄 **Relatórios** — gerar e histórico
- ⚙️ **Configurações** — endpoint da API Python, credenciais, storages cadastrados

Topbar: busca global, status de conexão com a API, toggle de auto-refresh (5s/30s/1min/off).

### 3. Telas

**Overview**
- Grid de cards-storage (1 por sistema): nome, modelo, badge de saúde, donut de capacidade usada, mini-sparkline de IOPS últimas 24h, contagem de alertas. Click abre o detalhe.
- Faixa superior com 4 KPIs agregados: total de storages, capacidade total usada/disponível, IOPS somado, alertas ativos.

**Detalhe do storage — abas:**

- **Performance ao vivo**: 4 gráficos grandes (IOPS, Latência ms, Throughput MB/s, %CPU controladoras), com seletor de período (5min / 1h / 24h / 7d) e filtro por controladora/LUN. Auto-refresh.
- **Capacidade & Alocação**: tabela de Storage Pools com barra de uso, drill-down em LUNs (tabela densa com sort/filter/search), hosts mapeados, gráfico de thin provisioning vs alocado real.
- **Hardware**: layout visual das controladoras + enclosures, lista de discos por enclosure com status (verde/amarelo/vermelho), specs do modelo a partir do `HARDWARE_SPECS_README`.

**Relatórios**
- Botões para gerar relatório semanal / alocação / moderno (chama os scripts Python via endpoint).
- Histórico em tabela com data, tipo, tamanho, ações (visualizar HTML inline / baixar PDF).

**Configurações**
- CRUD de storages (IP, usuário, senha, vstore) — bate em endpoints novos no `dashboard_api.py`.
- Tela de "teste de conexão" antes de salvar.

### 4. Reformulação dos relatórios HTML/PDF

Novo template único e elegante usado por `generate_*_report.py`:
- Capa com logo, nome do storage, período, sumário executivo (3-4 KPIs).
- Seções uniformes (Capacidade → Performance → Hardware → Alertas).
- Paleta consistente com o dashboard (mas em versão clara para impressão PDF).
- Gráficos via matplotlib com mesmo estilo visual do app.

### 5. Organização do repositório (limpeza)

Reestruturar para:
```
oceanstor/
├── backend/          # dashboard_api.py, oceanstor_client.py, database_manager.py, generate_*_report.py
├── frontend/         # este projeto React (Lovable)
├── reports/          # templates HTML/CSS dos relatórios
├── docs/             # README, DEPLOYMENT*, HARDWARE_SPECS, INICIO_RAPIDO
├── docker/           # docker-compose, Dockerfile, .dockerignore
├── scripts/          # run.bat, gerar_relatorio.bat
└── data/             # backups/, logs/ (gitignored)
```
Remover: `__pycache__/`, `lun_temp.json`, `curl_output.json`, PDFs/HTML de exemplo na raiz, `backups_refactor_20251202/` antigo. Adicionar `.gitignore` de verdade.

### 6. Integração com a API Python

- Criar `src/lib/api.ts` com cliente baseado em `fetch` + React Query (já instalado).
- URL base via `VITE_API_URL` (default `http://localhost:5000`).
- Indicador visual no topbar: verde se a API responde, vermelho se não — para o usuário não ficar perdido.
- Documentar no README os endpoints esperados (e, se algum estiver faltando no `dashboard_api.py`, listo no fim da implementação para você adicionar no Python).

### 7. Entrega faseada

1. Design system + sidebar + topbar + tela Overview com dados mock.
2. Detalhe do storage (Performance, Capacidade, Hardware) com mock.
3. Relatórios + Configurações.
4. Trocar mock pelo cliente real da API Python + tratamento de erro/loading.
5. Reformulação dos templates de relatório + reorganização do repo.

Ao final você terá um app pronto pra rodar contra seu `dashboard_api.py`, com visual coerente em todas as telas e relatórios, e um repositório bem mais enxuto.
