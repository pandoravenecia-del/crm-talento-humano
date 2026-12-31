/* Brain — Herramientas operativas por cargo
 * Motor declarativo: cada cargo define sus tablas de trabajo (alta, edición en línea, semáforo, resumen y CSV).
 */
(function () {
  const BD = window.BRAIN_DATA;
  const { escapeHtml, formatUSD, todayISO, addDays, daysBetween, fmtDate, downloadCsv } = BD;
  const today = () => todayISO();
  const d = (n) => addDays(todayISO(), n);
  const daysTo = (iso) => (iso ? daysBetween(today(), iso) : null);

  const TONE = {
    success: "bg-[var(--success)]/15 text-[var(--success)]",
    warning: "bg-[var(--warning)]/15 text-[var(--warning)]",
    error: "bg-[var(--error)]/15 text-[var(--error)]",
    primary: "bg-[var(--primary)]/15 text-[var(--primary)]",
    neutral: "bg-[var(--accent)] text-[var(--muted-foreground)]"
  };
  const SUMMARY_TONE = {
    success: "text-[var(--success)]",
    warning: "text-[var(--warning)]",
    error: "text-[var(--error)]",
    primary: "text-[var(--primary)]",
    neutral: "text-[var(--foreground)]"
  };

  const F = {
    text: (key, label, extra) => Object.assign({ key, label, type: "text" }, extra),
    num: (key, label, extra) => Object.assign({ key, label, type: "number" }, extra),
    date: (key, label, extra) => Object.assign({ key, label, type: "date" }, extra),
    sel: (key, label, options, extra) => Object.assign({ key, label, type: "select", options }, extra),
    chk: (key, label, extra) => Object.assign({ key, label, type: "checkbox", inline: true }, extra)
  };

  const expiryBadge = (iso, okText) => {
    const n = daysTo(iso);
    if (n === null) return { text: okText || "Vigente", tone: "success" };
    if (n < 0) return { text: `Vencido hace ${-n}d`, tone: "error" };
    if (n <= 5) return { text: `Alerta 5d · ${n}d`, tone: "error" };
    if (n <= 15) return { text: `Alerta 15d · ${n}d`, tone: "warning" };
    if (n <= 30) return { text: `Alerta 30d · ${n}d`, tone: "warning" };
    return { text: okText || `Vigente · ${n}d`, tone: "success" };
  };
  const sumBy = (rows, f) => rows.reduce((s, r) => s + (Number(f(r)) || 0), 0);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  const TOOLS = {
    ats: [
      {
        id: "pipeline", title: "Pipeline de vacantes y tiempo de cobertura", subtitle: "Cada vacante recorre 9 etapas; los días se calculan solos contra el SLA de 21 días.",
        badgeLabel: "SLA 21d", entity: "vacante",
        fields: [
          F.text("cargo", "Cargo", { required: true, placeholder: "Ej. Analista de Compras" }),
          F.text("depto", "Departamento", { required: true }),
          F.date("aprobada", "Fecha aprobación", { required: true, default: () => today() }),
          F.date("cierre", "Fecha cierre", { hint: "Vacío = vacante abierta" }),
          F.sel("etapa", "Etapa actual", ["1. Requisición aprobada", "2. Publicada en Portal", "3. Preselección", "4. Entrevista TH", "5. Evaluación técnica", "6. Evaluación psicológica/médica", "7. Verificación de referencias", "8. Oferta", "9. Cubierta / Onboarding"], { inline: true })
        ],
        seed: () => [
          { cargo: "Analista Contable", depto: "Finanzas", aprobada: d(-14), cierre: "", etapa: "7. Verificación de referencias" },
          { cargo: "Coord. de Logística", depto: "Operaciones", aprobada: d(-23), cierre: "", etapa: "6. Evaluación psicológica/médica" },
          { cargo: "Ejecutivo Comercial", depto: "Ventas", aprobada: d(-11), cierre: "", etapa: "8. Oferta" },
          { cargo: "Asistente SSL", depto: "Seguridad", aprobada: d(-30), cierre: d(-14), etapa: "9. Cubierta / Onboarding" }
        ],
        badge: (r) => {
          const dias = daysBetween(r.aprobada, r.cierre || today());
          if (r.cierre) return { text: `Cubierta en ${dias}d`, tone: dias <= 21 ? "success" : "warning" };
          if (dias > 21) return { text: `${dias}d · fuera de SLA`, tone: "error" };
          if (dias > 14) return { text: `${dias}d · en riesgo`, tone: "warning" };
          return { text: `${dias}d · en plazo`, tone: "success" };
        },
        summary: (rows) => {
          const open = rows.filter((r) => !r.cierre);
          const closed = rows.filter((r) => r.cierre);
          const avgDays = closed.length ? (sumBy(closed, (r) => daysBetween(r.aprobada, r.cierre)) / closed.length).toFixed(1) : "—";
          const risk = open.filter((r) => daysBetween(r.aprobada, today()) > 14).length;
          return [
            { label: "Vacantes abiertas", value: open.length },
            { label: "Cobertura promedio (cerradas)", value: avgDays === "—" ? "—" : `${avgDays} d`, tone: avgDays !== "—" && Number(avgDays) <= 21 ? "success" : "warning" },
            { label: "En riesgo de SLA", value: risk, tone: risk ? "warning" : "success" }
          ];
        }
      }
    ],
    personal: [
      {
        id: "contratos", title: "Contratos y alertas de vencimiento (30 / 15 / 5 días)", subtitle: "El semáforo se recalcula cada día con la fecha de vencimiento.",
        badgeLabel: "Alerta", entity: "contrato",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.text("area", "Cargo / Área"),
          F.sel("tipo", "Tipo de contrato", ["Determinado", "Por obra o trabajo", "Pasantía", "Indeterminado"]),
          F.date("vence", "Vencimiento", { hint: "Vacío = indeterminado" }),
          F.num("prorrogas", "Prórrogas", { inline: true, min: 0, default: () => 0 }),
          F.sel("recaudos", "Recaudos", ["Completo", "Incompleto"], { inline: true })
        ],
        seed: () => [
          { colaborador: "María González", area: "Administración", tipo: "Determinado", vence: d(4), prorrogas: 1, recaudos: "Completo" },
          { colaborador: "Rafael Núñez", area: "Logística", tipo: "Determinado", vence: d(-2), prorrogas: 1, recaudos: "Completo" },
          { colaborador: "Carlos Pérez", area: "Almacén", tipo: "Por obra o trabajo", vence: d(12), prorrogas: 0, recaudos: "Incompleto" },
          { colaborador: "Ana Rodríguez", area: "Ventas", tipo: "Pasantía", vence: d(26), prorrogas: 0, recaudos: "Completo" },
          { colaborador: "Elena Ruiz", area: "Laboratorio", tipo: "Determinado", vence: d(47), prorrogas: 0, recaudos: "Completo" },
          { colaborador: "Luis Torres", area: "TI", tipo: "Indeterminado", vence: "", prorrogas: 0, recaudos: "Completo" }
        ],
        badge: (r) => (r.tipo === "Indeterminado" && !r.vence ? { text: "Indeterminado", tone: "neutral" } : expiryBadge(r.vence)),
        summary: (rows) => {
          const n = (f) => rows.filter((r) => r.vence && f(daysTo(r.vence))).length;
          return [
            { label: "Vencidos", value: n((x) => x < 0), tone: n((x) => x < 0) ? "error" : "success" },
            { label: "Críticos (≤ 5 días)", value: n((x) => x >= 0 && x <= 5), tone: n((x) => x >= 0 && x <= 5) ? "error" : "success" },
            { label: "Por vencer (≤ 30 días)", value: n((x) => x >= 0 && x <= 30), tone: "warning" },
            { label: "Expedientes incompletos", value: rows.filter((r) => r.recaudos !== "Completo").length, tone: "warning" }
          ];
        }
      },
      {
        id: "expedientes", title: "Checklist documental del expediente digital", subtitle: "Recaudos obligatorios por colaborador; el % de completitud alimenta el KPI de vigencia documental.",
        badgeLabel: "Completitud", entity: "expediente",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.chk("cedula", "Cédula"), F.chk("rif", "RIF"), F.chk("salud", "Cert. salud"), F.chk("titulos", "Títulos"), F.chk("ivss", "Inscr. IVSS/FAOV")
        ],
        seed: () => [
          { colaborador: "María González", cedula: true, rif: true, salud: true, titulos: true, ivss: true },
          { colaborador: "Carlos Pérez", cedula: true, rif: true, salud: false, titulos: true, ivss: true },
          { colaborador: "Ana Rodríguez", cedula: true, rif: true, salud: true, titulos: false, ivss: true },
          { colaborador: "Luis Torres", cedula: true, rif: true, salud: true, titulos: true, ivss: true }
        ],
        badge: (r) => {
          const n = ["cedula", "rif", "salud", "titulos", "ivss"].filter((k) => r[k]).length;
          return { text: `${n}/5 · ${n * 20}%`, tone: n === 5 ? "success" : n >= 4 ? "warning" : "error" };
        },
        summary: (rows) => {
          const full = rows.filter((r) => ["cedula", "rif", "salud", "titulos", "ivss"].every((k) => r[k])).length;
          const p = pct(full, rows.length);
          return [
            { label: "Expedientes completos", value: `${full}/${rows.length}` },
            { label: "Vigencia documental", value: `${p}%`, tone: p >= 98 ? "success" : p >= 75 ? "warning" : "error", hint: "Meta ≥ 98%" }
          ];
        }
      },
      {
        id: "ausencias", title: "Ausencias, vacaciones, permisos y reposos", subtitle: "Registro centralizado para alimentar la cronología mensual y el bloque «Quién está fuera» del inicio.",
        badgeLabel: "Estado", entity: "ausencia",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.text("depto", "Departamento", { placeholder: "Ej. Operaciones" }),
          F.sel("tipo", "Tipo", ["Vacaciones", "Reposo médico", "Permiso remunerado", "Licencia"]),
          F.date("inicio", "Inicio", { required: true, default: () => today() }),
          F.date("fin", "Fin", { required: true, default: () => d(2) }),
          F.sel("estado", "Estado", ["Aprobado", "Pendiente"], { inline: true })
        ],
        seed: () => [
          { colaborador: "Pedro Silva", depto: "Almacén", tipo: "Reposo médico", inicio: d(-2), fin: d(1), estado: "Aprobado" },
          { colaborador: "Ana Rodríguez", depto: "Ventas", tipo: "Vacaciones", inicio: d(-9), fin: d(-2), estado: "Aprobado" },
          { colaborador: "Luis Torres", depto: "TI", tipo: "Vacaciones", inicio: d(0), fin: d(5), estado: "Aprobado" },
          { colaborador: "Sofía Castro", depto: "Administración", tipo: "Permiso remunerado", inicio: d(-14), fin: d(-13), estado: "Aprobado" },
          { colaborador: "Carlos Pérez", depto: "Almacén", tipo: "Vacaciones", inicio: d(4), fin: d(10), estado: "Pendiente" }
        ],
        badge: (r) => {
          if (r.estado === "Pendiente") return { text: "Pendiente aprobación", tone: "warning" };
          const now = today();
          if (r.inicio <= now && r.fin >= now) return { text: "Ausente hoy", tone: r.tipo === "Reposo médico" ? "error" : "primary" };
          if (r.inicio > now) return { text: "Programada", tone: "neutral" };
          return { text: "Completada", tone: "success" };
        },
        summary: (rows) => {
          const now = today();
          const active = rows.filter((r) => r.estado === "Aprobado" && r.inicio <= now && r.fin >= now).length;
          const pending = rows.filter((r) => r.estado === "Pendiente").length;
          const totalDays = sumBy(rows, (r) => Math.max(1, daysBetween(r.inicio, r.fin) + 1));
          return [
            { label: "Ausentes hoy", value: active, tone: active ? "primary" : "success" },
            { label: "Pendientes de aprobar", value: pending, tone: pending ? "warning" : "success" },
            { label: "Días totales registrados", value: `${totalDays} d` }
          ];
        }
      }
    ],
    nomina: [
      {
        id: "obligaciones", title: "Calendario de obligaciones legales", subtitle: "IVSS, FAOV, INCES y MINTRA con fecha límite y monto; nada se paga ni declara fuera de lapso.",
        badgeLabel: "Estado legal", entity: "obligación",
        fields: [
          F.sel("ente", "Ente", ["IVSS", "FAOV", "INCES", "MINTRA", "ISLR (retenciones)"]),
          F.text("periodo", "Período", { required: true, placeholder: "Ej. Dic 2026 / T4 2026" }),
          F.date("vence", "Fecha límite", { required: true }),
          F.num("monto", "Monto USD", { min: 0, prefix: "$" }),
          F.sel("estatus", "Estatus", ["Pendiente", "Declarado", "Pagado"], { inline: true })
        ],
        seed: () => [
          { ente: "IVSS", periodo: "Mes en curso", vence: d(6), monto: 3120, estatus: "Pendiente" },
          { ente: "FAOV", periodo: "Mes en curso", vence: d(5), monto: 1840, estatus: "Pendiente" },
          { ente: "INCES", periodo: "Trimestre", vence: d(20), monto: 960, estatus: "Declarado" },
          { ente: "MINTRA", periodo: "Trimestre", vence: d(14), monto: 0, estatus: "Pendiente" },
          { ente: "IVSS", periodo: "Mes anterior", vence: d(-24), monto: 3050, estatus: "Pagado" }
        ],
        badge: (r) => {
          if (r.estatus === "Pagado") return { text: "Pagado", tone: "success" };
          const n = daysTo(r.vence);
          if (n < 0) return { text: `Vencido hace ${-n}d`, tone: "error" };
          if (r.estatus === "Declarado") return { text: "Declarado · por pagar", tone: "primary" };
          if (n <= 5) return { text: `Vence en ${n}d`, tone: "error" };
          if (n <= 10) return { text: `Vence en ${n}d`, tone: "warning" };
          return { text: "En plazo", tone: "neutral" };
        },
        summary: (rows) => {
          const open = rows.filter((r) => r.estatus !== "Pagado");
          const over = open.filter((r) => daysTo(r.vence) < 0).length;
          return [
            { label: "Obligaciones abiertas", value: open.length },
            { label: "Vencidas", value: over, tone: over ? "error" : "success" },
            { label: "Monto por pagar", value: formatUSD(sumBy(open, (r) => r.monto)), tone: "warning" }
          ];
        }
      },
      {
        id: "novedades", title: "Novedades de la quincena", subtitle: "Horas extras, feriados, comisiones, viáticos y reposos: nada entra a nómina sin aprobación.",
        badgeLabel: "Aprobación", entity: "novedad",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.sel("tipo", "Concepto", ["Horas extras", "Feriado trabajado", "Comisión", "Viático", "Bono", "Reposo médico"]),
          F.num("monto", "Monto USD", { min: 0, prefix: "$" }),
          F.sel("quincena", "Quincena", ["1ra", "2da"]),
          F.chk("aprobada", "Aprobada")
        ],
        seed: () => [
          { colaborador: "Carlos Pérez", tipo: "Horas extras", monto: 96, quincena: "2da", aprobada: true },
          { colaborador: "Ana Rodríguez", tipo: "Comisión", monto: 340, quincena: "2da", aprobada: true },
          { colaborador: "Luis Torres", tipo: "Viático", monto: 60, quincena: "2da", aprobada: true },
          { colaborador: "José Martínez", tipo: "Feriado trabajado", monto: 78, quincena: "2da", aprobada: false },
          { colaborador: "Pedro Silva", tipo: "Reposo médico", monto: 0, quincena: "2da", aprobada: false }
        ],
        badge: (r) => (r.aprobada ? { text: "Aprobada", tone: "success" } : { text: "Por aprobar", tone: "warning" }),
        summary: (rows) => [
          { label: "Total novedades", value: formatUSD(sumBy(rows, (r) => r.monto)) },
          { label: "Por aprobar", value: rows.filter((r) => !r.aprobada).length, tone: rows.some((r) => !r.aprobada) ? "warning" : "success" }
        ]
      },
      {
        id: "salarial", title: "Historial salarial", subtitle: "Ajustes con fecha efectiva, motivo y % de aumento calculado.",
        badgeLabel: "Aumento", entity: "ajuste",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.date("efectiva", "Fecha efectiva", { required: true, default: () => today() }),
          F.num("anterior", "Salario anterior USD", { min: 0, required: true }),
          F.num("nuevo", "Salario nuevo USD", { min: 0, required: true }),
          F.sel("motivo", "Motivo", ["Ajuste general", "Mérito", "Promoción", "Contratación colectiva"])
        ],
        seed: () => [
          { colaborador: "Sofía Castro", efectiva: d(-62), anterior: 640, nuevo: 700, motivo: "Mérito" },
          { colaborador: "Ana Rodríguez", efectiva: d(-40), anterior: 520, nuevo: 560, motivo: "Ajuste general" },
          { colaborador: "Luis Torres", efectiva: d(-15), anterior: 900, nuevo: 1050, motivo: "Promoción" }
        ],
        badge: (r) => {
          const p = r.anterior ? (((r.nuevo - r.anterior) / r.anterior) * 100).toFixed(1) : "0.0";
          return { text: `${p > 0 ? "+" : ""}${p}%`, tone: p > 0 ? "primary" : "neutral" };
        },
        summary: (rows) => [{ label: "Ajustes registrados", value: rows.length }, { label: "Impacto mensual", value: formatUSD(sumBy(rows, (r) => r.nuevo - r.anterior)), tone: "warning" }]
      }
    ],
    formacion: [
      {
        id: "plan", title: "Plan anual de formación", subtitle: "Asignados vs. completados por curso; el cumplimiento ponderado por horas se calcula solo.",
        badgeLabel: "Avance", entity: "curso",
        fields: [
          F.text("curso", "Curso", { required: true }),
          F.sel("tipo", "Tipo", ["SSL", "Técnica", "Habilidades blandas", "Inducción"]),
          F.num("horas", "Horas", { min: 1, required: true }),
          F.num("asignados", "Asignados", { min: 0, required: true }),
          F.num("completados", "Completados", { min: 0, inline: true, default: () => 0 }),
          F.date("fecha", "Fecha programada")
        ],
        seed: () => [
          { curso: "Ergonomía y uso de EPP", tipo: "SSL", horas: 4, asignados: 32, completados: 32, fecha: d(-20) },
          { curso: "Excel financiero avanzado", tipo: "Técnica", horas: 12, asignados: 8, completados: 5, fecha: d(-5) },
          { curso: "Liderazgo situacional", tipo: "Habilidades blandas", horas: 8, asignados: 6, completados: 0, fecha: d(18) },
          { curso: "Inducción corporativa Q4", tipo: "Inducción", horas: 3, asignados: 4, completados: 4, fecha: d(-8) },
          { curso: "Primeros auxilios", tipo: "SSL", horas: 8, asignados: 12, completados: 0, fecha: d(25) }
        ],
        badge: (r) => {
          const p = pct(r.completados, r.asignados);
          if (p >= 100) return { text: "Completado 100%", tone: "success" };
          if (r.fecha && r.fecha < today() && p < 100) return { text: `Atrasado · ${p}%`, tone: "error" };
          if (p > 0) return { text: `En curso · ${p}%`, tone: "primary" };
          return { text: "Programado", tone: "neutral" };
        },
        summary: (rows) => {
          const exec = sumBy(rows, (r) => r.horas * r.completados);
          const plan = sumBy(rows, (r) => r.horas * r.asignados);
          const p = pct(exec, plan);
          return [
            { label: "Cumplimiento (horas)", value: `${p}%`, tone: p >= 90 ? "success" : p >= 75 ? "warning" : "error", hint: "Meta ≥ 90%" },
            { label: "Horas ejecutadas", value: `${exec} h` },
            { label: "Horas planificadas", value: `${plan} h` }
          ];
        }
      },
      {
        id: "certificados", title: "Certificados y evaluación de eficacia", subtitle: "Un curso solo cuenta como cerrado con certificado cargado y eficacia medida.",
        badgeLabel: "Cierre", entity: "certificado",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.text("curso", "Curso", { required: true }),
          F.chk("certificado", "Certificado cargado"),
          F.sel("eficacia", "Eficacia", ["Pendiente", "Eficaz", "No eficaz"], { inline: true })
        ],
        seed: () => [
          { colaborador: "José Martínez", curso: "Ergonomía y uso de EPP", certificado: true, eficacia: "Eficaz" },
          { colaborador: "Pedro Silva", curso: "Ergonomía y uso de EPP", certificado: true, eficacia: "Eficaz" },
          { colaborador: "Sofía Castro", curso: "Excel financiero avanzado", certificado: true, eficacia: "Pendiente" },
          { colaborador: "Ana Rodríguez", curso: "Excel financiero avanzado", certificado: false, eficacia: "Pendiente" },
          { colaborador: "Luis Torres", curso: "Inducción corporativa Q4", certificado: true, eficacia: "No eficaz" }
        ],
        badge: (r) => {
          if (!r.certificado) return { text: "Falta certificado", tone: "warning" };
          if (r.eficacia === "Eficaz") return { text: "Cerrado", tone: "success" };
          if (r.eficacia === "No eficaz") return { text: "Reforzar curso", tone: "error" };
          return { text: "Medir eficacia", tone: "primary" };
        },
        summary: (rows) => [
          { label: "Cursos cerrados", value: `${rows.filter((r) => r.certificado && r.eficacia === "Eficaz").length}/${rows.length}` },
          { label: "Certificados pendientes", value: rows.filter((r) => !r.certificado).length, tone: rows.some((r) => !r.certificado) ? "warning" : "success" }
        ]
      }
    ],
    desempeno: [
      {
        id: "evaluaciones", title: "Evaluaciones de desempeño del ciclo", subtitle: "Cobertura y puntaje por colaborador (escala 1.0 – 5.0).",
        badgeLabel: "Resultado", entity: "evaluación",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.text("depto", "Departamento"),
          F.sel("metodo", "Metodología", ["90°", "180°", "360°"]),
          F.num("puntaje", "Puntaje", { min: 0, max: 5, step: "0.1", inline: true, default: () => 0 }),
          F.sel("estado", "Estado", ["Pendiente", "Realizada", "Calibrada"], { inline: true })
        ],
        seed: () => [
          { colaborador: "Sofía Castro", depto: "Finanzas", metodo: "180°", puntaje: 4.6, estado: "Calibrada" },
          { colaborador: "Ricardo Soto", depto: "Finanzas", metodo: "180°", puntaje: 4.1, estado: "Calibrada" },
          { colaborador: "Carlos Pérez", depto: "Operaciones", metodo: "90°", puntaje: 3.6, estado: "Realizada" },
          { colaborador: "Jorge Díaz", depto: "Operaciones", metodo: "90°", puntaje: 3.1, estado: "Realizada" },
          { colaborador: "Alejandro Rivas", depto: "Gerencia", metodo: "360°", puntaje: 4.5, estado: "Realizada" },
          { colaborador: "Mariela Quintero", depto: "Supervisión", metodo: "360°", puntaje: 0, estado: "Pendiente" }
        ],
        badge: (r) => {
          if (r.estado === "Pendiente") return { text: "Pendiente", tone: "warning" };
          if (r.puntaje >= 4.5) return { text: "Referente", tone: "success" };
          if (r.puntaje >= 4.0) return { text: "Supera expectativas", tone: "success" };
          if (r.puntaje >= 3.5) return { text: "Cumple expectativas", tone: "primary" };
          if (r.puntaje >= 3.0) return { text: "En desarrollo", tone: "warning" };
          return { text: "Necesita apoyo", tone: "error" };
        },
        summary: (rows) => {
          const done = rows.filter((r) => r.estado !== "Pendiente");
          const avg = done.length ? (sumBy(done, (r) => r.puntaje) / done.length).toFixed(2) : "—";
          const c = pct(done.length, rows.length);
          return [
            { label: "Cobertura del ciclo", value: `${c}%`, tone: c >= 95 ? "success" : c >= 75 ? "warning" : "error", hint: "Meta ≥ 95%" },
            { label: "Puntaje promedio", value: avg === "—" ? "—" : `${avg} / 5` }
          ];
        }
      },
      {
        id: "pdi", title: "Planes de Desarrollo Individual (PDI)", subtitle: "Cada brecha detectada se convierte en una acción con fecha y avance medible.",
        badgeLabel: "Avance", entity: "PDI",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.text("competencia", "Competencia a desarrollar", { required: true }),
          F.text("accion", "Acción / curso"),
          F.date("limite", "Fecha límite", { required: true }),
          F.num("avance", "Avance %", { min: 0, max: 100, inline: true, default: () => 0 })
        ],
        seed: () => [
          { colaborador: "Jorge Díaz", competencia: "Planificación", accion: "Curso de gestión de inventarios", limite: d(30), avance: 20 },
          { colaborador: "Carlos Pérez", competencia: "Seguridad operativa", accion: "Taller de EPP (L&D)", limite: d(10), avance: 70 },
          { colaborador: "Ricardo Soto", competencia: "Excel financiero", accion: "Excel financiero avanzado", limite: d(-4), avance: 55 },
          { colaborador: "Mariela Quintero", competencia: "Liderazgo", accion: "Liderazgo situacional", limite: d(45), avance: 0 },
          { colaborador: "Sofía Castro", competencia: "Reportería", accion: "Power BI básico", limite: d(-20), avance: 100 }
        ],
        badge: (r) => {
          if (r.avance >= 100) return { text: "Completado", tone: "success" };
          if (r.limite < today()) return { text: "Vencido", tone: "error" };
          return { text: `${r.avance}% · en curso`, tone: r.avance >= 50 ? "primary" : "warning" };
        },
        summary: (rows) => {
          const ok = rows.filter((r) => r.avance >= 50).length;
          const p = pct(ok, rows.length);
          return [
            { label: "PDI con avance ≥ 50%", value: `${p}%`, tone: p >= 80 ? "success" : "warning", hint: "Meta ≥ 80%" },
            { label: "PDI vencidos", value: rows.filter((r) => r.avance < 100 && r.limite < today()).length, tone: "error" }
          ];
        }
      },
      {
        id: "clima", title: "Pulso de clima y riesgos psicosociales", subtitle: "Resultados anónimos por dimensión; con menos de 5 respuestas no se muestra el riesgo para proteger la identidad.",
        badgeLabel: "Riesgo", entity: "dimensión",
        fields: [
          F.sel("dimension", "Dimensión", ["Liderazgo", "Comunicación", "Carga de trabajo", "Reconocimiento", "Relaciones", "Seguridad psicosocial"]),
          F.num("puntaje", "Puntaje (1–5)", { min: 1, max: 5, step: "0.1", required: true }),
          F.num("respuestas", "Respuestas", { min: 0, required: true })
        ],
        seed: () => [
          { dimension: "Liderazgo", puntaje: 4.1, respuestas: 42 },
          { dimension: "Comunicación", puntaje: 3.6, respuestas: 42 },
          { dimension: "Carga de trabajo", puntaje: 2.9, respuestas: 42 },
          { dimension: "Reconocimiento", puntaje: 3.4, respuestas: 41 },
          { dimension: "Relaciones", puntaje: 4.3, respuestas: 42 },
          { dimension: "Seguridad psicosocial", puntaje: 3.9, respuestas: 3 }
        ],
        badge: (r) => {
          if (r.respuestas < 5) return { text: "Muestra insuficiente", tone: "neutral" };
          if (r.puntaje < 3) return { text: "Riesgo alto", tone: "error" };
          if (r.puntaje < 3.8) return { text: "Riesgo medio", tone: "warning" };
          return { text: "Saludable", tone: "success" };
        },
        summary: (rows) => {
          const valid = rows.filter((r) => r.respuestas >= 5);
          const avg = valid.length ? (sumBy(valid, (r) => r.puntaje) / valid.length) : null;
          const enps = avg === null ? null : Math.round((avg - 3) * 48);
          return [
            { label: "Índice de clima", value: avg === null ? "—" : `${avg.toFixed(2)} / 5` },
            { label: "eNPS estimado", value: enps === null ? "—" : `${enps >= 0 ? "+" : ""}${enps}`, tone: enps === null ? "neutral" : enps >= 20 ? "success" : enps >= 0 ? "warning" : "error", hint: enps === null ? "" : enps >= 20 ? "Zona saludable" : "Por fortalecer" },
            { label: "Dimensiones en riesgo alto", value: valid.filter((r) => r.puntaje < 3).length, tone: valid.some((r) => r.puntaje < 3) ? "error" : "success" }
          ];
        }
      }
    ],
    ssl: [
      {
        id: "epp", title: "Dotación de EPP y uniformes", subtitle: "Entrega con firma de recepción y renovación programada.",
        badgeLabel: "Vigencia", entity: "entrega",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.text("item", "EPP / Uniforme", { required: true }),
          F.text("talla", "Talla"),
          F.date("entrega", "Fecha de entrega", { default: () => today() }),
          F.date("renovacion", "Próxima renovación", { required: true }),
          F.chk("firmado", "Firmado")
        ],
        seed: () => [
          { colaborador: "José Martínez", item: "Botas de seguridad", talla: "42", entrega: d(-170), renovacion: d(10), firmado: true },
          { colaborador: "Pedro Silva", item: "Guantes anticorte", talla: "M", entrega: d(-30), renovacion: d(150), firmado: true },
          { colaborador: "Elena Ruiz", item: "Bata de laboratorio", talla: "S", entrega: d(-370), renovacion: d(-5), firmado: true },
          { colaborador: "Carlos Pérez", item: "Casco y lentes", talla: "Única", entrega: d(-10), renovacion: d(355), firmado: false }
        ],
        badge: (r) => {
          if (!r.firmado) return { text: "Sin firma de recepción", tone: "warning" };
          const n = daysTo(r.renovacion);
          if (n < 0) return { text: `Vencido hace ${-n}d`, tone: "error" };
          if (n <= 15) return { text: `Renovar en ${n}d`, tone: "warning" };
          return { text: "Vigente", tone: "success" };
        },
        summary: (rows) => {
          const ok = rows.filter((r) => r.firmado && daysTo(r.renovacion) >= 0).length;
          const p = pct(ok, rows.length);
          return [
            { label: "Dotación vigente y firmada", value: `${p}%`, tone: p >= 100 ? "success" : p >= 75 ? "warning" : "error", hint: "Meta 100%" },
            { label: "Renovaciones ≤ 15 días", value: rows.filter((r) => daysTo(r.renovacion) >= 0 && daysTo(r.renovacion) <= 15).length, tone: "warning" }
          ];
        }
      },
      {
        id: "incidentes", title: "Registro de incidentes y accidentes", subtitle: "Cada evento requiere medida correctiva y cierre documentado.",
        badgeLabel: "Estatus", entity: "evento",
        fields: [
          F.date("fecha", "Fecha", { required: true, default: () => today() }),
          F.text("colaborador", "Colaborador", { required: true }),
          F.sel("tipo", "Tipo", ["Incidente sin lesión", "Accidente leve", "Accidente con reposo"]),
          F.num("reposo", "Días de reposo", { min: 0, default: () => 0 }),
          F.text("medida", "Medida correctiva"),
          F.sel("estado", "Estado", ["Abierta", "Cerrada"], { inline: true })
        ],
        seed: () => [
          { fecha: d(-9), colaborador: "Pedro Silva", tipo: "Accidente leve", reposo: 2, medida: "Guante anticorte obligatorio en Almacén", estado: "Cerrada" },
          { fecha: d(-41), colaborador: "José Martínez", tipo: "Incidente sin lesión", reposo: 0, medida: "Señalización de montacargas", estado: "Cerrada" },
          { fecha: d(-73), colaborador: "Luis Torres", tipo: "Accidente con reposo", reposo: 5, medida: "Revisión de ergonomía del puesto", estado: "Cerrada" }
        ],
        badge: (r) => (r.estado === "Cerrada" ? { text: "Cerrada", tone: "success" } : { text: "Medida abierta", tone: "error" }),
        summary: (rows) => {
          const rep = rows.filter((r) => r.tipo === "Accidente con reposo").map((r) => r.fecha).sort();
          const last = rep.length ? rep[rep.length - 1] : null;
          return [
            { label: "Días sin accidente con reposo", value: last ? `${daysBetween(last, today())} d` : "Sin registros", tone: "success" },
            { label: "Medidas abiertas", value: rows.filter((r) => r.estado === "Abierta").length, tone: rows.some((r) => r.estado === "Abierta") ? "error" : "success" },
            { label: "Días de reposo acumulados", value: sumBy(rows, (r) => r.reposo) }
          ];
        }
      },
      {
        id: "medica", title: "Vigilancia médica ocupacional", subtitle: "Exámenes de preingreso, periódicos y de egreso con vencimiento controlado.",
        badgeLabel: "Estatus", entity: "examen",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.sel("tipo", "Examen", ["Preingreso", "Periódico", "Egreso"]),
          F.date("vence", "Vence / se debe realizar", { required: true }),
          F.sel("estado", "Estado", ["Vigente", "Cita programada", "Pendiente"], { inline: true })
        ],
        seed: () => [
          { colaborador: "Elena Ruiz", tipo: "Periódico", vence: d(-5), estado: "Pendiente" },
          { colaborador: "Carlos Pérez", tipo: "Periódico", vence: d(12), estado: "Cita programada" },
          { colaborador: "Asistente SSL (nuevo)", tipo: "Preingreso", vence: d(3), estado: "Cita programada" },
          { colaborador: "José Martínez", tipo: "Periódico", vence: d(210), estado: "Vigente" }
        ],
        badge: (r) => {
          const n = daysTo(r.vence);
          if (r.estado === "Vigente") return { text: "Vigente", tone: "success" };
          if (n < 0) return { text: `Vencido hace ${-n}d`, tone: "error" };
          if (n <= 15) return { text: `Vence en ${n}d`, tone: "warning" };
          return { text: r.estado, tone: "neutral" };
        },
        summary: (rows) => {
          const ok = rows.filter((r) => r.estado === "Vigente" || daysTo(r.vence) >= 0).length;
          const p = pct(ok, rows.length);
          return [{ label: "Exámenes al día", value: `${p}%`, tone: p >= 95 ? "success" : p >= 75 ? "warning" : "error", hint: "Meta ≥ 95%" }];
        }
      }
    ],
    relaciones: [
      {
        id: "disciplina", title: "Control disciplinario, permisos y actas", subtitle: "Cada caso con respaldo documental y acta firmada.",
        badgeLabel: "Respaldo", entity: "caso",
        fields: [
          F.date("fecha", "Fecha", { required: true, default: () => today() }),
          F.text("colaborador", "Colaborador", { required: true }),
          F.sel("tipo", "Tipo", ["Amonestación verbal", "Amonestación escrita", "Felicitación", "Permiso", "Acta / otro"]),
          F.text("detalle", "Detalle", { required: true }),
          F.chk("firmada", "Acta firmada")
        ],
        seed: () => [
          { fecha: d(-3), colaborador: "Jorge Díaz", tipo: "Amonestación escrita", detalle: "Inasistencia injustificada", firmada: true },
          { fecha: d(-8), colaborador: "Sofía Castro", tipo: "Felicitación", detalle: "Cierre fiscal sin errores", firmada: true },
          { fecha: d(-1), colaborador: "Raúl Méndez", tipo: "Permiso", detalle: "Trámite personal (media jornada)", firmada: false }
        ],
        badge: (r) => {
          if (!r.firmada) return { text: "Falta firma", tone: "warning" };
          if (r.tipo === "Felicitación") return { text: "Reconocimiento", tone: "success" };
          return { text: "Respaldado", tone: "primary" };
        },
        summary: (rows) => [
          { label: "Casos registrados", value: rows.length },
          { label: "Sin acta firmada", value: rows.filter((r) => !r.firmada).length, tone: rows.some((r) => !r.firmada) ? "warning" : "success" }
        ]
      },
      {
        id: "offboarding", title: "Offboarding: paz y salvo y liquidación", subtitle: "La liquidación se libera solo cuando los 4 requisitos están cumplidos.",
        badgeLabel: "Liquidación", entity: "egreso",
        fields: [
          F.text("colaborador", "Colaborador", { required: true }),
          F.date("egreso", "Fecha de egreso", { required: true, default: () => today() }),
          F.sel("motivo", "Motivo", ["Renuncia", "Despido justificado", "Fin de contrato", "Mutuo acuerdo"]),
          F.chk("entrevista", "Entrevista salida"), F.chk("equipos", "Equipos devueltos"), F.chk("accesos", "Accesos cerrados"), F.chk("firma", "Firma Finanzas")
        ],
        seed: () => [
          { colaborador: "Raúl Méndez", egreso: d(-4), motivo: "Renuncia", entrevista: true, equipos: true, accesos: true, firma: false },
          { colaborador: "Lucía Peña", egreso: d(-33), motivo: "Fin de contrato", entrevista: true, equipos: true, accesos: true, firma: true }
        ],
        badge: (r) => {
          const faltan = [["entrevista", "entrevista"], ["equipos", "equipos"], ["accesos", "accesos"], ["firma", "firma Finanzas"]].filter((x) => !r[x[0]]).map((x) => x[1]);
          if (!faltan.length) return { text: "Liquidación liberable", tone: "success" };
          const dias = daysBetween(r.egreso, today());
          return { text: `Bloqueada · falta ${faltan.join(", ")}`, tone: dias > 5 ? "error" : "warning" };
        },
        summary: (rows) => {
          const ok = rows.filter((r) => r.entrevista && r.equipos && r.accesos && r.firma).length;
          return [
            { label: "Egresos con paz y salvo completo", value: `${pct(ok, rows.length)}%`, tone: ok === rows.length ? "success" : "warning", hint: "Meta 100%" },
            { label: "Liquidaciones bloqueadas", value: rows.length - ok, tone: rows.length - ok ? "warning" : "success" }
          ];
        }
      }
    ],
    bienestar: [
      {
        id: "calendario", title: "Calendario anual de eventos y actas de entrega", subtitle: "Presupuesto vs. ejecutado por evento y confirmación de entrega con acta.",
        badgeLabel: "Ejecución", entity: "evento",
        fields: [
          F.text("evento", "Evento / beneficio", { required: true }),
          F.sel("mes", "Mes objetivo", ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]),
          F.num("alcance", "Beneficiarios", { min: 0 }),
          F.num("presupuesto", "Presupuesto USD", { min: 0, prefix: "$" }),
          F.num("ejecutado", "Ejecutado USD", { min: 0, prefix: "$", inline: true, default: () => 0 }),
          F.chk("acta", "Acta de entrega")
        ],
        seed: () => [
          { evento: "Fiesta Día del Trabajador", mes: "Mayo", alcance: 68, presupuesto: 2950, ejecutado: 2950, acta: true },
          { evento: "Obsequio Día de las Madres", mes: "Mayo", alcance: 34, presupuesto: 1420, ejecutado: 1420, acta: true },
          { evento: "Obsequio Día del Padre", mes: "Junio", alcance: 31, presupuesto: 1250, ejecutado: 1250, acta: true },
          { evento: "Útiles escolares", mes: "Septiembre", alcance: 29, presupuesto: 1580, ejecutado: 1580, acta: false },
          { evento: "Evento y bolsas de Navidad", mes: "Diciembre", alcance: 68, presupuesto: 7450, ejecutado: 7450, acta: false }
        ],
        badge: (r) => {
          if (r.ejecutado > r.presupuesto) return { text: "Sobre presupuesto", tone: "error" };
          if (r.ejecutado >= r.presupuesto && r.acta) return { text: "Ejecutado y documentado", tone: "success" };
          if (r.ejecutado >= r.presupuesto) return { text: "Falta acta de entrega", tone: "warning" };
          return { text: `${pct(r.ejecutado, r.presupuesto)}% ejecutado`, tone: "primary" };
        },
        summary: (rows) => [
          { label: "Presupuesto anual", value: formatUSD(sumBy(rows, (r) => r.presupuesto)) },
          { label: "Ejecutado", value: formatUSD(sumBy(rows, (r) => r.ejecutado)) },
          { label: "Sin acta de entrega", value: rows.filter((r) => r.ejecutado >= r.presupuesto && !r.acta).length, tone: "warning" }
        ]
      }
    ],
    direccion: [
      {
        id: "aprobaciones", title: "Solicitudes y aprobaciones de Gerencia", subtitle: "Tiempo máximo de respuesta: 72 horas.",
        badgeLabel: "Respuesta", entity: "solicitud",
        fields: [
          F.text("solicitud", "Solicitud", { required: true }),
          F.sel("area", "Área solicitante", ["Reclutamiento", "Personal", "Nómina", "Formación", "Desempeño", "SSL", "Relaciones", "Bienestar"]),
          F.num("monto", "Monto USD", { min: 0, prefix: "$" }),
          F.date("fecha", "Fecha solicitud", { required: true, default: () => today() }),
          F.sel("decision", "Decisión", ["Pendiente", "Aprobada", "Rechazada"], { inline: true })
        ],
        seed: () => [
          { solicitud: "Presupuesto evento y bolsas de Navidad", area: "Bienestar", monto: 7450, fecha: d(-24), decision: "Aprobada" },
          { solicitud: "Requisición Analista de Compras", area: "Reclutamiento", monto: 0, fecha: d(-1), decision: "Pendiente" },
          { solicitud: "Ajuste salarial Operaciones (3 cargos)", area: "Nómina", monto: 420, fecha: d(-5), decision: "Pendiente" }
        ],
        badge: (r) => {
          if (r.decision === "Aprobada") return { text: "Aprobada", tone: "success" };
          if (r.decision === "Rechazada") return { text: "Rechazada", tone: "neutral" };
          const n = daysBetween(r.fecha, today());
          return n > 3 ? { text: `Sin respuesta · ${n}d`, tone: "error" } : { text: `En espera · ${n}d`, tone: "warning" };
        },
        summary: (rows) => [
          { label: "Pendientes", value: rows.filter((r) => r.decision === "Pendiente").length, tone: "warning" },
          { label: "Fuera de 72h", value: rows.filter((r) => r.decision === "Pendiente" && daysBetween(r.fecha, today()) > 3).length, tone: "error" }
        ]
      },
      {
        id: "comite", title: "Acuerdos del Comité Ejecutivo", subtitle: "Cada acuerdo con responsable y fecha de cierre.",
        badgeLabel: "Plazo", entity: "acuerdo",
        fields: [
          F.text("acuerdo", "Acuerdo", { required: true }),
          F.text("responsable", "Responsable", { required: true }),
          F.date("vence", "Fecha compromiso", { required: true }),
          F.sel("estado", "Estado", ["Abierto", "Cerrado"], { inline: true })
        ],
        seed: () => [
          { acuerdo: "Regularizar FAOV y planilla MINTRA antes del cierre", responsable: "Jesús Alarcón", vence: d(5), estado: "Abierto" },
          { acuerdo: "Renovar contratos críticos (≤5 días)", responsable: "Carolina Reyes", vence: d(2), estado: "Abierto" },
          { acuerdo: "Reducir ausentismo por debajo de 2.5%", responsable: "Héctor Ledezma", vence: d(30), estado: "Abierto" },
          { acuerdo: "Implementar Portal de Empleo propio", responsable: "Laura Méndez", vence: d(-60), estado: "Cerrado" }
        ],
        badge: (r) => {
          if (r.estado === "Cerrado") return { text: "Cerrado", tone: "success" };
          const n = daysTo(r.vence);
          if (n < 0) return { text: `Vencido hace ${-n}d`, tone: "error" };
          if (n <= 7) return { text: `Vence en ${n}d`, tone: "warning" };
          return { text: "En plazo", tone: "neutral" };
        },
        summary: (rows) => [
          { label: "Acuerdos abiertos", value: rows.filter((r) => r.estado === "Abierto").length },
          { label: "Vencidos", value: rows.filter((r) => r.estado === "Abierto" && daysTo(r.vence) < 0).length, tone: "error" }
        ]
      }
    ]
  };

  /* ---------- Motor de render ---------- */
  function getRows(state, roleId, tool) {
    state.tools = state.tools || {};
    state.tools[roleId] = state.tools[roleId] || {};
    if (!state.tools[roleId][tool.id]) {
      state.tools[roleId][tool.id] = tool.seed().map((r, i) => Object.assign({ id: `${tool.id}_${i}_${Math.floor(Math.random() * 1e5)}` }, r));
      BD.saveState(state);
    }
    return state.tools[roleId][tool.id];
  }

  const inputCls = "w-full px-3 py-2 rounded-lg text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]";
  const inlineCls = "px-2 py-1 rounded text-xs border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]";

  function cellDisplay(f, row) {
    const v = row[f.key];
    if (f.type === "date") return v ? escapeHtml(fmtDate(v)) : "—";
    if (f.type === "number" && f.prefix === "$") return formatUSD(v);
    if (v === "" || v === null || v === undefined) return "—";
    return escapeHtml(v);
  }

  function renderTool(container, state, role, tool, onChange) {
    const rows = getRows(state, role.id, tool);
    const uid = `${role.id}-${tool.id}`;
    const summary = tool.summary ? tool.summary(rows) : [];

    const GRID_COLS = { 1: "sm:grid-cols-1", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" };
    const summaryGridCls = GRID_COLS[Math.min(4, summary.length)] || "sm:grid-cols-2";

    container.innerHTML = `
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="text-sm font-bold">${escapeHtml(tool.title)}</h3>
            <p class="text-xs text-[var(--muted-foreground)] mt-0.5 max-w-2xl">${escapeHtml(tool.subtitle)}</p>
          </div>
          <button type="button" id="tool-csv-${uid}" class="print-hide text-xs px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer shrink-0">Exportar CSV</button>
        </div>

        ${summary.length ? `
        <div class="grid grid-cols-2 ${summaryGridCls} gap-2.5">
          ${summary.map((s) => `
            <div class="p-3 rounded-lg border border-[var(--border)] bg-[var(--background)]">
              <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(s.label)}</p>
              <p class="text-lg font-bold tabular-nums mt-0.5 ${SUMMARY_TONE[s.tone || "neutral"]}">${escapeHtml(s.value)}</p>
              ${s.hint ? `<p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(s.hint)}</p>` : ""}
            </div>`).join("")}
        </div>` : ""}

        <details class="print-hide rounded-lg border border-[var(--border)] bg-[var(--background)]">
          <summary class="px-3 py-2 text-xs font-semibold cursor-pointer select-none text-[var(--primary)]">+ Agregar ${escapeHtml(tool.entity)}</summary>
          <form id="tool-form-${uid}" class="p-3 pt-1 grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
            ${tool.fields.map((f) => {
              const id = `tf-${uid}-${f.key}`;
              const span = f.type === "checkbox" ? "col-span-1" : (f.key === tool.fields[0].key || f.type === "text") ? "col-span-2" : "col-span-1";
              let control;
              if (f.type === "select") {
                control = `<select id="${id}" class="${inputCls}">${f.options.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join("")}</select>`;
              } else if (f.type === "checkbox") {
                control = `<label class="flex items-center gap-2 py-2 text-xs cursor-pointer"><input id="${id}" type="checkbox" class="accent-[var(--primary)]" /> Sí</label>`;
              } else {
                const dv = f.default ? f.default() : "";
                control = `<input id="${id}" type="${f.type}" ${f.required ? "required" : ""} ${f.min !== undefined ? `min="${f.min}"` : ""} ${f.max !== undefined ? `max="${f.max}"` : ""} ${f.step ? `step="${f.step}"` : f.type === "number" ? 'step="any"' : ""} value="${escapeHtml(dv)}" placeholder="${escapeHtml(f.placeholder || "")}" class="${inputCls}" />`;
              }
              return `<div class="${span}"><label for="${id}" class="block text-xs font-medium mb-1">${escapeHtml(f.label)}${f.required ? " *" : ""}</label>${control}${f.hint ? `<p class="text-xs text-[var(--muted-foreground)] mt-0.5">${escapeHtml(f.hint)}</p>` : ""}</div>`;
            }).join("")}
            <div class="col-span-2 sm:col-span-6">
              <button type="submit" class="w-full sm:w-auto px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer">Guardar ${escapeHtml(tool.entity)}</button>
            </div>
          </form>
        </details>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                ${tool.fields.map((f) => `<th class="py-2 pr-3 font-medium whitespace-nowrap">${escapeHtml(f.label)}</th>`).join("")}
                <th class="py-2 pr-3 font-medium whitespace-nowrap">${escapeHtml(tool.badgeLabel)}</th>
                <th class="py-2 print-hide"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border)]">
              ${rows.length === 0 ? `<tr><td colspan="${tool.fields.length + 2}" class="py-5 text-center text-[var(--muted-foreground)]">Sin registros. Agrega el primero con el botón de arriba.</td></tr>` : rows.map((r) => {
                const b = tool.badge(r);
                return `<tr class="hover:bg-[var(--background)]/60">
                  ${tool.fields.map((f, i) => {
                    let cell;
                    if (f.inline && f.type === "checkbox") cell = `<input type="checkbox" data-edit="${escapeHtml(r.id)}|${f.key}" ${r[f.key] ? "checked" : ""} aria-label="${escapeHtml(f.label)}" class="accent-[var(--primary)]" />`;
                    else if (f.inline && f.type === "select") cell = `<select data-edit="${escapeHtml(r.id)}|${f.key}" aria-label="${escapeHtml(f.label)}" class="${inlineCls}">${f.options.map((o) => `<option value="${escapeHtml(o)}" ${r[f.key] === o ? "selected" : ""}>${escapeHtml(o)}</option>`).join("")}</select>`;
                    else if (f.inline && f.type === "number") cell = `<input type="number" data-edit="${escapeHtml(r.id)}|${f.key}" value="${escapeHtml(r[f.key])}" ${f.min !== undefined ? `min="${f.min}"` : ""} ${f.max !== undefined ? `max="${f.max}"` : ""} step="${f.step || "any"}" aria-label="${escapeHtml(f.label)}" class="${inlineCls} w-20 tabular-nums" />`;
                    else if (f.inline && f.type === "date") cell = `<input type="date" data-edit="${escapeHtml(r.id)}|${f.key}" value="${escapeHtml(r[f.key])}" aria-label="${escapeHtml(f.label)}" class="${inlineCls}" />`;
                    else cell = cellDisplay(f, r);
                    return `<td class="py-2.5 pr-3 whitespace-nowrap ${i === 0 ? "font-medium" : "text-[var(--muted-foreground)]"}">${cell}</td>`;
                  }).join("")}
                  <td class="py-2.5 pr-3 whitespace-nowrap"><span class="px-2 py-0.5 rounded font-medium ${TONE[b.tone] || TONE.neutral}">${escapeHtml(b.text)}</span></td>
                  <td class="py-2.5 text-right print-hide"><button type="button" data-del="${escapeHtml(r.id)}" title="Eliminar registro" aria-label="Eliminar registro" class="text-[var(--muted-foreground)] hover:text-[var(--error)] px-1 cursor-pointer">&times;</button></td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>`;

    const form = container.querySelector(`#tool-form-${uid}`);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const row = { id: `${tool.id}_${Date.now()}` };
      tool.fields.forEach((f) => {
        const el = container.querySelector(`#tf-${uid}-${f.key}`);
        if (f.type === "checkbox") row[f.key] = el.checked;
        else if (f.type === "number") row[f.key] = Number(el.value) || 0;
        else row[f.key] = el.value.trim();
      });
      state.tools[role.id][tool.id].unshift(row);
      BD.saveState(state);
      onChange();
    });

    container.querySelectorAll("[data-edit]").forEach((el) => {
      el.addEventListener("change", () => {
        const [id, key] = el.dataset.edit.split("|");
        const row = rows.find((r) => r.id === id);
        if (!row) return;
        const f = tool.fields.find((x) => x.key === key);
        row[key] = f.type === "checkbox" ? el.checked : f.type === "number" ? Number(el.value) || 0 : el.value;
        BD.saveState(state);
        onChange();
      });
    });

    container.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tools[role.id][tool.id] = rows.filter((r) => r.id !== btn.dataset.del);
        BD.saveState(state);
        onChange();
      });
    });

    container.querySelector(`#tool-csv-${uid}`).addEventListener("click", () => {
      const head = [...tool.fields.map((f) => f.label), tool.badgeLabel];
      const body = rows.map((r) => [...tool.fields.map((f) => (f.type === "checkbox" ? (r[f.key] ? "Sí" : "No") : r[f.key])), tool.badge(r).text]);
      downloadCsv(`brain-${role.id}-${tool.id}-${today()}.csv`, [head, ...body]);
    });
  }

  window.BRAIN_TOOLS = { TOOLS, renderTool, getRows };
})();
