# 🏥 Hospital Dashboard SQL

Dashboard em tempo real para monitoramento de indicadores operacionais de um hospital, com backend em **Node.js/Express** conectado a **SQL Server** (Azure SQL Database).

> **Objetivo Didático**: Aplicação desenvolvida para fins educacionais, demonstrando integração entre frontend moderno e banco de dados relacional com deploy em ambiente cloud (Azure).

---

## ✨ Destaques

- ✅ **Backend robusto** com Express.js e pool de conexões SQL
- ✅ **API RESTful** para série temporal e KPIs
- ✅ **Frontend responsivo** com HTML5, CSS3 e JavaScript vanilla
- ✅ **Gráfico em Canvas** renderizado dinamicamente (sem dependências)
- ✅ **Integração Azure SQL Database** com variáveis de ambiente
- ✅ **Docker ready** para containerização e deploy em ACI
- ✅ **Visualização de dados** com filtros por unidade e período

---

## 📊 Principais Funcionalidades

### KPIs Exibidos
- Ocupação hospitalar (%)
- Leitos disponíveis por unidade
- Pacientes atendidos/dia
- Tempo médio de espera (triagem e exames)
- Taxa de readmissão (30 dias)

### Gráficos e Visualizações
- **Série temporal**: Atendimentos e internações (últimos N dias)
- **Alertas operacionais**: Status OK / ALERTA / CRÍTICO
- **SLA de serviço**: Triagem e tempo de exames
- **Tabela de atendimentos recentes**: Dados em tempo real do banco

### Filtros
- Por unidade de saúde
- Por período (1-90 dias)

---

## 🛠 Tecnologias Utilizadas

| Camada | Tecnologia |
|--------|-----------|
| **Frontend** | HTML5, CSS3, JavaScript (vanilla) |
| **Backend** | Node.js, Express.js |
| **Banco de Dados** | SQL Server / Azure SQL Database |
| **Containerização** | Docker |
| **Cloud** | Microsoft Azure (Web App, ACI, SQL Database) |

---

## 📁 Estrutura do Projeto

```
hospital-dashboard-sql/
├── public/
│   ├── index.html          # Página principal
│   ├── app.js              # Lógica do frontend (fetch API, renderização)
│   └── styles.css          # Estilos responsivos
├── sql/
│   ├── 01_schema.sql       # Criação de tabelas (Units, Patients, Visits, Admissions)
│   ├── 02_seed.sql         # Dados de exemplo/teste
│   └── 03_view.sql         # Views e stored procedures (vw_DailyStats)
├── server.js               # Backend Express com endpoints /api/*
├── package.json            # Dependências Node.js
├── Dockerfile              # Configuração Docker
├── .env.example            # Variáveis de ambiente (referência)
└── README.md               # Este arquivo
```

---

## 🚀 Início Rápido

### Pré-requisitos

- **Node.js** v18+ e npm instalados
- **Azure SQL Database** ou **SQL Server local** (com network acesso)
- **Docker** (opcional, para containerização)

### 1️⃣ Instalação

```bash
# Clone ou faça download do repositório
cd hospital-dashboard-sql

# Instale as dependências
npm install
```

### 2️⃣ Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto:

```env
# Azure SQL
DB_SERVER=seu-servidor.database.windows.net
DB_NAME=hospitaldb
DB_USER=appuser
DB_PASSWORD=SuaSenhaComplexaAqui123!

# Servidor
PORT=8080
NODE_ENV=production
```

**Obs**: Para SQL Server local, use:
```env
DB_SERVER=localhost
DB_NAME=hospitaldb
DB_USER=sa
DB_PASSWORD=SuaSenha123!
```

### 3️⃣ Configurar Banco de Dados

Execute os scripts SQL (nessa ordem):

```bash
# 1. Criar schema
sqlcmd -S seu-servidor -U sa -P sua-senha -d hospitaldb -i sql/01_schema.sql

# 2. Inserir dados de exemplo
sqlcmd -S seu-servidor -U sa -P sua-senha -d hospitaldb -i sql/02_seed.sql

# 3. Criar views
sqlcmd -S seu-servidor -U sa -P sua-senha -d hospitaldb -i sql/03_view.sql
```

Ou execute diretamente em Azure Data Studio / SSMS.

### 4️⃣ Executar a Aplicação

```bash
npm start
```

A aplicação estará disponível em: **http://localhost:8080**

---

## 📡 API Endpoints

### `GET /api/timeseries`

Retorna série temporal de atendimentos e internações.

**Parâmetros de Query:**
- `days` (opcional): Últimos N dias (padrão: 30, máx: 90)
- `unit` (opcional): Nome da unidade (padrão: "Geral" = todas)

**Resposta:**
```json
{
  "days": 30,
  "unit": "Geral",
  "data": [
    { "day": "2026-01-24", "visits": 145, "admissions": 12 },
    { "day": "2026-01-25", "visits": 152, "admissions": 15 },
    ...
  ]
}
```

**Exemplos:**
```bash
# Últimos 7 dias, unidade "PS" (Pronto Socorro)
curl "http://localhost:8080/api/timeseries?days=7&unit=PS"

# Últimos 30 dias, todas as unidades
curl "http://localhost:8080/api/timeseries?days=30"
```

### `GET /api/kpis`

Retorna KPIs em tempo real.

**Parâmetros de Query:**
- `unit` (opcional): Nome da unidade

**Resposta:**
```json
{
  "occupancyRate": 82.5,
  "availableBeds": 18,
  "patientsToday": 142,
  "avgWaitTime": 18.3,
  "readmissionRate30": 12.4,
  "unitsList": ["Geral", "PS", "UTI", "Enfermaria"]
}
```

### `GET /api/alerts`

Retorna alertas operacionais (configurados por thresholds).

**Resposta:**
```json
{
  "alerts": [
    { "metric": "occupancyRate", "status": "CRITICO", "value": 89.2, "threshold": 85 },
    { "metric": "avgWaitTime", "status": "ALERTA", "value": 25.1, "threshold": 20 }
  ]
}
```

### `GET /api/recent-visits`

Retorna últimos 50 atendimentos registrados.

**Parâmetros de Query:**
- `limit` (opcional): Número de registros (padrão: 50, máx: 500)

**Resposta:**
```json
{
  "visits": [
    {
      "visitId": 1001,
      "patient": "PAC-0042",
      "unit": "PS",
      "type": "Emergência",
      "priority": "Alta",
      "status": "Concluído",
      "triageWait": 12,
      "labWait": 25
    },
    ...
  ]
}
```

---

## 🗄️ Estrutura do Banco de Dados

### Tabelas Principais

#### `Units` (Unidades de Saúde)
```sql
UnitId (PK)
Name (NVARCHAR, UNIQUE)
```

#### `Patients` (Pacientes)
```sql
PatientId (PK)
ExternalCode (pseudônimo, sem PII)
BirthYear
Sex
```

#### `Visits` (Atendimentos)
```sql
VisitId (PK)
UnitId (FK)
PatientId (FK)
VisitType (Consulta, Emergência, Exame, Internação)
Priority (Baixa, Média, Alta, Crítica)
Status (Aguardando, Em atendimento, Concluído, Transferido)
TriageWaitMinutes
LabWaitMinutes
CreatedAt
```

#### `Admissions` (Internações)
```sql
AdmissionId (PK)
UnitId (FK)
PatientId (FK)
AdmittedAt
DischargedAt
ReadmittedWithin30Days
```

### View Principal

**`vw_DailyStats`**: Retorna estatísticas diárias agregadas:
- Day
- UnitName
- Visits (total de atendimentos)
- AdmissionsFromVisits

---

## 🐳 Docker e Deploy

### Build da Imagem Docker

```bash
docker build -t hospital-dashboard:latest .
```

### Executar Localmente

```bash
docker run -p 8080:8080 \
  -e DB_SERVER=seu-servidor.database.windows.net \
  -e DB_NAME=hospitaldb \
  -e DB_USER=appuser \
  -e DB_PASSWORD=sua-senha \
  hospital-dashboard:latest
```

### Deploy no Azure Container Instances (ACI)

```bash
# 1. Push para Azure Container Registry
az acr build --registry <seu-registry> --image hospital-dashboard:latest .

# 2. Deploy em ACI
az container create \
  --name hospital-dashboard \
  --image <seu-registry>.azurecr.io/hospital-dashboard:latest \
  --cpu 1 --memory 1 \
  --environment-variables \
    DB_SERVER=seu-servidor.database.windows.net \
    DB_NAME=hospitaldb \
    DB_USER=appuser \
    DB_PASSWORD=$DB_PASSWORD \
  --ports 8080 \
  --protocol TCP
```

---

## 📝 Exemplos de Uso

### Chamar API com JavaScript/Fetch

```javascript
// Obter série temporal dos últimos 7 dias (PS)
fetch('/api/timeseries?days=7&unit=PS')
  .then(res => res.json())
  .then(data => {
    console.log('Dados:', data);
    // Renderizar gráfico com dados
    renderChart(data.data);
  });

// Obter KPIs
fetch('/api/kpis')
  .then(res => res.json())
  .then(kpis => {
    document.getElementById('occupancy').innerHTML = kpis.occupancyRate + '%';
  });
```

### Query SQL Manual (verificação)

```sql
-- Atendimentos do dia
SELECT 
  u.Name AS Unidade,
  COUNT(v.VisitId) AS Atendimentos,
  AVG(v.TriageWaitMinutes) AS MediaEsperaTriagem
FROM dbo.Visits v
JOIN dbo.Units u ON u.UnitId = v.UnitId
WHERE CAST(v.CreatedAt AS DATE) = CAST(GETUTCDATE() AS DATE)
GROUP BY u.Name;

-- Taxa de ocupação (últimas internações ativas)
SELECT 
  COUNT(a.AdmissionId) AS LeitosOcupados,
  CAST(CAST(COUNT(a.AdmissionId) AS FLOAT) / 100 * 100 AS DECIMAL(5,2)) AS TaxaOcupacao
FROM dbo.Admissions a
WHERE a.DischargedAt IS NULL;
```

---

## 🔒 Segurança

- **Variáveis de ambiente**: Senhas NOT hardcoded
- **Encrypt SQL**: `encrypt: true` obrigatório para Azure SQL
- **Pool de conexões**: Limite de conexões ativas
- **Validação de entrada**: Parâmetros sanitizados (SQL injection prevention)
- **HTTPS recomendado**: Usar em produção

---

## 📚 Referências

- [Express.js Documentation](https://expressjs.com)
- [mssql npm package](https://github.com/tediousjs/node-mssql)
- [Azure SQL Database](https://learn.microsoft.com/en-us/azure/azure-sql/database/)
- [Azure Container Instances](https://learn.microsoft.com/en-us/azure/container-instances/)
- [Canvas API MDN](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)

---

## 📄 Licença

Projeto educacional da FIAP. Uso livre para fins didáticos.

---

## ✏️ Notas Adicionais

- Dados são **populados via SQL** (não via mock em JavaScript)
- As views podem ser customizadas conforme necessidade
- Recomenda-se usar **Azure Key Vault** para credenciais em produção
- Performance otimizada com índices no banco de dados (ver schema)
