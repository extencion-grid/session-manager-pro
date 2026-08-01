# Session Manager Pro

> **Categoría:** Organización / Sesiones  
> **Complejidad:** Media-Alta  
> **Inspiración:** OneTab, Session Buddy, Workona

---

## Problema

Cuando trabajamos en múltiples proyectos, acumulamos decenas de pestañas. Cerrar Chrome implica perder contexto. Las soluciones existentes guardan links pero no restauran el **estado completo** (scroll position, formularios, sesión de login).

## Solución

Gestor de sesiones que guarda/restaura grupos de pestañas con metadatos: nombre, proyecto, timestamp, pestañas activas, y estado visual de cada una.

## Usuarios objetivo

- Desarrolladores (proyecto A / B / C con sus docs, issues, PRs)
- Estudiantes (investigación por tema)
- Diseñadores (inspiración por proyecto)
- Cualquier persona con +15 tabs y múltiples contextos

## Funcionalidades clave

- **Guardado rápido**: un clic guarda el grupo de pestañas actual
- **Restauración**: abre todas las pestañas con un clic, opcionalmente solo las activas
- **Gestión por proyectos**: carpetas con nombre, color, icono
- **Auto-guardado** periódico (cada N minutos) para no perder cambios
- **Búsqueda** dentro de sesiones por título de pestaña o URL
- **Export/Import** de sesiones en JSON
- **Arrastrar y soltar** pestañas entre sesiones
- **Estadísticas**: cuántas pestañas, cuánto tiempo abiertas, memoria estimada

## Stack técnico

- `chrome.sessions` para restaurar pestañas con su historial de navegación
- `chrome.tabs.query` / `chrome.windows.getAll` para capturar estado
- `chrome.storage.local` para almacenar sesiones (con compresión de datos)
- `chrome.alarms` para auto-guardado periódico
- `chrome.tabGroups` para preservar agrupación visual

## UX

- Popup con lista de sesiones, búsqueda y botón de guardado rápido
- Notificación cuando se guarda una sesión automáticamente
- Badge en toolbar con número de sesiones abiertas
- Página de opciones con temas y configuración de auto-guardado

## Diferenciación vs OneTab / Session Buddy

| Feature | OneTab | Session Buddy | Session Manager Pro |
|---------|:------:|:-------------:|:---:|
| Código abierto | ✗ | ✗ | ✓ |
| Preserva grupos de pestañas | ✗ | ✗ | ✓ |
| Búsqueda en sesiones | ✗ | ✓ | ✓ |
| Auto-guardado | ✗ | ✓ | ✓ |
| Export/Import | ✓ | ✓ | ✓ |
| Estadísticas | ✗ | ✗ | ✓ |
| Sin cuenta | ✓ | ✗ | ✓ |

## Monetización

- **Gratis**: hasta 20 sesiones guardadas
- **Pro ($3/mes)**: sesiones ilimitadas, auto-guardado, sincronización entre dispositivos

## Casos de uso

1. **Dev**: sesión "Frontend Sprint 24" con docs de React, tickets de Jira, PRs abiertos, Stack Overflow
2. **Estudiante**: sesión "Tesis - Machine Learning" con 30 papers, Kaggle, Colab
3. **Diseñador**: sesión "Rebranding Cliente X" con Dribbble, Behance, paletas, referencias
