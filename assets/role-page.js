(function () {
  const BD = window.BRAIN_DATA;
  const {
    ROLES, escapeHtml, formatUSD, loadState, saveState, resetState, statusBadgeClass,
    buildVacancyShareUrl, copyTextToClipboard, renderHeader, renderFooter,
    todayISO, nowTs, addDays, daysBetween, monthOf, monthLabel, monthShort, monthOffset,
    fmtDate, fmtDayHeading, getRoleObjectives, addCustomObjective,
    evalObjective, objectiveActual, roleObjectivesEval, roleIndex,
    monthLogs, monthStats, getMonths, defaultMonth, addLog,
    handoffState, createHandoff, handoffStats, triggerWorkflow, getActionItems,
    monthReport, downloadCsv, FLOWS
  } = BD;
  const { TOOLS, renderTool, getRows } = window.BRAIN_TOOLS;

  const roleId = window.BRAIN_ROLE_ID || "ats";
  const role = ROLES.find((r) => r.id === roleId) || ROLES[0];
  let state = loadState();
  const roleById = (id) => ROLES.find((r) => r.id === id);

  renderHeader(role.id === "bienestar" ? "bienestar" : "modulos");
  renderFooter();

  const root = document.getElementById("role-page-root");
  if (!root) return;

  const TABS = [
    { id: "resumen", label: "Objetivos del mes" },
    { id: "herramientas", label: "Herramientas del cargo" },
    { id: "bitacora", label: "Bitácora e historial mensual" },
    { id: "equipo", label: "Trabajo en equipo" }
  ];
  const ATS_STAGES = ["Recibido", "En evaluación", "Preseleccionado", "Oferta", "Contratado"];
  let atsViewMode = "kanban";
  let atsSearch = "";
  let atsVacFilter = "ALL";
  let activeTab = TABS.some((t) => "#" + t.id === location.hash) ? location.hash.slice(1) : "resumen";
  let selectedMonth = defaultMonth(state, role.id);
  const filters = { status: "ALL", process: "ALL", author: "ALL", q: "", objective: "ALL" };

  const TRAFFIC = {
    green: { cls: "bg-[var(--success)]/15 text-[var(--success)]", dot: "bg-[var(--success)]", color: "var(--success)" },
    yellow: { cls: "bg-[var(--warning)]/15 text-[var(--warning)]", dot: "bg-[var(--warning)]", color: "var(--warning)" },
    red: { cls: "bg-[var(--error)]/15 text-[var(--error)]", dot: "bg-[var(--error)]", color: "var(--error)" }
  };
  const TONE = {
    success: "bg-[var(--success)]/15 text-[var(--success)]",
    warning: "bg-[var(--warning)]/15 text-[var(--warning)]",
    error: "bg-[var(--error)]/15 text-[var(--error)]",
    primary: "bg-[var(--primary)]/15 text-[var(--primary)]",
    neutral: "bg-[var(--accent)] text-[var(--muted-foreground)]"
  };
  const trafficPill = (ev) => ev
    ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${TRAFFIC[ev.status].cls}"><span class="w-2 h-2 rounded-full ${TRAFFIC[ev.status].dot}"></span>${ev.label} · ${ev.compliance}%</span>`
    : `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--accent)] text-[var(--muted-foreground)]">Sin dato</span>`;
  const inputCls = "w-full px-3 py-2 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]";
  const fmtVal = (v, unit) => (v === null || v === undefined ? "—" : unit === "%" ? `${v}%` : `${v} ${unit}`);

  root.innerHTML = `
    <div class="space-y-3">
      <div class="print-hide flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <a href="index.html" class="hover:text-[var(--foreground)] transition-colors">&larr; Volver al Inicio</a>
          <span>/</span>
          <span class="text-[var(--foreground)] font-medium">${escapeHtml(role.tabName)}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button id="btn-export-backup" type="button" class="text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer">Descargar respaldo</button>
          <label for="input-import-backup" class="text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer">Cargar respaldo</label>
          <input id="input-import-backup" type="file" accept="application/json,.json" class="hidden" />
          <button id="btn-reset-demo" type="button" class="text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer">Restaurar datos demo</button>
        </div>
      </div>
      <nav aria-label="Navegación entre cargos" class="print-hide flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        ${ROLES.map((r) => `
          <a href="${r.page}" class="px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${r.id === role.id ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"}">${escapeHtml(r.tabName)}</a>`).join("")}
      </nav>
    </div>

    <section class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-fade-up">
      <div class="space-y-1 min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--primary)] text-[var(--primary-foreground)]">${escapeHtml(role.badge)}</span>
          <span class="text-xs text-[var(--muted-foreground)]">${escapeHtml(role.dept)} · Responsable: <strong class="text-[var(--foreground)] font-semibold">${escapeHtml(role.owner)}</strong></span>
        </div>
        <h1 class="text-xl sm:text-2xl font-bold tracking-tight">${escapeHtml(role.title)}</h1>
        <p class="text-xs sm:text-sm text-[var(--muted-foreground)] max-w-3xl">${escapeHtml(role.desc)}</p>
      </div>
      <div class="flex items-center gap-6 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-[var(--border)]">
        <div>
          <p class="text-xs text-[var(--muted-foreground)]">Índice de objetivos</p>
          <p id="banner-index" class="text-xl font-bold tabular-nums">—</p>
          <p id="banner-index-month" class="text-xs text-[var(--muted-foreground)]"></p>
        </div>
        <div>
          <p class="text-xs text-[var(--muted-foreground)]">Responsabilidades</p>
          <p id="role-compliance-text" class="text-xl font-bold tabular-nums">0%</p>
          <div class="w-24 h-2 rounded-full bg-[var(--border)] overflow-hidden mt-1"><div id="role-compliance-bar" class="h-full bg-[var(--primary)] transition-all duration-300" style="width: 0%"></div></div>
        </div>
      </div>
    </section>

    <div class="print-hide flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border)]">
      <div role="tablist" aria-label="Secciones del cargo" class="flex items-center gap-1 overflow-x-auto no-scrollbar">
        ${TABS.map((t) => `<button type="button" role="tab" id="tab-${t.id}" data-tab="${t.id}" class="px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer">${escapeHtml(t.label)}<span id="tab-badge-${t.id}" class="ml-1.5 px-1.5 rounded-full bg-[var(--error)]/15 text-[var(--error)] hidden"></span></button>`).join("")}
      </div>
      <div class="flex items-center gap-1.5 pb-2 md:pb-1 shrink-0">
        <label for="month-select" class="text-xs text-[var(--muted-foreground)]">Mes:</label>
        <button type="button" id="month-prev" aria-label="Mes anterior" class="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--card)] text-xs cursor-pointer hover:border-[var(--primary)]">&lsaquo;</button>
        <select id="month-select" class="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]"></select>
        <button type="button" id="month-next" aria-label="Mes siguiente" class="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--card)] text-xs cursor-pointer hover:border-[var(--primary)]">&rsaquo;</button>
      </div>
    </div>

    <section id="panel-resumen" role="tabpanel" aria-labelledby="tab-resumen" class="space-y-6"></section>

    <section id="panel-herramientas" role="tabpanel" aria-labelledby="tab-herramientas" class="space-y-6 hidden">
      <div id="role-specialized-widget" class="hidden"></div>
      <div id="direccion-review" class="hidden"></div>
      <div id="role-tools-container" class="space-y-6"></div>
    </section>

    <section id="panel-bitacora" role="tabpanel" aria-labelledby="tab-bitacora" class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start hidden">
      <form id="labor-form" class="print-hide xl:col-span-4 bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-3 min-w-0">
        <div class="border-b border-[var(--border)] pb-3">
          <h2 class="text-sm font-semibold">Documentar labor realizada</h2>
          <p class="text-xs text-[var(--muted-foreground)] mt-0.5">Cada registro queda en el historial mensual de <strong>${escapeHtml(role.tabName)}</strong> y alimenta el informe de los dueños.</p>
        </div>
        <div>
          <label for="labor-title" class="block text-xs font-medium mb-1">Labor o actividad realizada *</label>
          <input id="labor-title" type="text" required placeholder="Describe qué hiciste y con qué resultado..." class="${inputCls}" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="labor-date" class="block text-xs font-medium mb-1">Fecha *</label>
            <input id="labor-date" type="date" required class="${inputCls}" />
          </div>
          <div>
            <label for="labor-hours" class="block text-xs font-medium mb-1">Horas dedicadas</label>
            <input id="labor-hours" type="number" min="0" max="24" step="0.5" placeholder="Ej. 2.5" class="${inputCls}" />
          </div>
        </div>
        <div>
          <label for="labor-author" class="block text-xs font-medium mb-1">Responsable *</label>
          <input id="labor-author" type="text" required list="labor-author-list" class="${inputCls}" />
          <datalist id="labor-author-list">${role.team.map((n) => `<option value="${escapeHtml(n)}"></option>`).join("")}</datalist>
        </div>
        <div>
          <label for="labor-process" class="block text-xs font-medium mb-1">Subproceso / Área</label>
          <select id="labor-process" class="${inputCls}">${role.processes.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("")}</select>
        </div>
        <div>
          <label for="labor-objective" class="block text-xs font-medium mb-1">Objetivo al que aporta</label>
          <select id="labor-objective" class="${inputCls}"></select>
        </div>
        <div>
          <label for="labor-status" class="block text-xs font-medium mb-1">Estatus</label>
          <select id="labor-status" class="${inputCls}">
            <option value="Completada">Completada</option>
            <option value="En progreso">En progreso</option>
            <option value="Pendiente revisión">Pendiente revisión</option>
          </select>
        </div>
        <div>
          <label for="labor-notes" class="block text-xs font-medium mb-1">Resultado y evidencia (acta, enlace, N° de documento)</label>
          <textarea id="labor-notes" rows="3" placeholder="Ej. Expediente digital actualizado, acta N° 045 firmada..." class="${inputCls} resize-none"></textarea>
        </div>
        <div class="rounded-lg border border-dashed border-[var(--border)] p-3 space-y-2.5 bg-[var(--background)]">
          <p class="text-xs font-semibold">¿Otro cargo debe continuar este trabajo?</p>
          <select id="labor-handoff-to" aria-label="Derivar a otro cargo" class="${inputCls}">
            <option value="">No, la labor termina aquí</option>
            ${ROLES.filter((r) => r.id !== role.id).map((r) => `<option value="${r.id}">Derivar a ${escapeHtml(r.tabName)}</option>`).join("")}
          </select>
          <p class="text-xs text-[var(--muted-foreground)]">Se creará una tarea en su bandeja con fecha compromiso a 3 días.</p>
        </div>
        <button type="submit" class="w-full py-2.5 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer">+ Registrar en la Bitácora</button>
        <p id="labor-form-msg" class="text-xs text-[var(--success)] hidden" role="status"></p>
      </form>
      <div id="history-section" class="xl:col-span-8 space-y-4 min-w-0"></div>
    </section>

    <section id="panel-equipo" role="tabpanel" aria-labelledby="tab-equipo" class="space-y-6 hidden"></section>
  `;

  /* ---------- Utilidades de UI ---------- */
  function sparkline(values, color) {
    const pts = values.map((v, i) => ({ v, i })).filter((p) => p.v !== null && p.v !== undefined);
    if (pts.length < 2) return "";
    const min = Math.min(...pts.map((p) => p.v));
    const max = Math.max(...pts.map((p) => p.v));
    const w = 110, h = 30, pad = 3;
    const x = (i) => pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = (v) => (max === min ? h / 2 : h - pad - ((v - min) / (max - min)) * (h - pad * 2));
    const line = pts.map((p) => `${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
    const last = pts[pts.length - 1];
    return `<svg viewBox="0 0 ${w} ${h}" class="w-28 h-8" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${line}"/><circle cx="${x(last.i).toFixed(1)}" cy="${y(last.v).toFixed(1)}" r="3" fill="${color}"/></svg>`;
  }

  function monthWindow(end, n) {
    const arr = [];
    for (let i = n - 1; i >= 0; i--) arr.push(monthOffset(end, -i));
    return arr;
  }

  function statCard(label, value, sub, tone) {
    const c = tone === "success" ? "text-[var(--success)]" : tone === "warning" ? "text-[var(--warning)]" : tone === "error" ? "text-[var(--error)]" : "text-[var(--foreground)]";
    return `<div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)]">
      <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(label)}</p>
      <p class="text-lg font-bold tabular-nums mt-0.5 ${c}">${value}</p>
      <p class="text-xs text-[var(--muted-foreground)]">${sub || "&nbsp;"}</p>
    </div>`;
  }

  const deltaText = (cur, prev, suffix, inverse) => {
    if (cur === null || prev === null || prev === undefined) return "Sin mes previo para comparar";
    const dlt = Math.round((cur - prev) * 10) / 10;
    if (dlt === 0) return "= igual que el mes anterior";
    const good = inverse ? dlt < 0 : dlt > 0;
    return `<span class="${good ? "text-[var(--success)]" : "text-[var(--warning)]"}">${dlt > 0 ? "▲" : "▼"} ${Math.abs(dlt)}${suffix || ""} vs. mes ant.</span>`;
  };

  function populateObjectiveSelect() {
    const sel = document.getElementById("labor-objective");
    if (!sel) return;
    const prevVal = sel.value;
    const objs = getRoleObjectives(state, role.id);
    sel.innerHTML = `<option value="">Actividad operativa (sin objetivo directo)</option>` +
      objs.map((o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.name)}</option>`).join("");
    if (prevVal && objs.some((o) => o.id === prevVal)) sel.value = prevVal;
  }

  /* ---------- Banner y encabezado ---------- */
  function renderBanner() {
    const respMap = state.responsibilities[role.id] || {};
    const total = role.responsibilities.length;
    const done = role.responsibilities.filter((r) => respMap[r.id]).length;
    const p = total ? Math.round((done / total) * 100) : 0;
    document.getElementById("role-compliance-text").textContent = `${p}%`;
    document.getElementById("role-compliance-bar").style.width = `${p}%`;
    const idx = roleIndex(state, role.id, selectedMonth);
    const el = document.getElementById("banner-index");
    el.textContent = idx === null ? "—" : `${idx}%`;
    const ev = idx === null ? null : evalObjective({ direction: "higher_better", target: 100 }, idx);
    el.style.color = ev ? TRAFFIC[ev.status].color : "";
    document.getElementById("banner-index-month").textContent = monthLabel(selectedMonth);

    const pend = (state.handoffs || []).filter((h) => h.to === role.id && h.status !== "Completado").length;
    const b = document.getElementById("tab-badge-equipo");
    b.textContent = pend;
    b.classList.toggle("hidden", pend === 0);
  }

  function renderMonthSelect() {
    const months = getMonths(state, role.id);
    if (!months.includes(selectedMonth)) months.push(selectedMonth);
    months.sort();
    const sel = document.getElementById("month-select");
    sel.innerHTML = months.slice().reverse().map((m) => `<option value="${m}" ${m === selectedMonth ? "selected" : ""}>${monthLabel(m)}</option>`).join("");
    document.getElementById("month-prev").disabled = months.indexOf(selectedMonth) <= 0;
    document.getElementById("month-next").disabled = months.indexOf(selectedMonth) >= months.length - 1;
    [document.getElementById("month-prev"), document.getElementById("month-next")].forEach((b) => b.classList.toggle("opacity-40", b.disabled));
  }

  function renderTabs() {
    TABS.forEach((t) => {
      const btn = document.getElementById(`tab-${t.id}`);
      const on = t.id === activeTab;
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.className = `px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${on ? "border-[var(--primary)] text-[var(--primary)]" : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`;
      document.getElementById(`panel-${t.id}`).classList.toggle("hidden", !on);
    });
  }

  /* ---------- Panel: Objetivos del mes ---------- */
  function renderResumen() {
    const panel = document.getElementById("panel-resumen");
    const objs = roleObjectivesEval(state, role.id, selectedMonth);
    const stats = monthStats(state, role.id, selectedMonth);
    const prevStats = monthStats(state, role.id, monthOffset(selectedMonth, -1));
    const win = monthWindow(selectedMonth, 6);
    const pendingIn = (state.handoffs || []).filter((h) => h.to === role.id && h.status !== "Completado").length;
    const respMap = state.responsibilities[role.id] || {};

    panel.innerHTML = `
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-7 space-y-1.5">
          <p class="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">Objetivo del departamento · ${escapeHtml(role.dept)}</p>
          <p class="text-sm leading-relaxed">${escapeHtml(role.deptObjective)}</p>
          <div class="print-hide flex flex-wrap gap-2 pt-2">
            <button type="button" data-quick-tab="herramientas" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 cursor-pointer">Abrir herramientas del cargo</button>
            <button type="button" data-quick-tab="bitacora" class="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs font-semibold hover:border-[var(--primary)] cursor-pointer">+ Documentar labor</button>
            <button type="button" data-quick-tab="equipo" class="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs font-semibold hover:border-[var(--primary)] cursor-pointer">Bandeja (${pendingIn})</button>
          </div>
        </div>
        <div class="lg:col-span-5 grid grid-cols-2 gap-2.5">
          ${statCard("Labores documentadas", stats.total, deltaText(stats.total, prevStats.total, ""), stats.total >= 6 ? "success" : stats.total ? "warning" : "error")}
          ${statCard("Completadas", stats.completion === null ? "—" : `${stats.completion}%`, `${stats.done} de ${stats.total}`)}
          ${statCard("Horas registradas", `${stats.hours} h`, `${stats.days} días con actividad`)}
          ${statCard("Tareas por recibir", pendingIn, pendingIn ? "En la pestaña Trabajo en equipo" : "Bandeja al día", pendingIn ? "warning" : "success")}
        </div>
      </div>

      <div class="space-y-4">
        <div class="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold">Objetivos / OKRs de ${escapeHtml(role.tabName)} — ${monthLabel(selectedMonth)}</h2>
            <p class="text-xs text-[var(--muted-foreground)]">Semáforo: verde ≥ 90% de la meta · amarillo 75–89% · rojo &lt; 75%. Puedes editar el resultado del mes en línea.</p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${objs.map((o) => {
            const linked = monthLogs(state, role.id, selectedMonth).filter((l) => l.objectiveId === o.obj.id);
            const series = win.map((m) => objectiveActual(state, o.obj, m));
            const color = o.ev ? TRAFFIC[o.ev.status].color : "var(--muted-foreground)";
            const pref = o.obj.direction === "lower_better" ? "≤" : "≥";
            return `
            <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3 flex flex-col">
              <div class="flex items-start justify-between gap-2">
                <p class="text-xs font-semibold leading-snug">${escapeHtml(o.obj.name)}${o.obj.custom ? ' <span class="ml-1 px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--muted-foreground)] font-normal">KR</span>' : ""}</p>
                ${trafficPill(o.ev)}
              </div>
              <div class="flex items-end justify-between gap-3">
                <div>
                  <p class="text-xs text-[var(--muted-foreground)]">Resultado del mes</p>
                  <div class="flex items-center gap-1.5">
                    <input type="number" step="any" data-obj-actual="${escapeHtml(o.obj.id)}" value="${o.actual === null ? "" : o.actual}" placeholder="—" aria-label="Resultado de ${escapeHtml(o.obj.name)}" class="w-24 px-2 py-1 rounded border border-[var(--border)] bg-[var(--background)] text-base font-bold tabular-nums focus:outline-none focus:border-[var(--primary)]" />
                    <span class="text-xs text-[var(--muted-foreground)]">${escapeHtml(o.obj.unit)}</span>
                  </div>
                </div>
                <div class="text-right">
                  <p class="text-xs text-[var(--muted-foreground)]">Meta</p>
                  <p class="text-base font-bold tabular-nums">${pref} ${escapeHtml(o.obj.target)} <span class="text-xs font-normal text-[var(--muted-foreground)]">${escapeHtml(o.obj.unit)}</span></p>
                </div>
              </div>
              <div class="w-full h-2 rounded-full bg-[var(--border)] overflow-hidden"><div class="h-full rounded-full" style="width:${o.ev ? o.ev.compliance : 0}%; background:${color}"></div></div>
              <div class="flex items-center justify-between gap-2">
                <div class="text-xs text-[var(--muted-foreground)]">${o.prev === null || o.actual === null ? "Sin mes previo" : `Mes ant.: ${fmtVal(o.prev, o.obj.unit)}`}</div>
                ${sparkline(series, color)}
              </div>
              <p class="text-xs text-[var(--muted-foreground)] border-t border-[var(--border)] pt-2 mt-auto"><span class="font-semibold text-[var(--foreground)]">Fórmula:</span> ${escapeHtml(o.obj.formula)} · <span class="font-mono">${escapeHtml(o.obj.type)}</span></p>
              <button type="button" data-goto-logs="${escapeHtml(o.obj.id)}" class="text-left text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer">${linked.length} labor${linked.length === 1 ? "" : "es"} documentada${linked.length === 1 ? "" : "s"} para este objetivo &rarr;</button>
            </div>`;
          }).join("")}
        </div>

        <details class="print-hide rounded-xl border border-[var(--border)] bg-[var(--card)]">
          <summary class="px-4 py-3 text-xs font-semibold text-[var(--primary)] cursor-pointer select-none">+ Añadir objetivo / resultado clave (KR) a ${escapeHtml(role.tabName)}</summary>
          <form id="custom-obj-form" class="p-4 pt-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div class="sm:col-span-5">
              <label for="co-name" class="block text-xs font-medium mb-1">Nombre del objetivo / KR *</label>
              <input id="co-name" type="text" required placeholder="Ej. Entrevistas de seguimiento 30 días" class="${inputCls}" />
            </div>
            <div class="sm:col-span-3">
              <label for="co-dir" class="block text-xs font-medium mb-1">Dirección</label>
              <select id="co-dir" class="${inputCls}">
                <option value="higher_better">Mayor es mejor (≥ Meta)</option>
                <option value="lower_better">Menor es mejor (≤ Meta)</option>
              </select>
            </div>
            <div class="sm:col-span-2">
              <label for="co-target" class="block text-xs font-medium mb-1">Meta *</label>
              <input id="co-target" type="number" step="any" required placeholder="90" class="${inputCls}" />
            </div>
            <div class="sm:col-span-2">
              <label for="co-unit" class="block text-xs font-medium mb-1">Unidad</label>
              <select id="co-unit" class="${inputCls}">
                <option value="%">%</option>
                <option value="días">días</option>
                <option value="casos">casos</option>
                <option value="h">h</option>
                <option value="pts">pts</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div class="sm:col-span-6">
              <label for="co-formula" class="block text-xs font-medium mb-1">Fórmula de cálculo</label>
              <input id="co-formula" type="text" placeholder="Ej. Completadas / Programadas × 100" class="${inputCls}" />
            </div>
            <div class="sm:col-span-3">
              <label for="co-actual" class="block text-xs font-medium mb-1">Resultado ${monthShort(selectedMonth)}</label>
              <input id="co-actual" type="number" step="any" placeholder="Opcional" class="${inputCls}" />
            </div>
            <div class="sm:col-span-3">
              <button type="submit" class="w-full py-2 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 cursor-pointer">Guardar KR</button>
            </div>
          </form>
        </details>
      </div>

      <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-semibold">Control de responsabilidades permanentes del cargo</h2>
            <p class="text-xs text-[var(--muted-foreground)]">Checklist vigente del cargo (estado actual, no mensual).</p>
          </div>
          <span id="resp-count" class="text-xs text-[var(--muted-foreground)] tabular-nums"></span>
        </div>
        <div id="responsibilities-list" class="space-y-2">
          ${role.responsibilities.map((item) => {
            const checked = !!respMap[item.id];
            return `<label class="flex items-start gap-3 p-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] cursor-pointer hover:border-[var(--primary)]/50 transition-colors">
              <input type="checkbox" data-resp-id="${item.id}" ${checked ? "checked" : ""} class="mt-0.5 accent-[var(--primary)] rounded" />
              <span class="text-xs leading-relaxed ${checked ? "line-through text-[var(--muted-foreground)]" : "text-[var(--foreground)]"}">${escapeHtml(item.text)}</span>
            </label>`;
          }).join("")}
        </div>
      </div>
    `;
    const total = role.responsibilities.length;
    const done = role.responsibilities.filter((r) => respMap[r.id]).length;
    document.getElementById("resp-count").textContent = `${done}/${total} completadas`;

    panel.querySelectorAll("[data-quick-tab]").forEach((btn) => btn.addEventListener("click", () => setTab(btn.dataset.quickTab)));
    panel.querySelectorAll("[data-obj-actual]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const key = `${inp.dataset.objActual}|${selectedMonth}`;
        if (inp.value === "") delete state.objectiveActuals[key];
        else state.objectiveActuals[key] = Number(inp.value);
        saveState(state);
        renderBanner();
        renderResumen();
      });
    });
    panel.querySelector("#custom-obj-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("co-name").value.trim();
      if (!name) return;
      addCustomObjective(state, {
        roleId: role.id,
        name,
        direction: document.getElementById("co-dir").value,
        target: Number(document.getElementById("co-target").value) || 0,
        unit: document.getElementById("co-unit").value,
        formula: document.getElementById("co-formula").value.trim() || "Objetivo personalizado del cargo",
        actual: document.getElementById("co-actual").value,
        month: selectedMonth,
        owner: role.owner
      });
      saveState(state);
      populateObjectiveSelect();
      renderBanner();
      renderResumen();
    });
    panel.querySelectorAll("[data-resp-id]").forEach((cb) => {
      cb.addEventListener("change", () => {
        if (!state.responsibilities[role.id]) state.responsibilities[role.id] = {};
        state.responsibilities[role.id][cb.dataset.respId] = cb.checked;
        saveState(state);
        renderBanner();
        renderResumen();
      });
    });
    panel.querySelectorAll("[data-goto-logs]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filters.objective = btn.dataset.gotoLogs;
        setTab("bitacora");
      });
    });
  }

  /* ---------- Widgets especializados (ATS Kanban, Personal Cronología, Bienestar) ---------- */
  function scoreTone(score) {
    if (score >= 88) return TONE.success;
    if (score >= 78) return TONE.primary;
    return TONE.warning;
  }

  function renderApplicantRows(applicants) {
    if (!applicants || applicants.length === 0) {
      return `<tr><td colspan="6" class="py-5 text-center text-[var(--muted-foreground)]">No se encontraron postulantes con este filtro.</td></tr>`;
    }
    return applicants.map((a) => `
      <tr class="hover:bg-[var(--background)]/60">
        <td class="py-2.5 pr-3">
          <p class="font-semibold">${escapeHtml(a.name)}</p>
          <p class="text-[var(--muted-foreground)]">${escapeHtml(a.phone)} · ${escapeHtml(a.email)}</p>
          <p class="text-[var(--muted-foreground)] truncate max-w-xs" title="${escapeHtml(a.cv)}">${escapeHtml(a.cv)}</p>
        </td>
        <td class="py-2.5 pr-3 whitespace-nowrap font-medium">${escapeHtml(a.vacancyTitle)}</td>
        <td class="py-2.5 pr-3 whitespace-nowrap text-[var(--muted-foreground)]">${escapeHtml(a.source)}</td>
        <td class="py-2.5 pr-3 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded font-semibold tabular-nums ${scoreTone(Number(a.score) || 80)}">${Number(a.score) || 80}%</span>
        </td>
        <td class="py-2.5 pr-3 whitespace-nowrap">
          <select data-app-status="${escapeHtml(a.id)}" aria-label="Etapa de ${escapeHtml(a.name)}" class="px-2 py-1 rounded text-xs border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]">
            ${ATS_STAGES.map((st) => `<option value="${st}" ${a.status === st ? "selected" : ""}>${st}</option>`).join("")}
          </select>
        </td>
        <td class="py-2.5 text-right whitespace-nowrap space-x-1">
          ${a.status === "Contratado" ? `<button type="button" data-launch-onb="${escapeHtml(a.id)}" class="px-2 py-1 rounded bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">Onboarding</button>` : ""}
          <button type="button" data-del-app="${escapeHtml(a.id)}" title="Eliminar candidato" aria-label="Eliminar candidato" class="text-[var(--muted-foreground)] hover:text-[var(--error)] px-1 cursor-pointer">&times;</button>
        </td>
      </tr>
    `).join("");
  }

  function renderKanbanHtml(applicants) {
    return `
      <div class="brain-kanban-board">
        ${ATS_STAGES.map((stage, stageIdx) => {
          const cards = applicants.filter((a) => (a.status || "Recibido") === stage);
          return `
            <div class="brain-kanban-col rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5 flex flex-col gap-2">
              <div class="flex items-center justify-between px-1 pb-1.5 border-b border-[var(--border)]">
                <span class="text-xs font-bold">${escapeHtml(stage)}</span>
                <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--card)] border border-[var(--border)] tabular-nums">${cards.length}</span>
              </div>
              <div class="space-y-2 flex-1">
                ${cards.length ? cards.map((a) => `
                  <div class="rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 space-y-2 shadow-xs">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <p class="text-xs font-bold truncate">${escapeHtml(a.name)}</p>
                        <p class="text-xs text-[var(--muted-foreground)] truncate">${escapeHtml(a.vacancyTitle)}</p>
                      </div>
                      <button type="button" data-score-step="${escapeHtml(a.id)}" title="Ajustar calificación (+5%)" class="px-1.5 py-0.5 rounded text-xs font-bold tabular-nums cursor-pointer shrink-0 ${scoreTone(Number(a.score) || 80)}">${Number(a.score) || 80}%</button>
                    </div>
                    <p class="text-xs text-[var(--muted-foreground)] line-clamp-2">${escapeHtml(a.cv)}</p>
                    <div class="flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
                      <span class="truncate">${escapeHtml(a.source)}</span>
                      <button type="button" data-del-app="${escapeHtml(a.id)}" title="Eliminar" aria-label="Eliminar candidato" class="hover:text-[var(--error)] px-1 cursor-pointer">&times;</button>
                    </div>
                    <div class="flex items-center justify-between gap-1.5 pt-2 border-t border-[var(--border)]">
                      <button type="button" data-move-app="${escapeHtml(a.id)}|-1" ${stageIdx === 0 ? "disabled" : ""} class="px-2 py-1 rounded border border-[var(--border)] text-xs cursor-pointer ${stageIdx === 0 ? "opacity-35 cursor-default" : "hover:border-[var(--primary)]"}" aria-label="Retroceder etapa">&larr;</button>
                      ${stageIdx < ATS_STAGES.length - 1
                        ? `<button type="button" data-move-app="${escapeHtml(a.id)}|1" class="flex-1 py-1 px-2 rounded bg-[var(--primary)]/10 text-[var(--primary)] text-xs font-semibold hover:bg-[var(--primary)]/20 cursor-pointer">Avanzar &rarr;</button>`
                        : `<button type="button" data-launch-onb="${escapeHtml(a.id)}" class="flex-1 py-1 px-2 rounded bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 cursor-pointer">Activar Onboarding (4 cargos)</button>`}
                    </div>
                  </div>`).join("") : `<p class="text-xs text-[var(--muted-foreground)] text-center py-6">Sin candidatos</p>`}
              </div>
            </div>`;
        }).join("")}
      </div>`;
  }

  function bindApplicantActions(container) {
    container.querySelectorAll("[data-app-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const item = (state.applicants || []).find((a) => a.id === sel.dataset.appStatus);
        if (item) { item.status = sel.value; item.stage = sel.value; saveState(state); renderSpecializedWidget(); }
      });
    });
    container.querySelectorAll("[data-move-app]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [id, dirStr] = btn.dataset.moveApp.split("|");
        const item = (state.applicants || []).find((a) => a.id === id);
        if (!item) return;
        const curIdx = Math.max(0, ATS_STAGES.indexOf(item.status || "Recibido"));
        const nextIdx = Math.min(ATS_STAGES.length - 1, Math.max(0, curIdx + Number(dirStr)));
        item.status = ATS_STAGES[nextIdx];
        item.stage = item.status;
        saveState(state);
        renderSpecializedWidget();
      });
    });
    container.querySelectorAll("[data-score-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = (state.applicants || []).find((a) => a.id === btn.dataset.scoreStep);
        if (!item) return;
        const next = (Number(item.score) || 75) + 5;
        item.score = next > 98 ? 60 : next;
        saveState(state);
        renderSpecializedWidget();
      });
    });
    container.querySelectorAll("[data-del-app]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!confirm("¿Eliminar este candidato de la Base de Datos Digital?")) return;
        state.applicants = (state.applicants || []).filter((a) => a.id !== btn.dataset.delApp);
        saveState(state);
        renderSpecializedWidget();
      });
    });
    container.querySelectorAll("[data-launch-onb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = (state.applicants || []).find((a) => a.id === btn.dataset.launchOnb);
        if (!item) return;
        const created = triggerWorkflow(state, "ingreso", `${item.name} (${item.vacancyTitle})`, role.owner);
        saveState(state);
        renderBanner();
        const notice = document.getElementById("ats-onb-notice");
        if (notice) {
          notice.textContent = `Workflow de Onboarding activado para ${item.name}: se crearon ${created.length} tareas encadenadas en Personal, Nómina, SSL y Formación.`;
          notice.classList.remove("hidden");
        }
      });
    });
  }

  function renderAbsenceTimeline(container) {
    const def = (TOOLS.personal || []).find((t) => t.id === "ausencias");
    if (!def) { container.className = "hidden"; container.innerHTML = ""; return; }
    const rows = getRows(state, "personal", def);
    const [year, monthNum] = selectedMonth.split("-").map(Number);
    const dim = new Date(year, monthNum, 0).getDate();
    const mStart = `${selectedMonth}-01`;
    const mEnd = `${selectedMonth}-${String(dim).padStart(2, "0")}`;
    const visible = rows.filter((r) => r.inicio && r.fin && r.inicio <= mEnd && r.fin >= mStart);

    const barStyle = (r) => {
      if (r.estado === "Pendiente") return "background:color-mix(in srgb, var(--warning) 24%, transparent); color:var(--warning); border:1px dashed var(--warning);";
      if (r.tipo === "Reposo médico") return "background:color-mix(in srgb, var(--error) 20%, transparent); color:var(--error);";
      if (r.tipo === "Vacaciones") return "background:color-mix(in srgb, var(--primary) 22%, transparent); color:var(--primary);";
      return "background:color-mix(in srgb, var(--chart-2) 22%, transparent); color:var(--chart-2);";
    };

    const daysArr = Array.from({ length: dim }, (_, i) => i + 1);
    const todayStr = todayISO();

    container.className = "";
    container.innerHTML = `
      <div class="bg-[var(--card)] border border-[var(--primary)]/40 rounded-xl p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <span class="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">Cronología mensual · estilo Calendario</span>
            <h2 class="text-sm font-bold mt-0.5">Ausencias, Vacaciones y Reposos — ${monthLabel(selectedMonth)}</h2>
            <p class="text-xs text-[var(--muted-foreground)]">Vista día por día sincronizada en vivo con la tabla de ausencias inferior y el inicio.</p>
          </div>
          <div class="flex flex-wrap items-center gap-3 text-xs text-[var(--muted-foreground)]">
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded bg-[var(--primary)]/40"></span>Vacaciones</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded bg-[var(--error)]/40"></span>Reposo</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded bg-[var(--chart-2)]/40"></span>Permiso</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded border border-dashed border-[var(--warning)]"></span>Pendiente</span>
          </div>
        </div>

        <div class="overflow-x-auto pb-1">
          <div class="min-w-[760px] space-y-2">
            <div class="brain-timeline-grid gap-1" style="grid-template-columns: 150px repeat(${dim}, minmax(0, 1fr));">
              <div class="text-xs font-semibold text-[var(--muted-foreground)]">Colaborador</div>
              ${daysArr.map((dNum) => {
                const iso = `${selectedMonth}-${String(dNum).padStart(2, "0")}`;
                const isToday = iso === todayStr;
                return `<div class="text-center text-xs tabular-nums ${isToday ? "font-bold text-[var(--primary)] bg-[var(--primary)]/10 rounded" : "text-[var(--muted-foreground)]"}">${dNum}</div>`;
              }).join("")}
            </div>

            ${visible.length ? visible.map((r) => {
              const sDay = r.inicio < mStart ? 1 : Number(r.inicio.slice(8, 10));
              const eDay = r.fin > mEnd ? dim : Number(r.fin.slice(8, 10));
              const colStart = sDay + 1;
              const colSpan = Math.max(1, eDay - sDay + 1);
              return `
                <div class="brain-timeline-grid gap-1 py-1 border-t border-[var(--border)]/60" style="grid-template-columns: 150px repeat(${dim}, minmax(0, 1fr));">
                  <div class="pr-2 truncate" style="grid-column: 1 / 2;">
                    <p class="text-xs font-semibold truncate">${escapeHtml(r.colaborador)}</p>
                    <p class="text-xs text-[var(--muted-foreground)] truncate">${escapeHtml(r.depto || r.tipo)}</p>
                  </div>
                  <div style="grid-column: ${colStart} / span ${colSpan};" title="${escapeHtml(r.colaborador)} — ${escapeHtml(r.tipo)} (${fmtDate(r.inicio)} al ${fmtDate(r.fin)}) · ${escapeHtml(r.estado)}">
                    <div class="brain-timeline-bar font-medium" style="${barStyle(r)}">${escapeHtml(r.tipo)} (${Math.max(1, daysBetween(r.inicio, r.fin) + 1)}d)</div>
                  </div>
                </div>`;
            }).join("") : `<p class="text-xs text-[var(--muted-foreground)] py-5 text-center border-t border-[var(--border)]">No hay ausencias ni vacaciones registradas en ${monthLabel(selectedMonth)}.</p>`}
          </div>
        </div>
      </div>
    `;
  }

  function renderSpecializedWidget() {
    const container = document.getElementById("role-specialized-widget");
    if (!container) return;

    if (role.id === "ats") {
      container.className = "space-y-6";
      const vacancies = state.vacancies || [];
      const applicants = (state.applicants || []).filter((a) => {
        const matchVac = atsVacFilter === "ALL" || a.vacancyId === atsVacFilter;
        const q = atsSearch.trim().toLowerCase();
        const matchQ = !q || `${a.name} ${a.vacancyTitle} ${a.source} ${a.cv}`.toLowerCase().includes(q);
        return matchVac && matchQ;
      });

      container.innerHTML = `
        <div class="bg-[var(--card)] border border-[var(--primary)]/40 rounded-xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
            <div>
              <span class="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">Portal de Empleo Propio</span>
              <h2 class="text-sm font-bold mt-0.5">Publicación de Vacantes y Links para Redes / Grupos</h2>
              <p class="text-xs text-[var(--muted-foreground)]">Publica vacantes abiertas y comparte el link directo a la subpágina pública de postulación.</p>
            </div>
            <a href="portal-empleo.html" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity shrink-0">
              Abrir Portal Público (${vacancies.length})
            </a>
          </div>

          <form id="ats-publish-vacancy-form" class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input id="new-vac-title" type="text" required placeholder="Nuevo cargo (ej. Asistente Administrativo)"
              class="sm:col-span-5 px-3 py-2 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]" />
            <input id="new-vac-dept" type="text" required placeholder="Depto (ej. Administración)"
              class="sm:col-span-3 px-3 py-2 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]" />
            <input id="new-vac-mod" type="text" placeholder="Sede / Modalidad" value="Presencial · Caracas"
              class="sm:col-span-4 px-3 py-2 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]" />
            <button type="submit" class="sm:col-span-12 py-2 px-3 rounded-lg border border-[var(--primary)] text-[var(--primary)] text-xs font-semibold hover:bg-[var(--accent)] transition-colors cursor-pointer">
              + Publicar Vacante y Generar Link de Postulación
            </button>
          </form>

          <div class="space-y-2">
            ${vacancies.map((v) => `
              <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div class="min-w-0">
                  <p class="text-xs font-semibold truncate">${escapeHtml(v.title)} <span class="font-normal text-[var(--muted-foreground)]">· ${escapeHtml(v.dept)} (${escapeHtml(v.modality)})</span></p>
                  <p class="text-xs text-[var(--muted-foreground)] font-mono truncate mt-0.5">portal-empleo.html?vacante=${escapeHtml(v.id)}</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <button type="button" data-copy-vac="${escapeHtml(v.id)}" class="px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--card)] text-xs font-medium hover:border-[var(--primary)] transition-colors cursor-pointer">Copiar link</button>
                  <a href="portal-empleo.html?vacante=${encodeURIComponent(v.id)}" class="px-2.5 py-1 rounded bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-semibold hover:opacity-85 transition-opacity">Ir a postulación</a>
                </div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 class="text-sm font-bold">Base de Datos Digital de Postulantes (${(state.applicants || []).length})</h2>
              <p class="text-xs text-[var(--muted-foreground)]">Avanza candidatos por el tablero Kanban y activa el Onboarding automático al contratar.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-lg border border-[var(--border)] bg-[var(--background)] p-0.5" role="group" aria-label="Vista de postulantes">
                <button type="button" id="ats-view-kanban" class="px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${atsViewMode === "kanban" ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--muted-foreground)]"}">Tablero Kanban</button>
                <button type="button" id="ats-view-table" class="px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${atsViewMode === "table" ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--muted-foreground)]"}">Tabla</button>
              </div>
              <select id="ats-filter-vac" aria-label="Filtrar por vacante" class="px-2.5 py-1.5 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)]">
                <option value="ALL">Todas las vacantes</option>
                ${vacancies.map((v) => `<option value="${escapeHtml(v.id)}" ${atsVacFilter === v.id ? "selected" : ""}>${escapeHtml(v.title)}</option>`).join("")}
              </select>
              <input id="ats-search-applicant" type="search" value="${escapeHtml(atsSearch)}" placeholder="Buscar candidato o fuente..." aria-label="Buscar candidato"
                class="px-2.5 py-1.5 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]" />
            </div>
          </div>

          <div id="ats-onb-notice" class="hidden p-3 rounded-lg bg-[var(--success)]/15 text-[var(--success)] text-xs font-medium" role="status"></div>

          ${atsViewMode === "kanban"
            ? renderKanbanHtml(applicants)
            : `<div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr class="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                      <th class="py-2 pr-3 font-medium">Candidato / Contacto</th>
                      <th class="py-2 pr-3 font-medium">Vacante</th>
                      <th class="py-2 pr-3 font-medium">Fuente</th>
                      <th class="py-2 pr-3 font-medium">Calif.</th>
                      <th class="py-2 pr-3 font-medium">Etapa</th>
                      <th class="py-2 font-medium text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody id="ats-applicants-tbody" class="divide-y divide-[var(--border)]">
                    ${renderApplicantRows(applicants)}
                  </tbody>
                </table>
              </div>`}
        </div>
      `;

      document.getElementById("ats-publish-vacancy-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const title = document.getElementById("new-vac-title").value.trim();
        const dept = document.getElementById("new-vac-dept").value.trim();
        const mod = document.getElementById("new-vac-mod").value.trim() || "Presencial";
        if (!title || !dept) return;
        const slug = "vac-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") + "-" + (Date.now() % 1000);
        state.vacancies.unshift({ id: slug, title, dept, modality: mod, priority: "Media", active: true });
        saveState(state);
        renderSpecializedWidget();
      });
      container.querySelectorAll("[data-copy-vac]").forEach((btn) => {
        btn.addEventListener("click", () => copyTextToClipboard(buildVacancyShareUrl(btn.dataset.copyVac), btn));
      });
      document.getElementById("ats-view-kanban").addEventListener("click", () => { atsViewMode = "kanban"; renderSpecializedWidget(); });
      document.getElementById("ats-view-table").addEventListener("click", () => { atsViewMode = "table"; renderSpecializedWidget(); });
      document.getElementById("ats-filter-vac").addEventListener("change", (e) => { atsVacFilter = e.target.value; renderSpecializedWidget(); });
      const searchInput = document.getElementById("ats-search-applicant");
      searchInput.addEventListener("input", () => {
        atsSearch = searchInput.value;
        const pos = searchInput.selectionStart;
        renderSpecializedWidget();
        const nextInp = document.getElementById("ats-search-applicant");
        if (nextInp) { nextInp.focus(); nextInp.setSelectionRange(pos, pos); }
      });
      bindApplicantActions(container);
      return;
    }

    if (role.id === "personal") {
      renderAbsenceTimeline(container);
      return;
    }

    if (role.id === "bienestar") {
      container.className = "space-y-6";
      const quotes = state.bienestarQuotes || [];
      const prevTotal = quotes.reduce((s, q) => s + (Number(q.prevYear) || 0), 0);
      const currTotal = quotes.reduce((s, q) => s + (Number(q.currentQuote) || 0), 0);
      const diff = currTotal - prevTotal;
      const diffPct = prevTotal > 0 ? ((diff / prevTotal) * 100).toFixed(1) : "0.0";

      container.innerHTML = `
        <div class="bg-[var(--card)] border border-[var(--primary)]/40 rounded-xl p-4 sm:p-5 space-y-4">
          <div class="border-b border-[var(--border)] pb-3">
            <span class="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">Control Financiero de Eventos y Beneficios</span>
            <h2 class="text-sm font-bold mt-0.5">Repositorio de Cotizaciones y Comparativa Interanual</h2>
            <p class="text-xs text-[var(--muted-foreground)]">Consulta al instante cuánto costó cada evento el año pasado (ej. Navidad \$7,000) y archiva cotizaciones formales. Sincronizado con el objetivo de desviación presupuestaria.</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)]">
              <p class="text-xs text-[var(--muted-foreground)]">Gasto Año Anterior (Ref.)</p>
              <p class="text-lg font-bold tabular-nums mt-0.5">${formatUSD(prevTotal)}</p>
              <p class="text-xs text-[var(--muted-foreground)]">Punto de referencia histórico</p>
            </div>
            <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)]">
              <p class="text-xs text-[var(--muted-foreground)]">Presupuesto / Cotizado Actual</p>
              <p class="text-lg font-bold tabular-nums mt-0.5">${formatUSD(currTotal)}</p>
              <p class="text-xs ${diff <= 0 ? "text-[var(--success)]" : "text-[var(--warning)]"}">
                ${diff >= 0 ? "+" : ""}${formatUSD(diff)} (${diff >= 0 ? "+" : ""}${diffPct}% vs año ant.)
              </p>
            </div>
            <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)]">
              <p class="text-xs text-[var(--muted-foreground)]">Cotizaciones Respaldadas</p>
              <p class="text-lg font-bold tabular-nums mt-0.5">${quotes.length} archivos</p>
              <p class="text-xs text-[var(--success)]">100% trazables para pago</p>
            </div>
          </div>

          <form id="bienestar-quote-form" class="print-hide p-3.5 rounded-lg border border-[var(--border)] bg-[var(--background)] space-y-3">
            <p class="text-xs font-semibold">Archivar Nueva Cotización / Presupuesto de Evento</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input id="bq-event" type="text" required placeholder="Evento (ej. Bolsas de Navidad / Día del Niño)"
                class="px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
              <input id="bq-supplier" type="text" required placeholder="Proveedor (ej. Distribuidora Alimentos)"
                class="px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input id="bq-prev" type="number" min="0" step="1" required placeholder="Gasto Año Ant. (\$)"
                class="px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
              <input id="bq-curr" type="number" min="0" step="1" required placeholder="Cotización Actual (\$)"
                class="px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
              <select id="bq-status" class="px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">
                <option value="Cotización archivada">Cotización archivada</option>
                <option value="Enviada a pago">Enviada a pago</option>
                <option value="Aprobada / Pagada">Aprobada / Pagada</option>
              </select>
            </div>
            <div class="flex flex-col sm:flex-row gap-2.5">
              <input id="bq-ref" type="text" placeholder="N° cotización, sede o cantidad de personas (ej. COT-102 · 70 personas)"
                class="flex-1 px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
              <button type="submit" class="px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0">+ Guardar Cotización</button>
            </div>
          </form>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                  <th class="py-2 pr-3 font-medium">Evento / Proveedor</th>
                  <th class="py-2 pr-3 font-medium whitespace-nowrap">Año Ant.</th>
                  <th class="py-2 pr-3 font-medium whitespace-nowrap">Cotiz. Actual</th>
                  <th class="py-2 pr-3 font-medium whitespace-nowrap">Variación</th>
                  <th class="py-2 pr-2 font-medium">Estatus</th>
                  <th class="py-2 text-right font-medium print-hide"></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--border)]">
                ${quotes.map((q) => {
                  const d = (Number(q.currentQuote) || 0) - (Number(q.prevYear) || 0);
                  const pct = q.prevYear > 0 ? ((d / q.prevYear) * 100).toFixed(1) : "0.0";
                  return `
                    <tr class="hover:bg-[var(--background)]/60">
                      <td class="py-2.5 pr-3">
                        <p class="font-semibold">${escapeHtml(q.event)}</p>
                        <p class="text-[var(--muted-foreground)]">${escapeHtml(q.supplier)}${q.refCode ? " · " + escapeHtml(q.refCode) : ""}</p>
                      </td>
                      <td class="py-2.5 pr-3 tabular-nums text-[var(--muted-foreground)] whitespace-nowrap">${formatUSD(q.prevYear)}</td>
                      <td class="py-2.5 pr-3 tabular-nums font-semibold whitespace-nowrap">${formatUSD(q.currentQuote)}</td>
                      <td class="py-2.5 pr-3 tabular-nums whitespace-nowrap ${d <= 0 ? "text-[var(--success)]" : "text-[var(--warning)]"}">
                        ${d >= 0 ? "+" : ""}${formatUSD(d)} (${d >= 0 ? "+" : ""}${pct}%)
                      </td>
                      <td class="py-2.5 pr-2 whitespace-nowrap"><span class="px-2 py-0.5 rounded font-medium ${statusBadgeClass(q.status)}">${escapeHtml(q.status)}</span></td>
                      <td class="py-2.5 text-right print-hide"><button type="button" data-del-quote="${escapeHtml(q.id)}" title="Eliminar cotización" class="text-[var(--muted-foreground)] hover:text-[var(--error)] px-1 cursor-pointer">&times;</button></td>
                    </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById("bienestar-quote-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const event = document.getElementById("bq-event").value.trim();
        const supplier = document.getElementById("bq-supplier").value.trim();
        if (!event || !supplier) return;
        state.bienestarQuotes.unshift({
          id: "bq_" + Date.now(),
          event,
          supplier,
          refCode: document.getElementById("bq-ref").value.trim(),
          prevYear: Number(document.getElementById("bq-prev").value) || 0,
          currentQuote: Number(document.getElementById("bq-curr").value) || 0,
          status: document.getElementById("bq-status").value
        });
        saveState(state);
        renderBanner();
        renderSpecializedWidget();
      });
      container.querySelectorAll("[data-del-quote]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.bienestarQuotes = state.bienestarQuotes.filter((q) => q.id !== btn.dataset.delQuote);
          saveState(state);
          renderBanner();
          renderSpecializedWidget();
        });
      });
      return;
    }

    container.className = "hidden";
    container.innerHTML = "";
  }

  /* ---------- Panel: Herramientas ---------- */
  function renderDireccionReview() {
    const box = document.getElementById("direccion-review");
    if (role.id !== "direccion") { box.className = "hidden"; box.innerHTML = ""; return; }
    box.className = "space-y-6";
    const rep = monthReport(state, selectedMonth);
    const criticalItems = getActionItems(state, selectedMonth).filter((i) => i.severity === "error").slice(0, 6);
    const toneOf = (i) => (i === null ? "neutral" : i >= 90 ? "success" : i >= 75 ? "warning" : "error");
    box.innerHTML = `
      <div class="bg-[var(--card)] border border-[var(--primary)]/40 rounded-xl p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <span class="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">Auditoría de labores · ${monthLabel(selectedMonth)}</span>
            <h2 class="text-sm font-bold mt-0.5">Revisión consolidada de las bitácoras de los 8 cargos</h2>
            <p class="text-xs text-[var(--muted-foreground)]">Verifica que cada cargo documente su trabajo y cumpla sus objetivos antes del comité con los dueños.</p>
          </div>
          <a href="kpis.html?mes=${selectedMonth}" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity shrink-0">Abrir informe mensual de los dueños</a>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead><tr class="border-b border-[var(--border)] text-[var(--muted-foreground)]">
              <th class="py-2 pr-3 font-medium">Cargo</th><th class="py-2 pr-3 font-medium">Responsable</th>
              <th class="py-2 pr-3 font-medium">Labores</th><th class="py-2 pr-3 font-medium">% completadas</th>
              <th class="py-2 pr-3 font-medium">Horas</th><th class="py-2 pr-3 font-medium">Objetivos (V/A/R)</th>
              <th class="py-2 pr-3 font-medium">Índice</th><th class="py-2 pr-3 font-medium">Tareas pend.</th><th class="py-2"></th>
            </tr></thead>
            <tbody class="divide-y divide-[var(--border)]">
              ${rep.roles.filter((r) => r.role.id !== "direccion").map((r) => `
                <tr class="hover:bg-[var(--background)]/60">
                  <td class="py-2.5 pr-3 font-medium whitespace-nowrap">${escapeHtml(r.role.tabName)}</td>
                  <td class="py-2.5 pr-3 text-[var(--muted-foreground)] whitespace-nowrap">${escapeHtml(r.role.owner)}</td>
                  <td class="py-2.5 pr-3 tabular-nums ${r.stats.total < 5 ? "text-[var(--warning)] font-semibold" : ""}">${r.stats.total}</td>
                  <td class="py-2.5 pr-3 tabular-nums">${r.stats.completion === null ? "—" : r.stats.completion + "%"}</td>
                  <td class="py-2.5 pr-3 tabular-nums">${r.stats.hours} h</td>
                  <td class="py-2.5 pr-3 whitespace-nowrap"><span class="text-[var(--success)] font-semibold">${r.green}</span> / <span class="text-[var(--warning)] font-semibold">${r.yellow}</span> / <span class="text-[var(--error)] font-semibold">${r.red}</span></td>
                  <td class="py-2.5 pr-3"><span class="px-2 py-0.5 rounded font-semibold tabular-nums ${TONE[toneOf(r.index)]}">${r.index === null ? "—" : r.index + "%"}</span></td>
                  <td class="py-2.5 pr-3 tabular-nums ${r.handoffs.pending ? "text-[var(--warning)] font-semibold" : ""}">${r.handoffs.pending}</td>
                  <td class="py-2.5 text-right whitespace-nowrap"><a href="${r.role.page}#bitacora" class="text-[var(--primary)] font-semibold hover:underline">Ver bitácora</a></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>

      ${criticalItems.length ? `
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-bold">Alertas críticas activas (${criticalItems.length})</h3>
          <a href="index.html#requiere-accion" class="text-xs font-semibold text-[var(--primary)] hover:underline">Ver bandeja completa &rarr;</a>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          ${criticalItems.map((it) => `
            <a href="${escapeHtml(it.href)}" class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-[var(--error)] transition-colors flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="text-xs font-semibold truncate">${escapeHtml(it.title)}</p>
                <p class="text-xs text-[var(--muted-foreground)] truncate">${escapeHtml(it.detail)}</p>
              </div>
              <span class="px-2 py-0.5 rounded text-xs font-semibold shrink-0 ${TONE.error}">${escapeHtml(it.badge)}</span>
            </a>`).join("")}
        </div>
      </div>` : ""}
    `;
  }

  function renderTools() {
    renderSpecializedWidget();
    renderDireccionReview();
    const box = document.getElementById("role-tools-container");
    const defs = TOOLS[role.id] || [];
    box.innerHTML = defs.map((t) => `<div id="tool-host-${role.id}-${t.id}"></div>`).join("");
    defs.forEach((t) => {
      const host = document.getElementById(`tool-host-${role.id}-${t.id}`);
      renderTool(host, state, role, t, () => { renderTools(); renderBanner(); });
    });
  }

  /* ---------- Panel: Bitácora e historial mensual ---------- */
  function filteredLogs() {
    return monthLogs(state, role.id, selectedMonth).filter((l) => {
      if (filters.status !== "ALL" && l.status !== filters.status) return false;
      if (filters.process !== "ALL" && l.process !== filters.process) return false;
      if (filters.author !== "ALL" && l.author !== filters.author) return false;
      if (filters.objective && filters.objective !== "ALL" && l.objectiveId !== filters.objective) return false;
      if (filters.q) {
        const hay = `${l.title} ${l.notes} ${l.evidence}`.toLowerCase();
        if (!hay.includes(filters.q.toLowerCase())) return false;
      }
      return true;
    });
  }

  function renderHistory() {
    const sec = document.getElementById("history-section");
    const months = getMonths(state, role.id);
    if (!months.includes(selectedMonth)) months.push(selectedMonth);
    months.sort();
    const all = months.map((m) => ({ m, s: monthStats(state, role.id, m) }));
    const maxTotal = Math.max(1, ...all.map((x) => x.s.total));
    const stats = monthStats(state, role.id, selectedMonth);
    const prev = monthStats(state, role.id, monthOffset(selectedMonth, -1));
    const logs = filteredLogs();
    const procEntries = Object.entries(stats.byProcess).sort((a, b) => b[1] - a[1]);
    const procMax = Math.max(1, ...procEntries.map((e) => e[1]));
    const authors = stats.authors;
    const objById = Object.fromEntries(getRoleObjectives(state, role.id).map((o) => [o.id, o]));

    const byDay = {};
    logs.forEach((l) => { const k = l.ts.slice(0, 10); (byDay[k] = byDay[k] || []).push(l); });
    const days = Object.keys(byDay).sort().reverse();

    sec.innerHTML = `
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold">Historial mensual de labores · ${monthLabel(selectedMonth)}</h2>
            <p class="text-xs text-[var(--muted-foreground)]">Evidencia de todo lo que hace este cargo, mes por mes. Haz clic en una barra para cambiar de mes.</p>
          </div>
          <div class="print-hide flex items-center gap-2">
            <button type="button" id="btn-hist-csv" class="text-xs px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer">Exportar mes (CSV)</button>
            <button type="button" id="btn-hist-print" class="text-xs px-2.5 py-1.5 rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold hover:opacity-90 transition-opacity cursor-pointer">Imprimir / PDF</button>
          </div>
        </div>

        <div class="flex items-end gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Labores por mes">
          ${all.map(({ m, s }) => {
            const h = Math.max(4, Math.round((s.total / maxTotal) * 72));
            const hd = s.total ? Math.round((s.done / s.total) * h) : 0;
            const on = m === selectedMonth;
            return `<button type="button" data-pick-month="${m}" aria-pressed="${on}" aria-label="${monthLabel(m)}: ${s.total} labores" class="flex flex-col items-center gap-1 min-w-[48px] px-1.5 pt-1.5 pb-1 rounded-lg border cursor-pointer transition-colors ${on ? "border-[var(--primary)] bg-[var(--primary)]/5" : "border-transparent hover:border-[var(--border)]"}">
              <span class="text-xs font-bold tabular-nums ${on ? "text-[var(--primary)]" : "text-[var(--muted-foreground)]"}">${s.total}</span>
              <span class="flex flex-col justify-end w-6 rounded-sm overflow-hidden bg-[var(--border)]/50" style="height:72px">
                <span style="height:${h - hd}px; background:color-mix(in srgb, var(--primary) 30%, transparent)"></span>
                <span style="height:${hd}px; background:var(--primary)"></span>
              </span>
              <span class="text-xs ${on ? "font-semibold text-[var(--foreground)]" : "text-[var(--muted-foreground)]"}">${monthShort(m)}</span>
            </button>`;
          }).join("")}
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          ${statCard("Labores del mes", stats.total, deltaText(stats.total, prev.total, ""))}
          ${statCard("Completadas", stats.completion === null ? "—" : stats.completion + "%", `${stats.done} completadas · ${stats.progress} en progreso · ${stats.review} en revisión`, stats.completion !== null && stats.completion >= 85 ? "success" : "warning")}
          ${statCard("Horas registradas", stats.hours + " h", deltaText(stats.hours, prev.hours, " h"))}
          ${statCard("Días con actividad", stats.days, authors.length ? escapeHtml(authors.join(", ")) : "Sin responsables")}
        </div>

        ${procEntries.length ? `
        <div class="space-y-1.5">
          <p class="text-xs font-semibold">Distribución por subproceso</p>
          ${procEntries.map(([p, n]) => `
            <div class="flex items-center gap-2 text-xs">
              <span class="w-48 sm:w-64 truncate text-[var(--muted-foreground)]" title="${escapeHtml(p)}">${escapeHtml(p)}</span>
              <span class="flex-1 h-2 rounded-full bg-[var(--border)] overflow-hidden"><span class="block h-full rounded-full bg-[var(--primary)]" style="width:${Math.round((n / procMax) * 100)}%"></span></span>
              <span class="w-6 text-right tabular-nums font-semibold">${n}</span>
            </div>`).join("")}
        </div>` : ""}
      </div>

      <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
        <div class="print-hide grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input id="hist-q" type="search" value="${escapeHtml(filters.q)}" placeholder="Buscar en el mes..." aria-label="Buscar labores" class="col-span-2 ${inputCls}" />
          <select id="hist-status" aria-label="Filtrar por estatus" class="${inputCls}">
            ${["ALL", "Completada", "En progreso", "Pendiente revisión"].map((s) => `<option value="${s}" ${filters.status === s ? "selected" : ""}>${s === "ALL" ? "Todos los estatus" : s}</option>`).join("")}
          </select>
          <select id="hist-process" aria-label="Filtrar por subproceso" class="${inputCls}">
            <option value="ALL">Todos los subprocesos</option>
            ${role.processes.map((p) => `<option value="${escapeHtml(p)}" ${filters.process === p ? "selected" : ""}>${escapeHtml(p)}</option>`).join("")}
          </select>
          <select id="hist-author" aria-label="Filtrar por responsable" class="${inputCls}">
            <option value="ALL">Todos los responsables</option>
            ${role.team.map((a) => `<option value="${escapeHtml(a)}" ${filters.author === a ? "selected" : ""}>${escapeHtml(a)}</option>`).join("")}
          </select>
        </div>
        ${filters.objective && filters.objective !== "ALL" ? `<p class="print-hide text-xs">Filtrando por objetivo: <strong>${escapeHtml((objById[filters.objective] || {}).name || "")}</strong> <button type="button" id="hist-clear-obj" class="ml-2 text-[var(--primary)] font-semibold hover:underline cursor-pointer">Quitar filtro</button></p>` : ""}
        <p class="text-xs text-[var(--muted-foreground)]">${logs.length} registro${logs.length === 1 ? "" : "s"} en ${monthLabel(selectedMonth)}</p>

        <div id="labor-list" class="space-y-5">
          ${days.length === 0 ? `<p class="text-xs text-[var(--muted-foreground)] py-6 text-center">No hay labores documentadas en este mes con los filtros actuales. Registra la primera desde el formulario.</p>` : days.map((day) => `
            <div class="space-y-2">
              <p class="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">${fmtDayHeading(day)} · ${fmtDate(day)}</p>
              ${byDay[day].map((l) => {
                const ob = objById[l.objectiveId];
                return `
                <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] space-y-1.5">
                  <div class="flex items-start justify-between gap-2">
                    <p class="text-xs font-semibold leading-snug">${escapeHtml(l.title)}</p>
                    <button type="button" data-delete-log="${escapeHtml(l.id)}" title="Eliminar registro" aria-label="Eliminar registro" class="print-hide text-xs text-[var(--muted-foreground)] hover:text-[var(--error)] px-1 shrink-0 cursor-pointer">&times;</button>
                  </div>
                  <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span class="text-xs px-2 py-0.5 rounded font-medium ${statusBadgeClass(l.status)}">${escapeHtml(l.status)}</span>
                    <span class="text-xs text-[var(--muted-foreground)]">${escapeHtml(l.process)}</span>
                    ${ob ? `<span class="text-xs px-2 py-0.5 rounded bg-[var(--primary)]/10 text-[var(--primary)]" title="Objetivo vinculado">${escapeHtml(ob.name)}</span>` : ""}
                    <span class="text-xs text-[var(--muted-foreground)] ml-auto whitespace-nowrap">${escapeHtml(l.author || "—")} · ${escapeHtml(l.ts.slice(11, 16))}${l.hours ? ` · ${l.hours} h` : ""}</span>
                  </div>
                  ${l.notes ? `<p class="text-xs text-[var(--muted-foreground)] pt-1 border-t border-[var(--border)]/60">${escapeHtml(l.notes)}</p>` : ""}
                  ${l.status !== "Completada" ? `<button type="button" data-complete-log="${escapeHtml(l.id)}" class="print-hide text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer">Marcar como completada</button>` : ""}
                </div>`;
              }).join("")}
            </div>`).join("")}
        </div>
      </div>
    `;

    sec.querySelectorAll("[data-pick-month]").forEach((b) => b.addEventListener("click", () => { selectedMonth = b.dataset.pickMonth; renderAll(); }));
    const q = sec.querySelector("#hist-q");
    q.addEventListener("input", () => {
      filters.q = q.value;
      const pos = q.selectionStart;
      renderHistory();
      const nq = document.getElementById("hist-q");
      nq.focus();
      nq.setSelectionRange(pos, pos);
    });
    [["hist-status", "status"], ["hist-process", "process"], ["hist-author", "author"]].forEach(([id, key]) => {
      sec.querySelector("#" + id).addEventListener("change", (e) => { filters[key] = e.target.value; renderHistory(); });
    });
    const clr = sec.querySelector("#hist-clear-obj");
    if (clr) clr.addEventListener("click", () => { filters.objective = "ALL"; renderHistory(); });
    sec.querySelectorAll("[data-delete-log]").forEach((btn) => btn.addEventListener("click", () => {
      if (!confirm("¿Eliminar este registro del historial? Esta acción no se puede deshacer.")) return;
      state.logs[role.id] = state.logs[role.id].filter((l) => l.id !== btn.dataset.deleteLog);
      saveState(state);
      renderAll();
    }));
    sec.querySelectorAll("[data-complete-log]").forEach((btn) => btn.addEventListener("click", () => {
      const l = state.logs[role.id].find((x) => x.id === btn.dataset.completeLog);
      if (l) { l.status = "Completada"; saveState(state); renderAll(); }
    }));
    sec.querySelector("#btn-hist-print").addEventListener("click", () => window.print());
    sec.querySelector("#btn-hist-csv").addEventListener("click", () => {
      const rows = [["Fecha", "Hora", "Responsable", "Cargo", "Subproceso", "Objetivo vinculado", "Estatus", "Horas", "Labor", "Resultado / evidencia"]];
      monthLogs(state, role.id, selectedMonth).slice().sort((a, b) => (a.ts < b.ts ? -1 : 1)).forEach((l) => {
        rows.push([fmtDate(l.ts), l.ts.slice(11, 16), l.author, role.tabName, l.process, (objById[l.objectiveId] || {}).name || "", l.status, l.hours || "", l.title, l.notes]);
      });
      downloadCsv(`brain-bitacora-${role.id}-${selectedMonth}.csv`, rows);
    });
  }

  /* ---------- Panel: Trabajo en equipo (Workflows & Handoffs) ---------- */
  function dueChip(h) {
    const st = handoffState(h);
    const cls = { success: TONE.success, warning: TONE.warning, error: TONE.error, primary: TONE.primary }[st.tone] || TONE.neutral;
    return `<span class="text-xs px-2 py-0.5 rounded font-medium whitespace-nowrap ${cls}">${st.label}</span>`;
  }

  function renderEquipo() {
    const panel = document.getElementById("panel-equipo");
    const inbox = (state.handoffs || []).filter((h) => h.to === role.id && h.status !== "Completado").sort((a, b) => (a.due < b.due ? -1 : 1));
    const sent = (state.handoffs || []).filter((h) => h.from === role.id && h.status !== "Completado").sort((a, b) => (a.due < b.due ? -1 : 1));
    const monthList = (state.handoffs || []).filter((h) => monthOf(h.created) === selectedMonth && (h.from === role.id || h.to === role.id)).sort((a, b) => (a.created < b.created ? 1 : -1));
    const hoStats = handoffStats(state, selectedMonth, role.id);
    const doneWithDates = (state.handoffs || []).filter((h) => h.to === role.id && h.status === "Completado" && h.completed && h.created);
    const avgResp = doneWithDates.length
      ? (doneWithDates.reduce((s, h) => s + Math.max(0.5, daysBetween(h.created.slice(0, 10), h.completed.slice(0, 10))), 0) / doneWithDates.length).toFixed(1)
      : "—";
    const myFlows = FLOWS.filter((f) => f.steps.some((s) => s.role === role.id));

    const taskRow = (h, mode) => {
      const other = roleById(mode === "in" ? h.from : h.to);
      return `
      <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] space-y-2">
        <div class="flex items-start justify-between gap-2">
          <p class="text-xs font-semibold leading-snug">${escapeHtml(h.title)}</p>
          ${dueChip(h)}
        </div>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)]">
          <span>${mode === "in" ? "De" : "Para"}: <a href="${other.page}#equipo" class="font-semibold text-[var(--primary)] hover:underline">${escapeHtml(other.tabName)}</a></span>
          <span>Compromiso: ${fmtDate(h.due)}</span>
          <span>Creada: ${fmtDate(h.created)}</span>
          ${h.notes ? `<span class="basis-full">${escapeHtml(h.notes)}</span>` : ""}
        </div>
        ${mode === "in" ? `
        <div class="print-hide flex items-center gap-2">
          ${h.status === "Pendiente" ? `<button type="button" data-ho-take="${escapeHtml(h.id)}" class="text-xs px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--card)] font-medium hover:border-[var(--primary)] cursor-pointer">Tomar tarea</button>` : ""}
          <button type="button" data-ho-done="${escapeHtml(h.id)}" class="text-xs px-2.5 py-1 rounded bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold hover:opacity-90 cursor-pointer">Marcar completada</button>
        </div>` : ""}
      </div>`;
    };

    panel.innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        ${statCard("Tareas recibidas (" + monthShort(selectedMonth) + ")", hoStats.total, `${hoStats.done} completadas en el mes`)}
        ${statCard("Cerradas a tiempo", hoStats.onTimePct === null ? "—" : `${hoStats.onTimePct}%`, `${hoStats.late} con retraso`, hoStats.onTimePct !== null && hoStats.onTimePct >= 80 ? "success" : "warning")}
        ${statCard("Respuesta promedio", avgResp === "—" ? "—" : `${avgResp} d`, "Histórico completado")}
        ${statCard("Pendientes actuales", inbox.length, hoStats.overdue ? `${hoStats.overdue} vencida(s)` : "En plazo", inbox.length ? (hoStats.overdue ? "error" : "warning") : "success")}
      </div>

      <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 class="text-sm font-bold">Workflows: cómo engrana este cargo con la empresa</h2>
          <p class="text-xs text-[var(--muted-foreground)]">Inicia un flujo encadenado para crear automáticamente las tareas coordinadas en los demás cargos.</p>
        </div>
        <div id="wf-launch-msg" class="hidden p-3 rounded-lg bg-[var(--success)]/15 text-[var(--success)] text-xs font-medium" role="status"></div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
          ${myFlows.map((f) => `
            <div class="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--background)] space-y-3 flex flex-col">
              <div>
                <p class="text-xs font-bold">${escapeHtml(f.name)}</p>
                <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(f.desc)}</p>
              </div>
              <ol class="flex flex-wrap items-center gap-1.5">
                ${f.steps.map((s, i) => {
                  const r = roleById(s.role);
                  const me = s.role === role.id;
                  return `<li class="flex items-center gap-1.5">
                    <a href="${r.page}#equipo" class="block px-2.5 py-1.5 rounded-lg border text-xs leading-tight ${me ? "border-[var(--primary)] bg-[var(--primary)]/10" : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]"}">
                      <span class="block font-semibold ${me ? "text-[var(--primary)]" : ""}">${escapeHtml(r.tabName)}</span>
                      <span class="block text-[var(--muted-foreground)]">${escapeHtml(s.action)}</span>
                    </a>${i < f.steps.length - 1 ? `<span class="text-[var(--muted-foreground)]" aria-hidden="true">&rarr;</span>` : ""}</li>`;
                }).join("")}
              </ol>
              <form data-wf-form="${escapeHtml(f.id)}" class="print-hide mt-auto pt-2 border-t border-[var(--border)] flex flex-col sm:flex-row gap-2">
                <input type="text" required placeholder="Nombre de colaborador o caso..." aria-label="Nombre del caso para ${escapeHtml(f.name)}" class="flex-1 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
                <button type="submit" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 cursor-pointer shrink-0">Iniciar flujo &rarr;</button>
              </form>
            </div>`).join("")}
        </div>
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div class="xl:col-span-7 space-y-6 min-w-0">
          <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-3">
            <h2 class="text-sm font-bold">Bandeja: tareas que otros cargos te entregaron (${inbox.length})</h2>
            ${inbox.length ? inbox.map((h) => taskRow(h, "in")).join("") : `<p class="text-xs text-[var(--muted-foreground)] py-4 text-center">Sin tareas pendientes. Tu bandeja está al día.</p>`}
          </div>
          <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-3">
            <h2 class="text-sm font-bold">Esperando a otros cargos (${sent.length})</h2>
            ${sent.length ? sent.map((h) => taskRow(h, "out")).join("") : `<p class="text-xs text-[var(--muted-foreground)] py-4 text-center">No tienes tareas enviadas pendientes de respuesta.</p>`}
          </div>
        </div>

        <div class="xl:col-span-5 space-y-6 min-w-0">
          <form id="handoff-form" class="print-hide bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-3">
            <h2 class="text-sm font-bold">Pedir trabajo a otro cargo</h2>
            <div>
              <label for="ho-to" class="block text-xs font-medium mb-1">Para *</label>
              <select id="ho-to" required class="${inputCls}">${ROLES.filter((r) => r.id !== role.id).map((r) => `<option value="${r.id}">${escapeHtml(r.tabName)} · ${escapeHtml(r.owner)}</option>`).join("")}</select>
            </div>
            <div>
              <label for="ho-title" class="block text-xs font-medium mb-1">¿Qué necesitas? *</label>
              <input id="ho-title" type="text" required placeholder="Ej. Alta en nómina de nuevo ingreso" class="${inputCls}" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="ho-due" class="block text-xs font-medium mb-1">Fecha compromiso *</label>
                <input id="ho-due" type="date" required value="${addDays(todayISO(), 3)}" class="${inputCls}" />
              </div>
              <div>
                <label for="ho-flow" class="block text-xs font-medium mb-1">Flujo</label>
                <select id="ho-flow" class="${inputCls}"><option value="">Sin flujo</option>${FLOWS.map((f) => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join("")}</select>
              </div>
            </div>
            <div>
              <label for="ho-notes" class="block text-xs font-medium mb-1">Detalle / documentos de apoyo</label>
              <textarea id="ho-notes" rows="2" class="${inputCls} resize-none"></textarea>
            </div>
            <button type="submit" class="w-full py-2 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer">Enviar tarea</button>
          </form>

          <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-3">
            <h2 class="text-sm font-bold">Coordinación en ${monthLabel(selectedMonth)} (${monthList.length})</h2>
            ${monthList.length ? `<ul class="space-y-2">${monthList.map((h) => {
              const f = roleById(h.from), t = roleById(h.to);
              return `<li class="text-xs flex items-start justify-between gap-2 pb-2 border-b border-[var(--border)]/60 last:border-0">
                <span><span class="font-medium">${escapeHtml(h.title)}</span><br><span class="text-[var(--muted-foreground)]">${escapeHtml(f.tabName)} &rarr; ${escapeHtml(t.tabName)} · ${fmtDate(h.created)}</span></span>
                ${dueChip(h)}</li>`;
            }).join("")}</ul>` : `<p class="text-xs text-[var(--muted-foreground)] py-3 text-center">Sin coordinación registrada en este mes.</p>`}
          </div>
        </div>
      </div>
    `;

    panel.querySelectorAll("[data-wf-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const flowId = form.dataset.wfForm;
        const subject = form.querySelector("input").value.trim();
        if (!subject) return;
        const created = triggerWorkflow(state, flowId, subject, role.owner);
        saveState(state);
        renderAll();
        const msg = document.getElementById("wf-launch-msg");
        if (msg) {
          msg.textContent = `Flujo iniciado para "${subject}": se distribuyeron ${created.length} tareas encadenadas.`;
          msg.classList.remove("hidden");
        }
      });
    });

    panel.querySelectorAll("[data-ho-take]").forEach((b) => b.addEventListener("click", () => {
      const h = state.handoffs.find((x) => x.id === b.dataset.hoTake);
      if (h) { h.status = "En curso"; saveState(state); renderAll(); }
    }));
    panel.querySelectorAll("[data-ho-done]").forEach((b) => b.addEventListener("click", () => {
      const h = state.handoffs.find((x) => x.id === b.dataset.hoDone);
      if (!h) return;
      h.status = "Completado";
      h.completed = nowTs();
      h.by = role.owner;
      addLog(state, role.id, {
        title: `Tarea recibida de ${roleById(h.from).tabName}: ${h.title}`,
        process: role.processes[0], status: "Completada", author: role.owner, hours: 0,
        notes: "Completada desde la bandeja de trabajo en equipo.", objectiveId: ""
      });
      saveState(state);
      renderAll();
    }));
    panel.querySelector("#handoff-form").addEventListener("submit", (e) => {
      e.preventDefault();
      createHandoff(state, {
        from: role.id,
        to: document.getElementById("ho-to").value,
        title: document.getElementById("ho-title").value.trim(),
        due: document.getElementById("ho-due").value,
        flow: document.getElementById("ho-flow").value,
        notes: document.getElementById("ho-notes").value.trim(),
        by: role.owner
      });
      saveState(state);
      renderAll();
    });
  }

  /* ---------- Orquestación ---------- */
  function setTab(id) {
    activeTab = id;
    history.replaceState(null, "", "#" + id);
    renderTabs();
    renderPanel(id);
  }

  function renderPanel(id) {
    if (id === "resumen") renderResumen();
    else if (id === "herramientas") renderTools();
    else if (id === "bitacora") renderHistory();
    else if (id === "equipo") renderEquipo();
  }

  function renderAll() {
    populateObjectiveSelect();
    renderMonthSelect();
    renderBanner();
    renderTabs();
    renderPanel(activeTab);
  }

  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
  document.getElementById("month-select").addEventListener("change", (e) => { selectedMonth = e.target.value; renderAll(); });
  document.getElementById("month-prev").addEventListener("click", () => {
    const months = getMonths(state, role.id).sort();
    const i = months.indexOf(selectedMonth);
    if (i > 0) { selectedMonth = months[i - 1]; renderAll(); }
  });
  document.getElementById("month-next").addEventListener("click", () => {
    const months = getMonths(state, role.id).sort();
    const i = months.indexOf(selectedMonth);
    if (i >= 0 && i < months.length - 1) { selectedMonth = months[i + 1]; renderAll(); }
  });
  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if (TABS.some((t) => t.id === h) && h !== activeTab) { activeTab = h; renderAll(); }
  });

  // Formulario de bitácora
  const authorInput = document.getElementById("labor-author");
  authorInput.value = (state.prefs && state.prefs.author && role.team.includes(state.prefs.author)) ? state.prefs.author : role.owner;
  document.getElementById("labor-date").value = todayISO();
  document.getElementById("labor-date").max = todayISO();

  document.getElementById("labor-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("labor-title").value.trim();
    if (!title) return;
    const date = document.getElementById("labor-date").value || todayISO();
    const now = new Date();
    const time = date === todayISO() ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` : "09:00";
    const author = authorInput.value.trim() || role.owner;
    const notes = document.getElementById("labor-notes").value.trim();
    addLog(state, role.id, {
      title, notes, author,
      process: document.getElementById("labor-process").value,
      status: document.getElementById("labor-status").value,
      objectiveId: document.getElementById("labor-objective").value,
      hours: Number(document.getElementById("labor-hours").value) || 0,
      ts: `${date}T${time}`
    });
    const to = document.getElementById("labor-handoff-to").value;
    if (to) {
      createHandoff(state, { from: role.id, to, title: `De ${role.tabName}: ${title}`, notes, by: author, due: addDays(todayISO(), 3) });
    }
    state.prefs.author = author;
    saveState(state);
    selectedMonth = monthOf(date);
    filters.status = "ALL"; filters.process = "ALL"; filters.author = "ALL"; filters.q = ""; filters.objective = "ALL";
    document.getElementById("labor-title").value = "";
    document.getElementById("labor-notes").value = "";
    document.getElementById("labor-hours").value = "";
    document.getElementById("labor-handoff-to").value = "";
    const msg = document.getElementById("labor-form-msg");
    msg.textContent = `Registrado en ${monthLabel(selectedMonth)}${to ? " y enviado a " + roleById(to).tabName : ""}.`;
    msg.classList.remove("hidden");
    setTimeout(() => msg.classList.add("hidden"), 3500);
    renderAll();
  });

  document.getElementById("btn-reset-demo").addEventListener("click", () => {
    if (!confirm("Se restaurarán TODOS los datos demo (bitácoras, objetivos, tareas y herramientas). ¿Continuar?")) return;
    state = resetState();
    selectedMonth = defaultMonth(state, role.id);
    renderAll();
  });
  document.getElementById("btn-export-backup").addEventListener("click", () => BD.exportStateJson());
  document.getElementById("input-import-backup").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        BD.importStateJson(String(reader.result));
        state = loadState();
        selectedMonth = defaultMonth(state, role.id);
        renderAll();
        alert("Respaldo cargado correctamente.");
      } catch (err) {
        alert("No se pudo cargar el respaldo: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  renderAll();
})();
