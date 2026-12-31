(function () {
  const {
    ROLES,
    escapeHtml,
    formatUSD,
    loadState,
    saveState,
    resetState,
    statusBadgeClass,
    buildVacancyShareUrl,
    copyTextToClipboard,
    renderHeader,
    renderFooter
  } = window.BRAIN_DATA;

  const roleId = window.BRAIN_ROLE_ID || "ats";
  const role = ROLES.find(r => r.id === roleId) || ROLES[0];
  let state = loadState();

  renderHeader(role.id === "bienestar" ? "bienestar" : "modulos");
  renderFooter();

  const root = document.getElementById("role-page-root");
  if (!root) return;

  root.innerHTML = `
    <!-- Breadcrumb + Quick Role Navigation -->
    <div class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <a href="index.html" class="hover:text-[var(--foreground)] transition-colors">&larr; Volver al Inicio</a>
          <span>/</span>
          <span class="text-[var(--foreground)] font-medium">${escapeHtml(role.tabName)}</span>
        </div>
        <button id="btn-reset-demo" type="button" class="text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer">
          Restaurar datos demo
        </button>
      </div>

      <!-- Subpage Switcher Strip -->
      <nav aria-label="Navegación entre cargos" class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        ${ROLES.map(r => {
          const isCurrent = r.id === role.id;
          return `
            <a href="${r.page}" class="px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
              isCurrent
                ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]"
                : "bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"
            }">
              ${escapeHtml(r.tabName)}
            </a>
          `;
        }).join("")}
      </nav>
    </div>

    <!-- Active Role Header Banner -->
    <section class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-up">
      <div class="space-y-1 min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--primary)] text-[var(--primary-foreground)]">${escapeHtml(role.badge)}</span>
          <span class="text-xs text-[var(--muted-foreground)]">${escapeHtml(role.dept)}</span>
        </div>
        <h1 class="text-xl sm:text-2xl font-bold tracking-tight">${escapeHtml(role.title)}</h1>
        <p class="text-xs sm:text-sm text-[var(--muted-foreground)] max-w-3xl">${escapeHtml(role.desc)}</p>
      </div>
      <div class="flex items-center gap-4 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-[var(--border)]">
        <div class="text-left md:text-right">
          <p class="text-xs text-[var(--muted-foreground)]">Cumplimiento del Cargo</p>
          <p id="role-compliance-text" class="text-xl font-bold tabular-nums">0%</p>
        </div>
        <div class="w-28 h-2.5 rounded-full bg-[var(--border)] overflow-hidden">
          <div id="role-compliance-bar" class="h-full bg-[var(--primary)] transition-all duration-300" style="width: 0%"></div>
        </div>
      </div>
    </section>

    <!-- Two-Column Workspace -->
    <section class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left Column (7 cols): Responsibilities + Specialized Tool + CRM Records -->
      <div class="lg:col-span-7 space-y-6 min-w-0">

        <!-- Responsibilities Checklist -->
        <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-semibold">Control de Responsabilidades del Cargo</h2>
            <span id="resp-count" class="text-xs text-[var(--muted-foreground)] tabular-nums"></span>
          </div>
          <div id="responsibilities-list" class="space-y-2"></div>
        </div>

        <!-- Specialized Interactive Widget (ATS / Bienestar) -->
        <div id="role-specialized-widget" class="hidden"></div>

        <!-- CRM Operational Panel -->
        <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold">${escapeHtml(role.crmTitle)}</h2>
              <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(role.crmSubtitle)}</p>
            </div>
            <span class="text-xs px-2 py-0.5 rounded border border-[var(--border)] text-[var(--muted-foreground)]">${escapeHtml(role.crmTag)}</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                  ${role.crmHeaders.map(h => `<th class="py-2 pr-3 font-medium whitespace-nowrap">${h}</th>`).join("")}
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--border)]">
                ${role.crmRows.map(row => `
                  <tr class="hover:bg-[var(--background)]/60">
                    ${row.map((cell, idx) => `<td class="py-2.5 pr-3 ${idx === 0 ? "font-medium" : "text-[var(--muted-foreground)]"} whitespace-nowrap">${cell}</td>`).join("")}
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      <!-- Right Column (5 cols): Bitácora de Documentación de Labores -->
      <div class="lg:col-span-5 bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-5 min-w-0">
        <div class="border-b border-[var(--border)] pb-3">
          <h2 class="text-sm font-semibold">Bitácora de Documentación de Labores</h2>
          <p class="text-xs text-[var(--muted-foreground)] mt-0.5">
            Registra avances, evidencias y entregables diarios de este cargo.
          </p>
        </div>

        <form id="labor-form" class="space-y-3">
          <div>
            <label for="labor-title" class="block text-xs font-medium mb-1">Labor o actividad realizada *</label>
            <input id="labor-title" type="text" required placeholder="Describe la labor realizada hoy..."
              class="w-full px-3 py-2 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="labor-process" class="block text-xs font-medium mb-1">Subproceso / Área</label>
              <select id="labor-process"
                class="w-full px-3 py-2 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]">
                ${role.processes.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label for="labor-status" class="block text-xs font-medium mb-1">Estatus</label>
              <select id="labor-status"
                class="w-full px-3 py-2 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]">
                <option value="Completada">Completada</option>
                <option value="En progreso">En progreso</option>
                <option value="Pendiente revisión">Pendiente revisión</option>
              </select>
            </div>
          </div>

          <div>
            <label for="labor-notes" class="block text-xs font-medium mb-1">Evidencia, código de acta o notas</label>
            <textarea id="labor-notes" rows="2" placeholder="Ej. Expediente digital actualizado, PDF firmado adjunto..."
              class="w-full px-3 py-2 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] resize-none"></textarea>
          </div>

          <button type="submit" class="w-full py-2 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer">
            + Registrar Labor en Bitácora
          </button>
        </form>

        <div class="space-y-3 pt-2 border-t border-[var(--border)]">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold">Historial del Cargo (<span id="log-count" class="tabular-nums">0</span>)</span>
            <select id="log-filter" aria-label="Filtrar labores"
              class="px-2 py-1 rounded text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]">
              <option value="ALL">Todos los estatus</option>
              <option value="Completada">Completada</option>
              <option value="En progreso">En progreso</option>
              <option value="Pendiente revisión">Pendiente revisión</option>
            </select>
          </div>

          <div id="labor-list" class="space-y-2.5 max-h-[460px] overflow-y-auto pr-1"></div>
        </div>
      </div>
    </section>
  `;

  function renderResponsibilities() {
    const respMap = state.responsibilities[role.id] || {};
    const totalResp = role.responsibilities.length;
    const doneResp = role.responsibilities.filter(r => respMap[r.id]).length;
    const pct = totalResp ? Math.round((doneResp / totalResp) * 100) : 0;

    document.getElementById("role-compliance-text").textContent = `${pct}%`;
    document.getElementById("role-compliance-bar").style.width = `${pct}%`;
    document.getElementById("resp-count").textContent = `${doneResp}/${totalResp} completadas`;

    const respList = document.getElementById("responsibilities-list");
    respList.innerHTML = role.responsibilities.map(item => {
      const checked = !!respMap[item.id];
      return `
        <label class="flex items-start gap-3 p-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] cursor-pointer hover:border-[var(--primary)]/50 transition-colors">
          <input type="checkbox" data-resp-id="${item.id}" ${checked ? "checked" : ""} class="mt-0.5 accent-[var(--primary)] rounded" />
          <span class="text-xs leading-relaxed ${checked ? "line-through text-[var(--muted-foreground)]" : "text-[var(--foreground)]"}">
            ${escapeHtml(item.text)}
          </span>
        </label>
      `;
    }).join("");

    respList.querySelectorAll("input[type='checkbox']").forEach(cb => {
      cb.addEventListener("change", () => {
        if (!state.responsibilities[role.id]) state.responsibilities[role.id] = {};
        state.responsibilities[role.id][cb.dataset.respId] = cb.checked;
        saveState(state);
        renderResponsibilities();
      });
    });
  }

  function renderApplicantRows(applicants) {
    if (!applicants || applicants.length === 0) {
      return `<tr><td colspan="5" class="py-4 text-center text-[var(--muted-foreground)]">No se encontraron postulantes.</td></tr>`;
    }
    return applicants.map(a => `
      <tr class="hover:bg-[var(--background)]/60">
        <td class="py-2.5 pr-3">
          <p class="font-semibold">${escapeHtml(a.name)}</p>
          <p class="text-[var(--muted-foreground)]">${escapeHtml(a.phone)} · ${escapeHtml(a.email)}</p>
          <p class="text-[var(--muted-foreground)] truncate max-w-xs" title="${escapeHtml(a.cv)}">${escapeHtml(a.cv)}</p>
        </td>
        <td class="py-2.5 pr-3 whitespace-nowrap font-medium">${escapeHtml(a.vacancyTitle)}</td>
        <td class="py-2.5 pr-3 whitespace-nowrap text-[var(--muted-foreground)]">${escapeHtml(a.source)}</td>
        <td class="py-2.5 pr-3 whitespace-nowrap">
          <select data-app-status="${escapeHtml(a.id)}" class="px-2 py-1 rounded text-xs border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]">
            <option value="Recibido" ${a.status === "Recibido" ? "selected" : ""}>Recibido</option>
            <option value="En evaluación" ${a.status === "En evaluación" ? "selected" : ""}>En evaluación</option>
            <option value="Preseleccionado" ${a.status === "Preseleccionado" ? "selected" : ""}>Preseleccionado</option>
          </select>
        </td>
        <td class="py-2.5 text-right whitespace-nowrap">
          <button type="button" data-del-app="${escapeHtml(a.id)}" title="Eliminar candidato" class="text-[var(--muted-foreground)] hover:text-[var(--error)] px-1 cursor-pointer">&times;</button>
        </td>
      </tr>
    `).join("");
  }

  function bindApplicantTableActions() {
    const tbody = document.getElementById("ats-applicants-tbody");
    if (!tbody) return;
    tbody.querySelectorAll("[data-app-status]").forEach(sel => {
      sel.addEventListener("change", () => {
        const item = (state.applicants || []).find(a => a.id === sel.dataset.appStatus);
        if (item) {
          item.status = sel.value;
          saveState(state);
        }
      });
    });
    tbody.querySelectorAll("[data-del-app]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.applicants = (state.applicants || []).filter(a => a.id !== btn.dataset.delApp);
        saveState(state);
        renderSpecializedWidget();
      });
    });
  }

  function renderSpecializedWidget() {
    const container = document.getElementById("role-specialized-widget");
    if (!container) return;

    if (role.id === "ats") {
      container.className = "space-y-6";
      const vacancies = state.vacancies || [];
      const applicants = state.applicants || [];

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
            ${vacancies.map(v => `
              <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div class="min-w-0">
                  <p class="text-xs font-semibold truncate">${escapeHtml(v.title)} <span class="font-normal text-[var(--muted-foreground)]">· ${escapeHtml(v.dept)} (${escapeHtml(v.modality)})</span></p>
                  <p class="text-xs text-[var(--muted-foreground)] font-mono truncate mt-0.5">portal-empleo.html?vacante=${escapeHtml(v.id)}</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <button type="button" data-copy-vac="${escapeHtml(v.id)}" class="px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--card)] text-xs font-medium hover:border-[var(--primary)] transition-colors cursor-pointer">
                    Copiar link
                  </button>
                  <a href="portal-empleo.html?vacante=${encodeURIComponent(v.id)}" class="px-2.5 py-1 rounded bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-semibold hover:opacity-85 transition-opacity">
                    Ir a postulación
                  </a>
                </div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold">Base de Datos Digital de Postulantes (${applicants.length})</h2>
              <p class="text-xs text-[var(--muted-foreground)]">Candidatos recibidos automáticamente desde la subpágina del Portal Público.</p>
            </div>
            <input id="ats-search-applicant" type="text" placeholder="Buscar cargo o nombre..."
              class="px-2.5 py-1.5 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]" />
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                  <th class="py-2 pr-3 font-medium">Candidato / Contacto</th>
                  <th class="py-2 pr-3 font-medium">Vacante</th>
                  <th class="py-2 pr-3 font-medium">Fuente</th>
                  <th class="py-2 pr-3 font-medium">Estatus</th>
                  <th class="py-2 font-medium text-right">Acción</th>
                </tr>
              </thead>
              <tbody id="ats-applicants-tbody" class="divide-y divide-[var(--border)]">
                ${renderApplicantRows(applicants)}
              </tbody>
            </table>
          </div>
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

      container.querySelectorAll("[data-copy-vac]").forEach(btn => {
        btn.addEventListener("click", () => {
          copyTextToClipboard(buildVacancyShareUrl(btn.dataset.copyVac), btn);
        });
      });

      const searchInput = document.getElementById("ats-search-applicant");
      searchInput.addEventListener("input", () => {
        const q = searchInput.value.trim().toLowerCase();
        const filtered = (state.applicants || []).filter(a =>
          a.name.toLowerCase().includes(q) ||
          a.vacancyTitle.toLowerCase().includes(q) ||
          a.source.toLowerCase().includes(q)
        );
        document.getElementById("ats-applicants-tbody").innerHTML = renderApplicantRows(filtered);
        bindApplicantTableActions();
      });

      bindApplicantTableActions();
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
            <p class="text-xs text-[var(--muted-foreground)]">Consulta al instante cuánto costó cada evento el año pasado (ej. Navidad $7,000) y archiva cotizaciones formales sin perderlas en chats de WhatsApp.</p>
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

          <form id="bienestar-quote-form" class="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--background)] space-y-3">
            <p class="text-xs font-semibold">Archivar Nueva Cotización / Presupuesto de Evento</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input id="bq-event" type="text" required placeholder="Evento (ej. Bolsas de Navidad / Día del Niño)"
                class="px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
              <input id="bq-supplier" type="text" required placeholder="Proveedor (ej. Distribuidora Alimentos)"
                class="px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input id="bq-prev" type="number" min="0" step="1" required placeholder="Gasto Año Ant. ($)"
                class="px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]" />
              <input id="bq-curr" type="number" min="0" step="1" required placeholder="Cotización Actual ($)"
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
              <button type="submit" class="px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0">
                + Guardar Cotización
              </button>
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
                  <th class="py-2 text-right font-medium"></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--border)]">
                ${quotes.map(q => {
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
                      <td class="py-2.5 pr-2 whitespace-nowrap">
                        <span class="px-2 py-0.5 rounded font-medium ${statusBadgeClass(q.status)}">${escapeHtml(q.status)}</span>
                      </td>
                      <td class="py-2.5 text-right">
                        <button type="button" data-del-quote="${escapeHtml(q.id)}" title="Eliminar cotización" class="text-[var(--muted-foreground)] hover:text-[var(--error)] px-1 cursor-pointer">&times;</button>
                      </td>
                    </tr>
                  `;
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
        const prevYear = Number(document.getElementById("bq-prev").value) || 0;
        const currentQuote = Number(document.getElementById("bq-curr").value) || 0;
        const status = document.getElementById("bq-status").value;
        const refCode = document.getElementById("bq-ref").value.trim();
        if (!event || !supplier) return;

        state.bienestarQuotes.unshift({
          id: "bq_" + Date.now(),
          event,
          supplier,
          refCode,
          prevYear,
          currentQuote,
          status
        });
        saveState(state);
        renderSpecializedWidget();
      });

      container.querySelectorAll("[data-del-quote]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.bienestarQuotes = state.bienestarQuotes.filter(q => q.id !== btn.dataset.delQuote);
          saveState(state);
          renderSpecializedWidget();
        });
      });
      return;
    }

    container.className = "hidden";
    container.innerHTML = "";
  }

  function renderLogs() {
    const filter = document.getElementById("log-filter").value;
    const allLogs = state.logs[role.id] || [];
    const filtered = filter === "ALL" ? allLogs : allLogs.filter(l => l.status === filter);

    document.getElementById("log-count").textContent = allLogs.length;

    const list = document.getElementById("labor-list");
    if (filtered.length === 0) {
      list.innerHTML = `<p class="text-xs text-[var(--muted-foreground)] py-4 text-center">No hay labores registradas con este filtro.</p>`;
      return;
    }

    list.innerHTML = filtered.map(log => `
      <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <p class="text-xs font-semibold leading-snug">${escapeHtml(log.title)}</p>
          <button type="button" data-delete-log="${escapeHtml(log.id)}" title="Eliminar registro"
            class="text-xs text-[var(--muted-foreground)] hover:text-[var(--error)] px-1 shrink-0 cursor-pointer">&times;</button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs px-2 py-0.5 rounded font-medium ${statusBadgeClass(log.status)}">${escapeHtml(log.status)}</span>
          <span class="text-xs text-[var(--muted-foreground)]">${escapeHtml(log.process)}</span>
          <span class="text-xs text-[var(--muted-foreground)] ml-auto">${escapeHtml(log.date)}</span>
        </div>
        ${log.notes ? `<p class="text-xs text-[var(--muted-foreground)] pt-1 border-t border-[var(--border)]/60">${escapeHtml(log.notes)}</p>` : ""}
      </div>
    `).join("");

    list.querySelectorAll("[data-delete-log]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.logs[role.id] = state.logs[role.id].filter(l => l.id !== btn.dataset.deleteLog);
        saveState(state);
        renderLogs();
      });
    });
  }

  document.getElementById("labor-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const titleInput = document.getElementById("labor-title");
    const processInput = document.getElementById("labor-process");
    const statusInput = document.getElementById("labor-status");
    const notesInput = document.getElementById("labor-notes");

    const title = titleInput.value.trim();
    if (!title) return;

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    if (!state.logs[role.id]) state.logs[role.id] = [];
    state.logs[role.id].unshift({
      id: "log_" + Date.now(),
      title,
      process: processInput.value,
      status: statusInput.value,
      notes: notesInput.value.trim(),
      date: `Hoy, ${timeStr}`
    });
    saveState(state);

    titleInput.value = "";
    notesInput.value = "";
    renderLogs();
  });

  document.getElementById("log-filter").addEventListener("change", renderLogs);

  document.getElementById("btn-reset-demo").addEventListener("click", () => {
    state = resetState();
    renderResponsibilities();
    renderSpecializedWidget();
    renderLogs();
  });

  renderResponsibilities();
  renderSpecializedWidget();
  renderLogs();
})();
