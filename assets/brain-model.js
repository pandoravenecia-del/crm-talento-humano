/* Brain — Modelo de datos v3
 * Añade: historial mensual real (ts + month), objetivos por cargo, handoffs entre cargos
 * ("engranaje"), agregaciones mensuales para la gerencia y utilidades de fecha/CSV.
 * Se carga después de brain-data.js y reemplaza loadState/saveState/resetState.
 */
(function () {
  const BD = window.BRAIN_DATA;
  const ROLES = BD.ROLES;
  const KEY = "brain_crm_state_v3";
  const SEED_MONTHS = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
  const MONTH_NAMES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  const MONTH_SHORT = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

  /* ---------- Utilidades de fecha ---------- */
  const pad2 = (n) => String(n).padStart(2, "0");
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function nowTs() {
    const d = new Date();
    return `${todayISO()}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  function parseISO(iso) {
    const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  }
  function addDays(iso, n) {
    const d = parseISO(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }
  function daysBetween(a, b) {
    return Math.round((parseISO(b) - parseISO(a)) / 86400000);
  }
  const monthOf = (isoOrTs) => String(isoOrTs || "").slice(0, 7);
  const currentMonth = () => todayISO().slice(0, 7);
  function monthLabel(m) {
    const [y, mm] = m.split("-").map(Number);
    return `${MONTH_NAMES[mm - 1]} ${y}`;
  }
  function monthShort(m) {
    const [y, mm] = m.split("-").map(Number);
    return `${MONTH_SHORT[mm - 1]} ${String(y).slice(2)}`;
  }
  function monthOffset(m, delta) {
    const [y, mm] = m.split("-").map(Number);
    const idx = y * 12 + (mm - 1) + delta;
    return `${Math.floor(idx / 12)}-${pad2((idx % 12) + 1)}`;
  }
  function daysInMonth(m) {
    const [y, mm] = m.split("-").map(Number);
    return new Date(y, mm, 0).getDate();
  }
  function fmtDate(iso) {
    if (!iso) return "—";
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  }
  function fmtDateTime(ts) {
    if (!ts) return "—";
    const t = String(ts).slice(11, 16);
    return `${fmtDate(ts)}${t ? " · " + t : ""}`;
  }
  const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  function fmtDayHeading(iso) {
    const d = parseISO(iso);
    return `${WEEKDAYS[d.getUTCDay()]} ${pad2(d.getUTCDate())}`;
  }

  /* ---------- PRNG determinista para datos demo ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /* ---------- Extras por cargo: responsable, objetivo departamental, objetivos mensuales y plantillas de labores ---------- */
  const O = (id, name, unit, direction, target, series, formula, type) =>
    ({ id, name, unit, direction, target, series, formula, type: type || "Leading" });

  const EXTRAS = {
    ats: {
      owner: "Laura Méndez", team: ["Laura Méndez", "Andrés Pino"],
      deptObjective: "Cubrir las vacantes aprobadas en ≤ 21 días con candidatos verificados, usando el Portal de Empleo propio como canal principal y garantizando un onboarding completo en los primeros 5 días.",
      objectives: [
        O("ats-cobertura", "Tiempo promedio de cobertura de vacantes", "días", "lower_better", 21, [28.5, 26, 24.2, 22.1, 21.4, 18.4], "Prom(Fecha cierre − Fecha aprobación)", "Lagging"),
        O("ats-cubiertas", "Vacantes cubiertas en el mes", "vac.", "higher_better", 4, [2, 3, 3, 4, 4, 5], "Conteo de vacantes con estatus 'Cubierta'"),
        O("ats-portal", "Postulaciones recibidas por el Portal Propio", "post.", "higher_better", 40, [12, 18, 26, 31, 38, 44], "Conteo de registros nuevos en la Base de Datos Digital")
      ],
      templates: [
        { t: "Difusión del link del Portal de Empleo en {n} grupos de empleo y redes", p: "Portal de Empleo y Difusión", n: [3, 8], h: 1.5, o: "ats-portal", note: "Ingresaron nuevos candidatos directo a la base de datos digital." },
        { t: "Depuración y clasificación de {n} postulantes por fuente en la Base de Datos Digital", p: "Control de Vacantes", n: [12, 40], h: 2.5, o: "ats-portal", note: "Fuentes etiquetadas: WhatsApp, LinkedIn, Kuentro y referidos." },
        { t: "Entrevistas de preselección a {n} candidatos", p: "Evaluación Técnica/Psicológica", n: [3, 9], h: 4, o: "ats-cobertura", note: "Informe de preselección enviado al jefe solicitante." },
        { t: "Verificación de cédula y {n} referencias laborales", p: "Verificación Cédula/Referencias", n: [2, 6], h: 2, o: "ats-cobertura", note: "Referencias registradas en el expediente del candidato." },
        { t: "Elaboración y negociación de oferta para vacante crítica ({n} candidatos en terna)", p: "Planteamiento de Oferta", n: [2, 3], h: 3, o: "ats-cubiertas", note: "Oferta firmada y enviada a Administración de Personal." },
        { t: "Onboarding: presentación de empresa y asignación de equipos a {n} nuevo(s) ingreso(s)", p: "Onboarding y Equipos", n: [1, 3], h: 3.5, o: "ats-cubiertas", note: "Equipo y accesos confirmados por TI." }
      ]
    },
    personal: {
      owner: "Carolina Reyes", team: ["Carolina Reyes"],
      deptObjective: "Mantener el 100% de los contratos gestionados antes de su vencimiento y expedientes digitales completos y vigentes, sin sorpresas legales para Gerencia.",
      objectives: [
        O("per-contratos", "Contratos por vencer gestionados a tiempo (≤30d)", "%", "higher_better", 100, [72, 78, 82, 88, 90, 60], "Contratos renovados o cerrados a tiempo / Por vencer"),
        O("per-expedientes", "Vigencia documental de expedientes", "%", "higher_better", 98, [80, 83, 85, 88, 90, 88], "Expedientes completos y vigentes / Plantilla activa", "Lagging"),
        O("per-alertas", "Alertas 30/15/5 atendidas en ≤ 48h", "%", "higher_better", 95, [78, 82, 88, 92, 94, 96], "Alertas atendidas en 48h / Alertas emitidas")
      ],
      templates: [
        { t: "Revisión de {n} contratos por vencer y notificación a jefes inmediatos", p: "Alertas 30/15/5 días", n: [2, 6], h: 2, o: "per-alertas", note: "Alertas enviadas con copia a Gerencia." },
        { t: "Gestión de prórroga/renovación de {n} contrato(s) determinado(s)", p: "Gestión de Contratos", n: [1, 4], h: 2.5, o: "per-contratos", note: "Adendas firmadas y cargadas al expediente." },
        { t: "Auditoría de {n} expedientes digitales (cédula, RIF, certificado de salud, títulos)", p: "Control Documental", n: [8, 20], h: 4, o: "per-expedientes", note: "Faltantes comunicados a cada colaborador." },
        { t: "Actualización de estatus laboral y jefe inmediato de {n} colaboradores", p: "Expediente Maestro", n: [2, 9], h: 1.5, o: "per-expedientes", note: "Cambios de cargo y estatus reflejados en el expediente." },
        { t: "Solicitud de renovación de {n} certificado(s) de salud vencidos", p: "Control Documental", n: [1, 4], h: 1, o: "per-expedientes", note: "Cita coordinada con Servicio Médico." }
      ]
    },
    nomina: {
      owner: "Jesús Alarcón", team: ["Jesús Alarcón", "Rosa Villegas"],
      deptObjective: "Pagar la nómina sin errores, dentro del presupuesto aprobado, y declarar el 100% de los entes parafiscales (IVSS, FAOV, INCES, MINTRA) dentro de los plazos legales.",
      objectives: [
        O("nom-costo", "Costo de nómina vs. presupuesto aprobado", "%", "lower_better", 100, [95.2, 96.4, 97.9, 99.5, 98.9, 98.2], "Costo Nómina Real / Presupuesto Aprobado", "Lagging"),
        O("nom-parafiscales", "Parafiscales declarados en fecha", "%", "higher_better", 100, [75, 100, 100, 100, 100, 75], "Entes declarados en fecha / Entes obligatorios del mes"),
        O("nom-novedades", "Novedades cargadas sin errores", "%", "higher_better", 98, [93, 95, 96, 97, 98, 99], "Novedades sin reproceso / Novedades totales")
      ],
      templates: [
        { t: "Cierre de novedades quincenales: {n} horas extras y viáticos aprobados", p: "Novedades y Variables", n: [8, 30], h: 4, o: "nom-novedades", note: "Archivo bancario validado sin diferencias." },
        { t: "Cálculo y pago de nómina quincenal ({n} trabajadores)", p: "Novedades y Variables", n: [44, 52], h: 5, o: "nom-costo", note: "Recibos de pago enviados y soportes archivados." },
        { t: "Declaración y pago de IVSS / FAOV del mes ({n} trabajadores)", p: "Parafiscales (IVSS/FAOV/INCES/MINTRA)", n: [44, 52], h: 3, o: "nom-parafiscales", note: "Comprobantes de pago cargados al CRM." },
        { t: "Registro de {n} ajuste(s) salarial(es) con fecha efectiva y motivo", p: "Historial Salarial", n: [1, 5], h: 1.5, o: "nom-costo", note: "Historial salarial actualizado y notificado a Finanzas." },
        { t: "Conciliación de costo de nómina vs. presupuesto y proyección del mes siguiente", p: "Estructura Salarial", n: [1, 1], h: 3, o: "nom-costo", note: "Reporte enviado a Gerencia de TH." },
        { t: "Carga de planilla trimestral INCES / MINTRA ({n} empleados)", p: "Parafiscales (IVSS/FAOV/INCES/MINTRA)", n: [44, 52], h: 3.5, o: "nom-parafiscales", note: "Archivo TXT generado y cargado en el portal." }
      ]
    },
    formacion: {
      owner: "Mariana Duarte", team: ["Mariana Duarte"],
      deptObjective: "Ejecutar el plan anual de capacitación (≥ 90%), asegurar la eficacia de cada curso y mantener al día los certificados obligatorios de SSL e inducción.",
      objectives: [
        O("for-cumplimiento", "Cumplimiento del plan anual de formación", "%", "higher_better", 90, [60, 66, 70, 74, 72.2, 78.4], "Horas ejecutadas / Horas planificadas", "Lagging"),
        O("for-horas", "Horas de formación por colaborador (mes)", "h", "higher_better", 3, [1.8, 2.2, 2.6, 2.9, 3.1, 3.4], "Horas académicas ejecutadas / Plantilla activa"),
        O("for-eficacia", "Cursos con evaluación de eficacia aprobada", "%", "higher_better", 85, [70, 74, 78, 80, 83, 86], "Cursos eficaces / Cursos evaluados")
      ],
      templates: [
        { t: "Dictado/coordinación del taller de formación con {n} participantes", p: "Asignación y Seguimiento", n: [6, 32], h: 4, o: "for-horas", note: "Lista de asistencia firmada y archivada." },
        { t: "Carga de {n} certificados de cursos completados", p: "Certificados", n: [4, 32], h: 2, o: "for-cumplimiento", note: "Cumplimiento actualizado en el plan anual." },
        { t: "Aplicación de evaluación de eficacia post-curso a {n} participantes", p: "Evaluación de Eficacia", n: [5, 20], h: 2.5, o: "for-eficacia", note: "Resultados enviados a jefes inmediatos." },
        { t: "Actualización del plan anual L&D y asignación de {n} cursos nuevos", p: "Plan Anual L&D", n: [1, 4], h: 3, o: "for-cumplimiento", note: "Cronograma compartido con las áreas." },
        { t: "Inducción corporativa para {n} nuevo(s) ingreso(s)", p: "Asignación y Seguimiento", n: [1, 4], h: 3, o: "for-horas", note: "Constancia de inducción cargada al expediente." }
      ]
    },
    desempeno: {
      owner: "Gabriela Ortiz", team: ["Gabriela Ortiz"],
      deptObjective: "Evaluar al 95% del personal elegible por ciclo, convertir cada brecha en un Plan de Desarrollo (PDI) con seguimiento y monitorear el clima y los riesgos psicosociales.",
      objectives: [
        O("des-cobertura", "Cobertura de evaluaciones de desempeño", "%", "higher_better", 95, [40, 55, 70, 78, 82, 85], "Colaboradores evaluados / Plantilla elegible", "Lagging"),
        O("des-pdi", "PDI con avance ≥ 50%", "%", "higher_better", 80, [50, 58, 62, 70, 74, 78], "PDI con avance ≥50% / PDI activos"),
        O("des-clima", "Participación en encuesta de clima", "%", "higher_better", 80, [55, 60, 66, 72, 75, 81], "Respuestas recibidas / Colaboradores convocados")
      ],
      templates: [
        { t: "Aplicación de evaluaciones de desempeño a {n} colaboradores", p: "Evaluaciones 90°/180°/360°", n: [6, 18], h: 4, o: "des-cobertura", note: "Resultados cargados por competencia y objetivos." },
        { t: "Calibración de resultados con jefes de área ({n} evaluaciones)", p: "Evaluaciones 90°/180°/360°", n: [5, 14], h: 3, o: "des-cobertura", note: "Acta de calibración firmada." },
        { t: "Seguimiento de {n} Planes de Desarrollo Individual con jefes inmediatos", p: "Planes de Desarrollo (PDI)", n: [3, 10], h: 3, o: "des-pdi", note: "Acciones vinculadas a cursos de L&D." },
        { t: "Aplicación y análisis de pulso de clima y riesgo psicosocial ({n} respuestas)", p: "Clima y Riesgos Psicosociales", n: [20, 55], h: 3.5, o: "des-clima", note: "Resultados anónimos consolidados por dimensión." },
        { t: "Retroalimentación individual a {n} colaboradores con puntaje bajo", p: "Planes de Desarrollo (PDI)", n: [1, 5], h: 2, o: "des-pdi", note: "Compromisos registrados en el PDI." }
      ]
    },
    ssl: {
      owner: "Héctor Ledezma", team: ["Héctor Ledezma"],
      deptObjective: "Cero accidentes con reposo, dotación de EPP vigente al 100% y vigilancia médica al día, cumpliendo LOPCYMAT y el programa de seguridad y salud en el trabajo.",
      objectives: [
        O("ssl-accidentes", "Accidentes con reposo en el mes", "casos", "lower_better", 0, [2, 1, 1, 0, 1, 1], "Conteo de accidentes con días de reposo", "Lagging"),
        O("ssl-epp", "Colaboradores con dotación EPP vigente", "%", "higher_better", 100, [88, 92, 95, 97, 98, 100], "Colaboradores con EPP vigente y firmado / Plantilla expuesta"),
        O("ssl-medicos", "Exámenes médicos ocupacionales al día", "%", "higher_better", 95, [80, 84, 86, 90, 91, 88], "Exámenes vigentes / Exámenes requeridos")
      ],
      templates: [
        { t: "Inspección de uso de EPP en {n} áreas y entrega de actas", p: "Dotación y EPP", n: [1, 4], h: 3, o: "ssl-epp", note: "Actas firmadas por supervisores." },
        { t: "Entrega de dotación (botas/guantes/uniformes) a {n} colaboradores con firma de recepción", p: "Dotación y EPP", n: [3, 15], h: 2.5, o: "ssl-epp", note: "Fecha de renovación programada en el sistema." },
        { t: "Investigación y cierre de incidente laboral — medida correctiva registrada", p: "Registro de Accidentes", n: [1, 1], h: 3, o: "ssl-accidentes", note: "Notificación a INPSASEL cuando aplica y seguimiento de reposo." },
        { t: "Coordinación de {n} exámenes médicos (preingreso, periódicos y egreso)", p: "Vigilancia Médica", n: [2, 9], h: 2, o: "ssl-medicos", note: "Citas confirmadas con servicio médico." },
        { t: "Seguimiento de {n} medidas correctivas abiertas", p: "Medidas Correctivas", n: [1, 5], h: 2, o: "ssl-accidentes", note: "Evidencia fotográfica cargada." }
      ]
    },
    relaciones: {
      owner: "Patricia Salas", team: ["Patricia Salas"],
      deptObjective: "Mantener un clima laboral sano con respaldo documental de cada caso y cerrar los egresos en ≤ 5 días, con paz y salvo completo antes de pagar la liquidación.",
      objectives: [
        O("rel-rotacion", "Rotación voluntaria mensual", "%", "lower_better", 3, [3.4, 3.1, 2.8, 2.5, 2.5, 2.1], "Egresos del mes / Promedio de plantilla", "Lagging"),
        O("rel-liquidacion", "Días de cierre de liquidación y paz y salvo", "días", "lower_better", 5, [8, 7.5, 7, 6.8, 6.2, 6.5], "Prom(Fecha pago liquidación − Fecha egreso)"),
        O("rel-pazysalvo", "Egresos con paz y salvo completo antes de liquidar", "%", "higher_better", 100, [88, 92, 100, 100, 100, 92], "Egresos con paz y salvo / Egresos del mes")
      ],
      templates: [
        { t: "Levantamiento de acta y amonestación escrita por inasistencia injustificada ({n} caso)", p: "Control Disciplinario", n: [1, 2], h: 2, o: "rel-rotacion", note: "Acta firmada y respaldo digital cargado." },
        { t: "Registro de {n} permisos y felicitaciones con respaldo", p: "Permisos y Actas", n: [2, 8], h: 1.5, o: null, note: "Respaldo en el expediente del colaborador." },
        { t: "Entrevista de salida aplicada a colaborador egresado ({n} causa(s) clasificadas)", p: "Entrevista de Salida", n: [1, 2], h: 1.5, o: "rel-rotacion", note: "Causa real de rotación clasificada." },
        { t: "Gestión de paz y salvo y recuperación de equipos de {n} egreso(s)", p: "Liquidación y Paz y Salvo", n: [1, 3], h: 2.5, o: "rel-pazysalvo", note: "Pendiente firma de Finanzas para liberar liquidación." },
        { t: "Mediación de conflicto entre áreas ({n} reuniones) y acuerdo documentado", p: "Control Disciplinario", n: [1, 3], h: 2.5, o: null, note: "Acuerdo firmado por las partes." }
      ]
    },
    bienestar: {
      owner: "Daniela Fuentes", team: ["Daniela Fuentes"],
      deptObjective: "Planificar y ejecutar los eventos y beneficios no salariales del año con cotizaciones archivadas, comparativa contra el año anterior y desviación controlada (≤ 6%).",
      objectives: [
        O("bie-desviacion", "Desviación del presupuesto vs. año anterior", "%", "lower_better", 6, [2, 3.5, 4.1, 4.4, 5.2, 5], "(Cotizado actual − Gasto año ant.) / Gasto año ant.", "Lagging"),
        O("bie-eventos", "Eventos y beneficios ejecutados en fecha", "%", "higher_better", 100, [100, 100, 100, 90, 100, 100], "Eventos ejecutados en fecha / Eventos programados"),
        O("bie-cotizaciones", "Cotizaciones archivadas con soporte", "%", "higher_better", 100, [70, 80, 90, 100, 100, 100], "Cotizaciones con soporte en CRM / Cotizaciones recibidas")
      ],
      templates: [
        { t: "Archivo de {n} cotizaciones de proveedor con referencia al año anterior", p: "Presupuestos y Cotizaciones", n: [2, 4], h: 2.5, o: "bie-cotizaciones", note: "Soportes cargados en el repositorio del CRM." },
        { t: "Planificación logística de evento corporativo ({n} proveedores contactados)", p: "Eventos Corporativos", n: [2, 5], h: 3, o: "bie-eventos", note: "Cronograma compartido con Finanzas." },
        { t: "Levantamiento de datos de {n} beneficiarios para obsequio/kits", p: "Obsequios Especiales (Madres/Padres)", n: [20, 40], h: 2, o: "bie-eventos", note: "Listado validado con Administración de Personal." },
        { t: "Comparativa de presupuesto actual vs. gasto histórico antes de solicitar pago", p: "Presupuestos y Cotizaciones", n: [1, 1], h: 2, o: "bie-desviacion", note: "Variación calculada y justificada." },
        { t: "Entrega de beneficios no salariales con acta firmada a {n} colaboradores", p: "Útiles Escolares", n: [10, 40], h: 3.5, o: "bie-eventos", note: "Actas de entrega digitalizadas." }
      ]
    },
    direccion: {
      owner: "Alejandro Rivas", team: ["Alejandro Rivas"],
      deptObjective: "Garantizar que cada cargo cumpla sus objetivos mensuales, que las labores estén documentadas y que las áreas trabajen engranadas, revisando resultados con los dueños cada mes.",
      objectives: [
        O("dir-auditoria", "Bitácoras de cargos auditadas en el mes", "%", "higher_better", 100, [60, 70, 80, 90, 100, 100], "Cargos auditados / Cargos totales (9)"),
        O("dir-aprobaciones", "Aprobaciones atendidas en ≤ 72h", "%", "higher_better", 90, [75, 80, 85, 88, 92, 94], "Solicitudes resueltas en 72h / Solicitudes recibidas"),
        O("dir-comite", "Comités ejecutivos realizados", "reun.", "higher_better", 1, [1, 1, 0, 1, 1, 1], "Conteo de actas de comité del mes", "Lagging")
      ],
      templates: [
        { t: "Auditoría de bitácoras y cumplimiento de objetivos de {n} cargos del equipo", p: "Auditoría de Labores", n: [4, 9], h: 3, o: "dir-auditoria", note: "Observaciones enviadas a cada responsable." },
        { t: "Revisión mensual de KPIs con Finanzas y definición de acciones sobre {n} indicadores en alerta", p: "Revisión KPIs", n: [1, 4], h: 3, o: "dir-comite", note: "Plan de acción asignado con responsable y fecha." },
        { t: "Validación de presupuesto de nómina y bienestar ({n} solicitudes)", p: "Presupuesto Nómina y Bienestar", n: [1, 4], h: 2, o: "dir-aprobaciones", note: "Aprobaciones registradas en el CRM." },
        { t: "Comité Ejecutivo: presentación de resultados del mes a los dueños", p: "Comité Ejecutivo", n: [1, 1], h: 2.5, o: "dir-comite", note: "Acta y acuerdos cargados al sistema." }
      ]
    }
  };

  // Mezcla extras dentro de ROLES para que las páginas tengan una única fuente.
  ROLES.forEach((r) => {
    const e = EXTRAS[r.id];
    if (!e) return;
    r.owner = e.owner;
    r.team = e.team;
    r.deptObjective = e.deptObjective;
    r.objectives = e.objectives;
    r.logTemplates = e.templates;
  });

  /* ---------- Flujos entre cargos ("engranaje") ---------- */
  const FLOWS = [
    { id: "ingreso", name: "Ingreso de personal", desc: "De la oferta aceptada al primer día productivo", steps: [
      { role: "ats", action: "Oferta aceptada y onboarding" },
      { role: "personal", action: "Expediente y contrato" },
      { role: "nomina", action: "Alta en nómina e IVSS/FAOV" },
      { role: "ssl", action: "Examen preingreso y EPP" },
      { role: "formacion", action: "Inducción corporativa" }
    ] },
    { id: "egreso", name: "Egreso de personal", desc: "Ninguna liquidación sin paz y salvo", steps: [
      { role: "relaciones", action: "Entrevista de salida y paz y salvo" },
      { role: "ssl", action: "Examen de egreso y devolución de EPP" },
      { role: "personal", action: "Cierre de expediente" },
      { role: "nomina", action: "Liquidación" }
    ] },
    { id: "desarrollo", name: "Desarrollo del talento", desc: "Evaluación → plan de desarrollo → formación", steps: [
      { role: "desempeno", action: "Evaluación y PDI" },
      { role: "formacion", action: "Cursos y certificados" },
      { role: "desempeno", action: "Eficacia y seguimiento" },
      { role: "direccion", action: "Revisión de resultados" }
    ] },
    { id: "bienestar", name: "Beneficios y presupuesto", desc: "Cotización → aprobación → pago", steps: [
      { role: "bienestar", action: "Cotizaciones y comparativa" },
      { role: "direccion", action: "Aprobación de presupuesto" },
      { role: "nomina", action: "Pago / descuentos" },
      { role: "bienestar", action: "Entrega y actas" }
    ] }
  ];

  const HANDOFF_TEMPLATES = [
    { flow: "ingreso", from: "ats", to: "personal", t: "Nuevo ingreso: abrir expediente y preparar contrato de {name}" },
    { flow: "ingreso", from: "personal", to: "nomina", t: "Alta en nómina e inscripción IVSS/FAOV de {name}" },
    { flow: "ingreso", from: "personal", to: "ssl", t: "Examen preingreso y entrega de EPP a {name}" },
    { flow: "ingreso", from: "ats", to: "formacion", t: "Programar inducción corporativa para {name}" },
    { flow: "egreso", from: "relaciones", to: "nomina", t: "Calcular liquidación de {name} (paz y salvo completo)" },
    { flow: "egreso", from: "relaciones", to: "ssl", t: "Examen de egreso y recuperación de EPP de {name}" },
    { flow: "egreso", from: "relaciones", to: "personal", t: "Cierre de expediente y estatus de egreso de {name}" },
    { flow: "desarrollo", from: "desempeno", to: "formacion", t: "Asignar cursos a los PDI de {name}" },
    { flow: "desarrollo", from: "formacion", to: "desempeno", t: "Enviar certificados de {name} para evaluar eficacia del curso" },
    { flow: "desarrollo", from: "desempeno", to: "direccion", t: "Presentar resultados de evaluación del área de {name}" },
    { flow: "bienestar", from: "bienestar", to: "direccion", t: "Solicitar aprobación de presupuesto de evento/beneficio" },
    { flow: "bienestar", from: "direccion", to: "nomina", t: "Pagar proveedor de beneficio aprobado por Gerencia" },
    { flow: "ingreso", from: "direccion", to: "ats", t: "Requisición aprobada: iniciar búsqueda para {name}" },
    { flow: "egreso", from: "ssl", to: "relaciones", t: "Informar reposo prolongado de {name} para control de ausentismo" },
    { flow: "desarrollo", from: "nomina", to: "direccion", t: "Enviar cierre mensual de costo de nómina para revisión" }
  ];
  const DEMO_NAMES = ["Valentina Rivas", "Gabriel Morales", "Daniela Pacheco", "Ricardo Soto", "Mariela Quintero", "Oscar Linares", "Beatriz Camacho", "Franklin Ochoa", "Sofía Castro", "Jorge Díaz"];

  /* ---------- Generación de datos demo ---------- */
  function fillTpl(tpl, rnd) {
    const n = tpl.n ? tpl.n[0] + Math.floor(rnd() * (tpl.n[1] - tpl.n[0] + 1)) : 0;
    return tpl.t.replace("{n}", n);
  }
  function weekdayAdjust(iso) {
    const dow = parseISO(iso).getUTCDay();
    if (dow === 0) return addDays(iso, 1);
    if (dow === 6) return addDays(iso, 2);
    return iso;
  }
  function parseLegacyDate(str) {
    // "Hoy, 10:20" / "Ayer, 16:15" de las bitácoras demo originales (fecha base: 30-dic-2026).
    const m = /^(Hoy|Ayer),\s*(\d{1,2}):(\d{2})/.exec(str || "");
    if (!m) return null;
    return `${m[1] === "Hoy" ? "2026-12-30" : "2026-12-29"}T${pad2(m[2])}:${m[3]}`;
  }

  function seedLogs(role) {
    const logs = [];
    const rnd = mulberry32(hashStr(role.id));
    const tpls = role.logTemplates || [];
    let seq = 0;
    SEED_MONTHS.forEach((m) => {
      const isLast = m === "2026-12";
      const count = 7 + Math.floor(rnd() * 5);
      const maxDay = isLast ? 28 : daysInMonth(m);
      for (let i = 0; i < count; i++) {
        const tpl = tpls[Math.floor(rnd() * tpls.length)];
        if (!tpl) continue;
        const day = 1 + Math.floor(rnd() * maxDay);
        const iso = weekdayAdjust(`${m}-${pad2(day)}`);
        const hh = 8 + Math.floor(rnd() * 9);
        const mm = Math.floor(rnd() * 4) * 15;
        const r = rnd();
        const status = isLast
          ? (r < 0.65 ? "Completada" : r < 0.88 ? "En progreso" : "Pendiente revisión")
          : (r < 0.88 ? "Completada" : r < 0.96 ? "En progreso" : "Pendiente revisión");
        const author = rnd() < 0.78 ? role.owner : role.team[Math.floor(rnd() * role.team.length)];
        const hours = Math.round((tpl.h * (0.7 + rnd() * 0.7)) * 2) / 2;
        logs.push({
          id: `seed_${role.id}_${seq++}`,
          title: fillTpl(tpl, rnd),
          process: tpl.p,
          status,
          notes: tpl.note || "",
          ts: `${iso}T${pad2(hh)}:${pad2(mm)}`,
          author,
          hours,
          objectiveId: tpl.o || "",
          evidence: ""
        });
      }
    });
    // Labores demo originales (hoy/ayer) conservadas.
    (role.defaultLogs || []).forEach((l, idx) => {
      logs.push({
        id: l.id,
        title: l.title,
        process: l.process,
        status: l.status,
        notes: l.notes,
        ts: parseLegacyDate(l.date) || "2026-12-30T09:00",
        author: role.owner,
        hours: [2, 1.5, 3][idx % 3],
        objectiveId: ((role.objectives || [])[idx % ((role.objectives || []).length || 1)] || {}).id || "",
        evidence: ""
      });
    });
    logs.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    return logs;
  }

  function seedHandoffs() {
    const rnd = mulberry32(777);
    const list = [];
    let seq = 0;
    SEED_MONTHS.forEach((m) => {
      const isLast = m === "2026-12";
      const count = 5 + Math.floor(rnd() * 3);
      for (let i = 0; i < count; i++) {
        const tpl = HANDOFF_TEMPLATES[Math.floor(rnd() * HANDOFF_TEMPLATES.length)];
        const day = 1 + Math.floor(rnd() * (isLast ? 22 : daysInMonth(m) - 4));
        const created = weekdayAdjust(`${m}-${pad2(day)}`);
        const due = addDays(created, 3 + Math.floor(rnd() * 3));
        const late = rnd() < 0.12;
        const completed = late ? addDays(due, 1 + Math.floor(rnd() * 2)) : addDays(created, 1 + Math.floor(rnd() * 3));
        list.push({
          id: `seed_h${seq++}`,
          flow: tpl.flow,
          from: tpl.from,
          to: tpl.to,
          title: tpl.t.replace("{name}", DEMO_NAMES[Math.floor(rnd() * DEMO_NAMES.length)]),
          notes: "",
          status: "Completado",
          created: `${created}T09:00`,
          due,
          completed: `${completed}T16:00`,
          by: ""
        });
      }
    });
    const pending = [
      ["direccion", "ats", "ingreso", "Requisición aprobada: iniciar búsqueda de Analista de Compras (Operaciones)", "2026-12-29", "2027-01-05", "Pendiente"],
      ["ats", "personal", "ingreso", "Nuevo ingreso: abrir expediente y preparar contrato del Asistente SSL", "2026-12-28", "2026-12-31", "En curso"],
      ["relaciones", "nomina", "egreso", "Calcular liquidación de Raúl Méndez (falta firma de Finanzas en paz y salvo)", "2026-12-29", "2026-12-30", "Pendiente"],
      ["desempeno", "formacion", "desarrollo", "Asignar cursos a los 6 PDI de Finanzas generados en la calibración 180°", "2026-12-29", "2027-01-08", "Pendiente"],
      ["formacion", "desempeno", "desarrollo", "Enviar certificados de Excel Financiero para medir eficacia del curso", "2026-12-28", "2026-12-30", "En curso"],
      ["personal", "ssl", "ingreso", "Coordinar exámenes preingreso de 2 nuevos ingresos de enero", "2026-12-28", "2027-01-04", "Pendiente"],
      ["direccion", "relaciones", "egreso", "Revisar con Gerencia el caso de inasistencia de Jorge Díaz (Logística)", "2026-12-29", "2027-01-06", "Pendiente"],
      ["direccion", "bienestar", "bienestar", "Confirmar actas de entrega de las bolsas navideñas antes del cierre", "2026-12-27", "2026-12-30", "En curso"],
      ["nomina", "direccion", "desarrollo", "Enviar cierre mensual de costo de nómina para revisión de los dueños", "2026-12-30", "2027-01-05", "Pendiente"]
    ];
    pending.forEach((p) => {
      list.push({
        id: `seed_h${seq++}`, flow: p[2], from: p[0], to: p[1], title: p[3], notes: "",
        status: p[6], created: `${p[4]}T10:00`, due: p[5], completed: "", by: ""
      });
    });
    list.sort((a, b) => (a.created < b.created ? 1 : -1));
    return list;
  }

  /* ---------- Estado ---------- */
  const DEFAULT_APPLICANT_SCORES = { app1: 92, app2: 85, app3: 78, app4: 88 };
  const EXTRA_APPLICANT = {
    id: "app5",
    name: "Mariela Quintero",
    phone: "0414-6059921",
    email: "mquintero.ven@gmail.com",
    vacancyId: "vac-ventas",
    vacancyTitle: "Ejecutivo Comercial",
    source: "Referido",
    cv: "6 años en cuentas corporativas B2B, cierre comercial y CRM.",
    status: "Oferta",
    score: 91,
    date: "Hoy, 08:30"
  };

  function enrichApplicants(list) {
    const arr = Array.isArray(list) ? list : [];
    const fallbackScores = [92, 85, 78, 88, 91, 82, 76];
    arr.forEach((a, i) => {
      if (a.score === undefined || a.score === null || isNaN(Number(a.score))) {
        a.score = DEFAULT_APPLICANT_SCORES[a.id] || fallbackScores[i % fallbackScores.length];
      }
      if (!a.stage) a.stage = a.status || "Recibido";
    });
    if (arr.length > 0 && arr.length <= 4 && !arr.some((a) => a.id === "app5")) {
      arr.push(Object.assign({}, EXTRA_APPLICANT));
    }
    return arr;
  }

  function getInitialState() {
    const base = BD._baseInitialState();
    base.version = 3;
    ROLES.forEach((r) => { base.logs[r.id] = seedLogs(r); });
    base.handoffs = seedHandoffs();
    base.objectiveActuals = {};
    base.customObjectives = [];
    base.tools = {};
    base.prefs = {};
    base.applicants = enrichApplicants(base.applicants);
    return base;
  }

  function ensureShape(s) {
    s.responsibilities = s.responsibilities || {};
    s.logs = s.logs || {};
    s.vacancies = s.vacancies || [];
    s.applicants = enrichApplicants(s.applicants || []);
    s.bienestarQuotes = s.bienestarQuotes || [];
    s.handoffs = s.handoffs || [];
    s.objectiveActuals = s.objectiveActuals || {};
    s.customObjectives = Array.isArray(s.customObjectives) ? s.customObjectives : [];
    s.tools = s.tools || {};
    s.prefs = s.prefs || {};
    ROLES.forEach((r) => { if (!s.logs[r.id]) s.logs[r.id] = []; });
    return s;
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.version === 3) return ensureShape(parsed);
      }
    } catch (e) {}
    // Migración desde v2: conserva responsabilidades, vacantes, postulantes y cotizaciones.
    const fresh = getInitialState();
    try {
      const old = localStorage.getItem(BD._legacyStorageKey);
      if (old) {
        const o = JSON.parse(old);
        if (o.responsibilities) fresh.responsibilities = o.responsibilities;
        if (o.vacancies) fresh.vacancies = o.vacancies;
        if (o.applicants) fresh.applicants = enrichApplicants(o.applicants);
        if (o.bienestarQuotes) fresh.bienestarQuotes = o.bienestarQuotes;
      }
    } catch (e) {}
    saveState(fresh);
    return fresh;
  }

  function saveState(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function resetState() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    const fresh = getInitialState();
    saveState(fresh);
    return fresh;
  }

  /* ---------- Objetivos y semáforo ---------- */
  function getRoleObjectives(state, roleId) {
    const role = ROLES.find((r) => r.id === roleId);
    const base = role ? (role.objectives || []) : [];
    const custom = ((state && state.customObjectives) || []).filter((o) => o.roleId === roleId);
    return base.concat(custom);
  }

  function addCustomObjective(state, data) {
    state.customObjectives = Array.isArray(state.customObjectives) ? state.customObjectives : [];
    const obj = {
      id: "obj_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      roleId: data.roleId,
      name: data.name,
      unit: data.unit || "%",
      direction: data.direction || "higher_better",
      target: Number(data.target) || 0,
      series: [null, null, null, null, null, null],
      formula: data.formula || "Objetivo SMART personalizado",
      type: data.type || "Leading",
      owner: data.owner || "",
      custom: true
    };
    state.customObjectives.push(obj);
    if (data.month && data.actual !== undefined && data.actual !== null && data.actual !== "") {
      state.objectiveActuals = state.objectiveActuals || {};
      state.objectiveActuals[`${obj.id}|${data.month}`] = Number(data.actual);
    }
    return obj;
  }

  function evalObjective(obj, actual) {
    if (actual === null || actual === undefined || actual === "" || isNaN(Number(actual))) return null;
    const target = Number(obj.target);
    const a = Number(actual);
    let c;
    if (obj.direction === "lower_better") {
      if (a <= target) c = 100;
      else c = a > 0 ? Math.round((target / a) * 100) : 100;
    } else {
      c = target <= 0 ? 100 : Math.min(100, Math.round((a / target) * 100));
    }
    const status = c >= 90 ? "green" : c >= 75 ? "yellow" : "red";
    const label = status === "green" ? "Cumplido" : status === "yellow" ? "En alerta" : "Crítico";
    return { compliance: c, status, label };
  }

  function objectiveActual(state, obj, month) {
    const k = `${obj.id}|${month}`;
    if (state.objectiveActuals && state.objectiveActuals[k] !== undefined && state.objectiveActuals[k] !== null) {
      return Number(state.objectiveActuals[k]);
    }
    // Sincronización viva de desviación presupuestaria de Bienestar con cotizaciones
    if (obj.id === "bie-desviacion" && (month === "2026-12" || month === currentMonth())) {
      const quotes = state.bienestarQuotes || [];
      const prev = quotes.reduce((s, q) => s + (Number(q.prevYear) || 0), 0);
      const curr = quotes.reduce((s, q) => s + (Number(q.currentQuote) || 0), 0);
      if (prev > 0) return Math.round(((curr - prev) / prev) * 1000) / 10;
    }
    const idx = SEED_MONTHS.indexOf(month);
    return idx >= 0 && Array.isArray(obj.series) ? obj.series[idx] : null;
  }

  function roleObjectivesEval(state, roleId, month) {
    return getRoleObjectives(state, roleId).map((obj) => {
      const actual = objectiveActual(state, obj, month);
      const prev = objectiveActual(state, obj, monthOffset(month, -1));
      return { obj, actual, prev, ev: evalObjective(obj, actual), evPrev: evalObjective(obj, prev) };
    });
  }

  function avg(arr) { return arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : null; }

  function roleIndex(state, roleId, month) {
    const vals = roleObjectivesEval(state, roleId, month).filter((x) => x.ev).map((x) => x.ev.compliance);
    const a = avg(vals);
    return a === null ? null : Math.round(a);
  }

  /* ---------- Bitácora mensual ---------- */
  function monthLogs(state, roleId, month) {
    return (state.logs[roleId] || []).filter((l) => monthOf(l.ts) === month);
  }

  function monthStats(state, roleId, month) {
    const logs = monthLogs(state, roleId, month);
    const done = logs.filter((l) => l.status === "Completada").length;
    const progress = logs.filter((l) => l.status === "En progreso").length;
    const review = logs.filter((l) => l.status === "Pendiente revisión").length;
    const hours = Math.round(logs.reduce((s, l) => s + (Number(l.hours) || 0), 0) * 10) / 10;
    const days = new Set(logs.map((l) => String(l.ts).slice(0, 10))).size;
    const authors = [...new Set(logs.map((l) => l.author).filter(Boolean))];
    const byProcess = {};
    logs.forEach((l) => { byProcess[l.process] = (byProcess[l.process] || 0) + 1; });
    return {
      total: logs.length, done, progress, review, hours, days, authors, byProcess,
      completion: logs.length ? Math.round((done / logs.length) * 100) : null
    };
  }

  function getMonths(state, roleId) {
    const set = new Set(SEED_MONTHS);
    set.add(currentMonth());
    const roles = roleId ? [roleId] : ROLES.map((r) => r.id);
    roles.forEach((id) => (state.logs[id] || []).forEach((l) => set.add(monthOf(l.ts))));
    (state.handoffs || []).forEach((h) => set.add(monthOf(h.created)));
    return [...set].filter(Boolean).sort();
  }

  function defaultMonth(state, roleId) {
    const months = getMonths(state, roleId);
    const cur = currentMonth();
    if (months.includes(cur) && (roleId ? monthLogs(state, roleId, cur).length : true) &&
        (roleId ? true : ROLES.some((r) => monthLogs(state, r.id, cur).length))) return cur;
    const withData = months.filter((m) => (roleId ? monthLogs(state, roleId, m).length : ROLES.some((r) => monthLogs(state, r.id, m).length)));
    return withData.length ? withData[withData.length - 1] : cur;
  }

  function addLog(state, roleId, log) {
    const entry = Object.assign({ id: "log_" + Date.now() + "_" + Math.floor(Math.random() * 1000), ts: nowTs(), status: "Completada", evidence: "", objectiveId: "", hours: 0 }, log);
    if (!state.logs[roleId]) state.logs[roleId] = [];
    state.logs[roleId].unshift(entry);
    state.logs[roleId].sort((a, b) => (a.ts < b.ts ? 1 : -1));
    return entry;
  }

  /* ---------- Handoffs y Workflows ---------- */
  function handoffState(h) {
    if (h.status === "Completado") {
      const late = h.completed && h.due && h.completed.slice(0, 10) > h.due;
      return { key: late ? "late" : "done", label: late ? "Completado con retraso" : "Completado", tone: late ? "warning" : "success" };
    }
    if (h.due && h.due < todayISO()) return { key: "overdue", label: "Vencido", tone: "error" };
    if (h.status === "En curso") return { key: "progress", label: "En curso", tone: "primary" };
    return { key: "pending", label: "Pendiente", tone: "warning" };
  }

  function createHandoff(state, data) {
    const h = Object.assign({
      id: "h_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      flow: "", notes: "", status: "Pendiente", created: nowTs(), due: addDays(todayISO(), 3), completed: "", by: ""
    }, data);
    state.handoffs.unshift(h);
    return h;
  }

  function handoffStats(state, month, roleId) {
    const list = (state.handoffs || []).filter((h) => monthOf(h.created) === month && (!roleId || h.to === roleId));
    const done = list.filter((h) => h.status === "Completado");
    const late = done.filter((h) => handoffState(h).key === "late").length;
    const overdue = list.filter((h) => handoffState(h).key === "overdue").length;
    return {
      total: list.length, done: done.length, late, overdue,
      pending: list.length - done.length,
      onTimePct: list.length ? Math.round(((done.length - late) / list.length) * 100) : null
    };
  }

  function triggerWorkflow(state, flowId, subjectLabel, author) {
    const flow = FLOWS.find((f) => f.id === flowId);
    if (!flow) return [];
    const createdList = [];
    const label = String(subjectLabel || "Caso general").trim();
    const initiator = flow.steps[0].role;
    const who = author || ((ROLES.find((r) => r.id === initiator) || {}).owner || "Equipo TH");
    flow.steps.forEach((step, idx) => {
      if (idx === 0) return;
      const prevStep = flow.steps[idx - 1];
      const h = createHandoff(state, {
        flow: flow.id,
        from: prevStep.role,
        to: step.role,
        title: `[${flow.name}] ${step.action}: ${label}`,
        notes: `Generado automáticamente desde flujo encadenado (${idx}/${flow.steps.length - 1}).`,
        due: addDays(todayISO(), idx * 2 + 1),
        by: who
      });
      createdList.push(h);
    });
    const initiatorRole = ROLES.find((r) => r.id === initiator);
    addLog(state, initiator, {
      title: `Inicio de flujo "${flow.name}" para ${label} (${createdList.length} tareas encadenadas)`,
      process: initiatorRole ? initiatorRole.processes[0] : "Workflow",
      status: "Completada",
      author: who,
      hours: 0.5,
      notes: "Tareas distribuidas automáticamente a las bandejas de los cargos involucrados."
    });
    return createdList;
  }

  function workflowStats(state, month) {
    return FLOWS.map((flow) => {
      const list = (state.handoffs || []).filter((h) => h.flow === flow.id && (!month || monthOf(h.created) === month));
      const done = list.filter((h) => h.status === "Completado");
      const late = done.filter((h) => handoffState(h).key === "late").length;
      const overdue = list.filter((h) => handoffState(h).key === "overdue").length;
      const durations = done
        .filter((h) => h.completed && h.created)
        .map((h) => Math.max(0.5, daysBetween(h.created.slice(0, 10), h.completed.slice(0, 10))));
      const avgDays = durations.length ? Math.round(avg(durations) * 10) / 10 : null;
      return {
        flow,
        total: list.length,
        done: done.length,
        pending: list.length - done.length,
        overdue,
        completionPct: list.length ? Math.round((done.length / list.length) * 100) : 0,
        onTimePct: list.length ? Math.round(((done.length - late) / list.length) * 100) : null,
        avgDays
      };
    });
  }

  /* ---------- Motor «Requiere tu acción» ---------- */
  function ensureToolRows(state, roleId, toolId) {
    if (window.BRAIN_TOOLS && window.BRAIN_TOOLS.TOOLS && window.BRAIN_TOOLS.TOOLS[roleId]) {
      const def = window.BRAIN_TOOLS.TOOLS[roleId].find((t) => t.id === toolId);
      if (def) return window.BRAIN_TOOLS.getRows(state, roleId, def);
    }
    return ((state.tools || {})[roleId] || {})[toolId] || [];
  }

  function getActionItems(state, month) {
    const activeMonth = month || defaultMonth(state);
    const items = [];
    const today = todayISO();
    const roleMap = Object.fromEntries(ROLES.map((r) => [r.id, r]));
    const push = (it) => {
      const r = roleMap[it.roleId] || ROLES[0];
      items.push(Object.assign({ roleName: r.tabName, owner: r.owner, href: r.page }, it));
    };

    // 1. Contratos vencidos o por vencer ≤ 15 días
    ensureToolRows(state, "personal", "contratos").forEach((c) => {
      if (!c.vence || c.tipo === "Indeterminado") return;
      const n = daysBetween(today, c.vence);
      if (n <= 15) {
        push({
          id: "act_con_" + c.id,
          severity: n <= 5 ? "error" : "warning",
          category: "Legal",
          title: `Contrato de ${c.colaborador} (${c.tipo})`,
          detail: n < 0 ? `Vencido hace ${-n} días · requiere renovación o cierre inmediato.` : `Vence en ${n} días (${fmtDate(c.vence)}).`,
          roleId: "personal",
          href: "personal.html#herramientas",
          badge: n < 0 ? `Vencido ${-n}d` : `Alerta ${n}d`
        });
      }
    });

    // 2. Obligaciones parafiscales no pagadas que vencen en ≤ 10 días o vencidas
    ensureToolRows(state, "nomina", "obligaciones").forEach((o) => {
      if (o.estatus === "Pagado" || !o.vence) return;
      const n = daysBetween(today, o.vence);
      if (n <= 10) {
        push({
          id: "act_obl_" + o.id,
          severity: n <= 5 ? "error" : "warning",
          category: "Legal",
          title: `Obligación ${o.ente} (${o.periodo})`,
          detail: n < 0 ? `Vencida hace ${-n} días · estatus: ${o.estatus}.` : `Fecha límite en ${n} días (${fmtDate(o.vence)}) · ${o.estatus}.`,
          roleId: "nomina",
          href: "nomina.html#herramientas",
          badge: n < 0 ? `Vencido` : `${n}d`
        });
      }
    });

    // 3. Liquidaciones bloqueadas
    ensureToolRows(state, "relaciones", "offboarding").forEach((e) => {
      const missing = [["entrevista", "entrevista"], ["equipos", "equipos"], ["accesos", "accesos"], ["firma", "firma Finanzas"]].filter((x) => !e[x[0]]).map((x) => x[1]);
      if (missing.length) {
        const dWait = daysBetween(e.egreso, today);
        push({
          id: "act_off_" + e.id,
          severity: dWait > 5 ? "error" : "warning",
          category: "Legal",
          title: `Liquidación bloqueada: ${e.colaborador}`,
          detail: `Falta: ${missing.join(", ")} (${dWait} días desde egreso).`,
          roleId: "relaciones",
          href: "relaciones.html#herramientas",
          badge: "Paz y salvo"
        });
      }
    });

    // 4. SSL: EPP y vigilancia médica
    ensureToolRows(state, "ssl", "epp").forEach((ep) => {
      if (!ep.firmado || (ep.renovacion && daysBetween(today, ep.renovacion) < 0)) {
        push({
          id: "act_epp_" + ep.id,
          severity: !ep.firmado ? "warning" : "error",
          category: "Legal",
          title: `EPP ${ep.item}: ${ep.colaborador}`,
          detail: !ep.firmado ? "Entrega sin firma de recepción digitalizada." : `Renovación vencida el ${fmtDate(ep.renovacion)}.`,
          roleId: "ssl",
          href: "ssl.html#herramientas",
          badge: "SSL / EPP"
        });
      }
    });
    ensureToolRows(state, "ssl", "medica").forEach((m) => {
      if (m.estado !== "Vigente" && m.vence && daysBetween(today, m.vence) < 0) {
        push({
          id: "act_med_" + m.id,
          severity: "error",
          category: "Legal",
          title: `Examen médico (${m.tipo}): ${m.colaborador}`,
          detail: `Vencido el ${fmtDate(m.vence)} · estatus: ${m.estado}.`,
          roleId: "ssl",
          href: "ssl.html#herramientas",
          badge: "Vencido"
        });
      }
    });

    // 5. Dirección: aprobaciones pendientes y acuerdos vencidos
    ensureToolRows(state, "direccion", "aprobaciones").forEach((a) => {
      if (a.decision !== "Pendiente") return;
      const dWait = daysBetween(a.fecha, today);
      push({
        id: "act_apr_" + a.id,
        severity: dWait > 3 ? "error" : "warning",
        category: "Coordinación",
        title: `Aprobación pendiente: ${a.solicitud}`,
        detail: `Área: ${a.area} · ${dWait} días en espera (SLA 72h).`,
        roleId: "direccion",
        href: "direccion.html#herramientas",
        badge: dWait > 3 ? "Fuera 72h" : "Por aprobar"
      });
    });
    ensureToolRows(state, "direccion", "comite").forEach((c) => {
      if (c.estado === "Abierto" && c.vence && daysBetween(today, c.vence) < 0) {
        push({
          id: "act_com_" + c.id,
          severity: "error",
          category: "Coordinación",
          title: `Acuerdo vencido: ${c.acuerdo}`,
          detail: `Responsable: ${c.responsable} · comprometido el ${fmtDate(c.vence)}.`,
          roleId: "direccion",
          href: "direccion.html#herramientas",
          badge: "Comité"
        });
      }
    });

    // 6. Ausencias pendientes de aprobación
    ensureToolRows(state, "personal", "ausencias").forEach((au) => {
      if (au.estado === "Pendiente") {
        push({
          id: "act_aus_" + au.id,
          severity: "primary",
          category: "Coordinación",
          title: `Solicitud de ${au.tipo}: ${au.colaborador}`,
          detail: `${fmtDate(au.inicio)} al ${fmtDate(au.fin)} (${au.depto || "General"}).`,
          roleId: "personal",
          href: "personal.html#herramientas",
          badge: "Ausencia"
        });
      }
    });

    // 7. Handoffs entre cargos pendientes / vencidos
    (state.handoffs || []).forEach((h) => {
      if (h.status === "Completado") return;
      const st = handoffState(h);
      const fromRole = roleMap[h.from];
      push({
        id: "act_ho_" + h.id,
        severity: st.key === "overdue" ? "error" : "warning",
        category: "Coordinación",
        title: h.title,
        detail: `Entregado por ${fromRole ? fromRole.tabName : h.from} · compromiso ${fmtDate(h.due)}.`,
        roleId: h.to,
        href: `${(roleMap[h.to] || ROLES[0]).page}#equipo`,
        badge: st.key === "overdue" ? "Vencida" : "Bandeja"
      });
    });

    // 8. Objetivos del mes en estado rojo
    ROLES.forEach((r) => {
      roleObjectivesEval(state, r.id, activeMonth).forEach((o) => {
        if (o.ev && o.ev.status === "red") {
          push({
            id: `act_obj_${r.id}_${o.obj.id}`,
            severity: "error",
            category: "Objetivos",
            title: `Objetivo en rojo: ${o.obj.name}`,
            detail: `Resultado: ${o.actual} ${o.obj.unit} vs meta ${o.obj.direction === "lower_better" ? "≤" : "≥"} ${o.obj.target} ${o.obj.unit} (${o.ev.compliance}%).`,
            roleId: r.id,
            href: `${r.page}#resumen`,
            badge: `${o.ev.compliance}%`
          });
        }
      });
    });

    const rank = { error: 0, warning: 1, primary: 2 };
    items.sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));
    return items;
  }

  /* ---------- Informe mensual consolidado ---------- */
  function monthReport(state, month) {
    const prevMonth = monthOffset(month, -1);
    const roles = ROLES.map((role) => {
      const stats = monthStats(state, role.id, month);
      const prevStats = monthStats(state, role.id, prevMonth);
      const objs = roleObjectivesEval(state, role.id, month);
      const index = roleIndex(state, role.id, month);
      const prevIndex = roleIndex(state, role.id, prevMonth);
      const count = (s) => objs.filter((o) => o.ev && o.ev.status === s).length;
      return {
        role, stats, prevStats, objs, index, prevIndex,
        delta: index !== null && prevIndex !== null ? index - prevIndex : null,
        green: count("green"), yellow: count("yellow"), red: count("red"),
        handoffs: handoffStats(state, month, role.id)
      };
    });
    const idx = roles.map((r) => r.index).filter((x) => x !== null);
    const prevIdx = roles.map((r) => r.prevIndex).filter((x) => x !== null);
    const globalIndex = idx.length ? Math.round(avg(idx)) : null;
    const prevGlobal = prevIdx.length ? Math.round(avg(prevIdx)) : null;
    const sum = (f) => roles.reduce((s, r) => s + f(r), 0);
    const totalLogs = sum((r) => r.stats.total);
    const doneLogs = sum((r) => r.stats.done);
    return {
      month, prevMonth, roles, globalIndex, prevGlobal,
      delta: globalIndex !== null && prevGlobal !== null ? globalIndex - prevGlobal : null,
      green: sum((r) => r.green), yellow: sum((r) => r.yellow), red: sum((r) => r.red),
      logs: totalLogs, prevLogs: sum((r) => r.prevStats.total),
      completion: totalLogs ? Math.round((doneLogs / totalLogs) * 100) : null,
      hours: Math.round(sum((r) => r.stats.hours) * 10) / 10,
      prevHours: Math.round(sum((r) => r.prevStats.hours) * 10) / 10,
      handoffs: handoffStats(state, month)
    };
  }

  /* ---------- CSV ---------- */
  function downloadCsv(filename, rows) {
    const esc = (v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = "\ufeff" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function exportStateJson() {
    const blob = new Blob([JSON.stringify(loadState(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `brain-respaldo-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function importStateJson(text) {
    const parsed = JSON.parse(text);
    if (!parsed || parsed.version !== 3 || !parsed.logs) throw new Error("Archivo de respaldo no válido");
    saveState(ensureShape(parsed));
  }

  /* ---------- Header Global estilo PeopleForce ---------- */
  const REPORT_SEARCH_INDEX = [
    { id: "rep-bitacora", title: "Bitácora consolidada del mes", area: "Auditoría" },
    { id: "rep-titular", title: "Productividad por titular responsable", area: "Auditoría" },
    { id: "rep-handoffs", title: "Engranaje de tareas entre cargos", area: "Auditoría" },
    { id: "rep-objetivos", title: "Titularidad de objetivos SMART", area: "Desempeño" },
    { id: "rep-contratos", title: "Contratos por vencer (30/15/5d)", area: "RRHH Core" },
    { id: "rep-expedientes", title: "Vigencia documental de expedientes", area: "RRHH Core" },
    { id: "rep-ausencias", title: "Cronología de ausencias y reposos", area: "RRHH Core" },
    { id: "rep-parafiscales", title: "Obligaciones parafiscales IVSS/FAOV/INCES/MINTRA", area: "Nómina" },
    { id: "rep-salarial", title: "Novedades y ajustes salariales", area: "Nómina" },
    { id: "rep-evaluaciones", title: "Evaluaciones 360° y PDI activos", area: "Desempeño" },
    { id: "rep-formacion", title: "Plan anual de formación y eficacia", area: "L&D" },
    { id: "rep-bienestar", title: "Comparativa interanual de Bienestar", area: "Bienestar" },
    { id: "rep-embudo", title: "Embudo ATS por etapa y fuente", area: "Reclutamiento" },
    { id: "rep-pipeline", title: "Pipeline de vacantes y SLA", area: "Reclutamiento" }
  ];

  function buildSearchIndex(state) {
    const out = [];
    ROLES.forEach((r) => {
      out.push({ type: "Cargo", title: r.tabName, sub: `${r.dept} · ${r.owner}`, href: r.page });
      getRoleObjectives(state, r.id).forEach((o) => {
        out.push({ type: "Objetivo", title: o.name, sub: `${r.tabName} · Meta ${o.direction === "lower_better" ? "≤" : "≥"} ${o.target} ${o.unit}`, href: `${r.page}#resumen` });
      });
      (state.logs[r.id] || []).slice(0, 6).forEach((l) => {
        out.push({ type: "Labor", title: l.title, sub: `${r.tabName} · ${fmtDate(l.ts)} · ${l.author || r.owner}`, href: `${r.page}#bitacora` });
      });
    });
    (state.applicants || []).forEach((a) => {
      out.push({ type: "Candidato", title: a.name, sub: `${a.vacancyTitle} · ${a.status} · ${a.score || 80}%`, href: "ats.html#herramientas" });
    });
    ensureToolRows(state, "personal", "contratos").forEach((c) => {
      out.push({ type: "Contrato", title: c.colaborador, sub: `${c.tipo} · ${c.vence ? "Vence " + fmtDate(c.vence) : "Indeterminado"}`, href: "personal.html#herramientas" });
    });
    REPORT_SEARCH_INDEX.forEach((rp) => {
      out.push({ type: "Reporte", title: rp.title, sub: `${rp.area} · Exportable CSV`, href: `kpis.html?reporte=${rp.id}#reportes` });
    });
    return out;
  }

  const SIDEBAR_COLLAPSE_KEY = "brain_sidebar_collapsed_v1";
  let _sidebarCtx = null;
  let _expandedRoles = new Set();
  let _kpisExpanded = false;
  let _portalExpanded = false;

  const SVG_ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/>',
    inbox: '<path d="M4 13h4l1.8 3h4.4L16 13h4"/><path d="M5.5 5h13L20 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6l1.5-8Z"/>',
    kpis: '<path d="M4 19h16"/><rect x="6" y="11" width="3" height="8" rx="0.5"/><rect x="11" y="7" width="3" height="12" rx="0.5"/><rect x="16" y="4" width="3" height="15" rx="0.5"/>',
    ats: '<circle cx="9.5" cy="8.5" r="3.5"/><path d="M3.5 19a6 6 0 0 1 12 0"/><path d="M18 8v6M15 11h6"/>',
    personal: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16a3 3 0 0 1 5 0M14 10h4M14 13.5h4"/>',
    nomina: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 12h.01M17 12h.01"/>',
    formacion: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5 2.5 9Z"/><path d="M6 11v4.5c0 1.4 2.7 3 6 3s6-1.6 6-3V11"/>',
    desempeno: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    ssl: '<path d="M12 3 5 6v5.5c0 4.6 3 8.2 7 9.5 4-1.3 7-4.9 7-9.5V6l-7-3Z"/><path d="M9.5 12l1.8 1.8 3.5-3.6"/>',
    relaciones: '<path d="M16 17l5-5-5-5M21 12H9"/><path d="M12 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h6"/>',
    bienestar: '<path d="M12 20s-7-4.3-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.7-7 10-7 10Z"/>',
    direccion: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h5M8 17h3"/>',
    portal: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    download: '<path d="M12 4v11m0 0-4-4m4 4 4-4"/><path d="M4 18v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1"/>',
    upload: '<path d="M12 16V5m0 0-4 4m4-4 4 4"/><path d="M4 18v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1"/>',
    print: '<path d="M7 8V4h10v4"/><rect x="4" y="8" width="16" height="8" rx="1.5"/><path d="M7 14h10v6H7z"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    collapse: '<path d="M14 6l-6 6 6 6"/>'
  };

  function sbIcon(name, cls) {
    const p = SVG_ICONS[name] || SVG_ICONS.home;
    return `<svg viewBox="0 0 24 24" class="${cls || "w-4 h-4 shrink-0"}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  }

  function brainLogoSvg() {
    return `
      <svg viewBox="0 0 64 64" class="w-6 h-6" fill="none" aria-hidden="true">
        <path d="M29 14c-6.5 0-11.5 4.2-12.5 10.2-2.6 1.5-4.5 4.3-4.5 7.6 0 3.2 1.7 6 4.2 7.5.7 5.5 5.4 9.7 11.3 9.7h1.5V14Z" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
        <path d="M35 14c6.5 0 11.5 4.2 12.5 10.2 2.6 1.5 4.5 4.3 4.5 7.6 0 3.2-1.7 6-4.2 7.5-.7 5.5-5.4 9.7-11.3 9.7H35V14Z" stroke="#2dd4bf" stroke-width="4" stroke-linejoin="round"/>
        <path class="fold-anim" d="M21 26c2.5 0 4 1.8 4 4.2" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
        <path class="fold-anim" d="M43 26c-2.5 0-4 1.8-4 4.2" stroke="#2dd4bf" stroke-width="3.5" stroke-linecap="round"/>
        <circle class="syn-left" cx="22" cy="39" r="2.8" fill="#ffffff"/>
        <circle class="syn-right" cx="42" cy="39" r="2.8" fill="#2dd4bf"/>
      </svg>`;
  }

  function ensureSearchModal() {
    if (document.getElementById("brain-search-modal")) return;
    const esc = BD.escapeHtml;
    const modal = document.createElement("div");
    modal.id = "brain-search-modal";
    modal.className = "brain-modal-backdrop hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Buscador global de Brain");
    modal.innerHTML = `
      <div class="w-full max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xl overflow-hidden">
        <div class="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border)]">
          <span class="text-[var(--muted-foreground)]">${sbIcon("search", "w-4 h-4")}</span>
          <input id="brain-search-input" type="search" placeholder="Buscar cargos, objetivos, candidatos, contratos, reportes o labores..." class="flex-1 bg-transparent text-sm text-[var(--foreground)] focus:outline-none" />
          <button type="button" id="brain-search-close" class="text-xs px-2 py-1 rounded border border-[var(--border)] text-[var(--muted-foreground)] cursor-pointer hover:text-[var(--foreground)]">Esc</button>
        </div>
        <div id="brain-search-results" class="max-h-96 overflow-y-auto p-2 space-y-1"></div>
      </div>`;
    document.body.appendChild(modal);

    const input = document.getElementById("brain-search-input");
    const results = document.getElementById("brain-search-results");
    const closeSearch = () => modal.classList.add("hidden");
    const paintResults = (query) => {
      const idx = buildSearchIndex(loadState());
      const q = (query || "").trim().toLowerCase();
      const matches = q
        ? idx.filter((x) => `${x.type} ${x.title} ${x.sub}`.toLowerCase().includes(q)).slice(0, 18)
        : idx.filter((x) => x.type === "Cargo" || x.type === "Reporte").slice(0, 12);
      if (!matches.length) {
        results.innerHTML = `<p class="text-xs text-[var(--muted-foreground)] py-6 text-center">Sin coincidencias para "${esc(query)}".</p>`;
        return;
      }
      results.innerHTML = matches.map((m) => `
        <a href="${esc(m.href)}" class="flex items-center justify-between gap-3 px-3 py-2 rounded-lg hover:bg-[var(--accent)] transition-colors">
          <div class="min-w-0">
            <p class="text-xs font-semibold truncate">${esc(m.title)}</p>
            <p class="text-xs text-[var(--muted-foreground)] truncate">${esc(m.sub)}</p>
          </div>
          <span class="text-xs px-2 py-0.5 rounded bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] shrink-0">${esc(m.type)}</span>
        </a>`).join("");
    };
    const openSearch = () => {
      modal.classList.remove("hidden");
      input.value = "";
      paintResults("");
      setTimeout(() => input.focus(), 10);
    };
    input.addEventListener("input", () => paintResults(input.value));
    document.getElementById("brain-search-close").addEventListener("click", closeSearch);
    modal.addEventListener("click", (e) => { if (e.target === modal) closeSearch(); });
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      } else if (e.key === "Escape" && !modal.classList.contains("hidden")) {
        closeSearch();
      }
    });
    modal._openSearch = openSearch;
  }

  function ensureInboxModal() {
    if (document.getElementById("brain-inbox-modal")) return;
    const esc = BD.escapeHtml;
    const modal = document.createElement("div");
    modal.id = "brain-inbox-modal";
    modal.className = "brain-modal-backdrop hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Bandeja Requiere tu acción");
    modal.innerHTML = `
      <div class="w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xl overflow-hidden flex flex-col max-h-[80vh]">
        <div class="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border)]">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">Bandeja Global</p>
            <h2 id="inbox-modal-title" class="text-base font-bold">Requiere tu acción</h2>
          </div>
          <button type="button" id="brain-inbox-close" class="text-xs px-2.5 py-1 rounded border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer">Esc</button>
        </div>
        <div id="inbox-modal-filters" class="flex flex-wrap gap-1.5 px-5 py-2.5 border-b border-[var(--border)] bg-[var(--background)]"></div>
        <div id="inbox-modal-list" class="overflow-y-auto p-4 space-y-2 flex-1"></div>
        <div class="px-5 py-2.5 border-t border-[var(--border)] bg-[var(--background)] flex items-center justify-between text-xs">
          <span class="text-[var(--muted-foreground)]">Priorizadas por vencimiento y riesgo legal.</span>
          <a href="index.html#requiere-accion" class="text-[var(--primary)] font-semibold hover:underline">Abrir en Inicio &rarr;</a>
        </div>
      </div>`;
    document.body.appendChild(modal);

    let activeCat = "ALL";
    const FILTERS = [
      { key: "ALL", label: "Todas", match: () => true },
      { key: "error", label: "Críticas", match: (i) => i.severity === "error" },
      { key: "Legal", label: "Legal", match: (i) => i.category === "Legal" },
      { key: "Coordinación", label: "Coordinación", match: (i) => i.category === "Coordinación" },
      { key: "Objetivos", label: "Objetivos", match: (i) => i.category === "Objetivos" }
    ];
    const sevCls = {
      error: "bg-[var(--error)]/15 text-[var(--error)]",
      warning: "bg-[var(--warning)]/15 text-[var(--warning)]",
      primary: "bg-[var(--primary)]/15 text-[var(--primary)]"
    };

    const paint = () => {
      const items = getActionItems(loadState());
      document.getElementById("inbox-modal-title").textContent = `Requiere tu acción (${items.length})`;
      const fEl = document.getElementById("inbox-modal-filters");
      fEl.innerHTML = FILTERS.map((f) => {
        const c = items.filter(f.match).length;
        const on = activeCat === f.key;
        return `<button type="button" data-imf="${f.key}" class="px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer ${on ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"}">${esc(f.label)} (${c})</button>`;
      }).join("");
      fEl.querySelectorAll("[data-imf]").forEach((b) => {
        b.addEventListener("click", () => { activeCat = b.dataset.imf; paint(); });
      });

      const def = FILTERS.find((f) => f.key === activeCat) || FILTERS[0];
      const filtered = items.filter(def.match);
      const list = document.getElementById("inbox-modal-list");
      list.innerHTML = filtered.length
        ? filtered.map((it) => `
          <a href="${esc(it.href)}" class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] transition-colors">
            <div class="min-w-0 space-y-0.5">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2 py-0.5 rounded text-xs font-semibold ${sevCls[it.severity] || sevCls.primary}">${esc(it.badge)}</span>
                <p class="text-xs font-semibold truncate">${esc(it.title)}</p>
              </div>
              <p class="text-xs text-[var(--muted-foreground)]">${esc(it.detail)}</p>
              <p class="text-xs text-[var(--muted-foreground)]">${esc(it.roleName)} · ${esc(it.owner)}</p>
            </div>
            <span class="text-xs font-semibold text-[var(--primary)] shrink-0">Atender &rarr;</span>
          </a>`).join("")
        : `<p class="text-xs text-[var(--muted-foreground)] py-8 text-center">Sin pendientes en esta categoría.</p>`;
      list.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => modal.classList.add("hidden")));
    };

    const close = () => modal.classList.add("hidden");
    const open = () => { modal.classList.remove("hidden"); paint(); };
    document.getElementById("brain-inbox-close").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.classList.contains("hidden")) close();
    });
    modal._openInbox = open;
  }

  function renderPublicPortalHeader(header) {
    header.className = "sticky top-0 z-40 bg-[var(--background)]/95 backdrop-blur border-b border-[var(--border)]";
    header.innerHTML = `
      <div class="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <a href="portal-empleo.html?vista=publica" class="flex items-center gap-2.5 min-w-0">
          <div class="brain-logo-badge w-9 h-9 rounded-xl bg-[#0f172a] text-white flex items-center justify-center shrink-0 shadow-sm border border-[var(--border)]">
            ${brainLogoSvg()}
          </div>
          <div class="flex items-center gap-2 min-w-0">
            <img src="assets/weppa.png" alt="Weppa" class="h-7 w-7 rounded-md object-cover shrink-0" />
            <img src="assets/ofimak.png" alt="Ofimak" class="h-7 w-7 rounded-full object-cover shrink-0" />
            <span class="hidden sm:inline text-xs font-semibold text-[var(--foreground)] truncate">Portal de Empleo · Weppa &amp; Ofimak</span>
          </div>
        </a>
        <a href="portal-empleo.html" class="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors whitespace-nowrap">
          &larr; Volver al panel interno
        </a>
      </div>
    `;
  }

  function renderSidebarContents() {
    const sb = document.getElementById("brain-sidebar");
    if (!sb || !_sidebarCtx) return;
    const esc = BD.escapeHtml;
    const activeKey = _sidebarCtx.activeKey;
    const state = loadState();
    const activeMonth = defaultMonth(state);
    const currentRoleId = window.BRAIN_ROLE_ID || null;
    const currentRole = currentRoleId ? ROLES.find((r) => r.id === currentRoleId) : null;
    const actionItems = getActionItems(state, activeMonth);
    const hasCritical = actionItems.some((i) => i.severity === "error");
    const hash = (window.location.hash || "").slice(1);
    const isKpis = activeKey === "kpis";
    const isPortal = activeKey === "portal";
    const activeRoleTab = currentRole
      ? (["resumen", "herramientas", "bitacora", "equipo"].includes(hash) ? hash : "resumen")
      : null;

    const ROLE_SUBS = [
      { id: "resumen", label: "Objetivos del mes" },
      { id: "herramientas", label: "Herramientas del cargo" },
      { id: "bitacora", label: "Bitácora mensual" },
      { id: "equipo", label: "Trabajo en equipo" }
    ];
    const KPI_SUBS = [
      { id: "resumen-ejecutivo", label: "Resumen Ejecutivo" },
      { id: "auditoria-cargos", label: "Auditoría 9 Cargos" },
      { id: "tendencias-sla", label: "Tendencias y SLA" },
      { id: "matriz-objetivos", label: "Matriz SMART (27+)" },
      { id: "reportes", label: "Catálogo 14 Reportes" }
    ];
    const PORTAL_SUBS = [
      { href: "portal-empleo.html#vacantes-disponibles", id: "vacantes-disponibles", label: "Vacantes disponibles" },
      { href: "portal-empleo.html#formulario-postulacion", id: "formulario-postulacion", label: "Formulario de postulación" },
      { href: "portal-empleo.html?vista=publica", id: "vista-publica", label: "Vista candidato externo ↗" }
    ];

    const collapsed = sb.classList.contains("is-collapsed");
    const profileName = currentRole ? currentRole.owner : isKpis ? "Comité de Dueños" : isPortal ? "Selección y Talento" : "Equipo Weppa & Ofimak";
    const profileSub = currentRole ? currentRole.tabName : isKpis ? "Weppa & Ofimak" : isPortal ? "Portal de Empleo" : "Brain TH";
    const profileInitials = profileName.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");

    sb.innerHTML = `
      <div class="sb-header relative h-14 px-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
        <a href="index.html" class="flex items-center gap-2.5 min-w-0" title="Ir al Centro de Comando (Inicio)">
          <div class="brain-logo-badge w-8 h-8 rounded-lg bg-[#0f172a] text-white flex items-center justify-center shrink-0 border border-[var(--border)]">
            ${brainLogoSvg()}
          </div>
          <div class="sb-label min-w-0 leading-tight">
            <span class="block font-bold text-sm tracking-tight text-[var(--foreground)]">Brain</span>
            <span class="block text-xs text-[var(--muted-foreground)] truncate">Weppa &amp; Ofimak</span>
          </div>
        </a>
        <button type="button" id="sb-toggle-collapse" title="${collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}" aria-label="${collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}"
          class="sb-collapse-btn hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--accent)] transition-colors cursor-pointer shrink-0">
          <svg viewBox="0 0 24 24" class="w-4 h-4 transition-transform ${collapsed ? "rotate-180" : ""}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_ICONS.collapse}</svg>
        </button>
        <button type="button" id="sb-mobile-close" aria-label="Cerrar menú lateral"
          class="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--accent)] cursor-pointer shrink-0">
          ${sbIcon("close", "w-4 h-4")}
        </button>
      </div>

      <div class="px-3 pt-3 pb-2 shrink-0">
        <button type="button" id="sb-search-trigger" title="Buscar en Brain (⌘K)" aria-label="Buscar en Brain"
          class="sb-center-collapsed w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors cursor-pointer">
          ${sbIcon("search", "w-4 h-4 shrink-0")}
          <span class="sb-label flex-1 text-left truncate">Buscar...</span>
          <kbd class="sb-label px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)] text-xs font-mono">⌘K</kbd>
        </button>
      </div>

      <nav aria-label="Navegación lateral" class="brain-sidebar-scroll px-2.5 py-2 space-y-4">
        <!-- GENERAL -->
        <div class="space-y-0.5">
          <p class="sb-section-title px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">General</p>
          <a href="index.html" title="Inicio (Centro de Comando)" class="sb-item">
            ${sbIcon("home")}
            <span class="sb-label truncate">Inicio (Centro de Comando)</span>
          </a>
          <button type="button" id="sb-inbox-trigger" title="Requiere tu acción (${actionItems.length})" class="sb-item cursor-pointer text-left">
            ${sbIcon("inbox")}
            <span class="sb-label flex-1 truncate">Requiere tu acción</span>
            <span class="sb-label px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums shrink-0 ${hasCritical ? "bg-[var(--error)]/15 text-[var(--error)]" : "bg-[var(--primary)]/15 text-[var(--primary)]"}">${actionItems.length}</span>
          </button>

          <div>
            <div class="flex items-center gap-0.5">
              <a href="kpis.html" title="KPIs y Reportes (Dueños)" class="sb-item flex-1 ${isKpis ? "is-active" : ""}">
                ${sbIcon("kpis")}
                <span class="sb-label truncate">KPIs y Reportes (Dueños)</span>
              </a>
              <button type="button" id="sb-toggle-kpis" aria-label="Desplegar secciones de KPIs" aria-expanded="${_kpisExpanded ? "true" : "false"}"
                class="sb-chevron p-1.5 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--accent)] cursor-pointer shrink-0">
                <svg viewBox="0 0 24 24" class="w-3.5 h-3.5 transition-transform ${_kpisExpanded ? "" : "-rotate-90"}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_ICONS.chevron}</svg>
              </button>
            </div>
            ${_kpisExpanded ? `
              <div class="sb-subnav">
                ${KPI_SUBS.map((s) => `<a href="kpis.html#${s.id}" class="sb-sub-item ${isKpis && hash === s.id ? "is-active" : ""}"><span>${esc(s.label)}</span></a>`).join("")}
              </div>` : ""}
          </div>
        </div>

        <!-- CARGOS Y MÓDULOS (9) -->
        <div class="space-y-0.5">
          <p class="sb-section-title px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Cargos y Módulos (9)</p>
          ${ROLES.map((r) => {
            const isCur = currentRoleId === r.id;
            const isOpen = _expandedRoles.has(r.id);
            const idx = roleIndex(state, r.id, activeMonth);
            const dotColor = idx === null ? "bg-[var(--border)]" : idx >= 90 ? "bg-[var(--success)]" : idx >= 75 ? "bg-[var(--warning)]" : "bg-[var(--error)]";
            const pend = (state.handoffs || []).filter((h) => h.to === r.id && h.status !== "Completado").length;
            return `
              <div>
                <div class="flex items-center gap-0.5">
                  <a href="${r.page}" title="${esc(r.tabName)} · ${esc(r.owner)}" class="sb-item flex-1 ${isCur ? "is-active" : ""}">
                    ${sbIcon(r.id)}
                    <span class="sb-label flex-1 truncate">${esc(r.tabName)}</span>
                    <span class="sb-label flex items-center gap-1.5 shrink-0">
                      ${pend > 0 ? `<span class="px-1.5 py-0.5 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] text-xs font-bold tabular-nums">${pend}</span>` : ""}
                      <span class="w-2 h-2 rounded-full ${dotColor}" title="Índice ${idx === null ? "—" : idx + "%"}"></span>
                    </span>
                  </a>
                  <button type="button" data-sb-role-toggle="${r.id}" aria-label="Desplegar opciones de ${esc(r.tabName)}" aria-expanded="${isOpen ? "true" : "false"}"
                    class="sb-chevron p-1.5 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--accent)] cursor-pointer shrink-0">
                    <svg viewBox="0 0 24 24" class="w-3.5 h-3.5 transition-transform ${isOpen ? "" : "-rotate-90"}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_ICONS.chevron}</svg>
                  </button>
                </div>
                ${isOpen ? `
                  <div class="sb-subnav">
                    ${ROLE_SUBS.map((s) => `
                      <a href="${r.page}#${s.id}" data-sb-sub-role="${r.id}" data-sb-sub-tab="${s.id}" class="sb-sub-item ${isCur && activeRoleTab === s.id ? "is-active" : ""}">
                        <span class="truncate">${esc(s.label)}</span>
                        ${s.id === "equipo" && pend > 0 ? `<span class="px-1.5 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] text-xs font-bold tabular-nums">${pend}</span>` : ""}
                      </a>`).join("")}
                  </div>` : ""}
              </div>`;
          }).join("")}
        </div>

        <!-- PORTAL Y DATOS -->
        <div class="space-y-0.5">
          <p class="sb-section-title px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Portal y Datos</p>
          <div>
            <div class="flex items-center gap-0.5">
              <a href="portal-empleo.html" title="Portal de Empleo (${(state.vacancies || []).length} vacantes)" class="sb-item flex-1 ${isPortal ? "is-active" : ""}">
                ${sbIcon("portal")}
                <span class="sb-label flex-1 truncate">Portal de Empleo</span>
                <span class="sb-label px-1.5 py-0.5 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-bold tabular-nums">${(state.vacancies || []).length}</span>
              </a>
              <button type="button" id="sb-toggle-portal" aria-label="Desplegar opciones de Portal de Empleo" aria-expanded="${_portalExpanded ? "true" : "false"}"
                class="sb-chevron p-1.5 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--accent)] cursor-pointer shrink-0">
                <svg viewBox="0 0 24 24" class="w-3.5 h-3.5 transition-transform ${_portalExpanded ? "" : "-rotate-90"}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_ICONS.chevron}</svg>
              </button>
            </div>
            ${_portalExpanded ? `
              <div class="sb-subnav">
                ${PORTAL_SUBS.map((s) => `<a href="${s.href}" class="sb-sub-item ${isPortal && hash === s.id ? "is-active" : ""}"><span>${esc(s.label)}</span></a>`).join("")}
              </div>` : ""}
          </div>

          <button type="button" id="sb-export-json" title="Descargar respaldo JSON" class="sb-item cursor-pointer text-left">
            ${sbIcon("download")}
            <span class="sb-label truncate">Descargar respaldo JSON</span>
          </button>
          <label for="sb-import-json" title="Cargar respaldo JSON" class="sb-item cursor-pointer">
            ${sbIcon("upload")}
            <span class="sb-label truncate">Cargar respaldo JSON</span>
          </label>
          <input id="sb-import-json" type="file" accept="application/json,.json" class="hidden" />
          <button type="button" id="sb-print-page" title="Imprimir / Guardar PDF" class="sb-item cursor-pointer text-left">
            ${sbIcon("print")}
            <span class="sb-label truncate">Imprimir / Guardar PDF</span>
          </button>
          <button type="button" id="sb-reset-demo" title="Restaurar datos demo" class="sb-item cursor-pointer text-left hover:text-[var(--error)]">
            ${sbIcon("reset")}
            <span class="sb-label truncate">Restaurar datos demo</span>
          </button>
        </div>
      </nav>

      <div class="px-3 py-3 border-t border-[var(--border)] bg-[var(--background)]/60 flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-8 h-8 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-bold inline-flex items-center justify-center shrink-0" title="${esc(profileName)}">${esc(profileInitials)}</span>
          <div class="sb-label min-w-0 leading-tight">
            <p class="text-xs font-semibold truncate">${esc(profileName)}</p>
            <p class="text-xs text-[var(--muted-foreground)] truncate">${esc(profileSub)}</p>
          </div>
        </div>
        <div class="sb-hide-collapsed flex items-center gap-1 shrink-0">
          <img src="assets/weppa.png" alt="Weppa" title="Weppa" class="w-5 h-5 rounded object-cover" />
          <img src="assets/ofimak.png" alt="Ofimak" title="Ofimak" class="w-5 h-5 rounded-full object-cover" />
        </div>
      </div>
    `;

    // Sync topbar inbox badge count if present
    const tbBadge = document.getElementById("topbar-inbox-count");
    if (tbBadge) {
      tbBadge.textContent = actionItems.length;
      tbBadge.className = `px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${hasCritical ? "bg-[var(--error)]/15 text-[var(--error)]" : "bg-[var(--primary)]/15 text-[var(--primary)]"}`;
    }

    // Sidebar event listeners
    const colBtn = document.getElementById("sb-toggle-collapse");
    if (colBtn) {
      colBtn.addEventListener("click", () => {
        const next = !sb.classList.contains("is-collapsed");
        sb.classList.toggle("is-collapsed", next);
        try { localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0"); } catch (e) {}
        renderSidebarContents();
      });
    }
    const closeMob = () => {
      sb.classList.remove("is-mobile-open");
      const bd = document.getElementById("brain-sidebar-backdrop");
      if (bd) bd.classList.add("hidden");
    };
    const mobCloseBtn = document.getElementById("sb-mobile-close");
    if (mobCloseBtn) mobCloseBtn.addEventListener("click", closeMob);

    document.getElementById("sb-search-trigger").addEventListener("click", () => {
      closeMob();
      const m = document.getElementById("brain-search-modal");
      if (m && m._openSearch) m._openSearch();
    });
    document.getElementById("sb-inbox-trigger").addEventListener("click", () => {
      closeMob();
      const m = document.getElementById("brain-inbox-modal");
      if (m && m._openInbox) m._openInbox();
    });
    document.getElementById("sb-toggle-kpis").addEventListener("click", () => {
      _kpisExpanded = !_kpisExpanded;
      renderSidebarContents();
    });
    document.getElementById("sb-toggle-portal").addEventListener("click", () => {
      _portalExpanded = !_portalExpanded;
      renderSidebarContents();
    });
    sb.querySelectorAll("[data-sb-role-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.sbRoleToggle;
        if (_expandedRoles.has(id)) _expandedRoles.delete(id);
        else _expandedRoles.add(id);
        renderSidebarContents();
      });
    });
    sb.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeMob));
    document.getElementById("sb-export-json").addEventListener("click", () => exportStateJson());
    document.getElementById("sb-print-page").addEventListener("click", () => { closeMob(); window.print(); });
    document.getElementById("sb-reset-demo").addEventListener("click", () => {
      if (!confirm("Se restaurarán TODOS los datos demo (bitácoras, objetivos, tareas y herramientas). ¿Continuar?")) return;
      resetState();
      window.location.reload();
    });
    document.getElementById("sb-import-json").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          importStateJson(String(reader.result));
          alert("Respaldo cargado correctamente.");
          window.location.reload();
        } catch (err) {
          alert("No se pudo cargar el respaldo: " + err.message);
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });
  }

  function refreshSidebar() {
    if (!_sidebarCtx) return;
    renderSidebarContents();
  }

  function renderDashboardShell(header, activeKey) {
    const esc = BD.escapeHtml;
    const currentRole = window.BRAIN_ROLE_ID ? ROLES.find((r) => r.id === window.BRAIN_ROLE_ID) : null;
    const isKpis = activeKey === "kpis";
    const isPortal = activeKey === "portal";
    const state = loadState();
    const actionItems = getActionItems(state);
    const hasCritical = actionItems.some((i) => i.severity === "error");
    const logHref = currentRole ? `${currentRole.page}#bitacora` : "ats.html#bitacora";

    _sidebarCtx = { activeKey };
    if (currentRole) _expandedRoles.add(currentRole.id);
    if (isKpis) _kpisExpanded = true;
    if (isPortal) _portalExpanded = true;

    // Wrap existing header, main, and footer inside #brain-app-shell ONCE (move nodes with appendChild)
    if (!document.getElementById("brain-app-shell")) {
      const shell = document.createElement("div");
      shell.id = "brain-app-shell";

      const sb = document.createElement("aside");
      sb.id = "brain-sidebar";
      sb.className = "brain-sidebar print-hide";
      sb.setAttribute("aria-label", "Menú lateral de Brain");
      try {
        if (localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1") sb.classList.add("is-collapsed");
      } catch (e) {}

      const backdrop = document.createElement("div");
      backdrop.id = "brain-sidebar-backdrop";
      backdrop.className = "brain-sidebar-backdrop hidden lg:hidden print-hide";

      const col = document.createElement("div");
      col.id = "brain-workspace-col";

      const main = document.body.querySelector("main");
      const footer = document.getElementById("site-footer");

      document.body.insertBefore(shell, header);
      shell.appendChild(sb);
      shell.appendChild(backdrop);
      shell.appendChild(col);
      col.appendChild(header);
      if (main) {
        const spaceCls = Array.from(main.classList).filter((c) => c.startsWith("space-y-"));
        main.className = ["max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6", ...spaceCls].join(" ");
        col.appendChild(main);
      }
      if (footer) col.appendChild(footer);

      backdrop.addEventListener("click", () => {
        sb.classList.remove("is-mobile-open");
        backdrop.classList.add("hidden");
      });
      window.addEventListener("hashchange", refreshSidebar);
    }

    // Dynamic breadcrumb for slim workspace topbar
    let crumbHtml = "";
    if (currentRole) {
      crumbHtml = `
        <a href="index.html" class="hover:text-[var(--foreground)] transition-colors">Inicio</a>
        <span class="text-[var(--muted-foreground)]/60">/</span>
        <span class="hidden sm:inline text-[var(--muted-foreground)] truncate">${esc(currentRole.dept)}</span>
        <span class="hidden sm:inline text-[var(--muted-foreground)]/60">/</span>
        <span class="text-[var(--foreground)] font-semibold truncate">${esc(currentRole.tabName)}</span>`;
    } else if (isKpis) {
      crumbHtml = `
        <a href="index.html" class="hover:text-[var(--foreground)] transition-colors">Inicio</a>
        <span class="text-[var(--muted-foreground)]/60">/</span>
        <span class="text-[var(--foreground)] font-semibold truncate">KPIs y Reportes (Dueños)</span>`;
    } else if (isPortal) {
      crumbHtml = `
        <a href="index.html" class="hover:text-[var(--foreground)] transition-colors">Inicio</a>
        <span class="text-[var(--muted-foreground)]/60">/</span>
        <span class="text-[var(--foreground)] font-semibold truncate">Portal de Empleo</span>`;
    }

    header.className = "sticky top-0 z-30 bg-[var(--background)]/95 backdrop-blur border-b border-[var(--border)] print-hide";
    header.innerHTML = `
      <div class="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <button type="button" id="topbar-mobile-sidebar" aria-label="Abrir barra lateral"
            class="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] cursor-pointer shrink-0">
            ${sbIcon("menu", "w-4 h-4")}
          </button>
          <div class="flex items-center gap-2 text-xs text-[var(--muted-foreground)] min-w-0">
            ${crumbHtml}
          </div>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button type="button" id="btn-global-search" aria-label="Buscar en Brain" class="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors cursor-pointer">
            ${sbIcon("search", "w-3.5 h-3.5")}
            <span class="hidden md:inline">Buscar</span>
            <kbd class="hidden md:inline px-1.5 py-0.5 rounded bg-[var(--accent)] text-xs font-mono">⌘K</kbd>
          </button>

          <button type="button" id="topbar-inbox-btn" aria-label="Bandeja Requiere tu acción" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] transition-colors cursor-pointer">
            <span class="hidden sm:inline">Bandeja</span>
            <span id="topbar-inbox-count" class="px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${hasCritical ? "bg-[var(--error)]/15 text-[var(--error)]" : "bg-[var(--primary)]/15 text-[var(--primary)]"}">${actionItems.length}</span>
          </button>

          <div class="relative hidden sm:block">
            <button type="button" id="btn-quick-action" aria-expanded="false" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap">
              + Acción rápida
            </button>
            <div id="menu-quick-action" class="hidden absolute right-0 top-full mt-2 w-64 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-lg p-1.5 space-y-0.5 z-50">
              <a href="${logHref}" class="block px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] font-medium">Documentar labor en mi cargo</a>
              <a href="ats.html#herramientas" class="block px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] font-medium">Publicar vacante ATS</a>
              <a href="bienestar.html#herramientas" class="block px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] font-medium">Archivar cotización Bienestar</a>
              <a href="kpis.html" class="block px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] font-medium">Informe mensual de dueños</a>
              <button type="button" id="quick-export-json" class="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] text-[var(--muted-foreground)] cursor-pointer border-t border-[var(--border)] mt-1 pt-2">Descargar respaldo JSON</button>
            </div>
          </div>
        </div>
      </div>
    `;

    ensureSearchModal();
    ensureInboxModal();
    renderSidebarContents();

    document.getElementById("topbar-mobile-sidebar").addEventListener("click", () => {
      const sb = document.getElementById("brain-sidebar");
      const bd = document.getElementById("brain-sidebar-backdrop");
      if (sb) sb.classList.add("is-mobile-open");
      if (bd) bd.classList.remove("hidden");
    });
    document.getElementById("btn-global-search").addEventListener("click", () => {
      const m = document.getElementById("brain-search-modal");
      if (m && m._openSearch) m._openSearch();
    });
    document.getElementById("topbar-inbox-btn").addEventListener("click", () => {
      const m = document.getElementById("brain-inbox-modal");
      if (m && m._openInbox) m._openInbox();
    });
    const qaBtn = document.getElementById("btn-quick-action");
    const qaMenu = document.getElementById("menu-quick-action");
    if (qaBtn && qaMenu) {
      qaBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = qaMenu.classList.contains("hidden");
        qaMenu.classList.toggle("hidden", !open);
        qaBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      document.addEventListener("click", (e) => {
        if (!header.contains(e.target)) {
          qaMenu.classList.add("hidden");
          qaBtn.setAttribute("aria-expanded", "false");
        }
      });
    }
    const qExp = document.getElementById("quick-export-json");
    if (qExp) qExp.addEventListener("click", () => {
      if (qaMenu) qaMenu.classList.add("hidden");
      exportStateJson();
    });
  }

  function renderHeader(activeKey) {
    const header = document.getElementById("site-header");
    if (!header) return;

    // Mode 1: Public candidate view on portal-empleo.html (?vacante=... or ?vista=publica)
    if (activeKey === "portal") {
      const params = new URLSearchParams(window.location.search || "");
      if (params.get("vista") === "publica" || params.get("vacante")) {
        renderPublicPortalHeader(header);
        return;
      }
    }

    // Mode 2: All internal subpages get the PeopleForce-style left sidebar dashboard shell
    if (activeKey !== "home") {
      renderDashboardShell(header, activeKey);
      return;
    }

    // Mode 3: index.html ("home") remains completely unchanged
    const esc = BD.escapeHtml;
    const state = loadState();
    const actionItems = getActionItems(state);
    const displayCount = actionItems.length;

    const navLinkClass = (key) =>
      key === activeKey
        ? "text-[var(--primary)] font-semibold transition-colors whitespace-nowrap"
        : "hover:text-[var(--foreground)] transition-colors whitespace-nowrap";

    const currentRole = window.BRAIN_ROLE_ID ? ROLES.find((r) => r.id === window.BRAIN_ROLE_ID) : null;
    const logHref = currentRole ? `${currentRole.page}#bitacora` : "ats.html#bitacora";

    header.className = "sticky top-0 z-40 bg-[var(--background)]/95 backdrop-blur border-b border-[var(--border)]";
    header.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
        <a href="index.html" class="flex items-center gap-2.5 min-w-0 shrink-0 group">
          <div class="brain-logo-badge w-9 h-9 rounded-xl bg-[#0f172a] text-white flex items-center justify-center shrink-0 shadow-sm border border-[var(--border)]">
            ${brainLogoSvg()}
          </div>
          <div class="truncate">
            <span class="font-bold text-base tracking-tight">Brain</span>
            <span class="hidden xl:inline text-xs text-[var(--muted-foreground)] ml-2">Tecnología de Weppa &amp; Ofimak</span>
          </div>
        </a>

        <nav aria-label="Navegación principal" class="hidden md:flex items-center gap-4 lg:gap-5 text-xs font-medium text-[var(--muted-foreground)]">
          <a href="index.html" class="${navLinkClass("home")}">Inicio</a>
          <div class="relative">
            <button type="button" id="btn-nav-roles" aria-expanded="false" class="${navLinkClass("modulos")} inline-flex items-center gap-1 cursor-pointer">
              9 Cargos <span aria-hidden="true" class="text-xs">▾</span>
            </button>
            <div id="menu-nav-roles" class="hidden absolute left-0 top-full mt-2 w-72 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-lg p-2 grid grid-cols-1 gap-0.5 z-50">
              ${ROLES.map((r) => `
                <a href="${r.page}" class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] transition-colors ${window.BRAIN_ROLE_ID === r.id ? "bg-[var(--primary)]/10 text-[var(--primary)] font-semibold" : "text-[var(--foreground)]"}">
                  <span class="truncate">${esc(r.tabName)}</span>
                  <span class="text-xs text-[var(--muted-foreground)] shrink-0">${esc(r.owner.split(" ")[0])}</span>
                </a>`).join("")}
            </div>
          </div>
          <a href="portal-empleo.html" class="${navLinkClass("portal")}">Portal Empleo</a>
          <a href="bienestar.html" class="${navLinkClass("bienestar")}">Bienestar</a>
          <a href="kpis.html" class="${navLinkClass("kpis")}">KPIs Dueños</a>
        </nav>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
          <button type="button" id="btn-global-search" aria-label="Buscar en Brain" class="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors cursor-pointer">
            <span aria-hidden="true">⌕</span>
            <span class="hidden lg:inline">Buscar</span>
            <kbd class="hidden lg:inline px-1.5 py-0.5 rounded bg-[var(--accent)] text-xs font-mono">⌘K</kbd>
          </button>

          <div class="relative">
            <button type="button" id="btn-header-inbox" aria-expanded="false" aria-label="Bandeja Requiere tu acción" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] transition-colors cursor-pointer">
              <span class="hidden sm:inline">Bandeja</span>
              <span class="px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${actionItems.some((i) => i.severity === "error") ? "bg-[var(--error)]/15 text-[var(--error)]" : "bg-[var(--primary)]/15 text-[var(--primary)]"}">${displayCount}</span>
            </button>
            <div id="menu-header-inbox" class="hidden absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-lg p-3 space-y-2 z-50">
              <div class="flex items-center justify-between border-b border-[var(--border)] pb-2">
                <p class="text-xs font-bold">Requiere tu acción (${actionItems.length})</p>
                <a href="index.html#requiere-accion" class="text-xs text-[var(--primary)] font-semibold hover:underline">Ver todas &rarr;</a>
              </div>
              <div class="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
                ${actionItems.slice(0, 6).map((it) => `
                  <a href="${esc(it.href)}" class="block p-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] transition-colors space-y-0.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-semibold truncate">${esc(it.title)}</span>
                      <span class="text-xs px-1.5 py-0.5 rounded font-semibold shrink-0 ${it.severity === "error" ? "bg-[var(--error)]/15 text-[var(--error)]" : it.severity === "warning" ? "bg-[var(--warning)]/15 text-[var(--warning)]" : "bg-[var(--primary)]/15 text-[var(--primary)]"}">${esc(it.badge)}</span>
                    </div>
                    <p class="text-xs text-[var(--muted-foreground)] truncate">${esc(it.roleName)} · ${esc(it.owner)}</p>
                  </a>`).join("") || `<p class="text-xs text-[var(--muted-foreground)] py-4 text-center">Sin pendientes críticos.</p>`}
              </div>
            </div>
          </div>

          <div class="relative hidden sm:block">
            <button type="button" id="btn-quick-action" aria-expanded="false" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap">
              + Acción rápida
            </button>
            <div id="menu-quick-action" class="hidden absolute right-0 top-full mt-2 w-64 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-lg p-1.5 space-y-0.5 z-50">
              <a href="${logHref}" class="block px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] font-medium">Documentar labor en mi cargo</a>
              <a href="ats.html#herramientas" class="block px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] font-medium">Publicar vacante ATS</a>
              <a href="bienestar.html#herramientas" class="block px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] font-medium">Archivar cotización Bienestar</a>
              <a href="kpis.html" class="block px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] font-medium">Informe mensual de dueños</a>
              <button type="button" id="quick-export-json" class="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[var(--accent)] text-[var(--muted-foreground)] cursor-pointer border-t border-[var(--border)] mt-1 pt-2">Descargar respaldo JSON</button>
            </div>
          </div>

          <button type="button" id="btn-mobile-menu" aria-label="Abrir menú" aria-expanded="false" class="md:hidden px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-semibold cursor-pointer">
            ☰
          </button>
        </div>
      </div>

      <div id="mobile-nav-panel" class="hidden md:hidden border-t border-[var(--border)] bg-[var(--card)] px-4 py-3 space-y-3">
        <div class="flex flex-wrap gap-2">
          <a href="index.html" class="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium">Inicio</a>
          <a href="portal-empleo.html" class="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium">Portal Empleo</a>
          <a href="bienestar.html" class="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium">Bienestar</a>
          <a href="kpis.html" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold">KPIs Dueños</a>
        </div>
        <div class="border-t border-[var(--border)] pt-2">
          <p class="text-xs font-semibold text-[var(--muted-foreground)] mb-1.5">9 Cargos Operativos</p>
          <div class="grid grid-cols-1 gap-1">
            ${ROLES.map((r) => `<a href="${r.page}" class="px-2.5 py-1.5 rounded-lg text-xs hover:bg-[var(--accent)] flex justify-between"><span>${esc(r.tabName)}</span><span class="text-[var(--muted-foreground)]">${esc(r.owner)}</span></a>`).join("")}
          </div>
        </div>
      </div>
    `;

    const menus = [
      ["btn-nav-roles", "menu-nav-roles"],
      ["btn-header-inbox", "menu-header-inbox"],
      ["btn-quick-action", "menu-quick-action"]
    ];
    const closeAllMenus = (exceptId) => {
      menus.forEach(([bid, mid]) => {
        if (mid === exceptId) return;
        const m = document.getElementById(mid);
        const b = document.getElementById(bid);
        if (m) m.classList.add("hidden");
        if (b) b.setAttribute("aria-expanded", "false");
      });
    };
    menus.forEach(([bid, mid]) => {
      const b = document.getElementById(bid);
      const m = document.getElementById(mid);
      if (!b || !m) return;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = m.classList.contains("hidden");
        closeAllMenus(willOpen ? mid : null);
        m.classList.toggle("hidden", !willOpen);
        b.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });
    });
    const mobBtn = document.getElementById("btn-mobile-menu");
    const mobPanel = document.getElementById("mobile-nav-panel");
    if (mobBtn && mobPanel) {
      mobBtn.addEventListener("click", () => {
        const open = mobPanel.classList.contains("hidden");
        mobPanel.classList.toggle("hidden", !open);
        mobBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }
    const qExp = document.getElementById("quick-export-json");
    if (qExp) qExp.addEventListener("click", () => { closeAllMenus(); exportStateJson(); });
    document.addEventListener("click", (e) => {
      if (!header.contains(e.target)) closeAllMenus();
    });

    ensureSearchModal();
    const searchBtn = document.getElementById("btn-global-search");
    if (searchBtn) {
      searchBtn.addEventListener("click", () => {
        closeAllMenus();
        const m = document.getElementById("brain-search-modal");
        if (m && m._openSearch) m._openSearch();
      });
    }
  }

  // Reemplaza las funciones de estado y encabezado, y publica la nueva API.
  Object.assign(BD, {
    loadState, saveState, resetState, renderHeader, refreshSidebar,
    SEED_MONTHS, FLOWS, HANDOFF_TEMPLATES, REPORT_SEARCH_INDEX,
    todayISO, nowTs, addDays, daysBetween, monthOf, currentMonth, monthLabel, monthShort, monthOffset,
    fmtDate, fmtDateTime, fmtDayHeading,
    getRoleObjectives, addCustomObjective,
    evalObjective, objectiveActual, roleObjectivesEval, roleIndex,
    monthLogs, monthStats, getMonths, defaultMonth, addLog,
    handoffState, createHandoff, handoffStats, triggerWorkflow, workflowStats,
    getActionItems, monthReport,
    downloadCsv, exportStateJson, importStateJson
  });
})();
