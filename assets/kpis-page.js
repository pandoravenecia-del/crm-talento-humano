(function () {
  const BD = window.BRAIN_DATA;
  const {
    ROLES, escapeHtml, formatUSD, loadState, saveState, resetState,
    getMonths, defaultMonth, monthLabel, monthShort, monthOffset, todayISO, fmtDate, daysBetween,
    getRoleObjectives, addCustomObjective, objectiveActual, monthLogs,
    handoffState, monthReport, getActionItems, downloadCsv, exportStateJson,
    renderHeader, renderFooter
  } = BD;
  const { TOOLS, getRows } = window.BRAIN_TOOLS;

  renderHeader("kpis");
  renderFooter();

  let state = loadState();
  const params = new URLSearchParams(window.location.search);
  const reqMonth = params.get("mes");
  let selectedMonth = reqMonth && /^\d{4}-\d{2}$/.test(reqMonth) ? reqMonth : defaultMonth(state);
  let activeSeriesKey = "global";
  let activeTrafficFilter = "ALL";
  let activeRoleFilter = "ALL";
  let activeTypeFilter = "ALL";
  let objSearch = "";
  let activeReportCat = "ALL";
  let activeReportId = params.get("reporte") || "rep-bitacora";

  const roleMap = Object.fromEntries(ROLES.map((r) => [r.id, r]));

  const TRAFFIC = {
    green: { cls: "bg-[var(--success)]/15 text-[var(--success)]", dot: "bg-[var(--success)]", color: "var(--success)" },
    yellow: { cls: "bg-[var(--warning)]/15 text-[var(--warning)]", dot: "bg-[var(--warning)]", color: "var(--warning)" },
    red: { cls: "bg-[var(--error)]/15 text-[var(--error)]", dot: "bg-[var(--error)]", color: "var(--error)" }
  };

  function trafficPill(ev) {
    if (!ev) return `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--accent)] text-[var(--muted-foreground)]">Sin dato</span>`;
    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${TRAFFIC[ev.status].cls}"><span class="w-2 h-2 rounded-full ${TRAFFIC[ev.status].dot}"></span>${ev.label}</span>`;
  }

  function deltaBadge(delta, suffix) {
    if (delta === null || delta === undefined) return `<span class="text-[var(--muted-foreground)]">Sin previo</span>`;
    if (delta === 0) return `<span class="text-[var(--muted-foreground)]">= 0${suffix || ""}</span>`;
    const cls = delta > 0 ? "text-[var(--success)]" : "text-[var(--warning)]";
    return `<span class="${cls} font-semibold tabular-nums">${delta > 0 ? "▲ +" : "▼ "}${delta}${suffix || ""}</span>`;
  }

  function safeToolRows(roleId, toolId) {
    const def = (TOOLS[roleId] || []).find((t) => t.id === toolId);
    return def ? getRows(state, roleId, def) : [];
  }

  /* ---------- Month Controls ---------- */
  function renderMonthSelect() {
    const months = getMonths(state);
    if (!months.includes(selectedMonth)) months.push(selectedMonth);
    months.sort();
    const sel = document.getElementById("kpi-month-select");
    sel.innerHTML = months.slice().reverse().map((m) => `<option value="${m}" ${m === selectedMonth ? "selected" : ""}>${monthLabel(m)}</option>`).join("");
    const prevBtn = document.getElementById("kpi-month-prev");
    const nextBtn = document.getElementById("kpi-month-next");
    prevBtn.disabled = months.indexOf(selectedMonth) <= 0;
    nextBtn.disabled = months.indexOf(selectedMonth) >= months.length - 1;
    [prevBtn, nextBtn].forEach((b) => b.classList.toggle("opacity-40", b.disabled));
  }

  /* ---------- Section 1: Owner Summary & Auto Diagnosis ---------- */
  function renderExecutiveSummary(rep) {
    document.getElementById("owner-report-title").textContent = `Informe Ejecutivo Mensual — ${monthLabel(selectedMonth)}`;
    const score = rep.globalIndex;
    document.getElementById("summary-score").textContent = score === null ? "—" : `${score}%`;
    document.getElementById("summary-score-bar").style.width = `${score || 0}%`;
    document.getElementById("summary-delta").innerHTML = rep.delta === null
      ? "Sin mes anterior"
      : `${deltaBadge(rep.delta, " pts")} vs ${monthShort(rep.prevMonth)}`;

    const totalObjs = rep.green + rep.yellow + rep.red;
    document.getElementById("summary-total").textContent = `${totalObjs} objetivos`;
    document.getElementById("summary-green").textContent = rep.green;
    document.getElementById("summary-yellow").textContent = rep.yellow;
    document.getElementById("summary-red").textContent = rep.red;
    document.getElementById("kpi-month-logs").textContent = `${rep.logs} labores`;
    document.getElementById("kpi-month-hours").textContent = `${rep.hours} h (${rep.completion === null ? "—" : rep.completion + "%"} comp.)`;
    document.getElementById("kpi-month-handoffs").textContent = rep.handoffs.onTimePct === null
      ? "Sin entregas del mes"
      : `${rep.handoffs.onTimePct}% entregas a tiempo`;

    // Automatic Executive Diagnosis
    const flatObjs = [];
    rep.roles.forEach((r) => r.objs.forEach((o) => flatObjs.push({ role: r.role, ...o })));
    const achievements = flatObjs
      .filter((x) => x.ev && x.ev.compliance === 100)
      .slice(0, 4)
      .map((x) => `<li><strong>${escapeHtml(x.role.tabName)}:</strong> ${escapeHtml(x.obj.name)} (${x.actual} ${escapeHtml(x.obj.unit)}).</li>`);
    if (rep.logs > rep.prevLogs && rep.prevLogs > 0) {
      achievements.unshift(`<li><strong>Trazabilidad:</strong> ${rep.logs} labores documentadas (+${rep.logs - rep.prevLogs} vs ${monthShort(rep.prevMonth)}).</li>`);
    }
    if (!achievements.length) achievements.push(`<li class="text-[var(--muted-foreground)]">Registra resultados de objetivos para destacar los logros de ${monthLabel(selectedMonth)}.</li>`);
    document.getElementById("diag-achievements").innerHTML = achievements.join("");

    const actionItems = getActionItems(state, selectedMonth);
    const critActions = actionItems.filter((i) => i.severity === "error");
    const risks = [];
    flatObjs.filter((x) => x.ev && x.ev.status === "red").forEach((x) => {
      risks.push(`<li><a href="${x.role.page}#resumen" class="hover:underline"><strong>${escapeHtml(x.role.tabName)}:</strong> ${escapeHtml(x.obj.name)} en <strong>${x.ev.compliance}%</strong> (${x.actual} ${escapeHtml(x.obj.unit)} vs meta ${x.obj.direction === "lower_better" ? "≤" : "≥"} ${x.obj.target}).</a></li>`);
    });
    critActions.filter((i) => i.category === "Legal").slice(0, 3).forEach((i) => {
      risks.push(`<li><a href="${escapeHtml(i.href)}" class="hover:underline"><strong>${escapeHtml(i.badge)}:</strong> ${escapeHtml(i.title)}.</a></li>`);
    });
    if (!risks.length) risks.push(`<li class="text-[var(--success)]">Sin alertas rojas ni vencimientos críticos registrados en este período.</li>`);
    document.getElementById("diag-risks").innerHTML = risks.slice(0, 5).join("");

    const recs = [];
    const lowLogRoles = rep.roles.filter((r) => r.stats.total < 6);
    if (lowLogRoles.length) {
      recs.push(`<li>Reforzar registro de evidencias en: <strong>${lowLogRoles.map((r) => escapeHtml(r.role.tabName)).join(", ")}</strong> (&lt;6 labores en ${monthShort(selectedMonth)}).</li>`);
    }
    if (rep.handoffs.pending > 0) {
      recs.push(`<li>Desbloquear <strong>${rep.handoffs.pending} tarea(s) entre cargos</strong> pendientes${rep.handoffs.overdue ? ` (${rep.handoffs.overdue} vencida(s))` : ""} antes del cierre.</li>`);
    }
    const worstRole = rep.roles.filter((r) => r.index !== null).sort((a, b) => a.index - b.index)[0];
    if (worstRole && worstRole.index < 90) {
      recs.push(`<li>Priorizar revisión con <strong>${escapeHtml(worstRole.role.owner)}</strong> (<a href="${worstRole.role.page}#resumen" class="underline text-[var(--primary)]">${escapeHtml(worstRole.role.tabName)}</a>, índice ${worstRole.index}%).</li>`);
    }
    recs.push(`<li>Exportar este resumen en PDF y los reportes clave en CSV para el Comité Ejecutivo de Weppa &amp; Ofimak.</li>`);
    document.getElementById("diag-recommendations").innerHTML = recs.join("");
  }

  /* ---------- Section 2: Consolidated 9-Role Audit Table ---------- */
  function renderAuditTable(rep) {
    document.getElementById("audit-subtitle").textContent = `Cierre operativo de ${monthLabel(selectedMonth)} comparado con ${monthLabel(rep.prevMonth)}.`;
    const tbody = document.getElementById("audit-table-tbody");
    tbody.innerHTML = rep.roles.map((r) => {
      const idxTone = r.index === null ? "bg-[var(--accent)] text-[var(--muted-foreground)]"
        : r.index >= 90 ? "bg-[var(--success)]/15 text-[var(--success)]"
        : r.index >= 75 ? "bg-[var(--warning)]/15 text-[var(--warning)]"
        : "bg-[var(--error)]/15 text-[var(--error)]";
      return `
        <tr class="hover:bg-[var(--background)]/70">
          <td class="py-2.5 pr-3 whitespace-nowrap">
            <a href="${r.role.page}" class="font-semibold hover:text-[var(--primary)]">${escapeHtml(r.role.tabName)}</a>
            <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(r.role.dept)}</p>
          </td>
          <td class="py-2.5 pr-3 text-[var(--muted-foreground)] whitespace-nowrap">${escapeHtml(r.role.owner)}</td>
          <td class="py-2.5 pr-3 whitespace-nowrap tabular-nums">
            <span class="text-[var(--success)] font-bold">${r.green}</span> /
            <span class="text-[var(--warning)] font-bold">${r.yellow}</span> /
            <span class="text-[var(--error)] font-bold">${r.red}</span>
          </td>
          <td class="py-2.5 pr-3 whitespace-nowrap"><span class="px-2 py-0.5 rounded-full font-bold tabular-nums ${idxTone}">${r.index === null ? "—" : r.index + "%"}</span></td>
          <td class="py-2.5 pr-3 whitespace-nowrap">${deltaBadge(r.delta, " pts")}</td>
          <td class="py-2.5 pr-3 whitespace-nowrap tabular-nums">${r.stats.total} <span class="text-[var(--muted-foreground)]">(${r.stats.completion === null ? "—" : r.stats.completion + "%"})</span></td>
          <td class="py-2.5 pr-3 whitespace-nowrap tabular-nums">${r.stats.hours} h</td>
          <td class="py-2.5 pr-3 whitespace-nowrap tabular-nums ${r.handoffs.pending ? "text-[var(--warning)] font-semibold" : "text-[var(--success)]"}">${r.handoffs.pending}</td>
          <td class="py-2.5 text-right whitespace-nowrap print-hide">
            <a href="${r.role.page}#bitacora" class="text-[var(--primary)] font-semibold hover:underline">Auditar bitácora &rarr;</a>
          </td>
        </tr>`;
    }).join("");
  }

  /* ---------- Section 3: 5 SVG Time-Series Charts + 6 SLA Stats ---------- */
  function buildSeriesConfig(key) {
    const months = getMonths(state).slice(-6);
    const labels = months.map((m) => monthShort(m));
    const reports = months.map((m) => monthReport(state, m));

    const map = {
      global: {
        title: "Evolución del Índice Global de Objetivos (%)",
        subtitle: "Calculado en vivo a partir de los 27+ objetivos de los 9 cargos (Meta: ≥ 90%)",
        unit: "%",
        target: 90,
        targetLabel: "Meta 90%",
        min: 50,
        max: 100,
        months, labels,
        values: reports.map((r) => r.globalIndex ?? 0),
        color: "var(--chart-1)"
      },
      labores: {
        title: "Labores Documentadas por Mes (Bitácoras)",
        subtitle: "Total de evidencias y actividades cargadas por todo el equipo en Brain",
        unit: "",
        target: 80,
        targetLabel: "Meta 80/mes",
        min: 0,
        max: Math.max(120, ...reports.map((r) => r.logs + 15)),
        months, labels,
        values: reports.map((r) => r.logs),
        color: "var(--chart-2)"
      },
      cobertura: {
        title: "Tiempo Promedio de Cobertura ATS (días)",
        subtitle: "Impacto del Portal de Empleo Propio y tablero Kanban (SLA: ≤ 21 días)",
        unit: "d",
        target: 21,
        targetLabel: "SLA ≤ 21d",
        min: 10,
        max: 32,
        months, labels,
        values: months.map((m) => objectiveActual(state, getRoleObjectives(state, "ats").find((o) => o.id === "ats-cobertura"), m) ?? 20),
        color: "var(--chart-3)"
      },
      rotacion: {
        title: "Rotación Mensual (%) vs. Ausentismo (%)",
        subtitle: "Retención y salud laboral (Tope saludable: ≤ 3.0%)",
        unit: "%",
        target: 3.0,
        targetLabel: "Tope 3.0%",
        min: 0,
        max: 5.5,
        months, labels,
        values: months.map((m) => objectiveActual(state, getRoleObjectives(state, "relaciones").find((o) => o.id === "rel-rotacion"), m) ?? 2.5),
        secondaryValues: [4.1, 3.8, 3.2, 2.9, 2.8, 3.4].slice(0, months.length),
        primaryLabel: "Rotación %",
        secondaryLabel: "Ausentismo %",
        color: "var(--chart-3)",
        secondaryColor: "var(--warning)"
      },
      nomina: {
        title: "Ejecución de Costo de Nómina (% vs. Presupuesto)",
        subtitle: "Porcentaje consumido del presupuesto mensual aprobado (Meta: ≤ 100%)",
        unit: "%",
        target: 100,
        targetLabel: "Presup. 100%",
        min: 90,
        max: 104,
        months, labels,
        values: months.map((m) => objectiveActual(state, getRoleObjectives(state, "nomina").find((o) => o.id === "nom-costo"), m) ?? 98),
        color: "var(--chart-4)"
      }
    };
    return map[key] || map.global;
  }

  function renderTimeSeriesChart() {
    const cfg = buildSeriesConfig(activeSeriesKey);
    document.getElementById("chart-title").textContent = cfg.title;
    document.getElementById("chart-subtitle").textContent = cfg.subtitle;

    const w = 620, h = 235, padL = 48, padR = 26, padT = 24, padB = 34;
    const plotW = w - padL - padR, plotH = h - padT - padB;
    const xFor = (i) => (cfg.values.length <= 1 ? padL + plotW / 2 : padL + (i / (cfg.values.length - 1)) * plotW);
    const yFor = (val) => padT + plotH - ((val - cfg.min) / (cfg.max - cfg.min || 1)) * plotH;

    let grid = "";
    for (let i = 0; i <= 4; i++) {
      const val = cfg.min + ((cfg.max - cfg.min) / 4) * i;
      const y = yFor(val);
      grid += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--border)" stroke-width="1" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--muted-foreground)">${val.toFixed(cfg.max <= 10 ? 1 : 0)}${cfg.unit}</text>`;
    }

    const tY = yFor(cfg.target);
    const pts = cfg.values.map((v, i) => `${xFor(i)},${yFor(v)}`).join(" ");
    const areaPts = `${xFor(0)},${padT + plotH} ${pts} ${xFor(cfg.values.length - 1)},${padT + plotH}`;

    let secondarySvg = "";
    if (cfg.secondaryValues) {
      const pts2 = cfg.secondaryValues.map((v, i) => `${xFor(i)},${yFor(v)}`).join(" ");
      secondarySvg = `<polyline fill="none" stroke="${cfg.secondaryColor}" stroke-width="2.5" stroke-dasharray="5 3" points="${pts2}" />` +
        cfg.secondaryValues.map((v, i) => `<circle cx="${xFor(i)}" cy="${yFor(v)}" r="4" fill="var(--card)" stroke="${cfg.secondaryColor}" stroke-width="2" />
          <text x="${xFor(i)}" y="${yFor(v) - 9}" text-anchor="middle" font-size="10" font-weight="600" fill="${cfg.secondaryColor}">${v}${cfg.unit}</text>`).join("");
    }

    const circles = cfg.values.map((v, i) => {
      const isSelected = cfg.months[i] === selectedMonth;
      const yPos = yFor(v);
      return `
        ${isSelected ? `<line x1="${xFor(i)}" y1="${padT}" x2="${xFor(i)}" y2="${padT + plotH}" stroke="var(--primary)" stroke-opacity="0.25" stroke-width="1.5" />` : ""}
        <circle cx="${xFor(i)}" cy="${yPos}" r="${isSelected ? 6.5 : 4.5}" fill="${cfg.color}" stroke="var(--card)" stroke-width="2" />
        <text x="${xFor(i)}" y="${cfg.secondaryValues ? yPos + 16 : yPos - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--foreground)">${v}${cfg.unit}</text>
        <text x="${xFor(i)}" y="${h - 10}" text-anchor="middle" font-size="11" font-weight="${isSelected ? "700" : "400"}" fill="${isSelected ? "var(--primary)" : "var(--muted-foreground)"}">${cfg.labels[i]}</text>`;
    }).join("");

    document.getElementById("time-series-chart").innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" class="w-full h-auto" role="img" aria-label="${escapeHtml(cfg.title)}">
        ${grid}
        <line x1="${padL}" y1="${tY}" x2="${w - padR}" y2="${tY}" stroke="var(--success)" stroke-width="1.5" stroke-dasharray="6 4" />
        <text x="${w - padR}" y="${tY - 6}" text-anchor="end" font-size="11" font-weight="600" fill="var(--success)">${cfg.targetLabel}</text>
        ${cfg.secondaryValues ? "" : `<polygon points="${areaPts}" fill="${cfg.color}" fill-opacity="0.12" />`}
        <polyline fill="none" stroke="${cfg.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
        ${secondarySvg}
        ${circles}
      </svg>`;

    const legend = document.getElementById("chart-legend");
    legend.innerHTML = cfg.secondaryValues
      ? `<span class="inline-flex items-center gap-1.5"><span class="w-3 h-1 rounded" style="background:${cfg.color}"></span>${cfg.primaryLabel}</span>
         <span class="inline-flex items-center gap-1.5"><span class="w-3 h-1 rounded" style="background:${cfg.secondaryColor}"></span>${cfg.secondaryLabel}</span>
         <span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 bg-[var(--success)]"></span>${cfg.targetLabel}</span>`
      : `<span class="inline-flex items-center gap-1.5"><span class="w-3 h-1 rounded" style="background:${cfg.color}"></span>Resultado real (mes seleccionado resaltado)</span>
         <span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 bg-[var(--success)]"></span>${cfg.targetLabel}</span>`;
  }

  function renderSlaStats() {
    const atsCov = objectiveActual(state, getRoleObjectives(state, "ats").find((o) => o.id === "ats-cobertura"), selectedMonth) ?? 18.4;
    const liqDays = objectiveActual(state, getRoleObjectives(state, "relaciones").find((o) => o.id === "rel-liquidacion"), selectedMonth) ?? 6.5;
    const aprRows = safeToolRows("direccion", "aprobaciones").filter((a) => a.decision === "Pendiente");
    const aprWait = aprRows.length ? Math.round((aprRows.reduce((s, a) => s + daysBetween(a.fecha, todayISO()), 0) / aprRows.length) * 10) / 10 : 1.5;

    const SLA = [
      { label: "Cobertura de Vacantes (ATS)", actual: atsCov, target: 21, unit: "días", page: "ats.html#herramientas" },
      { label: "Inducción y Equipos (Onboarding)", actual: 3.2, target: 5, unit: "días", page: "ats.html#equipo" },
      { label: "Cierre Liquidación y Paz y Salvo", actual: liqDays, target: 5, unit: "días", page: "relaciones.html#herramientas" },
      { label: "Pre-alerta Renovación Contratos", actual: 9.0, target: 15, unit: "días antes", higherBetter: true, page: "personal.html#herramientas" },
      { label: "Atención de Incidentes SSL", actual: 1.4, target: 2, unit: "días", page: "ssl.html#herramientas" },
      { label: "Aprobaciones Gerencia (≤72h)", actual: aprWait, target: 3, unit: "días", page: "direccion.html#herramientas" }
    ];

    document.getElementById("sla-stats-list").innerHTML = SLA.map((m) => {
      const ok = m.higherBetter ? m.actual >= m.target : m.actual <= m.target;
      const ratio = m.higherBetter
        ? Math.min(100, Math.round((m.actual / m.target) * 100))
        : Math.min(100, Math.round((m.target / (m.actual || 1)) * 100));
      const ev = { status: ok ? "green" : ratio >= 75 ? "yellow" : "red", label: ok ? "En tiempo" : ratio >= 75 ? "Ajustado" : "Retraso" };
      return `
        <a href="${m.page}" class="block p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] transition-colors space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold">${escapeHtml(m.label)}</span>
            ${trafficPill(ev)}
          </div>
          <div class="flex items-baseline justify-between text-xs">
            <span class="font-bold tabular-nums text-sm">${m.actual} ${m.unit}</span>
            <span class="text-[var(--muted-foreground)]">SLA: ${m.higherBetter ? "≥" : "≤"} ${m.target} ${m.unit}</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
            <div class="h-full rounded-full" style="width:${ratio}%; background:${TRAFFIC[ev.status].color}"></div>
          </div>
        </a>`;
    }).join("");
  }

  /* ---------- Section 4: SMART Ownership Matrix (27+ Objectives) ---------- */
  function populateRoleSelectors() {
    document.getElementById("filter-area").innerHTML = `<option value="ALL">Todos los cargos</option>` +
      ROLES.map((r) => `<option value="${r.id}">${escapeHtml(r.tabName)}</option>`).join("");
    document.getElementById("nk-role").innerHTML = ROLES.map((r) => `<option value="${r.id}">${escapeHtml(r.tabName)} (${escapeHtml(r.owner)})</option>`).join("");
  }

  function renderScorecard(rep) {
    const q = objSearch.trim().toLowerCase();
    const rows = [];
    rep.roles.forEach((r) => {
      if (activeRoleFilter !== "ALL" && r.role.id !== activeRoleFilter) return;
      r.objs.forEach((o) => {
        if (activeTrafficFilter !== "ALL" && (!o.ev || o.ev.status !== activeTrafficFilter)) return;
        if (activeTypeFilter !== "ALL" && o.obj.type !== activeTypeFilter) return;
        if (q && !`${o.obj.name} ${o.obj.formula} ${r.role.tabName} ${r.role.owner}`.toLowerCase().includes(q)) return;
        rows.push({ role: r.role, ...o });
      });
    });

    const tbody = document.getElementById("scorecard-tbody");
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-xs text-[var(--muted-foreground)]">No hay objetivos que coincidan con los filtros seleccionados.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((x) => {
      const pref = x.obj.direction === "lower_better" ? "≤ " : "≥ ";
      const comp = x.ev ? x.ev.compliance : 0;
      const barCol = x.ev ? TRAFFIC[x.ev.status].color : "var(--border)";
      return `
        <tr class="hover:bg-[var(--background)]/70 transition-colors">
          <td class="py-3 pr-3 min-w-[240px]">
            <a href="${x.role.page}#resumen" class="font-semibold hover:text-[var(--primary)] block">${escapeHtml(x.obj.name)}${x.obj.custom ? ' <span class="ml-1 px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--muted-foreground)] font-normal">KR</span>' : ""}</a>
            <p class="text-xs text-[var(--muted-foreground)] mt-0.5"><span class="font-mono">${escapeHtml(x.obj.type)}</span> · ${escapeHtml(x.obj.formula)}</p>
          </td>
          <td class="py-3 pr-3 whitespace-nowrap">
            <p class="font-medium">${escapeHtml(x.role.tabName)}</p>
            <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(x.obj.owner || x.role.owner)}</p>
          </td>
          <td class="py-3 pr-3 font-semibold tabular-nums whitespace-nowrap">${pref}${escapeHtml(x.obj.target)} ${escapeHtml(x.obj.unit)}</td>
          <td class="py-3 pr-3 whitespace-nowrap">
            <div class="flex items-center gap-1.5">
              <input type="number" step="any" data-edit-obj="${escapeHtml(x.obj.id)}" value="${x.actual === null ? "" : x.actual}" aria-label="Resultado de ${escapeHtml(x.obj.name)}"
                class="w-20 px-2 py-1 rounded border border-[var(--border)] bg-[var(--background)] text-xs font-bold tabular-nums focus:outline-none focus:border-[var(--primary)]" />
              <span class="text-xs text-[var(--muted-foreground)]">${escapeHtml(x.obj.unit)}</span>
            </div>
            <p class="text-xs text-[var(--muted-foreground)] mt-0.5">Previo: ${x.prev === null ? "—" : `${x.prev} ${escapeHtml(x.obj.unit)}`}</p>
          </td>
          <td class="py-3 pr-3 whitespace-nowrap">
            <div class="flex items-center gap-2">
              <div class="w-14 h-2 rounded-full bg-[var(--border)] overflow-hidden">
                <div class="h-full rounded-full" style="width:${comp}%; background:${barCol}"></div>
              </div>
              <span class="font-bold tabular-nums">${x.ev ? comp + "%" : "—"}</span>
            </div>
          </td>
          <td class="py-3 pr-2 whitespace-nowrap">${trafficPill(x.ev)}</td>
        </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-edit-obj]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const key = `${inp.dataset.editObj}|${selectedMonth}`;
        if (inp.value === "") delete state.objectiveActuals[key];
        else state.objectiveActuals[key] = Number(inp.value);
        saveState(state);
        renderAll();
      });
    });
  }

  /* ---------- Section 5: 14 Predefined Reports Catalog ---------- */
  const REPORTS = [
    {
      id: "rep-bitacora", cat: "General y Auditoría", title: "Bitácora consolidada del mes",
      desc: "Todas las labores documentadas en los 9 cargos con evidencia, horas y estatus.",
      build: (m) => {
        const rows = [];
        ROLES.forEach((r) => monthLogs(state, r.id, m).forEach((l) => rows.push([fmtDate(l.ts), r.tabName, l.author || r.owner, l.process, l.status, l.hours || 0, l.title, l.notes || ""])));
        return { headers: ["Fecha", "Cargo", "Responsable", "Subproceso", "Estatus", "Horas", "Labor", "Evidencia"], rows };
      }
    },
    {
      id: "rep-titular", cat: "General y Auditoría", title: "Productividad por titular responsable",
      desc: "Conteo de labores, % completadas y horas dedicadas por persona en el mes.",
      build: (m) => {
        const agg = {};
        ROLES.forEach((r) => monthLogs(state, r.id, m).forEach((l) => {
          const k = `${l.author || r.owner}|${r.tabName}`;
          agg[k] = agg[k] || { name: l.author || r.owner, role: r.tabName, total: 0, done: 0, hours: 0 };
          agg[k].total++; if (l.status === "Completada") agg[k].done++; agg[k].hours += Number(l.hours) || 0;
        }));
        const rows = Object.values(agg).sort((a, b) => b.total - a.total).map((x) => [x.name, x.role, x.total, x.done, `${Math.round((x.done / x.total) * 100)}%`, Math.round(x.hours * 10) / 10]);
        return { headers: ["Titular", "Cargo", "Labores", "Completadas", "% Cierre", "Horas"], rows };
      }
    },
    {
      id: "rep-handoffs", cat: "General y Auditoría", title: "Engranaje de tareas entre cargos",
      desc: "Trazabilidad de entregas entre áreas, compromisos y estatus a tiempo/vencido.",
      build: (m) => {
        const rows = (state.handoffs || []).filter((h) => h.created.slice(0, 7) === m).map((h) => [
          fmtDate(h.created), (roleMap[h.from] || {}).tabName || h.from, (roleMap[h.to] || {}).tabName || h.to,
          h.flow || "Manual", h.title, fmtDate(h.due), handoffState(h).label
        ]);
        return { headers: ["Creada", "De", "Para", "Flujo", "Tarea", "Compromiso", "Estatus"], rows };
      }
    },
    {
      id: "rep-objetivos", cat: "Desempeño, L&D y Bienestar", title: "Titularidad de objetivos SMART",
      desc: "Matriz completa de objetivos, fórmulas, propietario, meta y semáforo del mes.",
      build: (m) => {
        const rep = monthReport(state, m);
        const rows = [];
        rep.roles.forEach((r) => r.objs.forEach((o) => rows.push([
          r.role.tabName, o.obj.owner || r.role.owner, o.obj.name, o.obj.type,
          `${o.obj.direction === "lower_better" ? "≤" : "≥"} ${o.obj.target} ${o.obj.unit}`,
          o.actual === null ? "—" : `${o.actual} ${o.obj.unit}`, o.ev ? `${o.ev.compliance}%` : "—", o.ev ? o.ev.label : "Sin dato"
        ])));
        return { headers: ["Cargo", "Titular", "Objetivo", "Tipo", "Meta", "Real", "Cumpl.", "Semáforo"], rows };
      }
    },
    {
      id: "rep-contratos", cat: "RRHH Core y Nómina", title: "Contratos por vencer (30/15/5d)",
      desc: "Listado de contratos vigentes, vencidos o próximos a prórroga.",
      build: () => {
        const rows = safeToolRows("personal", "contratos").map((c) => {
          const days = c.vence ? daysBetween(todayISO(), c.vence) : "—";
          return [c.colaborador, c.area, c.tipo, c.vence ? fmtDate(c.vence) : "Indeterminado", days, c.prorrogas, c.recaudos];
        });
        return { headers: ["Colaborador", "Área", "Tipo", "Vencimiento", "Días", "Prórrogas", "Recaudos"], rows };
      }
    },
    {
      id: "rep-expedientes", cat: "RRHH Core y Nómina", title: "Vigencia documental de expedientes",
      desc: "Estado de los 5 recaudos obligatorios por colaborador (cédula, RIF, salud, títulos, IVSS).",
      build: () => {
        const rows = safeToolRows("personal", "expedientes").map((e) => {
          const ok = ["cedula", "rif", "salud", "titulos", "ivss"].filter((k) => e[k]).length;
          return [e.colaborador, e.cedula ? "Sí" : "No", e.rif ? "Sí" : "No", e.salud ? "Sí" : "No", e.titulos ? "Sí" : "No", e.ivss ? "Sí" : "No", `${ok * 20}%`];
        });
        return { headers: ["Colaborador", "Cédula", "RIF", "Cert. Salud", "Títulos", "IVSS/FAOV", "Completitud"], rows };
      }
    },
    {
      id: "rep-ausencias", cat: "RRHH Core y Nómina", title: "Cronología de ausencias y reposos",
      desc: "Vacaciones, reposos médicos y permisos con duración en días y aprobación.",
      build: () => {
        const rows = safeToolRows("personal", "ausencias").map((a) => [a.colaborador, a.depto || "—", a.tipo, fmtDate(a.inicio), fmtDate(a.fin), Math.max(1, daysBetween(a.inicio, a.fin) + 1), a.estado]);
        return { headers: ["Colaborador", "Departamento", "Tipo", "Inicio", "Fin", "Días", "Estado"], rows };
      }
    },
    {
      id: "rep-parafiscales", cat: "RRHH Core y Nómina", title: "Parafiscales IVSS/FAOV/INCES/MINTRA",
      desc: "Obligaciones legales con vencimiento, monto USD y estatus de declaración/pago.",
      build: () => {
        const rows = safeToolRows("nomina", "obligaciones").map((o) => [o.ente, o.periodo, fmtDate(o.vence), formatUSD(o.monto), o.estatus]);
        return { headers: ["Ente", "Período", "Fecha límite", "Monto", "Estatus"], rows };
      }
    },
    {
      id: "rep-salarial", cat: "RRHH Core y Nómina", title: "Novedades y ajustes salariales",
      desc: "Consolidado de horas extras, bonos, comisiones y cambios de salario.",
      build: () => {
        const rows = [];
        safeToolRows("nomina", "novedades").forEach((n) => rows.push(["Novedad", n.colaborador, `${n.tipo} (${n.quincena})`, formatUSD(n.monto), n.aprobada ? "Aprobada" : "Por aprobar"]));
        safeToolRows("nomina", "salarial").forEach((s) => rows.push(["Ajuste", s.colaborador, `${s.motivo} · ${fmtDate(s.efectiva)}`, `${formatUSD(s.anterior)} → ${formatUSD(s.nuevo)}`, `+${s.anterior ? (((s.nuevo - s.anterior) / s.anterior) * 100).toFixed(1) : 0}%`]));
        return { headers: ["Categoría", "Colaborador", "Concepto / Motivo", "Monto / Cambio", "Estado / %"], rows };
      }
    },
    {
      id: "rep-evaluaciones", cat: "Desempeño, L&D y Bienestar", title: "Evaluaciones 360° y PDI activos",
      desc: "Resultados por competencia/metodología y seguimiento a planes de desarrollo.",
      build: () => {
        const rows = [];
        safeToolRows("desempeno", "evaluaciones").forEach((e) => rows.push(["Evaluación", e.colaborador, e.depto || "—", e.metodo, `${e.puntaje} / 5`, e.estado]));
        safeToolRows("desempeno", "pdi").forEach((p) => rows.push(["PDI", p.colaborador, p.competencia, p.accion, `${p.avance}%`, `Límite ${fmtDate(p.limite)}`]));
        return { headers: ["Tipo", "Colaborador", "Área / Competencia", "Detalle", "Puntaje / Avance", "Estado"], rows };
      }
    },
    {
      id: "rep-formacion", cat: "Desempeño, L&D y Bienestar", title: "Plan anual de formación y eficacia",
      desc: "Horas planificadas vs. completadas y cierre con certificado por curso.",
      build: () => {
        const rows = safeToolRows("formacion", "plan").map((c) => [c.curso, c.tipo, `${c.horas} h`, c.asignados, c.completados, `${c.asignados ? Math.round((c.completados / c.asignados) * 100) : 0}%`, c.fecha ? fmtDate(c.fecha) : "—"]);
        return { headers: ["Curso", "Tipo", "Duración", "Asignados", "Completados", "Avance", "Fecha"], rows };
      }
    },
    {
      id: "rep-bienestar", cat: "Desempeño, L&D y Bienestar", title: "Comparativa interanual de Bienestar",
      desc: "Cotizaciones actuales vs. gasto histórico del año anterior por evento.",
      build: () => {
        const rows = (state.bienestarQuotes || []).map((q) => {
          const d = (Number(q.currentQuote) || 0) - (Number(q.prevYear) || 0);
          const pct = q.prevYear > 0 ? `${((d / q.prevYear) * 100).toFixed(1)}%` : "—";
          return [q.event, q.supplier, formatUSD(q.prevYear), formatUSD(q.currentQuote), `${d >= 0 ? "+" : ""}${formatUSD(d)} (${pct})`, q.status];
        });
        return { headers: ["Evento", "Proveedor", "Año Ant.", "Actual", "Variación", "Estatus"], rows };
      }
    },
    {
      id: "rep-embudo", cat: "Reclutamiento ATS", title: "Embudo ATS por etapa y fuente",
      desc: "Distribución de postulantes del portal propio por etapa Kanban y canal de origen.",
      build: () => {
        const rows = (state.applicants || []).map((a) => [a.name, a.vacancyTitle, a.source, a.status, `${a.score || 80}%`, a.phone, a.email]);
        return { headers: ["Candidato", "Vacante", "Fuente", "Etapa", "Calif.", "Teléfono", "Correo"], rows };
      }
    },
    {
      id: "rep-pipeline", cat: "Reclutamiento ATS", title: "Pipeline de vacantes y SLA",
      desc: "Días transcurridos desde la aprobación de cada requisición contra meta ≤ 21d.",
      build: () => {
        const rows = safeToolRows("ats", "pipeline").map((v) => {
          const d = daysBetween(v.aprobada, v.cierre || todayISO());
          return [v.cargo, v.depto, fmtDate(v.aprobada), v.cierre ? fmtDate(v.cierre) : "Abierta", `${d} d`, v.etapa, d <= 21 ? "En SLA" : "Fuera de SLA"];
        });
        return { headers: ["Cargo", "Depto", "Aprobada", "Cierre", "Días", "Etapa", "SLA"], rows };
      }
    }
  ];

  const REPORT_CATS = ["ALL", "General y Auditoría", "RRHH Core y Nómina", "Desempeño, L&D y Bienestar", "Reclutamiento ATS"];

  function renderReportsCatalog() {
    const chips = document.getElementById("report-category-chips");
    chips.innerHTML = REPORT_CATS.map((cat) => {
      const on = activeReportCat === cat;
      return `<button type="button" data-rcat="${escapeHtml(cat)}" class="px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer ${on ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"}">${cat === "ALL" ? "Todos (14)" : escapeHtml(cat)}</button>`;
    }).join("");
    chips.querySelectorAll("[data-rcat]").forEach((btn) => {
      btn.addEventListener("click", () => { activeReportCat = btn.dataset.rcat; renderReportsCatalog(); });
    });

    const filtered = activeReportCat === "ALL" ? REPORTS : REPORTS.filter((r) => r.cat === activeReportCat);
    const grid = document.getElementById("reports-catalog-grid");
    grid.innerHTML = filtered.map((rp) => {
      const on = activeReportId === rp.id;
      return `
        <button type="button" data-open-report="${rp.id}" class="text-left p-3.5 rounded-xl border transition-all space-y-1.5 cursor-pointer ${on ? "border-[var(--primary)] bg-[var(--primary)]/5 ring-1 ring-[var(--primary)]" : "border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)]"}">
          <span class="text-xs font-semibold text-[var(--primary)]">${escapeHtml(rp.cat)}</span>
          <h3 class="text-xs font-bold leading-snug">${escapeHtml(rp.title)}</h3>
          <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${escapeHtml(rp.desc)}</p>
        </button>`;
    }).join("");
    grid.querySelectorAll("[data-open-report]").forEach((btn) => {
      btn.addEventListener("click", () => { activeReportId = btn.dataset.openReport; renderReportsCatalog(); });
    });

    renderReportPreview();
  }

  function renderReportPreview() {
    const rp = REPORTS.find((r) => r.id === activeReportId) || REPORTS[0];
    const panel = document.getElementById("report-preview-panel");
    const data = rp.build(selectedMonth);
    panel.classList.remove("hidden");
    panel.innerHTML = `
      <div class="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div>
          <span class="text-xs font-semibold text-[var(--primary)]">${escapeHtml(rp.cat)} · ${monthLabel(selectedMonth)}</span>
          <h3 class="text-sm font-bold">${escapeHtml(rp.title)} (${data.rows.length} filas)</h3>
          <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(rp.desc)}</p>
        </div>
        <button type="button" id="btn-download-active-report" class="print-hide px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 cursor-pointer shrink-0">Descargar CSV de este reporte</button>
      </div>
      <div class="overflow-x-auto max-h-96 overflow-y-auto">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b border-[var(--border)] text-[var(--muted-foreground)] sticky top-0 bg-[var(--background)]">
              ${data.headers.map((h) => `<th class="py-2 pr-3 font-semibold whitespace-nowrap">${escapeHtml(h)}</th>`).join("")}
            </tr>
          </thead>
          <tbody class="divide-y divide-[var(--border)]">
            ${data.rows.length ? data.rows.map((row) => `
              <tr class="hover:bg-[var(--card)]">
                ${row.map((cell, idx) => `<td class="py-2 pr-3 whitespace-nowrap ${idx === 0 ? "font-medium" : "text-[var(--muted-foreground)]"}">${escapeHtml(cell)}</td>`).join("")}
              </tr>`).join("") : `<tr><td colspan="${data.headers.length}" class="py-5 text-center text-[var(--muted-foreground)]">Sin datos registrados para este reporte en ${monthLabel(selectedMonth)}.</td></tr>`}
          </tbody>
        </table>
      </div>`;

    document.getElementById("btn-download-active-report").addEventListener("click", () => {
      downloadCsv(`brain-${rp.id}-${selectedMonth}.csv`, [data.headers, ...data.rows]);
    });
  }

  /* ---------- Orchestration ---------- */
  function renderAll() {
    renderMonthSelect();
    const rep = monthReport(state, selectedMonth);
    renderExecutiveSummary(rep);
    renderAuditTable(rep);
    renderTimeSeriesChart();
    renderSlaStats();
    renderScorecard(rep);
    renderReportsCatalog();
  }

  document.getElementById("kpi-month-select").addEventListener("change", (e) => { selectedMonth = e.target.value; renderAll(); });
  document.getElementById("kpi-month-prev").addEventListener("click", () => {
    const months = getMonths(state).sort();
    const i = months.indexOf(selectedMonth);
    if (i > 0) { selectedMonth = months[i - 1]; renderAll(); }
  });
  document.getElementById("kpi-month-next").addEventListener("click", () => {
    const months = getMonths(state).sort();
    const i = months.indexOf(selectedMonth);
    if (i >= 0 && i < months.length - 1) { selectedMonth = months[i + 1]; renderAll(); }
  });

  document.querySelectorAll("[data-traffic-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTrafficFilter = btn.dataset.trafficFilter;
      document.querySelectorAll("[data-traffic-filter]").forEach((b) => {
        const active = b.dataset.trafficFilter === activeTrafficFilter;
        b.classList.toggle("ring-2", active);
        b.classList.toggle("ring-[var(--primary)]", active);
      });
      renderScorecard(monthReport(state, selectedMonth));
    });
  });

  document.querySelectorAll("[data-series]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSeriesKey = btn.dataset.series;
      document.querySelectorAll("[data-series]").forEach((b) => {
        const on = b.dataset.series === activeSeriesKey;
        b.className = `px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${on ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"}`;
      });
      renderTimeSeriesChart();
    });
  });

  document.getElementById("filter-area").addEventListener("change", (e) => { activeRoleFilter = e.target.value; renderScorecard(monthReport(state, selectedMonth)); });
  document.getElementById("filter-type").addEventListener("change", (e) => { activeTypeFilter = e.target.value; renderScorecard(monthReport(state, selectedMonth)); });
  document.getElementById("filter-obj-q").addEventListener("input", (e) => { objSearch = e.target.value; renderScorecard(monthReport(state, selectedMonth)); });

  document.getElementById("new-kpi-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("nk-name").value.trim();
    const roleId = document.getElementById("nk-role").value;
    if (!name || !roleId) return;
    addCustomObjective(state, {
      roleId,
      name,
      owner: document.getElementById("nk-owner").value.trim() || (roleMap[roleId] || {}).owner || "",
      direction: document.getElementById("nk-dir").value,
      target: Number(document.getElementById("nk-target").value) || 0,
      actual: document.getElementById("nk-actual").value,
      unit: document.getElementById("nk-unit").value,
      formula: document.getElementById("nk-formula").value.trim() || "Objetivo SMART personalizado",
      month: selectedMonth
    });
    saveState(state);
    e.target.reset();
    renderAll();
  });

  document.getElementById("btn-export-month-csv").addEventListener("click", () => {
    const rep = monthReport(state, selectedMonth);
    const rows = [["Cargo", "Departamento", "Titular", "Verdes", "Amarillos", "Rojos", "Índice %", "Delta pts", "Labores", "% Completadas", "Horas", "Bandeja Pend."]];
    rep.roles.forEach((r) => rows.push([
      r.role.tabName, r.role.dept, r.role.owner, r.green, r.yellow, r.red,
      r.index === null ? "" : r.index, r.delta === null ? "" : r.delta,
      r.stats.total, r.stats.completion === null ? "" : r.stats.completion, r.stats.hours, r.handoffs.pending
    ]));
    downloadCsv(`brain-resumen-duenos-${selectedMonth}.csv`, rows);
  });

  document.getElementById("btn-export-json").addEventListener("click", () => exportStateJson());
  document.getElementById("btn-print-report").addEventListener("click", () => window.print());
  document.getElementById("btn-reset-kpis").addEventListener("click", () => {
    if (!confirm("Se restaurarán todos los datos demo de Brain (objetivos, bitácoras, tareas y herramientas). ¿Continuar?")) return;
    state = resetState();
    selectedMonth = defaultMonth(state);
    renderAll();
  });

  populateRoleSelectors();
  renderAll();
})();
