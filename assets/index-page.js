(function () {
  const BD = window.BRAIN_DATA;
  const {
    ROLES, escapeHtml, loadState, renderHeader, renderFooter,
    defaultMonth, monthLabel, monthShort, todayISO, fmtDate,
    monthReport, getActionItems, workflowStats
  } = BD;
  const { TOOLS, getRows } = window.BRAIN_TOOLS;

  renderHeader("home");
  renderFooter();

  const state = loadState();
  const activeMonth = defaultMonth(state);
  const rep = monthReport(state, activeMonth);
  const allActions = getActionItems(state, activeMonth);

  // Hero counters
  document.getElementById("hero-month-heading").textContent = `Pulso · ${monthLabel(activeMonth)}`;
  document.getElementById("hero-total-applicants").textContent = (state.applicants || []).length;
  document.getElementById("hero-total-actions").textContent = `${allActions.length} alertas`;
  document.getElementById("hero-total-quotes").textContent = `${(state.bienestarQuotes || []).length} cotiz.`;
  document.getElementById("hero-total-logs").textContent = `${rep.logs}`;
  document.getElementById("hero-global-index").textContent = rep.globalIndex === null
    ? "Ver KPIs globales →"
    : `Índice global: ${rep.globalIndex}% (${rep.delta === null ? "—" : (rep.delta >= 0 ? "+" : "") + rep.delta + " pts"})`;

  // Requiere tu acción
  const FILTER_DEFS = [
    { key: "ALL", label: "Todas", match: () => true },
    { key: "error", label: "Críticas", match: (i) => i.severity === "error" },
    { key: "Legal", label: "Legal / Contratos / Parafiscales", match: (i) => i.category === "Legal" },
    { key: "Coordinación", label: "Coordinación entre cargos", match: (i) => i.category === "Coordinación" },
    { key: "Objetivos", label: "Objetivos en alerta", match: (i) => i.category === "Objetivos" }
  ];
  let activeActionFilter = "ALL";

  const sevCls = {
    error: "bg-[var(--error)]/15 text-[var(--error)]",
    warning: "bg-[var(--warning)]/15 text-[var(--warning)]",
    primary: "bg-[var(--primary)]/15 text-[var(--primary)]"
  };

  function renderActionInbox() {
    document.getElementById("action-total-badge").textContent = `${allActions.length} pendientes`;
    const chipsEl = document.getElementById("action-filter-chips");
    chipsEl.innerHTML = FILTER_DEFS.map((f) => {
      const count = allActions.filter(f.match).length;
      const on = activeActionFilter === f.key;
      return `<button type="button" data-af="${f.key}" class="px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${on ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"}">${escapeHtml(f.label)} <span class="tabular-nums opacity-80">(${count})</span></button>`;
    }).join("");
    chipsEl.querySelectorAll("[data-af]").forEach((btn) => {
      btn.addEventListener("click", () => { activeActionFilter = btn.dataset.af; renderActionInbox(); });
    });

    const def = FILTER_DEFS.find((f) => f.key === activeActionFilter) || FILTER_DEFS[0];
    const filtered = allActions.filter(def.match);
    const listEl = document.getElementById("action-items-list");
    if (!filtered.length) {
      listEl.innerHTML = `<p class="text-xs text-[var(--muted-foreground)] py-8 text-center">Excelente: no hay alertas pendientes en esta categoría.</p>`;
      return;
    }
    listEl.innerHTML = filtered.slice(0, 14).map((it) => `
      <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:border-[var(--primary)]/60 transition-colors">
        <div class="min-w-0 space-y-0.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2 py-0.5 rounded text-xs font-semibold ${sevCls[it.severity] || sevCls.primary}">${escapeHtml(it.badge)}</span>
            <p class="text-xs font-semibold truncate">${escapeHtml(it.title)}</p>
          </div>
          <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(it.detail)}</p>
          <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(it.roleName)} · Titular: ${escapeHtml(it.owner)}</p>
        </div>
        <a href="${escapeHtml(it.href)}" class="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-semibold hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors shrink-0 self-start sm:self-center">Atender &rarr;</a>
      </div>`).join("") +
      (filtered.length > 14 ? `<p class="text-xs text-[var(--muted-foreground)] text-center pt-1">Mostrando 14 de ${filtered.length} alertas prioritarias. Abre cada cargo para gestionar el resto.</p>` : "");
  }

  // Quién está fuera
  function renderWhoOut() {
    const def = (TOOLS.personal || []).find((t) => t.id === "ausencias");
    const rows = def ? getRows(state, "personal", def) : [];
    const today = todayISO();
    const relevant = rows
      .filter((r) => r.fin >= today)
      .sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
    const el = document.getElementById("who-out-list");
    if (!relevant.length) {
      el.innerHTML = `<p class="text-xs text-[var(--muted-foreground)] py-4 text-center">Todo el equipo está disponible hoy.</p>`;
      return;
    }
    el.innerHTML = relevant.slice(0, 5).map((r) => {
      const isNow = r.estado === "Aprobado" && r.inicio <= today && r.fin >= today;
      const tone = r.estado === "Pendiente"
        ? "bg-[var(--warning)]/15 text-[var(--warning)]"
        : isNow
          ? (r.tipo === "Reposo médico" ? "bg-[var(--error)]/15 text-[var(--error)]" : "bg-[var(--primary)]/15 text-[var(--primary)]")
          : "bg-[var(--accent)] text-[var(--muted-foreground)]";
      const label = r.estado === "Pendiente" ? "Por aprobar" : isNow ? "Fuera hoy" : "Programada";
      return `
        <div class="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] flex items-center justify-between gap-2.5">
          <div class="min-w-0">
            <p class="text-xs font-semibold truncate">${escapeHtml(r.colaborador)}</p>
            <p class="text-xs text-[var(--muted-foreground)] truncate">${escapeHtml(r.tipo)} · ${fmtDate(r.inicio)} – ${fmtDate(r.fin)}</p>
          </div>
          <span class="px-2 py-0.5 rounded text-xs font-semibold shrink-0 ${tone}">${label}</span>
        </div>`;
    }).join("");
  }

  // Workflows activos
  function renderWorkflows() {
    document.getElementById("wf-card-subtitle").textContent = `Ejecuciones en ${monthLabel(activeMonth)}`;
    const stats = workflowStats(state, activeMonth);
    const el = document.getElementById("workflows-summary-list");
    el.innerHTML = stats.map((w) => {
      const barCol = w.completionPct >= 80 ? "var(--success)" : w.completionPct >= 50 ? "var(--warning)" : "var(--primary)";
      return `
        <a href="${(ROLES.find((r) => r.id === w.flow.steps[0].role) || ROLES[0]).page}#equipo" class="block p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] transition-colors space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold">${escapeHtml(w.flow.name)}</span>
            <span class="text-xs font-bold tabular-nums text-[var(--foreground)]">${w.completionPct}%</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
            <div class="h-full rounded-full" style="width:${w.completionPct}%; background:${barCol}"></div>
          </div>
          <div class="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>${w.done}/${w.total} pasos (${w.pending} pend.)</span>
            <span>${w.avgDays === null ? "Sin cierres" : `Prom. ${w.avgDays} d`}</span>
          </div>
        </a>`;
    }).join("");
  }

  // Avatar de iniciales
  function initials(name) {
    return String(name || "TH").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  }

  function indexBadge(idx) {
    if (idx === null) return `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--accent)] text-[var(--muted-foreground)]">Sin meta</span>`;
    if (idx >= 90) return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--success)]/15 text-[var(--success)] tabular-nums"><span class="w-1.5 h-1.5 rounded-full bg-[var(--success)]"></span>${idx}%</span>`;
    if (idx >= 75) return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--warning)]/15 text-[var(--warning)] tabular-nums"><span class="w-1.5 h-1.5 rounded-full bg-[var(--warning)]"></span>${idx}%</span>`;
    return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--error)]/15 text-[var(--error)] tabular-nums"><span class="w-1.5 h-1.5 rounded-full bg-[var(--error)]"></span>${idx}%</span>`;
  }

  // Vista 1: 9 Cargos Operativos
  function renderRolesGrid() {
    const grid = document.getElementById("modules-grid");
    grid.innerHTML = rep.roles.map((entry) => {
      const role = entry.role;
      const respMap = (state.responsibilities && state.responsibilities[role.id]) || {};
      const totalResp = role.responsibilities.length;
      const doneResp = role.responsibilities.filter((r) => respMap[r.id]).length;
      const pct = totalResp ? Math.round((doneResp / totalResp) * 100) : 0;
      const pendIn = (state.handoffs || []).filter((h) => h.to === role.id && h.status !== "Completado").length;

      return `
        <article class="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] transition-all space-y-4 flex flex-col justify-between shadow-xs hover:shadow-sm">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-[var(--primary)]">${escapeHtml(role.badge)}</span>
              ${indexBadge(entry.index)}
            </div>
            <div>
              <a href="${role.page}" class="text-base font-bold hover:text-[var(--primary)] transition-colors block">${escapeHtml(role.tabName)}</a>
              <div class="flex items-center gap-2 mt-1.5">
                <span class="w-6 h-6 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-bold inline-flex items-center justify-center shrink-0">${initials(role.owner)}</span>
                <span class="text-xs text-[var(--muted-foreground)] truncate">${escapeHtml(role.owner)} · ${escapeHtml(role.dept)}</span>
              </div>
            </div>
            <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${escapeHtml(role.desc)}</p>
          </div>

          <div class="space-y-3 pt-3 border-t border-[var(--border)]">
            <div class="grid grid-cols-3 gap-2 text-xs">
              <div>
                <p class="text-[var(--muted-foreground)]">${monthShort(activeMonth)}</p>
                <p class="font-bold tabular-nums">${entry.stats.total} lab.</p>
              </div>
              <div>
                <p class="text-[var(--muted-foreground)]">Resp.</p>
                <p class="font-bold tabular-nums">${pct}%</p>
              </div>
              <div>
                <p class="text-[var(--muted-foreground)]">Bandeja</p>
                <p class="font-bold tabular-nums ${pendIn ? "text-[var(--warning)]" : "text-[var(--success)]"}">${pendIn} pend.</p>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 pt-1">
              <a href="${role.page}#resumen" class="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--background)] text-xs font-medium hover:border-[var(--primary)] hover:text-[var(--primary)]">Objetivos</a>
              <a href="${role.page}#herramientas" class="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--background)] text-xs font-medium hover:border-[var(--primary)] hover:text-[var(--primary)]">Herramientas</a>
              <a href="${role.page}#bitacora" class="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--background)] text-xs font-medium hover:border-[var(--primary)] hover:text-[var(--primary)]">Bitácora</a>
              <a href="${role.page}#equipo" class="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--background)] text-xs font-medium hover:border-[var(--primary)] hover:text-[var(--primary)]">Equipo</a>
            </div>
          </div>
        </article>`;
    }).join("");
  }

  // Vista 2: Organigrama por Departamentos (PeopleForce style)
  function renderOrgChart() {
    const el = document.getElementById("org-chart-view");
    const byId = Object.fromEntries(rep.roles.map((e) => [e.role.id, e]));
    const depts = [
      { name: "Atracción de Talento", ids: ["ats"] },
      { name: "Gestión Humana", ids: ["personal"] },
      { name: "Compensación y Finanzas", ids: ["nomina"] },
      { name: "Desarrollo Organizacional", ids: ["formacion", "desempeno"] },
      { name: "SSL / Servicio Médico", ids: ["ssl"] },
      { name: "Relaciones Laborales", ids: ["relaciones"] },
      { name: "Bienestar Corporativo", ids: ["bienestar"] }
    ];
    const dir = byId.direccion;

    el.innerHTML = `
      <div class="flex flex-col items-center">
        <a href="direccion.html" class="w-full max-w-md p-5 rounded-xl bg-[var(--card)] border-2 border-[var(--primary)] text-center space-y-2 shadow-sm hover:shadow-md transition-shadow">
          <div class="inline-flex items-center gap-2">
            <span class="w-8 h-8 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold inline-flex items-center justify-center">${initials(dir.role.owner)}</span>
            <div class="text-left">
              <p class="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">Dirección Ejecutiva</p>
              <p class="text-sm font-bold">${escapeHtml(dir.role.owner)} · Gerencia TH y Socios</p>
            </div>
          </div>
          <div class="flex items-center justify-center gap-4 text-xs text-[var(--muted-foreground)]">
            <span>Índice global: <strong class="text-[var(--foreground)]">${rep.globalIndex === null ? "—" : rep.globalIndex + "%"}</strong></span>
            <span>${rep.logs} labores · ${rep.hours} h en ${monthShort(activeMonth)}</span>
          </div>
        </a>
        <div class="w-px h-6 bg-[var(--border)]" aria-hidden="true"></div>
        <div class="hidden lg:block w-11/12 h-px bg-[var(--border)]" aria-hidden="true"></div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        ${depts.map((dept) => {
          const members = dept.ids.map((id) => byId[id]).filter(Boolean);
          const avgIdx = members.filter((m) => m.index !== null).length
            ? Math.round(members.reduce((s, m) => s + (m.index || 0), 0) / members.filter((m) => m.index !== null).length)
            : null;
          const deptLogs = members.reduce((s, m) => s + m.stats.total, 0);
          return `
            <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3 flex flex-col">
              <div class="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
                <h3 class="text-xs font-bold uppercase tracking-wider text-[var(--foreground)]">${escapeHtml(dept.name)}</h3>
                ${indexBadge(avgIdx)}
              </div>
              <div class="space-y-2 flex-1">
                ${members.map((m) => `
                  <a href="${m.role.page}" class="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] transition-colors">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-7 h-7 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-bold inline-flex items-center justify-center shrink-0">${initials(m.role.owner)}</span>
                      <div class="min-w-0">
                        <p class="text-xs font-semibold truncate">${escapeHtml(m.role.owner)}</p>
                        <p class="text-xs text-[var(--muted-foreground)] truncate">${escapeHtml(m.role.tabName)}</p>
                      </div>
                    </div>
                    <span class="text-xs text-[var(--muted-foreground)] shrink-0 tabular-nums">${m.stats.total} lab.</span>
                  </a>`).join("")}
              </div>
              <p class="text-xs text-[var(--muted-foreground)] pt-1">${deptLogs} labores documentadas en ${monthLabel(activeMonth)}</p>
            </div>`;
        }).join("")}
      </div>
    `;
  }

  const btnRoles = document.getElementById("view-btn-roles");
  const btnOrg = document.getElementById("view-btn-org");
  const rolesEl = document.getElementById("modules-grid");
  const orgEl = document.getElementById("org-chart-view");

  function setDirectoryView(mode) {
    const isOrg = mode === "org";
    rolesEl.classList.toggle("hidden", isOrg);
    orgEl.classList.toggle("hidden", !isOrg);
    btnRoles.className = `px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${!isOrg ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`;
    btnOrg.className = `px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${isOrg ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`;
  }

  btnRoles.addEventListener("click", () => setDirectoryView("roles"));
  btnOrg.addEventListener("click", () => setDirectoryView("org"));

  renderActionInbox();
  renderWhoOut();
  renderWorkflows();
  renderRolesGrid();
  renderOrgChart();
})();
