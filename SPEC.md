# SPEC — Session Manager Pro

> Categoría: Organización / Sesiones | Complejidad: Media-Alta | Versión: 1.0.0

## 1. Resumen ejecutivo

Gestor de sesiones MV3 que captura el conjunto de pestañas abiertas con su agrupación visual (tab groups), lo guarda por proyecto con nombre y metadatos, y lo restaura con un clic. Incluye auto-guardado periódico (`chrome.alarms`), detección de duplicados por hash, búsqueda fuzzy, export/import JSON y estadísticas. La restauración recrea pestañas con `tabs.create`: no preserva scroll, formularios ni login (documentado como no-goal).

## 2. Objetivos y no-objetivos

**Objetivos**
- Guardar y restaurar contextos de trabajo completos (proyectos) con un clic.
- No perder trabajo: auto-guardado periódico con detección de duplicados.
- Encontrar cualquier pestaña guardada con búsqueda fuzzy en títulos/URLs.

**No-objetivos**
- No restaura el estado completo de la página (scroll, formularios, sesión de login).
- No es un gestor de pestañas en vivo ni un tab suspender.
- No sincroniza sesiones entre dispositivos (v1).
- No usa `chrome.sessions` para restaurar el estado actual arbitrario (esa API solo recupera pestañas/ventanas cerradas).

## 3. Requisitos funcionales

### RF-01 — Guardado rápido de sesión — Prioridad: Must
Descripción: con un clic se captura el estado actual: todas las pestañas de la ventana (o de todas las ventanas, configurable) con url, título, favicon, grupo y pestaña activa.
Criterios de aceptación:
- [ ] `SAVE_SESSION` persiste `name`, `projectId` y `createdAt`.
- [ ] Se capturan pestañas de todas las ventanas (opción) o solo de la actual.
- [ ] La captura incluye el estado de grupos de pestañas.

### RF-02 — Restauración de sesión — Prioridad: Must
Descripción: abrir todas las pestañas de una sesión (o solo las que estaban activas) en la ventana actual o en una nueva.
Criterios de aceptación:
- [ ] `RESTORE_SESSION {id, onlyActive}` abre las pestañas con `tabs.create`.
- [ ] Las pestañas se abren sin estado previo (comportamiento normal de navegación).
- [ ] La pestaña que estaba activa queda activa al restaurar.

### RF-03 — Lista y búsqueda en popup — Prioridad: Must
Descripción: popup con lista de sesiones, búsqueda por título/URL, botones restaurar/eliminar.
Criterios de aceptación:
- [ ] La lista muestra nombre, proyecto, número de pestañas y fecha.
- [ ] La búsqueda filtra en vivo.
- [ ] Eliminar una sesión pide confirmación.

### RF-04 — Preservación de grupos de pestañas — Prioridad: Should
Descripción: al restaurar, los grupos (título, color, colapsado) se recrean por su `groupId` original.
Criterios de aceptación:
- [ ] Tras restaurar, las pestañas quedan agrupadas como en la captura.
- [ ] Los grupos colapsados se restauran colapsados.
- [ ] Si un grupo no se puede recrear (límite de Chrome), las pestañas se abren sin agrupar y se reporta.

### RF-05 — Gestión por proyectos — Prioridad: Should
Descripción: carpetas de sesiones con nombre, color e icono.
Criterios de aceptación:
- [ ] `CREATE_PROJECT`, edición y borrado (el borrado pregunta qué hacer con sus sesiones).
- [ ] Se puede mover una sesión entre proyectos.
- [ ] El popup y la dashboard filtran por proyecto.

### RF-06 — Auto-guardado periódico — Prioridad: Should
Descripción: cada N minutos se captura la sesión de la ventana actual si hay cambios (hash) y se guarda en el proyecto por defecto.
Criterios de aceptación:
- [ ] Auto-guardado activo solo si `settings.autoSaveMinutes > 0`.
- [ ] La detección de cambios por hash evita guardar duplicados.
- [ ] Notificación opcional al guardar.

### RF-07 — Detección de duplicados — Prioridad: Should
Descripción: al guardar (manual o automáticamente), si existe una sesión del mismo proyecto con el mismo hash, se actualiza en lugar de crear otra.
Criterios de aceptación:
- [ ] Hash = función de urls ordenadas + grupos.
- [ ] Actualizar no pierde el `createdAt` original (se guarda `updatedAt`).
- [ ] La UI informa "sesión actualizada" vs "creada".

### RF-08 — Búsqueda fuzzy — Prioridad: Should
Descripción: coincidencia parcial en títulos y URLs con ranking; subsecuencia para términos intermedios.
Criterios de aceptación:
- [ ] "jira" encuentra sesiones con pestañas que contienen "jira".
- [ ] Los resultados se ordenan por relevancia.
- [ ] La búsqueda funciona en popup y dashboard.

### RF-09 — Export/Import JSON — Prioridad: Should
Descripción: exportar sesiones/proyectos a un archivo JSON y reimportarlos.
Criterios de aceptación:
- [ ] Export con esquema versionado y nombre fechado (`chrome.downloads`).
- [ ] Import valida el esquema, evita ids duplicados y reporta errores.
- [ ] El import crea los proyectos faltantes.

### RF-10 — Estadísticas — Prioridad: Should
Descripción: dashboard con número de sesiones, pestañas totales, tiempo medio abierto y memoria estimada (heurística etiquetada como aproximada).
Criterios de aceptación:
- [ ] `GET_STATS` devuelve totales agregados.
- [ ] La memoria estimada es una heurística documentada.
- [ ] Las estadísticas se pueden ver por proyecto.

### RF-11 — Arrastrar y soltar pestañas entre sesiones — Prioridad: Could
Descripción: en la dashboard, mover pestañas (o sesiones) entre proyectos/sesiones por drag & drop.
Criterios de aceptación:
- [ ] `MOVE_TAB {sessionId, tabIndex, targetSessionId}` mueve la pestaña.
- [ ] La UI permite soltar sobre una sesión destino.
- [ ] La persistencia es inmediata.

### RF-12 — Notificaciones y badge — Prioridad: Could
Descripción: notificación al auto-guardar; badge del toolbar con el número de sesiones guardadas.
Criterios de aceptación:
- [ ] Notificación opcional (`settings.notifications`).
- [ ] El badge se limpia al abrir el popup.

## 4. Requisitos no funcionales

- **RNF-01 Rendimiento:** restaurar 50 pestañas sin congelar (lote con retardo).
- **RNF-02 Privacidad:** 100% local; sin envío de datos.
- **RNF-03 Confiabilidad:** auto-guardado sin duplicados y sin pérdida de sesiones por reinicio del service worker.
- **RNF-04 Limitaciones documentadas:** no se preserva scroll/login/formularios (no-goal explícito).
- **RNF-05 Almacenamiento:** metadatos comprimidos (solo url/título/favicon/group), con límite de sesiones por plan.

## 5. Casos de uso

- **CU-01:** Dado que trabajo en el proyecto "Frontend Sprint 24", cuando guardo la sesión y luego la restauro, entonces se abren las 12 pestañas con sus grupos.
- **CU-02:** Dado que el auto-guardado corre cada 15 minutos, cuando cierro/abro pestañas, entonces la sesión se actualiza sin crear duplicados.
- **CU-03:** Dado que busco "jira", cuando escribo en el buscador, entonces aparece la sesión con las pestañas que contienen jira.

## 6. UX / UI

- Popup: buscador, lista de sesiones (agrupable por proyecto), botón "Guardar sesión" y menú por sesión (restaurar/eliminar).
- Dashboard (pestaña dedicada): proyectos con color/icono, grid de sesiones, drag & drop y estadísticas.
- Badge del toolbar: número de sesiones guardadas; notificación opcional de auto-guardado.
- Opción "solo pestañas activas" al restaurar.

## 7. APIs y permisos

| Permiso | Uso |
|---------|-----|
| `tabs` | capturar (`query`) y restaurar (`create`) pestañas |
| `sessions` | recuperación manual de pestañas/ventanas cerradas (reserva; no se usa para restaurar estado arbitrario) |
| `storage` | sesiones, proyectos, settings, stats |
| `alarms` | auto-guardado periódico |
| `tabGroups` | capturar y recrear grupos al restaurar |
| `downloads` | exportar JSON |

## 8. Almacenamiento

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `sessions` | `Array<{id, name, projectId, createdAt, updatedAt, tabs:[{url, title, favIconUrl, groupId, active}], groups:[{id, title, color, collapsed}]}>` | sesiones (solo metadatos) |
| `projects` | `Array<{id, name, color, icon}>` | proyectos |
| `settings` | `{autoSaveMinutes, defaultProject, notifications}` | preferencias |
| `stats` | `{totalSaved, totalRestored, tabsSaved}` | métricas |

## 9. Límites y restricciones

- `chrome.sessions` solo restaura pestañas/ventanas cerradas; NO sirve para guardar el estado actual arbitrario → la restauración es con `tabs.create` (no preserva scroll/login; documentado).
- Al restaurar 50+ pestañas se usa lote con retardo para no saturar el navegador.
- Límite de storage.local: metadatos comprimidos y máx 20 sesiones en la versión gratuita (plan Pro ilimitado — monetización).
- `tabGroups`: los grupos se recrean tras crear las pestañas; Chrome limita el número de grupos → fallback sin agrupar con aviso.
- No hay content script: el estado de las páginas no se toca.

## 10. Criterios de aceptación generales

- [ ] RF `Must` verificados: guardado rápido, restauración (todas/activas), lista y búsqueda.
- [ ] Auto-guardado sin duplicados en 1 hora de uso real.
- [ ] Restauración de 50 pestañas sin congelar y con grupos recreados.
- [ ] `npm run lint` sin errores; documentación actualizada al estado final.
