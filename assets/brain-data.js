window.BRAIN_DATA = (function () {
  const DEFAULT_VACANCIES = [
    { id: "vac-contable", title: "Analista Contable", dept: "Finanzas", modality: "Presencial · Caracas", priority: "Alta", active: true },
    { id: "vac-logistica", title: "Coordinador de Logística", dept: "Operaciones", modality: "Presencial · Almacén", priority: "Alta", active: true },
    { id: "vac-ventas", title: "Ejecutivo Comercial", dept: "Ventas", modality: "Híbrido · Gran Caracas", priority: "Media", active: true }
  ];

  const DEFAULT_APPLICANTS = [
    { id: "app1", name: "Valentina Rivas", phone: "0414-3219876", email: "vrivas@gmail.com", vacancyId: "vac-contable", vacancyTitle: "Analista Contable", source: "WhatsApp / Grupos Empleo", cv: "5 años en contabilidad, declaraciones IVSS/FAOV/INCES.", status: "Preseleccionado", date: "Hoy, 10:15" },
    { id: "app2", name: "Gabriel Morales", phone: "0412-8874410", email: "gmorales@hotmail.com", vacancyId: "vac-logistica", vacancyTitle: "Coordinador de Logística", source: "LinkedIn", cv: "Ing. Industrial, manejo de inventarios y despacho.", status: "En evaluación", date: "Hoy, 09:05" },
    { id: "app3", name: "Daniela Pacheco", phone: "0424-1903321", email: "dpacheco@gmail.com", vacancyId: "vac-ventas", vacancyTitle: "Ejecutivo Comercial", source: "Instagram / Redes", cv: "Experiencia B2B en suministros corporativos.", status: "Recibido", date: "Ayer, 17:40" },
    { id: "app4", name: "Ricardo Soto", phone: "0414-7721109", email: "rsoto.cont@gmail.com", vacancyId: "vac-contable", vacancyTitle: "Analista Contable", source: "Kuentro", cv: "Lic. Contaduría Pública, manejo multimoneda.", status: "En evaluación", date: "Ayer, 14:22" }
  ];

  const DEFAULT_BIENESTAR_QUOTES = [
    { id: "bq1", event: "Evento y Bolsas de Navidad", supplier: "Eventos & Catering CCS", refCode: "COT-2026-089 · 68 personas", prevYear: 7000, currentQuote: 7450, status: "Aprobada / Pagada" },
    { id: "bq2", event: "Fiesta Día del Trabajador", supplier: "Producciones Ávila", refCode: "COT-2026-031 · Salón y agasajo", prevYear: 2800, currentQuote: 2950, status: "Aprobada / Pagada" },
    { id: "bq3", event: "Obsequio Día de las Madres", supplier: "Corporativos VIP", refCode: "COT-2026-044 · 34 colaboradoras", prevYear: 1350, currentQuote: 1420, status: "Aprobada / Pagada" },
    { id: "bq4", event: "Obsequio Día del Padre", supplier: "Distribuidora Gourmet", refCode: "COT-2026-052 · 31 colaboradores", prevYear: 1200, currentQuote: 1250, status: "Enviada a pago" },
    { id: "bq5", event: "Útiles Escolares (Hijos)", supplier: "Mayorista Escolar Ofimak", refCode: "COT-2026-071 · 29 kits escolares", prevYear: 1600, currentQuote: 1580, status: "Cotización archivada" }
  ];

  const ROLES = [
    {
      id: "ats",
      page: "ats.html",
      badge: "Módulo 1 y 1.1",
      tabName: "Reclutamiento y Portal (ATS)",
      title: "Especialista de Reclutamiento, Portal de Empleo y Onboarding",
      dept: "Atracción de Talento",
      desc: "Publica vacantes en el portal propio con links para redes/grupos de empleo, alimenta la base de datos digital de candidatos, controla el pipeline de 9 etapas y gestiona el Onboarding.",
      processes: ["Portal de Empleo y Difusión", "Control de Vacantes", "Evaluación Técnica/Psicológica", "Verificación Cédula/Referencias", "Planteamiento de Oferta", "Onboarding y Equipos"],
      responsibilities: [
        { id: "r0", text: "Publicar vacantes en el Portal de Empleo propio y difundir link en redes y grupos de empleo", done: true },
        { id: "r1", text: "Actualizar estatus de vacantes abiertas en las 9 etapas del pipeline", done: true },
        { id: "r2", text: "Clasificar postulantes en la Base de Datos Digital según fuente (WhatsApp, LinkedIn, Kuentro, referidos)", done: true },
        { id: "r3", text: "Validar verificación de cédula y referencias laborales antes de oferta", done: false },
        { id: "r4", text: "Confirmar presentación de empresa, inducción y asignación de equipos (Onboarding)", done: false }
      ],
      crmTitle: "Pipeline Interno de Vacantes y Tiempo de Cobertura",
      crmSubtitle: "Cálculo automático entre fecha de aprobación y cierre",
      crmTag: "Pipeline 9 Estados",
      crmHeaders: ["Cargo / Depto", "Motivo", "Fuente Principal", "Estatus Actual", "Días"],
      crmRows: [
        ["Analista Contable · Finanzas", "Reemplazo", "Portal Propio / WhatsApp", "Verificación referencias", "14d"],
        ["Coord. Logística · Operaciones", "Nuevo ingreso", "Portal Propio / LinkedIn", "Evaluación médica y psic.", "21d"],
        ["Ejecutivo Comercial · Ventas", "Nuevo ingreso", "Portal Propio / Redes", "Planteamiento de oferta", "11d"],
        ["Asistente SSL · Seguridad", "Reemplazo", "Kuentro", "Vacante cubierta", "16d"]
      ],
      defaultLogs: [
        { id: "l0", title: "Difusión de link del Portal de Empleo para Analista Contable en 4 grupos y LinkedIn", process: "Portal de Empleo y Difusión", status: "Completada", notes: "Ingresaron nuevos candidatos directo a la base de datos digital.", date: "Hoy, 10:20" },
        { id: "l1", title: "Verificación de 2 referencias laborales para Analista Contable", process: "Verificación Cédula/Referencias", status: "Completada", notes: "Referencias positivas en empresa anterior. Listo para oferta.", date: "Hoy, 09:30" },
        { id: "l2", title: "Coordinación de laptop e inducción para Asistente SSL", process: "Onboarding y Equipos", status: "En progreso", notes: "IT confirmó entrega de equipo para el lunes 8:00 AM.", date: "Ayer, 16:15" }
      ]
    },
    {
      id: "personal",
      page: "personal.html",
      badge: "Módulo 2",
      tabName: "Personal y Contratos",
      title: "Analista de Administración de Personal",
      dept: "Gestión Humana",
      desc: "Administra el expediente maestro, estatus laboral, contratos, alertas automáticas de vencimiento (30/15/5 días) y recaudos digitales.",
      processes: ["Expediente Maestro", "Gestión de Contratos", "Alertas 30/15/5 días", "Control Documental"],
      responsibilities: [
        { id: "p1", text: "Mantener actualizado el estatus laboral (activo, reposo, vacaciones, egresado) y jefe inmediato", done: true },
        { id: "p2", text: "Gestionar renovaciones tras alertas automáticas de 30, 15 y 5 días", done: false },
        { id: "p3", text: "Auditar vigencia de recaudos digitales (cédula, RIF, certificado de salud, títulos)", done: true }
      ],
      crmTitle: "Contratos y Alertas de Vencimiento",
      crmSubtitle: "Semáforo automático 30, 15 y 5 días antes de vencer",
      crmTag: "Expediente Digital",
      crmHeaders: ["Colaborador", "Tipo Contrato", "Renov.", "Vencimiento", "Recaudos"],
      crmRows: [
        ["María González · Admin", "Determinado", "1", "En 4 días (Alerta 5d)", "Completo"],
        ["Carlos Pérez · Almacén", "Por trabajo", "0", "En 12 días (Alerta 15d)", "Cert. Salud vencido"],
        ["Ana Rodríguez · Ventas", "Pasantía", "0", "En 26 días (Alerta 30d)", "Completo"],
        ["Luis Torres · TI", "Indeterminado", "—", "Vigente (Activo)", "Completo"]
      ],
      defaultLogs: [
        { id: "l3", title: "Notificación enviada a Gerencia por vencimiento de María González (5 días)", process: "Alertas 30/15/5 días", status: "Completada", notes: "Se solicitó aprobación de 2da prórroga.", date: "Hoy, 08:45" },
        { id: "l4", title: "Solicitud de renovación de Certificado de Salud a Carlos Pérez", process: "Control Documental", status: "Pendiente revisión", notes: "Expediente digital marcado con alerta amarilla.", date: "Ayer, 14:20" }
      ]
    },
    {
      id: "nomina",
      page: "nomina.html",
      badge: "Módulo 3",
      tabName: "Nómina y Parafiscales",
      title: "Especialista de Nómina y Compensación",
      dept: "Compensación y Finanzas",
      desc: "Controla tabulador salarial, multimoneda, novedades (horas extras, viáticos, reposos), obligaciones legales (IVSS, FAOV, INCES, MINTRA) e historial salarial.",
      processes: ["Estructura Salarial", "Novedades y Variables", "Parafiscales (IVSS/FAOV/INCES/MINTRA)", "Historial Salarial"],
      responsibilities: [
        { id: "n1", text: "Cargar novedades quincenales (horas extras, feriados, comisiones, viáticos, reposos)", done: true },
        { id: "n2", text: "Verificar solvencia mensual/trimestral de IVSS, FAOV, INCES y MINTRA", done: false },
        { id: "n3", text: "Registrar ajustes salariales con fecha efectiva, motivo y % de aumento", done: true }
      ],
      crmTitle: "Obligaciones Legales y Novedades del Período",
      crmSubtitle: "Estatus de entes parafiscales y cierre quincenal",
      crmTag: "Multimoneda / Quincenal",
      crmHeaders: ["Ente / Concepto", "Periodicidad", "Base / Referencia", "Estatus"],
      crmRows: [
        ["IVSS (Seguro Social)", "Mensual", "Nómina Activa (48 trab.)", "Al día"],
        ["FAOV (Banavih)", "Mensual", "Salario Integral", "Por declarar (vence 5to día)"],
        ["INCES", "Trimestral", "Aporte Patronal 2% / Trab. 0.5%", "Al día"],
        ["MINTRA (Declaración)", "Trimestral", "Planilla Trimestral", "Pendiente carga TXT"]
      ],
      defaultLogs: [
        { id: "l5", title: "Cierre de novedades 2da quincena: 14h extras y 2 viáticos aprobados", process: "Novedades y Variables", status: "Completada", notes: "Archivo bancario validado sin diferencias.", date: "Hoy, 11:10" }
      ]
    },
    {
      id: "formacion",
      page: "formacion.html",
      badge: "Módulo 4",
      tabName: "Formación (L&D)",
      title: "Coordinador de Formación y Adiestramiento",
      dept: "Desarrollo Organizacional",
      desc: "Ejecuta el plan anual de capacitación (técnica, blandas, inducción, SSL), seguimiento por empleado, evaluación de eficacia y cálculo de cumplimiento.",
      processes: ["Plan Anual L&D", "Asignación y Seguimiento", "Evaluación de Eficacia", "Certificados"],
      responsibilities: [
        { id: "f1", text: "Asignar cursos del plan anual con modalidad, facilitador, costo y horas académicas", done: true },
        { id: "f2", text: "Recopilar certificados y aplicar evaluación de eficacia post-curso", done: false },
        { id: "f3", text: "Monitorear % de cumplimiento del plan y horas acumuladas por trabajador", done: true }
      ],
      crmTitle: "Ejecución del Plan Anual de Formación",
      crmSubtitle: "Cálculo automático de cumplimiento y horas académicas",
      crmTag: "78.4% Cumplimiento",
      crmHeaders: ["Curso", "Tipo", "Horas", "Asignados", "Estatus"],
      crmRows: [
        ["Ergonomía y Uso de EPP", "SSL", "4h", "32 empleados", "Completado (100%)"],
        ["Excel Financiero Avanzado", "Técnica", "12h", "8 empleados", "En curso (65%)"],
        ["Liderazgo Situacional", "Habilidades Blandas", "8h", "6 supervisores", "Pendiente"],
        ["Inducción Corporativa Q4", "Inducción", "3h", "4 nuevos ingresos", "Completado (100%)"]
      ],
      defaultLogs: [
        { id: "l6", title: "Carga de 32 certificados del taller Ergonomía y Uso de EPP", process: "Certificados", status: "Completada", notes: "Cumplimiento SSL actualizado al 100%.", date: "Ayer, 15:00" }
      ]
    },
    {
      id: "desempeno",
      page: "desempeno.html",
      badge: "Módulo 5",
      tabName: "Desempeño y Clima",
      title: "Especialista de Desempeño y Clima",
      dept: "Desarrollo Organizacional",
      desc: "Gestiona ciclos de evaluación 90°, 180° y 360°, puntajes de competencias/objetivos, Planes de Desarrollo Individual (PDI) y riesgos psicosociales.",
      processes: ["Evaluaciones 90°/180°/360°", "Planes de Desarrollo (PDI)", "Clima y Riesgos Psicosociales"],
      responsibilities: [
        { id: "d1", text: "Configurar período de evaluación y metodología (90°, 180°, 360°) por nivel", done: true },
        { id: "d2", text: "Dar seguimiento a Planes de Desarrollo Individual (PDI) con jefes inmediatos", done: false },
        { id: "d3", text: "Ejecutar monitoreo de clima y riesgos psicosociales", done: false }
      ],
      crmTitle: "Ciclo de Evaluaciones y Clima Organizacional",
      crmSubtitle: "Avance de evaluaciones y seguimiento PDI",
      crmTag: "Ciclo Semestral",
      crmHeaders: ["Departamento", "Metodología", "Avance", "Puntaje Prom.", "PDI Activos"],
      crmRows: [
        ["Finanzas y Admin", "180°", "100% realizada", "4.3 / 5.0", "6 planes"],
        ["Operaciones", "90°", "85% realizada", "3.9 / 5.0", "12 planes"],
        ["Gerencia / Supervisión", "360°", "70% realizada", "4.5 / 5.0", "4 planes"]
      ],
      defaultLogs: [
        { id: "l7", title: "Cierre de calibración 180° con Gerencia de Finanzas", process: "Evaluaciones 90°/180°/360°", status: "Completada", notes: "6 PDI generados y vinculados a cursos de L&D.", date: "Hoy, 10:00" }
      ]
    },
    {
      id: "ssl",
      page: "ssl.html",
      badge: "Módulo 6",
      tabName: "Seguridad Laboral (SSL)",
      title: "Oficial de Seguridad y Salud Laboral",
      dept: "SSL / Servicio Médico",
      desc: "Controla dotación de EPP/uniformes con firma de recepción, registro de accidentes, días de reposo, medidas correctivas y exámenes médicos.",
      processes: ["Dotación y EPP", "Registro de Accidentes", "Medidas Correctivas", "Vigilancia Médica"],
      responsibilities: [
        { id: "s1", text: "Registrar entregas de EPP/uniformes por talla con fecha de renovación y firma", done: true },
        { id: "s2", text: "Documentar incidentes/accidentes, días de reposo y cierre de medidas correctivas", done: true },
        { id: "s3", text: "Controlar vigencia de exámenes médicos (preingreso, periódicos, egreso)", done: false }
      ],
      crmTitle: "Dotación EPP y Vigilancia Médica",
      crmSubtitle: "Renovaciones próximas y estatus de exámenes ocupacionales",
      crmTag: "LOPCYMAT",
      crmHeaders: ["Colaborador", "EPP / Examen", "Talla / Tipo", "Próx. Renovación", "Estatus"],
      crmRows: [
        ["José Martínez · Planta", "Botas de seguridad", "Talla 42", "En 10 días", "Firmado"],
        ["Elena Ruiz · Lab", "Examen Periódico", "Anual", "Vencido (5d)", "Pendiente cita"],
        ["Pedro Silva · Almacén", "Incidente leve (mano)", "2 días reposo", "Medida: Guante anticorte", "Cerrado"]
      ],
      defaultLogs: [
        { id: "l8", title: "Inspección de uso de EPP en área de Almacén y entrega de actas", process: "Dotación y EPP", status: "Completada", notes: "100% del personal con dotación vigente.", date: "Hoy, 08:15" }
      ]
    },
    {
      id: "relaciones",
      page: "relaciones.html",
      badge: "Módulo 7",
      tabName: "Relaciones y Egresos",
      title: "Analista de Relaciones Laborales",
      dept: "Relaciones Laborales",
      desc: "Lleva el control disciplinario (amonestaciones, felicitaciones, permisos, actas) y el proceso de Offboarding (entrevista de salida, liquidación y paz y salvo).",
      processes: ["Control Disciplinario", "Permisos y Actas", "Entrevista de Salida", "Liquidación y Paz y Salvo"],
      responsibilities: [
        { id: "rl1", text: "Registrar amonestaciones, felicitaciones, permisos y actas con respaldo digital", done: true },
        { id: "rl2", text: "Aplicar entrevista de salida para clasificar causas reales de rotación", done: true },
        { id: "rl3", text: "Validar paz y salvo (devolución de equipos/accesos) previo al pago de liquidación", done: false }
      ],
      crmTitle: "Casos Disciplinarios y Procesos de Offboarding",
      crmSubtitle: "Seguimiento de egresos, paz y salvo y liquidaciones",
      crmTag: "Offboarding",
      crmHeaders: ["Colaborador", "Proceso", "Motivo / Detalle", "Paz y Salvo", "Liquidación"],
      crmRows: [
        ["Raúl Méndez · Ventas", "Egreso (Renuncia)", "Mejor oferta salarial", "Equipos devueltos", "En cálculo"],
        ["Sofía Castro · Admin", "Felicitación", "Cierre fiscal sin errores", "—", "—"],
        ["Jorge Díaz · Logística", "Amonestación escrita", "Inasistencia injustificada", "Acta firmada", "—"]
      ],
      defaultLogs: [
        { id: "l9", title: "Entrevista de salida aplicada a Raúl Méndez y recepción de laptop", process: "Liquidación y Paz y Salvo", status: "En progreso", notes: "Falta firma de Finanzas para liberar liquidación.", date: "Hoy, 12:05" }
      ]
    },
    {
      id: "bienestar",
      page: "bienestar.html",
      badge: "Módulo 8",
      tabName: "Bienestar Laboral",
      title: "Coordinación de Bienestar Laboral, Eventos y Beneficios No Salariales",
      dept: "Talento Humano · Bienestar Corporativo",
      desc: "Centraliza presupuestos, cotizaciones de proveedores y comparativas anuales de eventos corporativos y beneficios no salariales (Día del Trabajador, Madres, Padres, Útiles Escolares, Bolsas y Fiesta de Navidad).",
      processes: ["Presupuestos y Cotizaciones", "Eventos Corporativos", "Obsequios Especiales (Madres/Padres)", "Útiles Escolares", "Bolsas y Evento Navidad"],
      responsibilities: [
        { id: "b1", text: "Archivar todas las cotizaciones con proveedor, monto y número de personas (cero cotizaciones sueltas en WhatsApp)", done: true },
        { id: "b2", text: "Comparar presupuesto actual vs. gasto histórico del año anterior antes de solicitar pago", done: true },
        { id: "b3", text: "Planificar logística anual: Fiesta Día del Trabajador, Día de las Madres, Día del Padre, Útiles Escolares y Navidad", done: false },
        { id: "b4", text: "Documentar actas de entrega de beneficios no salariales (útiles escolares, bolsas y obsequios navideños)", done: false }
      ],
      crmTitle: "Calendario Anual de Eventos y Beneficios No Salariales",
      crmSubtitle: "Cobertura de personal y planificación por temporada",
      crmTag: "Beneficios No Salariales",
      crmHeaders: ["Evento / Beneficio", "Mes Objetivo", "Alcance", "Responsable", "Estado Logístico"],
      crmRows: [
        ["Fiesta Día del Trabajador", "Mayo", "Toda la plantilla (68 colab.)", "Coord. TH", "Ejecutado"],
        ["Obsequio Día de las Madres", "Mayo", "34 madres colaboradoras", "Coord. TH", "Ejecutado"],
        ["Obsequio Día del Padre", "Junio", "31 padres colaboradores", "Coord. TH", "En orden de pago"],
        ["Entrega de Útiles Escolares", "Septiembre", "29 hijos en edad escolar", "Coord. TH", "Cotizaciones archivadas"],
        ["Evento y Bolsas de Navidad", "Diciembre", "Toda la plantilla (68 colab.)", "Coord. TH + Finanzas", "Presupuesto referenciado ($7,000 ant.)"]
      ],
      defaultLogs: [
        { id: "lb1", title: "Archivo de 3 cotizaciones para Evento y Bolsas de Navidad con referencia año pasado ($7,000)", process: "Bolsas y Evento Navidad", status: "Completada", notes: "Seleccionada opción Eventos & Catering CCS ($7,450 por incremento de 6 colaboradores). Soporte cargado en CRM.", date: "Hoy, 11:40" },
        { id: "lb2", title: "Levantamiento de tallas/edades para kits de Útiles Escolares", process: "Útiles Escolares", status: "En progreso", notes: "29 kits cotizados con Mayorista Escolar Ofimak ($1,580).", date: "Ayer, 15:20" }
      ]
    },
    {
      id: "direccion",
      page: "direccion.html",
      badge: "Módulo 9",
      tabName: "Dirección (KPIs)",
      title: "Gerencia de Talento Humano y Dirección",
      dept: "Dirección Ejecutiva",
      desc: "Supervisa los indicadores clave en tiempo real, valida presupuestos de nómina y bienestar laboral, y audita el cumplimiento de labores documentadas por todo el equipo.",
      processes: ["Revisión KPIs", "Presupuesto Nómina y Bienestar", "Auditoría de Labores", "Comité Ejecutivo"],
      responsibilities: [
        { id: "dir1", text: "Monitorear tiempo promedio de cobertura de vacantes, base de postulantes e índice de rotación", done: true },
        { id: "dir2", text: "Controlar desviación de costo total de nómina y comparativa anual de Bienestar Laboral", done: true },
        { id: "dir3", text: "Revisar semanalmente el índice de ausentismo y cumplimiento de formación", done: false }
      ],
      crmTitle: "Resumen Ejecutivo de Indicadores Críticos",
      crmSubtitle: "Alertas consolidadas de todos los departamentos",
      crmTag: "Tiempo Real",
      crmHeaders: ["KPI Estratégico", "Valor Actual", "Meta / Referencia", "Estado"],
      crmRows: [
        ["Tiempo promedio cobertura vacantes", "18.4 días", "&le; 21 días", "En meta"],
        ["Contratos por vencer (30 días)", "5 contratos", "0 sin gestión", "Requiere acción"],
        ["Índice de rotación mensual", "2.1%", "&lt; 3.0%", "Saludable"],
        ["Costo nómina (Real vs Presupuesto)", "$48,250 vs $49,150", "&le; 100%", "Bajo presupuesto"],
        ["Bienestar Laboral (Actual vs Año Ant.)", "$14,650 vs $13,950", "Histórico centralizado", "+5.0% (por headcount)"]
      ],
      defaultLogs: [
        { id: "l10", title: "Revisión mensual de costo de nómina y presupuesto anual de Bienestar con Finanzas", process: "Presupuesto Nómina y Bienestar", status: "Completada", notes: "Nómina -1.8% bajo presupuesto; cotizaciones de eventos centralizadas.", date: "Ayer, 17:30" }
      ]
    }
  ];

  const STORAGE_KEY = "brain_crm_state_v2";

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatUSD(num) {
    const val = Number(num) || 0;
    return "$" + val.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }

  function getInitialState() {
    const initial = {
      responsibilities: {},
      logs: {},
      vacancies: DEFAULT_VACANCIES.map(v => ({ ...v })),
      applicants: DEFAULT_APPLICANTS.map(a => ({ ...a })),
      bienestarQuotes: DEFAULT_BIENESTAR_QUOTES.map(q => ({ ...q }))
    };
    ROLES.forEach(r => {
      initial.responsibilities[r.id] = r.responsibilities.reduce((acc, item) => {
        acc[item.id] = item.done;
        return acc;
      }, {});
      initial.logs[r.id] = r.defaultLogs.map(l => ({ ...l }));
    });
    return initial;
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.vacancies && parsed.applicants && parsed.bienestarQuotes) {
          return parsed;
        }
      }
    } catch (e) {}
    return getInitialState();
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function resetState() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    return getInitialState();
  }

  function statusBadgeClass(status) {
    if (status === "Completada" || status === "Aprobada / Pagada" || status === "Preseleccionado") {
      return "bg-[var(--success)]/15 text-[var(--success)]";
    }
    if (status === "En progreso" || status === "En evaluación" || status === "Cotización archivada") {
      return "bg-[var(--primary)]/15 text-[var(--primary)]";
    }
    return "bg-[var(--warning)]/15 text-[var(--warning)]";
  }

  function buildVacancyShareUrl(vacancyId) {
    const url = new URL("portal-empleo.html", window.location.href);
    url.searchParams.set("vacante", vacancyId);
    return url.toString();
  }

  function copyTextToClipboard(text, btnElement) {
    const original = btnElement.textContent;
    const done = () => {
      btnElement.textContent = "¡Link copiado!";
      setTimeout(() => { btnElement.textContent = original; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, callback) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    callback();
  }

  function renderHeader(activeKey) {
    const header = document.getElementById("site-header");
    if (!header) return;

    const navLinkClass = (key) =>
      key === activeKey
        ? "text-[var(--primary)] font-semibold transition-colors"
        : "hover:text-[var(--foreground)] transition-colors";

    header.className = "sticky top-0 z-30 bg-[var(--background)]/95 backdrop-blur border-b border-[var(--border)]";
    header.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <a href="index.html" class="flex items-center gap-2.5 min-w-0 group">
          <div class="brain-logo-badge w-9 h-9 rounded-xl bg-[#0f172a] text-white flex items-center justify-center shrink-0 shadow-sm border border-[var(--border)]">
            <svg viewBox="0 0 64 64" class="w-6 h-6" fill="none" aria-hidden="true">
              <path d="M29 14c-6.5 0-11.5 4.2-12.5 10.2-2.6 1.5-4.5 4.3-4.5 7.6 0 3.2 1.7 6 4.2 7.5.7 5.5 5.4 9.7 11.3 9.7h1.5V14Z" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
              <path d="M35 14c6.5 0 11.5 4.2 12.5 10.2 2.6 1.5 4.5 4.3 4.5 7.6 0 3.2-1.7 6-4.2 7.5-.7 5.5-5.4 9.7-11.3 9.7H35V14Z" stroke="#2dd4bf" stroke-width="4" stroke-linejoin="round"/>
              <path class="fold-anim" d="M21 26c2.5 0 4 1.8 4 4.2" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
              <path class="fold-anim" d="M43 26c-2.5 0-4 1.8-4 4.2" stroke="#2dd4bf" stroke-width="3.5" stroke-linecap="round"/>
              <circle class="syn-left" cx="22" cy="39" r="2.8" fill="#ffffff"/>
              <circle class="syn-right" cx="42" cy="39" r="2.8" fill="#2dd4bf"/>
            </svg>
          </div>
          <div class="truncate">
            <span class="font-bold text-base tracking-tight">Brain</span>
            <span class="hidden sm:inline text-xs text-[var(--muted-foreground)] ml-2">Tecnología de Weppa &amp; Ofimak</span>
          </div>
        </a>

        <nav class="hidden md:flex items-center gap-5 text-xs font-medium text-[var(--muted-foreground)]">
          <a href="index.html" class="${navLinkClass("home")}">Inicio</a>
          <a href="index.html#modulos" class="${navLinkClass("modulos")}">9 Roles</a>
          <a href="portal-empleo.html" class="${navLinkClass("portal")}">Portal de Empleo</a>
          <a href="bienestar.html" class="${navLinkClass("bienestar")}">Bienestar Laboral</a>
          <a href="kpis.html" class="${navLinkClass("kpis")}">KPIs</a>
        </nav>

        <div class="flex items-center gap-2 shrink-0">
          <a href="portal-empleo.html" class="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] text-xs font-medium hover:border-[var(--primary)] transition-colors">
            Portal Empleo
          </a>
          <a href="kpis.html" class="px-3 py-1.5 rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium hover:opacity-90 transition-opacity">
            Ver KPIs
          </a>
        </div>
      </div>
    `;
  }

  function renderFooter() {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    footer.className = "border-t border-[var(--border)] mt-12 py-6 text-center text-xs text-[var(--muted-foreground)]";
    footer.innerHTML = `Brain — Tecnología de Weppa &amp; Ofimak · CRM de Gestión de Talento Humano y Documentación de Labores por Cargo`;
  }

  return {
    ROLES,
    _baseInitialState: getInitialState,
    _legacyStorageKey: STORAGE_KEY,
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
  };
})();
