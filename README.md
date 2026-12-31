# Brain — CRM de Talento Humano y Centro de Comando (Weppa & Ofimak)

Plataforma multipágina intuitiva de Talento Humano y Finanzas diseñada para **Weppa & Ofimak** (contexto legal LOTTT, IVSS, FAOV, INCES, MINTRA y LOPCYMAT).

## Funcionalidades Principales

- **Barra global y panel lateral estilo suite:** En `index.html` se conserva la navegación superior limpia y el centro de comando completo. Al entrar en cualquier subpágina interna (los 9 cargos, KPIs y Portal de Empleo interno) se activa una **barra lateral izquierda contraíble** (con cajón deslizable en móvil) con iconos SVG, semáforos por cargo, contadores en vivo, sub-opciones desplegables por módulo, buscador rápido (`⌘K` / `Ctrl+K`), modal global **«Requiere tu acción»** y acciones de respaldo/impresión. La vista pública del Portal de Empleo (`?vista=publica` o `?vacante=...`) oculta el panel interno para los candidatos.
- **Centro de Comando (`index.html`):** Bandeja central de prioridades filtrable (contratos, parafiscales, liquidaciones, tareas entre áreas y objetivos en rojo), widget **«Quién está fuera»** (vacaciones/reposos), métricas de **Workflows Activos** y vista dual **9 Cargos Operativos / Organigrama por Departamentos**.
- **Objetivos por Cargo y Departamento:** 27+ objetivos SMART (más resultados clave `KR` personalizables) con semáforo (`Verde ≥ 90%`, `Amarillo 75–89%`, `Rojo < 75%`), fórmula técnica, tendencia de 6 meses y edición en línea sincronizada entre las subpáginas y el informe gerencial.
- **Historial Mensual de Labores (Bitácora):** Registro diario con fecha, horas, titular, subproceso, objetivo vinculado, evidencia y derivación a otro cargo. Gráfico interactivo por mes (`Jul–Dic 2026`+), línea de tiempo agrupada por día, exportación CSV e impresión PDF.
- **Herramientas Operativas en cada Subpágina:** Tablero Kanban en ATS con activación de Onboarding (4 cargos), cronología visual mensual de ausencias en Personal, calendario parafiscal y novedades en Nómina, plan anual por horas en Formación, evaluación 360° (escala de 5 niveles) + eNPS en Desempeño, EPP/incidentes/vigilancia médica en SSL, paz y salvo bloqueante en Relaciones, comparativa interanual de cotizaciones en Bienestar y auditoría/comité en Dirección.
- **Trabajo en Equipo (Workflows y Engranaje):** 4 flujos encadenados (*Ingreso*, *Egreso*, *Desarrollo*, *Beneficios*) con lanzador directo, bandeja de tareas recibidas/enviadas, métricas de puntualidad y registro automático en bitácora al completar.
- **Informe Mensual para Dueños (`kpis.html`):** Selector de mes, diagnóstico automático (logros, alertas y decisiones para comité), auditoría consolidada de los 9 cargos, 5 gráficas temporales SVG, 6 indicadores SLA, matriz técnica de titularidad y **catálogo de 14 reportes ejecutivos predefinidos** con vista previa y descarga CSV.

## Estructura de Archivos

- `index.html` + `assets/index-page.js` — Centro de comando y organigrama
- `portal-empleo.html` — Portal público de postulación (links compartibles por vacante conectados al Kanban ATS)
- `kpis.html` + `assets/kpis-page.js` — Informe ejecutivo mensual para dueños y catálogo de 14 reportes
- `assets/brain-data.js` — Datos base de cargos, vacantes, postulantes y cotizaciones
- `assets/brain-model.js` — Modelo v3 (historial mensual, objetivos/KRs, workflows, bandeja de acciones, búsqueda global y respaldo JSON)
- `assets/role-tools.js` — Motor declarativo de herramientas operativas por cargo
- `assets/role-page.js` — Controlador de las 9 subpáginas de cargos (`ats.html`, `personal.html`, `nomina.html`, `formacion.html`, `desempeno.html`, `ssl.html`, `relaciones.html`, `bienestar.html`, `direccion.html`)
- `assets/styles.css` — Tokens semánticos, animaciones, Kanban, cronología mensual y estilos de impresión PDF

## Nota sobre Persistencia

Los datos se guardan en el navegador del usuario (`localStorage` clave `brain_crm_state_v3`, con migración automática desde `v2`). Incluye botones de **Respaldo JSON** (descargar/cargar) y **Exportar CSV** para compartir reportes o trasladar información entre equipos. Para sincronización multiusuario en tiempo real en la nube se puede conectar posteriormente a Firebase/Firestore.
