# ARCHITECTURE — Session Manager Pro

> Categoría: Organización / Sesiones | Complejidad: Media-Alta | Versión: 1.0.0

## 1. Visión general

Arquitectura **centrada en el service worker**: todo el estado y la lógica (captura, restauración, auto-guardado, búsqueda, estadísticas) viven en background. El popup es la UI rápida (lista, búsqueda, guardado) y la dashboard (pestaña dedicada) gestiona proyectos, drag & drop, estadísticas e import/export. **No hay content script**: la restauración usa `chrome.tabs.create` y no toca el contenido de las páginas.

## 2. Diagrama de componentes (code graph)

```
┌────────────────────────┐        ┌──────────────────────────┐
│         POPUP           │        │   DASHBOARD (tab)        │
│  búsqueda + lista de   │        │  proyectos (color/icono),│
│  sesiones + guardado    │        │  grid de sesiones,      │
│  rápido + badge         │        │  drag & drop,           │
│                         │        │  estadísticas,          │
│                         │        │  import/export          │
└───────▲──────────┬──────┘        └─────────────▲────────────┘
        │ sendMessage         sendMessage         │ sendMessage
        │ SAVE_SESSION /      (misma API)         │ CREATE_PROJECT /
        │ RESTORE_SESSION /                      │ UPDATE/DELETE_PROJECT /
        │ LIST_SESSIONS /                        │ MOVE_TAB /
        │ SEARCH_SESSIONS /                      │ GET_STATS /
        │ DELETE_SESSION                         │ EXPORT/IMPORT_SESSIONS
┌───────┴──────────┴─────────────────────────────┴────────────┐
│                    SERVICE WORKER (background.js)            │
│  ┌──────────────┐  ┌────────────────┐  ┌─────────────────┐ │
│  │ captureEngine│  │ restoreEngine  │  │ autoSaveEngine  │ │
│  │ tabs.query + │──│ tabs.create en │  │ chrome.alarms + │ │
│  │ windows +    │  │ lote + tabGrps │  │ hash de cambios │ │
│  │ tabGroups    │  └────────────────┘  └─────────────────┘ │
│  └──────────────┘  ┌────────────────┐  ┌─────────────────┐ │
│                    │ searchEngine   │  │ statsEngine     │ │
│                    │ fuzzy en títu- │  │ tabs / tiempo / │ │
│                    │ los y urls     │  │ memoria (heur.) │ │
│                    └────────────────┘  └─────────────────┘ │
│  ┌──────────────┐  ┌────────────────┐                       │
│  │ ioService    │  │ storage (local)│  sesiones /          │
│  │ export/import│  │ + session      │  proyectos / settings │
│  └──────────────┘  └────────────────┘                       │
└──────────────┬──────────────────────────────────────────────┘
               │ tabs.create / tabGroups.group / alarms /
               │ downloads.download
┌──────────────▼──────────────────────────────────────────────┐
│    CHROME API (tabs, tabGroups, storage, alarms,            │
│                  sessions, downloads)                       │
└─────────────────────────────────────────────────────────────┘
```

**Comunicación:**
- Popup/Dashboard ↔ SW: `chrome.runtime.sendMessage`.
- SW → Chrome: `tabs.create`, `tabGroups`, `downloads.download`, `chrome.alarms`.
- No hay content script (ni inyección ni mensajes a pestañas de contenido).

## 3. Estructura de archivos planeada

```text
session-manager-pro/
├── manifest.json              # MV3, permissions, sin content scripts
├── src/
│   ├── background/
│   │   ├── background.js      # listeners + enrutado de mensajes
│   │   ├── capture-engine.js  # captura de estado (tabs + windows + groups)
│   │   ├── restore-engine.js  # restauración en lote + recreación de grupos
│   │   ├── auto-save.js       # alarms + hash incremental
│   │   ├── search.js          # búsqueda fuzzy con ranking
│   │   ├── stats.js           # métricas y memoria estimada
│   │   └── io.js              # export/import JSON + chrome.downloads
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.css
│   │   └── popup.js
│   ├── dashboard/
│   │   ├── dashboard.html     # proyectos, sesiones, drag&drop, stats
│   │   ├── dashboard.css
│   │   └── dashboard.js
│   └── shared/
│       ├── messages.js        # constantes de tipos de mensaje
│       ├── storage.js         # acceso tipado a chrome.storage
│       └── fuzzy.js           # levenshtein + subsecuencia
├── docs/
│   ├── IDEA.md
│   ├── SPEC.md
│   ├── ARCHITECTURE.md
│   └── TASKS.md
└── icons/
    ├── icon16.png / icon32.png / icon48.png / icon128.png
```

## 4. Flujo de datos

1. **Guardado rápido:** popup → `SAVE_SESSION {name, projectId}` → `capture-engine` (`tabs.query` + `windows.getAll` + `tabGroups.query`) → normaliza → calcula hash → si existe sesión del mismo proyecto con el mismo hash, actualiza (`updatedAt`); si no, crea → persiste en storage → responde `{ok, sessionId, action}`.
2. **Restauración:** popup/dashboard → `RESTORE_SESSION {id, onlyActive}` → `restore-engine` crea pestañas en lote con retardo → agrupa por `groupId` (tabGroups) → activa la pestaña activa → responde `{ok, opened, skipped}`.
3. **Auto-guardado:** al instalar/configurar, el SW registra una alarma cada `autoSaveMinutes` → al dispararse, captura la ventana actual → compara hash con la última sesión del proyecto por defecto → si cambió, actualiza/crea → notificación opcional.
4. **Búsqueda:** popup → `SEARCH_SESSIONS {query}` → `search.js` filtra títulos/URLs con fuzzy → devuelve sesiones con ranking.
5. **Proyectos:** dashboard → `CREATE_PROJECT`/`UPDATE_PROJECT`/`DELETE_PROJECT` → storage; borrar un proyecto pregunta si se archivan o borran sus sesiones.
6. **Drag & drop:** dashboard → `MOVE_TAB {sessionId, tabIndex, targetSessionId}` → storage.
7. **Estadísticas:** dashboard → `GET_STATS` → `stats.js` agrega sobre `sessions` y `projects`.
8. **Export/Import:** dashboard → `EXPORT_SESSIONS` → `io.js` genera JSON → `chrome.downloads`; `IMPORT_SESSIONS` valida esquema, evita colisiones de id y crea proyectos faltantes.

## 5. Esquema de almacenamiento

| Clave | Tipo | Ejemplo |
|-------|------|---------|
| `sessions` | `Array<{id, name, projectId, createdAt, updatedAt, tabs:[{url, title, favIconUrl, groupId, active}], groups:[{id, title, color, collapsed}]}>` | `[{id:'s1', name:'Frontend Sprint 24', projectId:'pr1', createdAt:1690000000, updatedAt:1690003600, tabs:[{url:'https://github.com/x', title:'GitHub', favIconUrl:'...', groupId:1, active:true}], groups:[{id:1, title:'Repo', color:'blue', collapsed:false}]}]` |
| `projects` | `Array<{id, name, color, icon}>` | `[{id:'pr1', name:'Cliente A', color:'#4f46e5', icon:'briefcase'}]` |
| `settings` | `{autoSaveMinutes:number, defaultProject:string, notifications:boolean}` | `{autoSaveMinutes:15, defaultProject:'pr1', notifications:true}` |
| `stats` | `{totalSaved:number, totalRestored:number, tabsSaved:number}` | `{totalSaved:42, totalRestored:35, tabsSaved:510}` |

## 6. Permisos (Manifest V3)

| Permiso | Justificación |
|---------|---------------|
| `tabs` | `tabs.query` para capturar y `tabs.create` para restaurar |
| `sessions` | recuperación manual de pestañas/ventanas cerradas (reserva); NO se usa para restaurar estado arbitrario |
| `storage` | sesiones, proyectos, settings, stats |
| `alarms` | auto-guardado periódico (despierta el worker MV3) |
| `tabGroups` | capturar y recrear grupos de pestañas |
| `downloads` | exportar sesiones a JSON |

## 7. Contrato de mensajes

| Tipo | De → Hacia | Payload | Respuesta |
|------|-----------|---------|-----------|
| `SAVE_SESSION` | popup → SW | `{name, projectId}` | `{ok, sessionId, action:'created'\|'updated'}` |
| `RESTORE_SESSION` | popup/dash → SW | `{id, onlyActive}` | `{ok, opened, skipped}` |
| `LIST_SESSIONS` | popup/dash → SW | `{projectId?}` | `{sessions}` |
| `SEARCH_SESSIONS` | popup → SW | `{query}` | `{sessions, ranking}` |
| `DELETE_SESSION` | popup/dash → SW | `{id}` | `{ok}` |
| `CREATE_PROJECT` | dash → SW | `{name, color, icon}` | `{ok, id}` |
| `UPDATE_PROJECT` / `DELETE_PROJECT` | dash → SW | `{project}` / `{id}` | `{ok}` |
| `MOVE_TAB` | dash → SW | `{sessionId, tabIndex, targetSessionId}` | `{ok}` |
| `GET_STATS` | dash → SW | — | `{stats}` |
| `EXPORT_SESSIONS` | dash → SW | `{sessionIds?}` | `{ok, filename}` |
| `IMPORT_SESSIONS` | dash → SW | `{json}` | `{ok, count, errors}` |
| `UPDATE_SETTINGS` / `GET_SETTINGS` | options → SW | `{settings}` / — | `{ok}` / `{settings}` |

## 8. Algoritmos clave

- **`captureSession()`:** `Promise.all` de `tabs.query({})` + `windows.getAll` + `tabGroups.query({})` → normaliza a `{tabs[], groups[]}`.
- **`sessionHash(session)`:** hash simple (FNV-1a) de las urls ordenadas + grupos → detecta cambios y evita duplicados.
- **`restoreSession()`:** cola de `tabs.create` con retardo (~100ms) y batching; mapa `groupId → grupo creado`; `tabGroups.group` añade las pestañas; activa la activa al final.
- **`fuzzySearch(query, sessions)`:** scoring por substring + distancia de Levenshtein sobre títulos y urls; ranking descendente por relevancia.
- **`memoryEstimate(session)`:** heurística `sum(30 + 0.5 * minutosDesdeCreatedAt)` MB aprox., siempre etiquetada como estimación.
- **`auto-save`:** hash de la sesión actual vs última del proyecto; si difiere, guarda actualizando `updatedAt`.

## 9. Componentes UI y estados

| Componente | Estados |
|-----------|---------|
| Popup | `sin sesiones` / `lista` / `buscando` / `sesión seleccionada` |
| Botón guardar | `listo` / `guardando (spinner)` / `resultado: actualizada o creada` |
| Dashboard — proyectos | `sin proyectos` / `grid de proyectos` / `sesión arrastrada` |
| Restauración | `en curso (progreso n/N)` / `completada` |
| Badge | `""` / número de sesiones guardadas |

## 10. Decisiones de diseño y riesgos

- **`chrome.sessions` NO se usa para restaurar el estado actual:** esa API solo recupera pestañas/ventanas cerradas. La restauración usa `tabs.create`, que no preserva scroll/login/formularios → no-goal explícito y documentado en la SPEC y la tienda.
- **Auto-guardado con hash:** evita el spam de duplicados. Riesgo de colisión de hash → se mitiga comparando también número de pestañas y longitud del título.
- **Restauración en lote con retardo:** crear 50+ pestañas a la vez degrada el navegador; batching + retardo configurable.
- **tabGroups:** los grupos se recrean tras crear las pestañas; Chrome limita el número de grupos por ventana → fallback sin agrupar con aviso al usuario.
- **Storage local:** solo metadatos (sin contenido de página) + límite de sesiones por plan (20 gratis).
- **Sin content script:** menor superficie de permisos y cero impacto en las páginas visitadas.
- **Worker MV3 dormido:** el auto-guardado y los listeners dependen de `chrome.alarms` para reactivarse; el estado de búsqueda y de sesión en curso se persiste en storage para no perder contexto.
