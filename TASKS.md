# TASKS — Session Manager Pro

> Versión: 1.0.0 | Esfuerzo estimado total: L

## Fases de implementación

### Fase 0 — Setup
Scaffold MV3, estructura `src/`, iconos, linter base y scripts.

### Fase 1 — Core (MVP)
Captura de sesión, guardado, restauración (todas/activas) y popup con lista + búsqueda básica. Define el valor principal de la extensión.

### Fase 2 — Feature set completo
Búsqueda fuzzy, proyectos, auto-guardado con hash, restauración de grupos, export/import, estadísticas, drag & drop y badge.

### Fase 3 — Pulido
Batching en restauraciones masivas, edge cases de duplicados/actualización, límites de storage y pruebas manuales.

### Fase 4 — Publicación
Build final, empaquetado y textos de tienda con las limitaciones documentadas.

## Detalle de tareas

### Fase 0 — Setup

**F0-T1 — Scaffold MV3** — Esfuerzo: S
- Descripción: `manifest.json` (MV3, permissions: tabs/sessions/storage/alarms/tabGroups/downloads), estructura de carpetas, iconos placeholder.
- Dependencias: —
- Criterios de aceptación: la extensión carga sin errores; popup y dashboard se abren.

**F0-T2 — Linter + scripts** — Esfuerzo: S
- Descripción: ESLint base, `npm run lint` y `npm run build`.
- Dependencias: F0-T1
- Criterios de aceptación: `npm run lint` pasa sin errores.

### Fase 1 — Core

**F1-T1 — `shared/messages.js` + `shared/storage.js`** — Esfuerzo: S
- Descripción: constantes de mensajes y acceso tipado a `sessions`, `projects`, `settings` y `stats`.
- Dependencias: F0-T1
- Criterios de aceptación: defaults correctos; lectura/escritura verificadas.

**F1-T2 — `capture-engine`** — Esfuerzo: M
- Descripción: captura con `tabs.query` + `windows.getAll` + `tabGroups.query`; normalización a `{tabs[], groups[]}`.
- Dependencias: F1-T1
- Criterios de aceptación: captura correcta de 12 pestañas con grupos; pestaña activa marcada.

**F1-T3 — `SAVE_SESSION` con hash y duplicados** — Esfuerzo: M
- Descripción: `sessionHash` + creación/actualización según hash del proyecto.
- Dependencias: F1-T2
- Criterios de aceptación: guardar dos veces sin cambios actualiza (no crea); con cambios crea.

**F1-T4 — `restore-engine` (todas/activas)** — Esfuerzo: L
- Descripción: cola de `tabs.create` con retardo, `onlyActive`, ventana actual o nueva.
- Dependencias: F1-T2
- Criterios de aceptación: restaura 20 pestañas sin congelar; `onlyActive` abre solo las activas.

**F1-T5 — Popup lista + búsqueda básica** — Esfuerzo: M
- Descripción: `popup.html/css/js` con lista de sesiones, búsqueda en vivo y menú por sesión.
- Dependencias: F1-T3
- Criterios de aceptación: la lista muestra nombre/proyecto/nº pestañas/fecha; la búsqueda filtra en vivo.

**F1-T6 — `DELETE_SESSION` + confirmación** — Esfuerzo: S
- Descripción: eliminación con confirmación.
- Dependencias: F1-T5
- Criterios de aceptación: borrar pide confirmación y la sesión desaparece de la lista.

### Fase 2 — Feature set completo

**F2-T1 — Búsqueda fuzzy + ranking** — Esfuerzo: M
- Descripción: `search.js` (substring + Levenshtein sobre títulos/urls) y ranking.
- Dependencias: F1-T5
- Criterios de aceptación: "jira" encuentra sesiones con jira; resultados ordenados por relevancia.

**F2-T2 — Proyectos (CRUD + filtro)** — Esfuerzo: M
- Descripción: `CREATE_PROJECT`/`UPDATE`/`DELETE` con color/icono y filtro en popup/dashboard.
- Dependencias: F1-T3, F1-T5
- Criterios de aceptación: crear/editar/borrar proyectos; borrar pregunta por las sesiones; el filtro funciona.

**F2-T3 — Auto-guardado (alarms + hash + notificación)** — Esfuerzo: L
- Descripción: `auto-save.js` con `chrome.alarms`, hash incremental y notificación opcional.
- Dependencias: F1-T3, F2-T2
- Criterios de aceptación: con autoSaveMinutes=15 se guarda sin duplicados; la notificación opcional aparece.

**F2-T4 — Restauración de grupos de pestañas** — Esfuerzo: M
- Descripción: recreación de grupos por `groupId` (título/color/colapsado) tras crear pestañas.
- Dependencias: F1-T4
- Criterios de aceptación: los grupos se recrean; si falla el límite de grupos, fallback sin agrupar con aviso.

**F2-T5 — Export/Import JSON** — Esfuerzo: M
- Descripción: `io.js` con esquema versionado, `chrome.downloads` y merge validado.
- Dependencias: F2-T2
- Criterios de aceptación: export con nombre fechado; import valida y crea proyectos faltantes.

**F2-T6 — Estadísticas** — Esfuerzo: S
- Descripción: `stats.js` (sesiones, pestañas totales, tiempo abierto, memoria estimada por heurística).
- Dependencias: F2-T2
- Criterios de aceptación: `GET_STATS` devuelve totales y por proyecto; la memoria se etiqueta como aproximada.

**F2-T7 — `MOVE_TAB` (drag & drop)** — Esfuerzo: M
- Descripción: mover pestañas entre sesiones desde la dashboard.
- Dependencias: F2-T2
- Criterios de aceptación: arrastrar y soltar mueve la pestaña y persiste al instante.

**F2-T8 — Badge** — Esfuerzo: S
- Descripción: badge con número de sesiones guardadas; se limpia al abrir el popup.
- Dependencias: F1-T5
- Criterios de aceptación: el badge muestra el conteo y se limpia al abrir el popup.

### Fase 3 — Pulido

**F3-T1 — Batching y límites (50+ tabs, grupos limitados)** — Esfuerzo: M
- Descripción: batching con retardo en restauraciones masivas y manejo del límite de tab groups.
- Dependencias: F2-T4
- Criterios de aceptación: restaurar 50 pestañas sin congelar; grupos excedentes con fallback y aviso.

**F3-T2 — Edge cases de duplicados/actualización** — Esfuerzo: S
- Descripción: colisión de hash, títulos largos, urls sin favicon, sesión con 0 pestañas (aviso).
- Dependencias: F2-T3
- Criterios de aceptación: ningún caso deja la extensión en estado roto; los avisos se muestran.

**F3-T3 — Pruebas manuales** — Esfuerzo: L
- Descripción: checklist que cubre CU-01/02/03 y los 12 RF en Chrome y Edge, con restauración real de 50 tabs.
- Dependencias: F3-T1, F3-T2
- Criterios de aceptación: checklist en verde; límites documentados verificados.

### Fase 4 — Publicación

**F4-T1 — Build + empaquetado** — Esfuerzo: S
- Descripción: build final, revisión de permisos, `.zip` con `manifest.json` en la raíz.
- Dependencias: F3-*
- Criterios de aceptación: `.zip` listo para subir, sin archivos de desarrollo.

**F4-T2 — Textos de tienda + permisos** — Esfuerzo: S
- Descripción: limitaciones documentadas (no preserva scroll/login), política de privacidad local, justificación de permisos.
- Dependencias: F4-T1
- Criterios de aceptación: texto listo para la Chrome Web Store.

## Grafo de dependencias (orden recomendado)

```
F0-T1 ──► F0-T2
F0-T1 ──► F1-T1 ──► F1-T2 ──► F1-T3 ──► F1-T5 ──► F1-T6
F1-T2 ──► F1-T4 ──► F2-T4 ──► F3-T1
F1-T5 ──► F2-T1
F1-T3 ──► F2-T2 ──► F2-T3 ──► F3-T2
F2-T2 ──► F2-T5
F2-T2 ──► F2-T6
F2-T2 ──► F2-T7
F1-T5 ──► F2-T8
F3-T1 ──► F3-T3
F3-T2 ──► F3-T3
F3-*  ──► F4-T1 ──► F4-T2
```

**Camino crítico:** F0-T1 → F1-T1 → F1-T2 → F1-T3 → F2-T2 → F2-T3 → F3-T2 → F3-T3 → F4-T1.

## Definición de Done

- [ ] Todos los RF `Must` implementados y verificados (CU-01 a CU-03).
- [ ] Auto-guardado sin duplicados durante 1 hora de uso real.
- [ ] Restauración de 50 pestañas sin congelar y con grupos recreados.
- [ ] `npm run lint` sin errores; SPEC, ARCHITECTURE y TASKS actualizados al estado final.
