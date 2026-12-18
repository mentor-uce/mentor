# MEN-26 · Especificaciones de Diseño e Identidad (Frontend Web)

**Proyecto:** Mentor — Tutorías académicas entre pares (Universidad Central del Ecuador)  
**Alcance:** Sistema de diseño en `frontend/web`, pantallas de identidad y perfil en Figma, estados de UI, responsividad y flujo de navegación desde `frontend/landing`.

---

## 1. Tokens Visuales del Sistema de Diseño

Configurados en `frontend/web/tailwind.config.js` y `frontend/web/src/styles/globals.css`.

### 1.1 Paleta de Colores Oficial

| Token Tailwind | CSS Variable | Hex | Uso Principal en Figma |
| :--- | :--- | :--- | :--- |
| `noche` | `--color-noche` | `#0B1120` | Sidebar de navegación, panel izquierdo del Login y tarjetas destacadas oscuras (*Próxima tutoría*). |
| `hielo` | `--color-hielo` | `#EDF5F8` | Fondo general claro de la aplicación web, fondo de tarjetas recomendadas e inputs de solo lectura. |
| `indigo` | `--color-indigo` | `#5B5CE6` | Botones primarios, estado activo del menú lateral, enlaces de acción y precios destacados. |
| `turquesa` | `--color-turquesa` | `#2DD4BF` | Acentos sobre fondos oscuros (`PRÓXIMA TUTORÍA`), indicadores de marca y degradado de ruta. |
| `turquesa-profundo` | `--color-turquesa-profundo` | `#0D9488` | Textos de estado confirmado, métricas positivas en KPIs y texto sobre badges turquesa suaves. |
| `cielo` | `--color-cielo` | `#38BDF8` | Badges suaves (`Online`, `Presencial`), foco accesible (`:focus-visible`) y degradado cinta. |

**Degradados oficiales:**
- `bg-gradient-cinta`: `linear-gradient(135deg, #38BDF8 0%, #5B5CE6 100%)` (tarjetas de cuenta regresiva y gráficos de barras semanales).
- `bg-gradient-ruta`: `linear-gradient(135deg, #2DD4BF 0%, #38BDF8 100%)` (acentos de progreso y conexión).

### 1.2 Tipografía

- **Poppins (`font-heading`):** Títulos principales (`Hola, Ana`, `Iniciar sesión`, `Panel administrativo`, `Mi perfil`), encabezados de sección y cifras de KPIs en **Bold (700)** / **ExtraBold (800)**.
- **Inter (`font-sans`):** Cuerpo de texto, descripciones, botones (`font-semibold`), y etiquetas en mayúsculas con tracking amplio (`.mentor-label`: `11px`, `uppercase`, `tracking-[0.08em]`, `font-semibold`, ejemplo: `CORREO INSTITUCIONAL`, `TUTORÍAS RESERVADAS`, `ROL`).

---

## 2. Estructura de Pantallas de Figma (Identidad y Perfil)

### 2.1 Login (`/login`)
- **Layout Split-Screen (Desktop ≥ 1280px):**
  - **Panel Izquierdo (`bg-noche`, ~40% ancho):** Logotipo de Mentor en la esquina superior izquierda; en la parte inferior, titular en Poppins Bold blanco (*"Aprende con compañeros verificados"*) y subtítulo descriptivo sobre reserva y liberación de pago al cierre.
  - **Panel Derecho (`bg-hielo`, ~60% ancho):** Tarjeta blanca centrada (`max-w-[440px]`, `rounded-card`, `shadow-card`) con:
    - Título *"Iniciar sesión"* (`Poppins Bold`) y subtítulo *"Ingresa con tu correo institucional para continuar."*
    - Campo `CORREO INSTITUCIONAL` (ejemplo `@uce.edu.ec`).
    - Campo `CONTRASEÑA` (enmascarado con opción de visibilidad).
    - Selector de acceso por rol (*"Elige cómo quieres ingresar"*): botón primario `bg-indigo` (*"Ingresar como Estudiante"*) y botones secundarios outline `border-indigo/30 text-indigo` (*"Ingresar como Tutor"*, *"Ingresar como Administrador"*).

### 2.2 Registro Institucional `@uce.edu.ec` (`/register`)
- **Layout:** Misma estructura Split-Screen (`noche` izquierda / `hielo` derecha) para mantener continuidad visual.
- **Formulario en tarjeta blanca:**
  - Campos: `NOMBRES Y APELLIDOS`, `CORREO INSTITUCIONAL` (validación estricta de dominio `@uce.edu.ec`), `FACULTAD / CARRERA`, `CONTRASEÑA` y `CONFIRMAR CONTRASEÑA`.
  - Aviso informativo en badge `cielo-soft`: acceso exclusivo para estudiantes activos de la Universidad Central del Ecuador.
  - Botón primario `bg-indigo`: *"Crear cuenta institucional"* y enlace secundario *"¿Ya tienes cuenta? Iniciar sesión"*.

### 2.3 Verificación de Correo (`/verify-email`)
- **Layout:** Tarjeta centrada sobre fondo `hielo` (`bg-hielo`) con encabezado de marca `Mentor`.
- **Contenido:**
  - Ícono de validación en círculo `turquesa-soft` con trazo `turquesa-profundo`.
  - Título *"Correo institucional verificado"* (`Poppins Bold`).
  - Mensaje de confirmación indicando que la cuenta `@uce.edu.ec` está activa.
  - Botón primario `bg-indigo`: *"Ir al inicio"* (redirige al dashboard de estudiante).

### 2.4 Verificación Pendiente (`/verify-pending`)
- **Layout:** Tarjeta centrada sobre fondo `hielo`.
- **Contenido:**
  - Badge de estado en tono ámbar/cielo suave: *"Verificación pendiente"*.
  - Título *"Revisa tu bandeja de entrada"* y descripción con el correo institucional enmascarado/mostrado.
  - Botón primario `bg-indigo`: *"Reenviar correo de verificación"* (con temporizador de cooldown).
  - Enlace secundario: *"Cambiar correo o volver al inicio de sesión"*.

### 2.5 Perfil de Usuario (`/profile`)
- **Layout App Shell:** Sidebar izquierdo fijo en `noche` (`240px` en desktop) con logotipo arriba, ítem activo en píldora `bg-indigo`, y tarjeta de usuario + *"Cerrar sesión"* al pie. Área principal en `hielo`.
- **Contenido (basado en vista de Perfil de Figma):**
  - Encabezado: *"Mi perfil"* + subtítulo descriptivo.
  - **Tarjeta principal (`mentor-card`):** Avatar circular con iniciales (`bg-indigo-soft text-indigo`), nombre completo, rol actual, y campos de solo lectura sobre fondo `bg-hielo` con etiquetas `.mentor-label` (`ROL`, `CORREO INSTITUCIONAL`, `FACULTAD`).
  - **Panel lateral derecho (*"Accesos y sesión"*):** Accesos rápidos según rol y botón `bg-indigo` *"Cerrar sesión"*.

### 2.6 Activación de Modo Tutor (`/profile/tutor-activation`)
- **Ubicación:** Sección dedicada dentro del Perfil de Usuario o flujo guiado desde el panel del estudiante.
- **Contenido:**
  - Banner explicativo con principio de **rol dual**: activar el modo tutor no reemplaza ni elimina la cuenta de estudiante.
  - Checklist de requisitos: correo `@uce.edu.ec` verificado, materias aprobadas a impartir, descripción breve de experiencia y aceptación de lineamientos académicos.
  - Botón primario `bg-indigo`: *"Activar Modo Tutor"*, habilitando la vista de Tutor (`Mis servicios`, `Horarios`, `Solicitudes y chat`, `Ganancias`, `Reseñas`).

---

## 3. Estados de UI

| Estado | Comportamiento Visual y Feedback |
| :--- | :--- |
| **Carga (`Loading`)** | Skeletons con pulso suave (`bg-slate-200/70 animate-pulse`) en tarjetas KPI y listados; en botones de acción, spinner inline blanco/índigo y atributo `disabled` para evitar doble envío. |
| **Validación (`Validation`)** | Borde rojo semántico en el input afectado, mensaje breve debajo del campo en `Inter 12px` (ej. *"Debes usar un correo institucional @uce.edu.ec"*, *"La contraseña requiere mínimo 8 caracteres"*). |
| **Enlace Expirado (`Expired Link`)** | Tarjeta centrada en `hielo` con alerta clara (*"El enlace de verificación ha expirado o ya fue utilizado"*), explicación de vigencia y botón primario `bg-indigo` *"Solicitar nuevo enlace"*. |
| **Acceso Denegado (`Access Denied / 403`)** | Vista protegida con icono de escudo/candado en `noche`, mensaje *"No tienes permisos para acceder a esta sección"* (ej. ruta `/admin` para un estudiante o cuenta sin verificación) y botón para volver al inicio correspondiente al rol. |

---

## 4. Breakpoints Responsivos

Configurados en `tailwind.config.js` según los estándares del Manual de Marca y Figma:

| Breakpoint | Ancho | Comportamiento de Layout |
| :--- | :--- | :--- |
| `mobile-sm` | `390px` | Una sola columna (`grid-cols-1`). Login oculta el panel izquierdo `noche` y muestra cabecera compacta con logo. Sidebar del dashboard pasa a menú hamburguesa/drawer superior. |
| `mobile-lg` | `414px` | Mantiene flujo vertical de una columna con mayor respiro lateral (`px-4`), tarjetas KPI apiladas o en grid `2x2` compacto y botones de ancho completo (`w-full`). |
| `tablet` | `768px` | Grids de 2 columnas (`md:grid-cols-2`) para KPIs, tarjetas recomendadas y formularios. Sidebar colapsable o drawer lateral deslizable. |
| `desktop` | `1280px` | Layout completo de Figma: Split-Screen en autenticación (`40% noche / 60% hielo`) y App Shell con sidebar fijo izquierdo (`240px` en `noche`) + área de contenido multi-columna en `hielo`. |

---

## 5. Flujo de Navegación desde la Landing de Astro

La Landing Page (`frontend/landing`, SSG en Astro) actúa como puerta de entrada pública y dirige al usuario hacia la SPA (`frontend/web`, React + Vite):

```text
[Landing Astro: http://localhost:4321]
   │
   ├── CTA "Iniciar sesión" ──────────────► [Web SPA: /login]
   │                                            ├── Autenticación exitosa (Estudiante) ──► /student
   │                                            ├── Autenticación exitosa (Tutor) ───────► /tutor
   │                                            ├── Autenticación exitosa (Admin) ───────► /admin
   │                                            └── Correo no verificado ────────────────► /verify-pending
   │
   └── CTA "Registrarme con @uce.edu.ec" ─► [Web SPA: /register]
                                                └── Registro enviado ────────────────────► /verify-pending
                                                                                              └── Clic en enlace de correo ──► /verify-email ──► /login o /student
```

### Reglas de Transición
1. **Entorno local:** `frontend/landing` utiliza `PUBLIC_APP_URL` (definida en `.env.example` como `http://localhost:5173`) para enlazar los botones `Iniciar sesión` y `Registrarme`.
2. **Protección de rutas en la SPA:** Las rutas `/student/*`, `/tutor/*`, `/admin/*` y `/profile` validan sesión activa (OIDC/PKCE con Keycloak) y estado de verificación institucional; si no hay sesión, redirigen a `/login`, y si el rol no corresponde, muestran el estado **Acceso Denegado**.
3. **Cambio de rol dual:** Desde `/profile`, un estudiante verificado puede activar el Modo Tutor y alternar entre la vista de Estudiante y la de Tutor sin cerrar sesión.
