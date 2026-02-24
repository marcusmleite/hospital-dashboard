import express from "express";
import sql from "mssql";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const PORT = process.env.PORT || 8080;

// ====== Config Azure SQL via env vars ======
/**
 * Use variáveis:
 *   DB_SERVER   ex: myserver.database.windows.net
 *   DB_NAME     ex: hospitaldb
 *   DB_USER     ex: appuser
 *   DB_PASSWORD ex: ********
 *
 * OBS: para Azure SQL, encrypt deve ser true.
 */
const dbConfig = {
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: true,
    trustServerCertificate: false
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

let pool;

// Conecta uma vez e reaproveita pool
async function getPool() {
  if (pool) return pool;
  pool = await sql.connect(dbConfig);
  return pool;
}

// ====== Static frontend ======
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, "public")));

// ====== Helpers ======
function normalizeUnit(unit) {
  // Permitimos "Geral" como agregado (todas unidades)
  return unit && unit.trim().length ? unit.trim() : "Geral";
}
function normalizeDays(days) {
  const d = Number(days);
  if (!Number.isFinite(d)) return 30;
  return Math.max(1, Math.min(90, Math.floor(d)));
}

// ====== API endpoints ======

// Série temporal (últimos N dias)
app.get("/api/timeseries", async (req, res) => {
  try {
    const days = normalizeDays(req.query.days);
    const unit = normalizeUnit(req.query.unit);

    const p = await getPool();
    const r = p.request()
      .input("days", sql.Int, days)
      .input("unit", sql.NVarChar(80), unit);

    const query = `
      ;WITH d AS (
        SELECT CAST(DATEADD(day, -n, CAST(GETUTCDATE() AS date)) AS date) AS [Day]
        FROM (
          SELECT TOP (@days) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 AS n
          FROM sys.all_objects
        ) x
      ),
      s AS (
        SELECT [Day], UnitName, Visits, AdmissionsFromVisits
        FROM dbo.vw_DailyStats
        WHERE [Day] >= DATEADD(day, -@days + 1, CAST(GETUTCDATE() AS date))
          AND (@unit = 'Geral' OR UnitName = @unit)
      )
      SELECT
        d.[Day],
        SUM(ISNULL(s.Visits,0)) AS Visits,
        SUM(ISNULL(s.AdmissionsFromVisits,0)) AS Admissions
      FROM d
      LEFT JOIN s ON s.[Day] = d.[Day]
      GROUP BY d.[Day]
      ORDER BY d.[Day] ASC;
    `;

    const result = await r.query(query);
    res.json({
      days,
      unit,
      points: result.recordset.map(x => ({
        day: x.Day,
        visits: x.Visits,
        admissions: x.Admissions
      }))
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Falha ao consultar timeseries" });
  }
});

// KPIs (ocupação estimada, leitos livres, média atendimentos/dia, espera média)
app.get("/api/kpis", async (req, res) => {
  try {
    const days = normalizeDays(req.query.days);
    const unit = normalizeUnit(req.query.unit);

    const p = await getPool();
    const r = p.request()
      .input("days", sql.Int, days)
      .input("unit", sql.NVarChar(80), unit);

    const query = `
      ;WITH base AS (
        SELECT
          COUNT(*) AS TotalVisits,
          AVG(CAST(TriageWaitMinutes AS float)) AS AvgTriageWait,
          AVG(CAST(LabWaitMinutes AS float)) AS AvgLabWait
        FROM dbo.Visits v
        JOIN dbo.Units u ON u.UnitId = v.UnitId
        WHERE v.CreatedAt >= DATEADD(day, -@days, GETUTCDATE())
          AND (@unit = 'Geral' OR u.Name = @unit)
      ),
      admissions AS (
        SELECT
          COUNT(*) AS TotalAdmissions,
          AVG(CASE WHEN ReadmittedWithin30Days = 1 THEN 1.0 ELSE 0.0 END) * 100.0 AS ReadmissionPct
        FROM dbo.Admissions a
        JOIN dbo.Units u ON u.UnitId = a.UnitId
        WHERE a.AdmittedAt >= DATEADD(day, -@days, GETUTCDATE())
          AND (@unit = 'Geral' OR u.Name = @unit)
      )
      SELECT
        b.TotalVisits,
        b.AvgTriageWait,
        b.AvgLabWait,
        a.TotalAdmissions,
        a.ReadmissionPct
      FROM base b CROSS JOIN admissions a;
    `;

    const result = await r.query(query);
    const row = result.recordset[0] || {};

    // Leitos totais (mock fixo por unidade, didático)
    const bedsTotalMap = {
      "Geral": 240,
      "Pronto Socorro": 70,
      "UTI": 32,
      "Enfermaria": 138
    };
    const bedsTotal = bedsTotalMap[unit] ?? 240;

    // Ocupação estimada (didática): admissions/bedsTotal com clamp
    const totalAdmissions = Number(row.TotalAdmissions || 0);
    const occupancy = Math.max(25, Math.min(98, (totalAdmissions / Math.max(1, bedsTotal)) * 100));
    const bedsFree = Math.max(0, Math.round(bedsTotal * (1 - occupancy / 100)));

    const totalVisits = Number(row.TotalVisits || 0);
    const patientsPerDay = totalVisits / Math.max(1, days);

    // SLAs simples a partir das esperas (didático)
    const triageWait = Number(row.AvgTriageWait || 0);
    const labWait = Number(row.AvgLabWait || 0);

    const slaTriage = Math.max(45, Math.min(99, 100 - triageWait * 1.1));
    const slaLabs = Math.max(40, Math.min(99, 100 - labWait * 0.6));

    res.json({
      days,
      unit,
      bedsTotal,
      occupancy,
      bedsFree,
      patientsPerDay,
      avgTriageWait: triageWait,
      avgLabWait: labWait,
      slaTriage,
      slaLabs,
      readmissionPct: Number(row.ReadmissionPct || 0)
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Falha ao consultar KPIs" });
  }
});

// Tabela de atendimentos recentes
app.get("/api/recent", async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(50, Number(req.query.limit || 12)));
    const unit = normalizeUnit(req.query.unit);

    const p = await getPool();
    const r = p.request()
      .input("limit", sql.Int, limit)
      .input("unit", sql.NVarChar(80), unit);

    const query = `
      SELECT TOP (@limit)
        v.VisitId,
        v.CreatedAt,
        u.Name AS Unit,
        v.VisitType,
        v.Priority,
        v.Status
      FROM dbo.Visits v
      JOIN dbo.Units u ON u.UnitId = v.UnitId
      WHERE (@unit = 'Geral' OR u.Name = @unit)
      ORDER BY v.CreatedAt DESC;
    `;

    const result = await r.query(query);
    res.json({
      unit,
      limit,
      rows: result.recordset.map(x => ({
        id: `H-${x.VisitId}`,
        ts: x.CreatedAt,
        unit: x.Unit,
        type: x.VisitType,
        priority: x.Priority,
        status: x.Status
      }))
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Falha ao consultar atendimentos recentes" });
  }
});

app.get("/api/health", async (_req, res) => {
  try {
    const p = await getPool();
    await p.request().query("SELECT 1 AS ok");
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});