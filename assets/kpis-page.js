(function () {
  const { ROLES, escapeHtml, formatUSD, loadState, renderHeader, renderFooter } = window.BRAIN_DATA;
  renderHeader("kpis");
  renderFooter();

  const KPI_STORAGE_KEY = "brain_kpis_scorecard_v1";

  const DEFAULT_KPI_OBJECTIVES = [
    {
      id: "kpi-cobertura",
      name: "Tiempo promedio de cobertura de vacantes",
      area: "Reclutamiento (ATS)",
      page: "ats.html",
      owner: "Esp. Reclutamiento",
      type: "Leading",
      direction: "lower_better",
      target: 21,
      actual: 18.4,
      unit: "días",
      trend: "-3.0d vs mes ant.",
      formula: "Promedio(Fecha Ingreso - Fecha Aprobación)"
    },
    {
      id: "kpi-onboarding",
      name: "Cumplimiento de Onboarding en primeros 5 días",
      area: "Reclutamiento (ATS)",
      page: "ats.html",
      owner: "Esp. Reclutamiento",
      type: "Leading",
      direction: "higher_better",
      target: 95,
      actual: 92,
      unit: "%",
      trend: "+4% vs Q3",
      formula: "Ingresos con inducción + equipos / Total ingresos"
    },
    {
      id: "kpi-contratos",
      name: "Gestión oportuna de contratos por vencer (≤30d)",
      area: "Personal y Contratos",
      page: "personal.html",
      owner: "Analista Personal",
      type: "Leading",
      direction: "higher_better",
      target: 100,
      actual: 60,
      unit: "%",
      trend: "2 críticos (≤5d)",
      formula: "Contratos renovados o cerrados a tiempo / Por vencer"
    },
    {
      id: "kpi-expedientes",
      name: "Vigencia documental en expedientes digitales",
      area: "Personal y Contratos",
      page: "personal.html",
      owner: "Analista Personal",
      type: "Leading",
      direction: "higher_better",
      target: 98,
      actual: 88,
      unit: "%",
      trend: "3 cert. salud por renovar",
      formula: "Expedientes completos y vigentes / Plantilla activa"
    },
    {
      id: "kpi-nomina",
      name: "Ejecución de costo de nómina vs. presupuesto",
      area: "Nómina y Parafiscales",
      page: "nomina.html",
      owner: "Esp. Nómina",
      type: "Lagging",
      direction: "lower_better",
      target: 49150,
      actual: 48250,
      unit: "USD",
      trend: "-1.8% bajo presup.",
      formula: "Costo Nómina Real / Presupuesto Aprobado"
    },
    {
      id: "kpi-parafiscales",
      name: "Declaración a tiempo de parafiscales (IVSS/FAOV/INCES/MINTRA)",
      area: "Nómina y Parafiscales",
      page: "nomina.html",
      owner: "Esp. Nómina",
      type: "Leading",
      direction: "higher_better",
      target: 100,
      actual: 75,
      unit: "%",
      trend: "FAOV y MINTRA pendientes",
      formula: "Entes declarados en fecha / 4 entes obligatorios"
    },
    {
      id: "kpi-formacion",
      name: "Cumplimiento del Plan Anual de Formación (L&D)",
      area: "Formación (L&D)",
      page: "formacion.html",
      owner: "Coord. Formación",
      type: "Leading",
      direction: "higher_better",
      target: 90,
      actual: 78.4,
      unit: "%",
      trend: "+6.2% vs mes ant.",
      formula: "Horas ejecutadas (142h) / Horas planificadas (181h)"
    },
    {
      id: "kpi-desempeno",
      name: "Cobertura de Evaluaciones de Desempeño (90°/180°/360°)",
      area: "Desempeño y Clima",
      page: "desempeno.html",
      owner: "Esp. Desempeño",
      type: "Leading",
      direction: "higher_better",
      target: 95,
      actual: 85,
      unit: "%",
      trend: "22 PDI activos",
      formula: "Colaboradores evaluados / Plantilla elegible"
    },
    {
      id: "kpi-ausentismo",
      name: "Índice de ausentismo laboral mensual",
      area: "Seguridad Laboral (SSL)",
      page: "ssl.html",
      owner: "Oficial SSL",
      type: "Lagging",
      direction: "lower_better",
      target: 2.5,
      actual: 3.4,
      unit: "%",
      trend: "+0.6% (3 reposos)",
      formula: "Horas ausentes / Horas laborables totales"
    },
    {
      id: "kpi-rotacion",
      name: "Índice de rotación mensual voluntaria",
      area: "Relaciones y Egresos",
      page: "relaciones.html",
      owner: "Analista Rel. Lab.",
      type: "Lagging",
      direction: "lower_better",
      target: 3.0,
      actual: 2.1,
      unit: "%",
      trend: "-0.4% vs mes ant.",
      formula: "Egresos del mes / Promedio de plantilla"
    },
    {
      id: "kpi-bienestar",
      name: "Control presupuestario de Bienestar Laboral (vs. año ant.)",
      area: "Bienestar Laboral",
      page: "bienestar.html",
      owner: "Coord. Bienestar",
      type: "Lagging",
      direction: "lower_better",
      target: 14500,
      actual: 14650,
      unit: "USD",
      trend: "Sincronizado con cotizaciones",
      formula: "Gasto cotizado actual / Presupuesto meta anual",
      syncBienestar: true
    }
  ];

  const TIME_SERIES = {
    cumplimiento: {
      title: "Evolución del Cumplimiento Global de Objetivos (%)",
      subtitle: "Porcentaje consolidado de objetivos cumplidos por mes vs. meta organizacional (90%)",
      unit: "%",
      target: 90,
      targetLabel: "Meta 90%",
      min: 50,
      max: 100,
      months: ["Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
      values: [72, 76, 79, 82, 85, 88],
      color: "var(--chart-1)"
    },
    cobertura: {
      title: "Tiempo Promedio de Cobertura de Vacantes (días)",
      subtitle: "Reducción progresiva desde la activación del Portal de Empleo Propio (Meta: ≤ 21 días)",
      unit: "d",
      target: 21,
      targetLabel: "SLA ≤ 21d",
      min: 10,
      max: 32,
      months: ["Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
      values: [28.5, 26.0, 24.2, 22.1, 21.4, 18.4],
      color: "var(--chart-2)"
    },
    rotacion: {
      title: "Rotación Mensual (%) vs. Ausentismo (%)",
      subtitle: "Seguimiento mensual de retención y asistencia (Meta máxima saludable: 3.0%)",
      unit: "%",
      target: 3.0,
      targetLabel: "Tope 3.0%",
      min: 0,
      max: 5.5,
      months: ["Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
      values: [3.4, 3.1, 2.8, 2.5, 2.5, 2.1],
      secondaryValues: [4.1, 3.8, 3.2, 2.9, 2.8, 3.4],
      primaryLabel: "Rotación %",
      secondaryLabel: "Ausentismo %",
      color: "var(--chart-3)",
      secondaryColor: "var(--warning)"
    },
    nomina: {
      title: "Costo de Nómina Real vs. Presupuesto (Miles USD)",
      subtitle: "Desempeño financiero mensual de nómina Weppa & Ofimak",
      unit: "k",
      target: 49.15,
      targetLabel: "Presup. $49.15k",
      min: 42,
      max: 52,
      months: ["Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
      values: [46.8, 47.4, 48.1, 48.9, 48.6, 48.25],
      color: "var(--chart-4)"
    }
  };

  const SLA_METRICS = [
    { label: "Cobertura de Vacantes (ATS)", actual: 18.4, target: 21, unit: "días", page: "ats.html" },
    { label: "Inducción y Equipos (Onboarding)", actual: 3.2, target: 5, unit: "días", page: "ats.html" },
    { label: "Cierre de Liquidación y Paz y Salvo", actual: 6.5, target: 5, unit: "días", page: "relaciones.html" },
    { label: "Renovación de Contratos (Pre-alerta)", actual: 9.0, target: 15, unit: "días antes", higherBetter: true, page: "personal.html" },
    { label: "Atención de Incidentes SSL", actual: 1.4, target: 2, unit: "días", page: "ssl.html" }
  ];

  function loadKpis() {
    try {
      const saved = localStorage.getItem(KPI_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_KPI_OBJECTIVES.map(k => ({ ...k }));
  }

  function saveKpis(list) {
    try {
      localStorage.setItem(KPI_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  let kpis = loadKpis();
  let activeSeriesKey = "cumplimiento";
  let activeTrafficFilter = "ALL";
  let activeAreaFilter = "ALL";

  function syncDynamicKpis() {
    const crmState = loadState();
    const quotes = crmState.bienestarQuotes || [];
    const currBienestar = quotes.reduce((s, q) => s + (Number(q.currentQuote) || 0), 0);
    const prevBienestar = quotes.reduce((s, q) => s + (Number(q.prevYear) || 0), 0);

    kpis.forEach(k => {
      if (k.syncBienestar && currBienestar > 0) {
        k.actual = currBienestar;
        if (prevBienestar > 0) {
          const pct = (((currBienestar - prevBienestar) / prevBienestar) * 100).toFixed(1);
          k.trend = `${currBienestar >= prevBienestar ? "+" : ""}${pct}% vs ${formatUSD(prevBienestar)} ant.`;
        }
      }
    });
  }

  function evaluateKpi(k) {
    const target = Number(k.target) || 0;
    const actual = Number(k.actual) || 0;
    let compliance = 0;

    if (k.direction === "lower_better") {
      if (actual <= 0) compliance = 100;
      else if (actual <= target) compliance = 100;
      else compliance = Math.max(0, Math.round((target / actual) * 100));
    } else {
      if (target <= 0) compliance = 100;
      else compliance = Math.min(120, Math.round((actual / target) * 100));
    }

    let status = "red";
    let label = "Crítico";
    if (compliance >= 90) {
      status = "green";
      label = "Cumplido";
    } else if (compliance >= 75) {
      status = "yellow";
      label = "En alerta";
    }
    return { compliance: Math.min(100, compliance), rawCompliance: compliance, status, label };
  }

  function formatMetricValue(val, unit) {
    if (unit === "USD") return formatUSD(val);
    if (unit === "%") return `${val}%`;
    return `${val} ${unit}`;
  }

  function trafficPillHtml(status, label) {
    if (status === "green") {
      return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--success)]/15 text-[var(--success)]"><span class="w-2 h-2 rounded-full bg-[var(--success)]"></span>${label}</span>`;
    }
    if (status === "yellow") {
      return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--warning)]/15 text-[var(--warning)]"><span class="w-2 h-2 rounded-full bg-[var(--warning)]"></span>${label}</span>`;
    }
    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--error)]/15 text-[var(--error)]"><span class="w-2 h-2 rounded-full bg-[var(--error)]"></span>${label}</span>`;
  }

  function barColor(status) {
    if (status === "green") return "var(--success)";
    if (status === "yellow") return "var(--warning)";
    return "var(--error)";
  }

  function renderTopSummary() {
    syncDynamicKpis();
    const evaluated = kpis.map(k => ({ k, ev: evaluateKpi(k) }));
    const green = evaluated.filter(x => x.ev.status === "green").length;
    const yellow = evaluated.filter(x => x.ev.status === "yellow").length;
    const red = evaluated.filter(x => x.ev.status === "red").length;
    const avgScore = evaluated.length
      ? Math.round(evaluated.reduce((s, x) => s + x.ev.compliance, 0) / evaluated.length)
      : 0;

    document.getElementById("summary-score").textContent = `${avgScore}%`;
    document.getElementById("summary-score-bar").style.width = `${avgScore}%`;
    document.getElementById("summary-green").textContent = green;
    document.getElementById("summary-yellow").textContent = yellow;
    document.getElementById("summary-red").textContent = red;
    document.getElementById("summary-total").textContent = `${evaluated.length} objetivos`;

    const crmState = loadState();
    const applicants = (crmState.applicants || []).length;
    const totalLogs = Object.values(crmState.logs || {}).reduce((s, a) => s + (a ? a.length : 0), 0);
    document.getElementById("kpi-live-applicants").textContent = `${applicants} candidatos`;
    document.getElementById("kpi-total-logs").textContent = `${totalLogs} labores documentadas`;
  }

  function renderScorecardTable() {
    syncDynamicKpis();
    const tbody = document.getElementById("scorecard-tbody");
    const filtered = kpis.filter(k => {
      const ev = evaluateKpi(k);
      const matchTraffic = activeTrafficFilter === "ALL" || ev.status === activeTrafficFilter;
      const matchArea = activeAreaFilter === "ALL" || k.area === activeAreaFilter;
      return matchTraffic && matchArea;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-xs text-[var(--muted-foreground)]">No hay objetivos con el filtro seleccionado.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(k => {
      const ev = evaluateKpi(k);
      const targetPrefix = k.direction === "lower_better" ? "≤ " : "≥ ";
      return `
        <tr class="hover:bg-[var(--background)]/70 transition-colors">
          <td class="py-3 pr-3">
            <a href="${escapeHtml(k.page || "index.html")}" class="font-semibold text-[var(--foreground)] hover:text-[var(--primary)] transition-colors block">${escapeHtml(k.name)}</a>
            <p class="text-xs text-[var(--muted-foreground)] mt-0.5">${escapeHtml(k.area)} · <span class="font-mono">${escapeHtml(k.type)}</span></p>
            <p class="text-xs text-[var(--muted-foreground)]/80">${escapeHtml(k.formula)}</p>
          </td>
          <td class="py-3 pr-3 text-xs text-[var(--muted-foreground)] whitespace-nowrap">${escapeHtml(k.owner)}</td>
          <td class="py-3 pr-3 text-xs font-semibold tabular-nums whitespace-nowrap">${targetPrefix}${formatMetricValue(k.target, k.unit)}</td>
          <td class="py-3 pr-3 whitespace-nowrap">
            <div class="flex items-center gap-1.5">
              <input type="number" step="any" data-edit-actual="${escapeHtml(k.id)}" value="${k.actual}" aria-label="Resultado actual de ${escapeHtml(k.name)}"
                class="w-24 px-2 py-1 rounded border border-[var(--border)] bg-[var(--background)] text-xs font-bold tabular-nums text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />
              <span class="text-xs text-[var(--muted-foreground)]">${escapeHtml(k.unit)}</span>
            </div>
            <p class="text-xs text-[var(--muted-foreground)] mt-0.5">${escapeHtml(k.trend)}</p>
          </td>
          <td class="py-3 pr-3 whitespace-nowrap">
            <div class="flex items-center gap-2">
              <div class="w-16 h-2 rounded-full bg-[var(--border)] overflow-hidden">
                <div class="h-full rounded-full transition-all duration-300" style="width:${ev.compliance}%; background:${barColor(ev.status)}"></div>
              </div>
              <span class="text-xs font-bold tabular-nums">${ev.compliance}%</span>
            </div>
          </td>
          <td class="py-3 pr-2 whitespace-nowrap">${trafficPillHtml(ev.status, ev.label)}</td>
          <td class="py-3 text-right">
            <button type="button" data-del-kpi="${escapeHtml(k.id)}" title="Eliminar objetivo" class="text-xs text-[var(--muted-foreground)] hover:text-[var(--error)] px-1 cursor-pointer">&times;</button>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-edit-actual]").forEach(input => {
      input.addEventListener("change", () => {
        const item = kpis.find(x => x.id === input.dataset.editActual);
        if (item) {
          item.actual = Number(input.value) || 0;
          item.syncBienestar = false;
          saveKpis(kpis);
          renderTopSummary();
          renderScorecardTable();
        }
      });
    });

    tbody.querySelectorAll("[data-del-kpi]").forEach(btn => {
      btn.addEventListener("click", () => {
        kpis = kpis.filter(x => x.id !== btn.dataset.delKpi);
        saveKpis(kpis);
        renderTopSummary();
        renderScorecardTable();
      });
    });
  }

  function renderTimeSeriesChart() {
    const cfg = TIME_SERIES[activeSeriesKey] || TIME_SERIES.cumplimiento;
    document.getElementById("chart-title").textContent = cfg.title;
    document.getElementById("chart-subtitle").textContent = cfg.subtitle;

    const w = 620;
    const h = 230;
    const padL = 46;
    const padR = 24;
    const padT = 24;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const xFor = (i) => padL + (i / (cfg.months.length - 1)) * plotW;
    const yFor = (val) => padT + plotH - ((val - cfg.min) / (cfg.max - cfg.min)) * plotH;

    const gridSteps = 4;
    let gridLines = "";
    for (let i = 0; i <= gridSteps; i++) {
      const val = cfg.min + ((cfg.max - cfg.min) / gridSteps) * i;
      const y = yFor(val);
      const label = cfg.unit === "k" ? `$${val.toFixed(0)}k` : `${val.toFixed(cfg.max <= 10 ? 1 : 0)}${cfg.unit}`;
      gridLines += `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--border)" stroke-width="1" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--muted-foreground)">${label}</text>
      `;
    }

    const targetY = yFor(cfg.target);
    const pts = cfg.values.map((v, i) => `${xFor(i)},${yFor(v)}`).join(" ");
    const areaPts = `${padL},${padT + plotH} ${pts} ${xFor(cfg.values.length - 1)},${padT + plotH}`;

    let secondarySvg = "";
    if (cfg.secondaryValues) {
      const pts2 = cfg.secondaryValues.map((v, i) => `${xFor(i)},${yFor(v)}`).join(" ");
      secondarySvg = `
        <polyline fill="none" stroke="${cfg.secondaryColor}" stroke-width="2.5" stroke-dasharray="5 3" points="${pts2}" />
        ${cfg.secondaryValues.map((v, i) => `
          <circle cx="${xFor(i)}" cy="${yFor(v)}" r="4" fill="var(--card)" stroke="${cfg.secondaryColor}" stroke-width="2" />
          <text x="${xFor(i)}" y="${yFor(v) - 9}" text-anchor="middle" font-size="10" font-weight="600" fill="${cfg.secondaryColor}">${v}${cfg.unit}</text>
        `).join("")}
      `;
    }

    const primaryCircles = cfg.values.map((v, i) => {
      const label = cfg.unit === "k" ? `$${v}k` : `${v}${cfg.unit}`;
      const yPos = yFor(v);
      return `
        <circle cx="${xFor(i)}" cy="${yPos}" r="4.5" fill="${cfg.color}" stroke="var(--card)" stroke-width="2" />
        <text x="${xFor(i)}" y="${cfg.secondaryValues ? yPos + 16 : yPos - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--foreground)">${label}</text>
        <text x="${xFor(i)}" y="${h - 10}" text-anchor="middle" font-size="11" fill="var(--muted-foreground)">${cfg.months[i]}</text>
      `;
    }).join("");

    document.getElementById("time-series-chart").innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" class="w-full h-auto" role="img" aria-label="${escapeHtml(cfg.title)}">
        ${gridLines}
        <!-- Target Reference Line -->
        <line x1="${padL}" y1="${targetY}" x2="${w - padR}" y2="${targetY}" stroke="var(--success)" stroke-width="1.5" stroke-dasharray="6 4" />
        <text x="${w - padR}" y="${targetY - 6}" text-anchor="end" font-size="11" font-weight="600" fill="var(--success)">${cfg.targetLabel}</text>

        <!-- Area Fill -->
        ${cfg.secondaryValues ? "" : `<polygon points="${areaPts}" fill="${cfg.color}" fill-opacity="0.12" />`}

        <!-- Primary Line -->
        <polyline fill="none" stroke="${cfg.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
        ${secondarySvg}
        ${primaryCircles}
      </svg>
    `;

    const legendEl = document.getElementById("chart-legend");
    if (cfg.secondaryValues) {
      legendEl.innerHTML = `
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-1 rounded bg-[var(--chart-3)]"></span>${cfg.primaryLabel}</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-1 rounded bg-[var(--warning)]"></span>${cfg.secondaryLabel}</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 bg-[var(--success)]"></span>${cfg.targetLabel}</span>
      `;
    } else {
      legendEl.innerHTML = `
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-1 rounded" style="background:${cfg.color}"></span>Desempeño Real (Jul–Dic 2026)</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 bg-[var(--success)]"></span>${cfg.targetLabel}</span>
      `;
    }
  }

  function renderSlaStats() {
    const container = document.getElementById("sla-stats-list");
    container.innerHTML = SLA_METRICS.map(m => {
      const isOk = m.higherBetter ? m.actual >= m.target : m.actual <= m.target;
      const ratio = m.higherBetter
        ? Math.min(100, Math.round((m.actual / m.target) * 100))
        : Math.min(100, Math.round((m.target / m.actual) * 100));
      const status = isOk ? "green" : ratio >= 75 ? "yellow" : "red";
      const statusLabel = isOk ? "En tiempo" : ratio >= 75 ? "Ajustado" : "Retraso";

      return `
        <a href="${m.page}" class="block p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] transition-colors space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold">${escapeHtml(m.label)}</span>
            ${trafficPillHtml(status, statusLabel)}
          </div>
          <div class="flex items-baseline justify-between text-xs">
            <span class="font-bold tabular-nums text-sm">${m.actual} ${m.unit}</span>
            <span class="text-[var(--muted-foreground)]">Objetivo SLA: ${m.higherBetter ? "≥" : "≤"} ${m.target} ${m.unit}</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
            <div class="h-full rounded-full" style="width:${ratio}%; background:${barColor(status)}"></div>
          </div>
        </a>
      `;
    }).join("");
  }

  function renderRolesCompliance() {
    const crmState = loadState();
    const grid = document.getElementById("roles-compliance-grid");

    grid.innerHTML = ROLES.map(role => {
      const respMap = (crmState.responsibilities && crmState.responsibilities[role.id]) || {};
      const totalResp = role.responsibilities.length;
      const doneResp = role.responsibilities.filter(r => respMap[r.id]).length;
      const pct = totalResp ? Math.round((doneResp / totalResp) * 100) : 0;
      const logCount = (crmState.logs && crmState.logs[role.id] ? crmState.logs[role.id].length : 0);
      const status = pct >= 85 ? "green" : pct >= 55 ? "yellow" : "red";
      const label = pct >= 85 ? "Óptimo" : pct >= 55 ? "En curso" : "Atención";

      return `
        <a href="${role.page}" class="p-4 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] transition-colors space-y-2.5 block">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-[var(--primary)]">${escapeHtml(role.badge)}</span>
            ${trafficPillHtml(status, `${pct}% · ${label}`)}
          </div>
          <h3 class="text-sm font-bold">${escapeHtml(role.tabName)}</h3>
          <div class="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
            <div class="h-full rounded-full" style="width: ${pct}%; background: ${barColor(status)}"></div>
          </div>
          <div class="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>${doneResp}/${totalResp} responsabilidades</span>
            <span>${logCount} labores</span>
          </div>
        </a>
      `;
    }).join("");
  }

  function populateAreaFilter() {
    const select = document.getElementById("filter-area");
    const areas = [...new Set(kpis.map(k => k.area))];
    select.innerHTML = `<option value="ALL">Todas las áreas</option>` +
      areas.map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join("");
  }

  // Event bindings
  document.querySelectorAll("[data-series]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeSeriesKey = btn.dataset.series;
      document.querySelectorAll("[data-series]").forEach(b => {
        const active = b.dataset.series === activeSeriesKey;
        b.className = `px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
          active
            ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]"
            : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"
        }`;
      });
      renderTimeSeriesChart();
    });
  });

  document.querySelectorAll("[data-traffic-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeTrafficFilter = btn.dataset.trafficFilter;
      document.querySelectorAll("[data-traffic-filter]").forEach(b => {
        const active = b.dataset.trafficFilter === activeTrafficFilter;
        b.classList.toggle("ring-2", active);
        b.classList.toggle("ring-[var(--primary)]", active);
      });
      renderScorecardTable();
    });
  });

  document.getElementById("filter-area").addEventListener("change", (e) => {
    activeAreaFilter = e.target.value;
    renderScorecardTable();
  });

  document.getElementById("new-kpi-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("nk-name").value.trim();
    const area = document.getElementById("nk-area").value;
    const owner = document.getElementById("nk-owner").value.trim() || "Responsable de Área";
    const direction = document.getElementById("nk-dir").value;
    const target = Number(document.getElementById("nk-target").value) || 0;
    const actual = Number(document.getElementById("nk-actual").value) || 0;
    const unit = document.getElementById("nk-unit").value;
    if (!name) return;

    const matchedRole = ROLES.find(r => r.tabName.includes(area.split(" ")[0])) || ROLES[0];
    kpis.unshift({
      id: "kpi_" + Date.now(),
      name,
      area,
      page: matchedRole.page,
      owner,
      type: "Leading",
      direction,
      target,
      actual,
      unit,
      trend: "Recién establecido",
      formula: "Objetivo SMART personalizado"
    });
    saveKpis(kpis);
    e.target.reset();
    populateAreaFilter();
    renderTopSummary();
    renderScorecardTable();
  });

  document.getElementById("btn-reset-kpis").addEventListener("click", () => {
    localStorage.removeItem(KPI_STORAGE_KEY);
    kpis = loadKpis();
    populateAreaFilter();
    renderTopSummary();
    renderScorecardTable();
  });

  document.getElementById("btn-print-report").addEventListener("click", () => window.print());

  populateAreaFilter();
  renderTopSummary();
  renderScorecardTable();
  renderTimeSeriesChart();
  renderSlaStats();
  renderRolesCompliance();
})();
