// public/app.js
// Hospital Dashboard (Azure SQL) - Front-end (HTML/CSS/JS puro)
// Este arquivo consome a API do backend:
//  - GET /api/kpis?days=30&unit=Geral
//  - GET /api/timeseries?days=30&unit=Geral
//  - GET /api/recent?limit=12&unit=Geral

const els = {
  period: document.getElementById("periodSelect"),
  unit: document.getElementById("unitSelect"),
  refresh: document.getElementById("refreshBtn"),
  lastUpdated: document.getElementById("lastUpdated"),

  kpiOccupancy: document.getElementById("kpiOccupancy"),
  kpiOccupancyFoot: document.getElementById("kpiOccupancyFoot"),
  kpiBeds: document.getElementById("kpiBeds"),
  kpiBedsFoot: document.getElementById("kpiBedsFoot"),
  kpiPatientsDay: document.getElementById("kpiPatientsDay"),
  kpiPatientsDayFoot: document.getElementById("kpiPatientsDayFoot"),
  kpiWait: document.getElementById("kpiWait"),
  kpiWaitFoot: document.getElementById("kpiWaitFoot"),

  chart: document.getElementById("visitsChart"),
  chartSub: document.getElementById("chartSub"),
  statusPill: document.getElementById("statusPill"),

  alertsList: document.getElementById("alertsList"),
  slaTriage: document.getElementById("slaTriage"),
  slaLabs: document.getElementById("slaLabs"),
  readmission: document.getElementById("readmission"),

  recentTable: document.getElementById("recentTable")
};

let lastSeries = null; // usado para redesenhar o gráfico no resize sem buscar novamente

function nowLabel() {
  return new Date().toLocaleString("pt-BR");
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function fmtPct(v) {
  if (!Number.isFinite(v)) return "—";
  return `${v.toFixed(0)}%`;
}

function fmtMin(v) {
  if (!Number.isFinite(v)) return "—";
  return `${v.toFixed(0)} min`;
}

function statusFrom(occupancy, wait) {
  const occ = Number(occupancy || 0);
  const w = Number(wait || 0);
  if (occ >= 90 || w >= 70) return { label: "Crítico", tone: "bad" };
  if (occ >= 82 || w >= 45) return { label: "Atenção", tone: "warn" };
  return { label: "Normal", tone: "good" };
}

function applyStatusPill(status) {
  els.statusPill.textContent = `Status: ${status.label}`;
  els.statusPill.style.borderColor =
    status.tone === "good"
      ? "rgba(41,211,154,.4)"
      : status.tone === "warn"
      ? "rgba(255,204,102,.4)"
      : "rgba(255,107,107,.4)";
  els.statusPill.style.background =
    status.tone === "good"
      ? "rgba(41,211,154,.10)"
      : status.tone === "warn"
      ? "rgba(255,204,102,.10)"
      : "rgba(255,107,107,.10)";
}

function renderKpis(k) {
  const bedsTotal = Number(k.bedsTotal || 0);
  const bedsFree = Number(k.bedsFree || 0);
  const occupancy = Number(k.occupancy || 0);
  const patientsPerDay = Number(k.patientsPerDay || 0);
  const triageWait = Number(k.avgTriageWait || 0);

  els.kpiOccupancy.textContent = fmtPct(occupancy);
  els.kpiOccupancyFoot.textContent = bedsTotal
    ? `Ocupação estimada de ${bedsTotal} leitos`
    : "—";

  els.kpiBeds.textContent = bedsTotal ? `${bedsFree}` : "—";
  els.kpiBedsFoot.textContent = bedsTotal
    ? `Leitos livres (total: ${bedsTotal})`
    : "—";

  els.kpiPatientsDay.textContent = Number.isFinite(patientsPerDay)
    ? `${patientsPerDay.toFixed(0)}`
    : "—";
  els.kpiPatientsDayFoot.textContent = "Média diária de atendimentos";

  els.kpiWait.textContent = fmtMin(triageWait);
  els.kpiWaitFoot.textContent = "Tempo médio até triagem";
}

function renderAlertsFromKpis(k, unit) {
  const occupancy = Number(k.occupancy || 0);
  const triageWait = Number(k.avgTriageWait || 0);
  const readmission = Number(k.readmissionPct || 0);

  const alerts = [];

  if (occupancy >= 90) {
    alerts.push({
      t: "Ocupação acima de 90%",
      b: `Avaliar abertura de leitos extra (${unit}).`,
      tone: "bad"
    });
  } else if (occupancy >= 82) {
    alerts.push({
      t: "Ocupação elevada",
      b: `Rever giro de leitos e alta médica (${unit}).`,
      tone: "warn"
    });
  } else {
    alerts.push({
      t: "Ocupação dentro do esperado",
      b: `Operação estável na unidade ${unit}.`,
      tone: "good"
    });
  }

  if (triageWait >= 60) {
    alerts.push({
      t: "Fila no atendimento",
      b: "Reforçar triagem / equipe no pico de demanda.",
      tone: "bad"
    });
  } else if (triageWait >= 40) {
    alerts.push({
      t: "Espera moderada",
      b: "Monitorar gargalos (cadastro, triagem, exames).",
      tone: "warn"
    });
  } else {
    alerts.push({
      t: "Espera sob controle",
      b: "SLA de triagem saudável no momento.",
      tone: "good"
    });
  }

  if (readmission >= 12) {
    alerts.push({
      t: "Reinternação elevada",
      b: "Checar protocolos de alta e acompanhamento pós-alta.",
      tone: "warn"
    });
  } else {
    alerts.push({
      t: "Reinternação ok",
      b: "Acompanhar tendência semanal.",
      tone: "good"
    });
  }

  els.alertsList.innerHTML = "";
  for (const a of alerts) {
    const li = document.createElement("li");
    li.className = "alert";
    li.innerHTML = `
      <div class="h">
        <div class="t">${a.t}</div>
        <span class="badge ${a.tone}">
          ${a.tone === "good" ? "OK" : a.tone === "warn" ? "ALERTA" : "CRÍTICO"}
        </span>
      </div>
      <div class="b">${a.b}</div>
    `;
    els.alertsList.appendChild(li);
  }

  els.slaTriage.textContent = Number.isFinite(Number(k.slaTriage))
    ? `${Number(k.slaTriage).toFixed(0)}%`
    : "—";
  els.slaLabs.textContent = Number.isFinite(Number(k.slaLabs))
    ? `${Number(k.slaLabs).toFixed(0)}%`
    : "—";
  els.readmission.textContent = Number.isFinite(readmission)
    ? `${readmission.toFixed(1)}%`
    : "—";
}

function renderRecentTable(rec) {
  const rows = Array.isArray(rec.rows) ? rec.rows : [];
  els.recentTable.innerHTML = rows
    .map((r) => {
      const dt = r.ts ? new Date(r.ts) : null;
      const ts = dt && !Number.isNaN(dt.getTime()) ? dt.toLocaleString("pt-BR") : "—";
      return `
        <tr>
          <td>${r.id ?? "—"}</td>
          <td>${ts}</td>
          <td>${r.unit ?? "—"}</td>
          <td>${r.type ?? "—"}</td>
          <td>${r.priority ?? "—"}</td>
          <td>${r.status ?? "—"}</td>
        </tr>
      `;
    })
    .join("");
}

function setErrorState(message) {
  els.kpiOccupancy.textContent = "—";
  els.kpiBeds.textContent = "—";
  els.kpiPatientsDay.textContent = "—";
  els.kpiWait.textContent = "—";
  els.kpiOccupancyFoot.textContent = message;
  els.kpiBedsFoot.textContent = "—";
  els.kpiPatientsDayFoot.textContent = "—";
  els.kpiWaitFoot.textContent = "—";

  els.alertsList.innerHTML = `
    <li class="alert">
      <div class="h">
        <div class="t">Falha ao carregar dados</div>
        <span class="badge bad">CRÍTICO</span>
      </div>
      <div class="b">${message}</div>
    </li>
  `;

  els.slaTriage.textContent = "—";
  els.slaLabs.textContent = "—";
  els.readmission.textContent = "—";

  els.recentTable.innerHTML = `
    <tr>
      <td colspan="6">Não foi possível carregar os registros. Verifique API/DB.</td>
    </tr>
  `;

  els.chartSub.textContent = "—";
  els.statusPill.textContent = "Status: Indisponível";
  els.lastUpdated.textContent = `Última tentativa: ${nowLabel()}`;
}

async function fetchJson(url) {
  const r = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!r.ok) {
    const text = await r.text().catch(() => "");
    throw new Error(`HTTP ${r.status} ${r.statusText}${text ? ` - ${text}` : ""}`);
  }
  return r.json();
}

/**
 * Canvas responsivo: CSS controla o tamanho visual;
 * JS ajusta o tamanho real do canvas usando devicePixelRatio para ficar nítido.
 */
function resizeCanvasToDisplaySize(canvas) {
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  const displayWidth = Math.floor(canvas.clientWidth);
  const displayHeight = Math.floor(canvas.clientHeight);

  const width = Math.floor(displayWidth * ratio);
  const height = Math.floor(displayHeight * ratio);

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    // desenhar usando coordenadas em "pixels CSS"
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return true;
  }
  return false;
}

function drawChart(series) {
  const canvas = els.chart;
  const ctx = canvas.getContext("2d");

  resizeCanvasToDisplaySize(canvas);

  const W = canvas.clientWidth;
  const H = canvas.clientHeight;

  ctx.clearRect(0, 0, W, H);

  const padL = 46, padR = 18, padT = 18, padB = 36;
  const w = W - padL - padR;
  const h = H - padT - padB;

  const visits = Array.isArray(series?.visits) ? series.visits : [];
  const admits = Array.isArray(series?.admits) ? series.admits : [];
  const n = Math.max(visits.length, admits.length);

  if (n < 2) {
    ctx.fillStyle = "rgba(169,182,211,0.9)";
    ctx.font = "13px system-ui";
    ctx.fillText("Sem dados suficientes para o gráfico.", padL, padT + 20);
    return;
  }

  const maxV = Math.max(
    10,
    ...visits.map((x) => Number(x || 0)),
    ...admits.map((x) => Number(x || 0))
  );
  const minV = 0;

  // fundo
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  ctx.fillRect(padL, padT, w, h);

  // grid + labels
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (h * i / 4);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + w, y);
    ctx.stroke();

    const val = Math.round(maxV - (maxV * i / 4));
    ctx.fillStyle = "rgba(231,238,252,0.75)";
    ctx.font = "12px system-ui";
    ctx.fillText(String(val), 8, y + 4);
  }

  function xFor(i) {
    return padL + (w * (i / (n - 1)));
  }
  function yFor(v) {
    const t = (v - minV) / (maxV - minV);
    return padT + h - (h * t);
  }

  // Linha visitas (accent)
  ctx.strokeStyle = "rgba(122,162,255,0.95)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const v = Number(visits[i] ?? 0);
    const x = xFor(i), y = yFor(v);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Pontos
  ctx.fillStyle = "rgba(122,162,255,0.95)";
  const step = Math.ceil(n / 12);
  for (let i = 0; i < n; i += step) {
    const v = Number(visits[i] ?? 0);
    const x = xFor(i), y = yFor(v);
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Linha internações (good)
  ctx.strokeStyle = "rgba(41,211,154,0.95)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const v = Number(admits[i] ?? 0);
    const x = xFor(i), y = yFor(v);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // eixo x
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.moveTo(padL, padT + h);
  ctx.lineTo(padL + w, padT + h);
  ctx.stroke();

  ctx.fillStyle = "rgba(169,182,211,0.9)";
  ctx.font = "12px system-ui";
  ctx.fillText("dias →", padL + w - 46, padT + h + 22);
}

async function refresh() {
  const days = Number(els.period.value || 30);
  const unit = els.unit.value || "Geral";

  // UI: feedback rápido
  els.lastUpdated.textContent = `Carregando... (${nowLabel()})`;

  try {
    // Busca em paralelo
    const [kpis, ts, rec] = await Promise.all([
      fetchJson(`/api/kpis?days=${days}&unit=${encodeURIComponent(unit)}`),
      fetchJson(`/api/timeseries?days=${days}&unit=${encodeURIComponent(unit)}`),
      fetchJson(`/api/recent?limit=12&unit=${encodeURIComponent(unit)}`)
    ]);

    // KPIs
    renderKpis(kpis);

    // Status pill + alertas (baseados nos KPIs reais)
    const st = statusFrom(kpis.occupancy, kpis.avgTriageWait);
    applyStatusPill(st);
    renderAlertsFromKpis(kpis, unit);

    // Série temporal -> gráfico
    const points = Array.isArray(ts.points) ? ts.points : [];
    const series = {
      visits: points.map((p) => Number(p.visits || 0)),
      admits: points.map((p) => Number(p.admissions || 0))
    };
    lastSeries = series;
    drawChart(series);

    // Subtitle do gráfico
    els.chartSub.textContent = `Período: últimos ${days} dias • Unidade: ${unit}`;

    // Tabela
    renderRecentTable(rec);

    // Rodapé
    els.lastUpdated.textContent = `Última atualização: ${nowLabel()}`;
  } catch (err) {
    console.error(err);
    setErrorState(
      `Erro: ${err.message}. Verifique se o backend está rodando e se o Azure SQL está acessível.`
    );
  }
}

// Eventos
els.refresh.addEventListener("click", refresh);
els.period.addEventListener("change", refresh);
els.unit.addEventListener("change", refresh);

// Atualiza automaticamente a cada 30s (simula dashboard vivo)
setInterval(refresh, 30000);

// Redesenha o gráfico no resize (sem chamar API)
let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (lastSeries) drawChart(lastSeries);
  }, 120);
});

// Primeira renderização
refresh();