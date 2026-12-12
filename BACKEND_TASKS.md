# Online School — Tareas pendientes del backend

> Registro de deuda técnica y tareas planificadas. Marcar cada casilla únicamente después de implementar y verificar el cambio.

## BACK-AUTH — Actualización de la política de contraseñas

**Módulo:** Autenticación y seguridad  
**Prioridad:** Alta  
**Estado:** Pendiente de sincronización con el backend. El esquema del frontend compila; las pruebas funcionales quedan por confirmar.

### 1. Reglas de negocio

| Regla | Requisito |
|---|---|
| Longitud | Entre 8 y 64 puntos de código Unicode, inclusive |
| Letras | Al menos una letra de cualquier alfabeto (`/\p{L}/u`) |
| Mayúsculas y minúsculas | Permitidas, ninguna obligatoria individualmente |
| Números y símbolos | Permitidos, no obligatorios |
| Unicode y espacios | Permitidos |
| Confirmación | Obligatoria en el formulario de registro; no persistir ni enviar innecesariamente |
| Transformaciones | No aplicar `trim()`, cambios de mayúsculas ni otras transformaciones silenciosas |
| Almacenamiento | Exclusivamente mediante hash seguro en el servidor |
| Exposición | Nunca devolver ni registrar contraseñas o hashes |

### 2. Checklist de implementación

- [ ] **BACK-AUTH-001 — Constantes:** actualizar los límites a 8 y 64.
- [ ] **BACK-AUTH-002 — REGEX:** exigir al menos una letra Unicode.
- [ ] **BACK-AUTH-003 — Validador:** crear o reutilizar `validatePassword.js`, comprobando primero el tipo de dato.
- [ ] **BACK-AUTH-004 — Registro local:** actualizar `validateCreateUser.js` para utilizar la nueva política.
- [ ] **BACK-AUTH-005 — Mongoose:** revisar las restricciones anteriores de 4–12 caracteres; no aplicar los límites de la contraseña en texto plano al hash almacenado.
- [ ] **BACK-AUTH-006 — Errores:** integrar los errores correspondientes con el diccionario existente.
- [ ] **BACK-AUTH-007 — Hashing:** resolver el límite de 72 bytes de bcrypt; evaluar y aprobar la migración a Argon2id antes de integrar el registro real.
- [ ] **BACK-AUTH-008 — Servicio de registro:** validar antes de generar y persistir el hash.
- [ ] **BACK-AUTH-009 — Login:** verificar credenciales sin imponer la nueva política de creación a contraseñas antiguas.
- [ ] **BACK-AUTH-010 — Google Auth:** no exigir contraseña local a usuarios que utilizan únicamente Google.
- [ ] **BACK-AUTH-011 — Vinculación:** permitir establecer credenciales locales mediante un flujo seguro de verificación de identidad, sin duplicar cuentas.
- [ ] **BACK-AUTH-012 — Cambio de contraseña:** verificar identidad y reutilizar el validador.
- [ ] **BACK-AUTH-013 — Recuperación:** aplicar la misma política al restablecer credenciales.
- [ ] **BACK-AUTH-014 — Protección:** excluir contraseñas y hashes de DTO, respuestas HTTP, logs y errores.
- [ ] **BACK-AUTH-015 — Testing:** ejecutar pruebas unitarias y de integración.
- [ ] **BACK-AUTH-016 — Swagger:** actualizar la documentación OpenAPI.
- [ ] **BACK-AUTH-017 — README:** documentar las nuevas reglas y el flujo arquitectónico.
- [ ] **BACK-AUTH-018 — GitHub:** realizar un commit independiente tras verificar los cambios.

### 3. Referencia de implementación

```javascript
// auth.constants.js — incorporar al objeto existente
PASSWORD_MIN_LENGTH: 8,
PASSWORD_MAX_LENGTH: 64,
```

```javascript
// regex.js — incorporar al objeto REGEX existente
password: /\p{L}/u,
```

```javascript
// Criterio común entre frontend y backend.
// Ejecutar únicamente después de comprobar typeof password === 'string'.
const passwordLength = Array.from(password).length;

const isValidPassword =
    passwordLength >= AUTH_VALIDATION.PASSWORD_MIN_LENGTH &&
    passwordLength <= AUTH_VALIDATION.PASSWORD_MAX_LENGTH &&
    REGEX.password.test(password);
```

No duplicar constantes ni validadores existentes. No utilizar `password.trim()`, `password.toLowerCase()` ni `password.toUpperCase()`.

### 4. Diccionario de errores (propuesta)

Reutilizar los códigos existentes cuando sean equivalentes.

| Código | Descripción |
|---|---|
| `PASSWORD_REQUIRED` | Contraseña obligatoria |
| `INVALID_PASSWORD_TYPE` | Tipo distinto de string |
| `PASSWORD_TOO_SHORT` | Menos de 8 puntos de código |
| `PASSWORD_TOO_LONG` | Más de 64 puntos de código |
| `PASSWORD_REQUIRES_LETTER` | No contiene letras |
| `INVALID_PASSWORD` | Incumple la política |
| `INVALID_CREDENTIALS` | Credenciales incorrectas |
| `PASSWORD_HASH_ERROR` | Error interno de hashing |
| `PASSWORD_RESET_TOKEN_INVALID` | Token de recuperación inválido |
| `PASSWORD_RESET_TOKEN_EXPIRED` | Token de recuperación expirado |
| `PASSWORD_ALREADY_CONFIGURED` | La cuenta ya tiene credenciales locales |

Los errores internos no deben revelar detalles técnicos ni credenciales al cliente. Evitar respuestas que permitan enumerar cuentas en los flujos públicos de autenticación.

### 5. Algoritmo de hashing

**Decisión pendiente:** evaluar Argon2id como sustituto de bcrypt.

Bcrypt procesa habitualmente hasta 72 bytes. Una contraseña de 64 puntos de código Unicode puede superar ese límite. No permitir truncamientos silenciosos. Mientras se utilice bcrypt, rechazar explícitamente entradas que excedan su límite de bytes; esto supone una incompatibilidad temporal con la política completa del frontend que debe resolverse antes de producción.

Argon2id permite configurar el coste de memoria y no presenta ese límite específico de bcrypt. Instalación propuesta, exclusivamente en el backend y tras aprobar la migración:

```bash
npm install argon2
```

Si existen hashes bcrypt, conservar su verificación y planificar una migración progresiva al iniciar sesión correctamente. No eliminar bcrypt hasta resolver la compatibilidad de las credenciales anteriores.

### 6. Arquitectura objetivo

Los nombres y carpetas siguientes son orientativos: revisar primero la estructura real del backend.

```text
backend/
├── constants/
│   ├── regex.js
│   └── auth.constants.js
├── utils/
│   ├── validations/
│   │   ├── validatePassword.js
│   │   ├── validateCreateUser.js
│   │   └── validateBirthDate.js
│   └── security/
│       ├── hashPassword.js
│       └── verifyPassword.js
├── errors/
│   ├── error.dictionary.js
│   └── createError.js
├── models/
│   ├── user.model.js
│   └── authIdentity.model.js
├── repositories/
│   ├── user.repository.js
│   └── authIdentity.repository.js
├── services/auth/
│   ├── registerLocal.service.js
│   ├── registerGoogle.service.js
│   ├── loginLocal.service.js
│   ├── loginGoogle.service.js
│   ├── linkAccount.service.js
│   ├── changePassword.service.js
│   └── resetPassword.service.js
├── controllers/
├── middlewares/
├── routes/
├── docs/
└── tests/
    ├── unit/
    │   ├── validatePassword.test.js
    │   ├── hashPassword.test.js
    │   └── verifyPassword.test.js
    └── integration/
        └── auth.test.js
```

### 7. Funcionamiento arquitectónico

```mermaid
flowchart TD
    A[PasswordField] --> B[React Hook Form]
    B --> C[passwordSchema - Zod]
    C --> D[HTTPS Request]
    D --> E[Controller]
    E --> F[Service]
    F --> G[validatePassword]
    H[AUTH_VALIDATION] --> G
    I[REGEX] --> G
    G --> J{Contraseña válida?}
    J -->|No| K[AppError]
    K --> L[ErrorHandler]
    J -->|Sí| M[hashPassword]
    M --> N[Repository]
    N --> O[AuthIdentity]
    O --> P[MongoDB]
```

El algoritmo de hashing definitivo permanece pendiente de aprobación. El servidor valida independientemente de las comprobaciones del cliente.

### 8. Casos de prueba obligatorios

| Caso | Resultado esperado |
|---|---|
| Vacía, null o Number | Rechazado |
| 7 caracteres | Rechazado |
| 8, 32 o 64 puntos de código con una letra | Aceptado |
| 65 puntos de código | Rechazado |
| `12345678` | Rechazado |
| `1234567a` / `1234567A` | Aceptado |
| `abcdefgh` / `ABCDEFGH` | Aceptado |
| `!@#$%&*?` | Rechazado |
| `!@#$%&*a` | Aceptado |
| `1234567ñ` / `1234567א` | Aceptado |
| `Hola Mundo` | Aceptado |
| 64 puntos de código Unicode con una letra, más de 72 bytes | Aceptado con hashing compatible |
| Contraseña correcta frente al hash | Verificación exitosa |
| Contraseña incorrecta frente al hash | Verificación fallida |
| Contraseña o hash en respuesta HTTP o logs | Nunca debe aparecer |

Los valores anteriores son datos ficticios de prueba, no contraseñas recomendadas.

### 9. Seguridad adicional para producción

- [ ] Rate limiting y protección contra fuerza bruta.
- [ ] Comprobación de contraseñas comprometidas.
- [ ] Evaluar autenticación multifactor (MFA).
- [ ] Tokens de recuperación con expiración y de un solo uso.
- [ ] Invalidación de sesiones tras cambios de contraseña según la política definida.
- [ ] Protección contra enumeración de cuentas.
- [ ] Logging seguro, sin credenciales (Winston si se utiliza).
- [ ] HTTPS en producción.

### 10. Regla fundamental: una sola cuenta

Un usuario podrá acceder mediante email y contraseña o Google Auth a la misma cuenta. Las identidades deben vincularse mediante un proceso seguro de verificación, no únicamente por coincidencia de un email no verificado.

```mermaid
flowchart TD
    A[User] --> B[Identidades de autenticación]
    B --> C[LOCAL: email y hash de contraseña]
    B --> D[GOOGLE: identidad verificada]
    C --> E[Misma cuenta de usuario]
    D --> E
    E --> F[Panel del estudiante]
```

La política se aplica al crear, cambiar o restablecer una contraseña local, no al registro exclusivamente mediante Google.

### 11. Commits propuestos

```bash
git commit -m "feat(auth): enforce password policy and improve credential security"
```

Si se aprueba e implementa Argon2id, realizar un commit independiente:

```bash
git commit -m "refactor(security): migrate password hashing to argon2id"
```

### Criterio de finalización

- [ ] Frontend y backend aplican las mismas reglas de longitud y contenido.
- [ ] El algoritmo de hashing admite la política completa sin truncamientos.
- [ ] Las cuentas existentes conservan su acceso y Google Auth sigue funcionando.
- [ ] Las pruebas unitarias y de integración son exitosas.
- [ ] La documentación está actualizada y los cambios están versionados.

---

**Nota de seguimiento:** todas las tareas del backend permanecen pendientes de comprobación. La migración a Argon2id, los nombres de archivos propuestos y los controles adicionales de producción no representan funcionalidades ya implementadas.


## BACK-COUNTRY — Gestión y validación internacional de países

**Módulo:** Usuarios, autenticación e integridad de datos  
**Prioridad:** Alta, antes de conectar el registro real  
**Estado:** El catálogo localizado se visualiza en el selector del frontend. Validaciones funcionales y sincronización con el backend pendientes.

### 1. Contrato de datos y reglas de negocio

- `country` es opcional; no exigirlo para el registro local ni para Google Auth.
- Aceptar únicamente códigos de país o territorio Alpha-2 reconocidos por el catálogo de `i18n-iso-countries`.
- Normalizar strings mediante `trim()` y `toUpperCase()` antes de validar; no convertir números u objetos a strings.
- Una cadena vacía o compuesta de espacios equivale a un campo no proporcionado en el registro. `undefined` se admite; `null` se rechaza, de acuerdo con el esquema actual del frontend.
- Persistir el código normalizado (por ejemplo, `VE`, `US`, `IL`), no el nombre traducido.
- El país declarado no prueba residencia, nacionalidad ni identidad. No inferirlo del idioma, IP o proveedor Google ni usarlo como única prueba para autorizar operaciones.
- La búsqueda y traducción de nombres pertenecen al frontend. Cambiar el idioma no modifica el código persistido.

### 2. Checklist de implementación

- [ ] **BACK-COUNTRY-001 — Dependencia:** instalar `i18n-iso-countries` en el backend; revisar versión y lockfile frente al frontend.
- [ ] **BACK-COUNTRY-002 — Constantes:** reutilizar `REGEX.country` (`/^[A-Z]{2}$/`); no crear una segunda definición.
- [ ] **BACK-COUNTRY-003 — Validador:** crear o ampliar una utilidad centralizada `isValidCountry.js` que compruebe tipo, formato Alpha-2 y pertenencia al catálogo.
- [ ] **BACK-COUNTRY-004 — Normalización:** normalizar el valor antes de validar; omitir campos vacíos en altas. Rechazar otros tipos.
- [ ] **BACK-COUNTRY-005 — Registro local:** actualizar `validateCreateUser` y el servicio de registro para aplicar las reglas del servidor aunque el cliente omita sus validaciones.
- [ ] **BACK-COUNTRY-006 — Google Auth:** validar el país si se proporciona al completar el perfil; no exigirlo ni sobrescribir un valor existente automáticamente.
- [ ] **BACK-COUNTRY-007 — Actualización de perfil:** reutilizar las reglas en los endpoints de edición. Definir explícitamente la operación de borrado; un campo ausente en PATCH no debe modificar el dato almacenado.
- [ ] **BACK-COUNTRY-008 — Mongoose:** mantener `country` opcional, de tipo String, y reforzar formato y catálogo con validación de esquema; validar tipos en el servicio antes de que Mongoose pueda convertirlos. Comprobar `runValidators: true` en las actualizaciones pertinentes.
- [ ] **BACK-COUNTRY-009 — Persistencia:** guardar solamente códigos normalizados. Auditar datos existentes antes de migrar; no borrar ni corregir códigos históricos por aproximación.
- [ ] **BACK-COUNTRY-010 — Errores:** reutilizar `INVALID_COUNTRY` o su equivalente; integrar con AppError y ErrorHandler existentes, sin devolver detalles internos.
- [ ] **BACK-COUNTRY-011 — DTO y API:** devolver códigos estables, no nombres traducidos como sustituto del código. Actualizar OpenAPI y ejemplos de payload.
- [ ] **BACK-COUNTRY-012 — Testing:** probar utilidades, registro, actualización y Google Auth mediante peticiones directas al servidor, incluyendo valores manipulados.
- [ ] **BACK-COUNTRY-013 — Catálogo:** comprobar que los códigos ofrecidos por el frontend son aceptados por el backend y documentar cualquier diferencia de versiones o política sobre territorios.
- [ ] **BACK-COUNTRY-014 — Documentación y Git:** actualizar README y registrar un commit independiente tras completar las pruebas.

### 3. Referencia de implementación

Desde la raíz del backend:

```bash
npm install i18n-iso-countries
npm list i18n-iso-countries --depth=0
```

La librería reconoce también otros formatos de código, por lo que `isValid()` no debe emplearse como único criterio. Referencia orientativa en JavaScript ESM; adaptar rutas a los archivos reales:

```javascript
import countries from 'i18n-iso-countries';
// Importar REGEX desde el archivo existente del backend.

export const isValidCountry = (value) =>
    typeof value === 'string' &&
    REGEX.country.test(value) &&
    countries.isValid(value);
```

En el validador de registro existente, después de comprobar los datos de entrada:

```javascript
const rawCountry = data.country;
let country;

if (rawCountry !== undefined) {
    if (typeof rawCountry !== 'string') {
        throw createError('INVALID_COUNTRY');
    }

    const normalized = rawCountry.trim().toUpperCase();

    if (normalized !== '') {
        if (!isValidCountry(normalized)) {
            throw createError('INVALID_COUNTRY');
        }
        country = normalized;
    }
}

// Incorporar al objeto de datos normalizados solo si está definido.
if (country !== undefined) {
    normalizedData.country = country;
}
```

El fragmento es orientativo: adaptar la firma de `createError` y conservar la estrategia existente de acumulación de errores si corresponde. No reutilizar este bloque de alta como lógica de borrado en PATCH.

### 4. Arquitectura objetivo

```text
backend/
├── constants/          # REGEX existente
├── utils/validations/  # isValidCountry.js + validateCreateUser.js
├── errors/             # Diccionario existente
├── models/             # user.model.js
├── services/           # Registro, Google Auth y edición de perfil
├── repositories/       # Persistencia del código normalizado
└── tests/              # Validación unitaria e integración
```

```mermaid
flowchart TD
    A[Selector de países] --> B[React Hook Form y Zod]
    B --> C[Petición HTTP con código Alpha-2]
    C --> D[Controller y Service]
    D --> E[Validación y normalización del servidor]
    E --> F{Código reconocido o campo ausente?}
    F -->|No| G[AppError y ErrorHandler]
    F -->|Sí| H[Repository y Mongoose]
    H --> I[MongoDB]
```

### 5. Casos de prueba obligatorios

| Entrada | Resultado esperado en registro |
|---|---|
| `VE`, `US`, `IL` | Aceptado sin cambios |
| `ve`, ` us ` | Normalizado a `VE`, `US` |
| `PR` | Aceptado como territorio reconocido |
| `ZZ`, `XX` | Rechazado |
| `USA`, `840`, `Venezuela` | Rechazado |
| `123` como Number, objeto, array, `null` | Rechazado |
| `''`, `'   '`, campo ausente | Aceptado; no persistir cadena vacía |
| Petición manipulada sin pasar por frontend | Misma validación del servidor |
| PATCH sin `country` | Conservar país existente |
| Cambio de idioma de la interfaz | Conservar el código seleccionado y persistido |
| Registro Google sin país | Aceptado si satisface las demás reglas |

### 6. Criterio de finalización

- [ ] Frontend y backend comparten el contrato Alpha-2 y el comportamiento de los campos opcionales.
- [ ] El servidor rechaza códigos inexistentes y formatos no permitidos independientemente del cliente.
- [ ] Registro local, Google Auth y edición de perfil funcionan sin regresiones.
- [ ] Los datos almacenados utilizan códigos normalizados y las pruebas son exitosas.
- [ ] Documentación y cambios versionados.

Commit propuesto:

```bash
git commit -m "feat(users): validate ISO alpha-2 country codes on backend"
```

Referencia de la librería: https://github.com/michaelwittig/node-i18n-iso-countries

**Nota de seguimiento:** el Combobox con buscador y la internacionalización completa todavía son tareas del frontend; no se requiere un endpoint de búsqueda de países para el catálogo local. Las preferencias de idioma del perfil y la semántica de borrado de país se definirán por separado. No se ha modificado el código del backend.

---

## BACK-I18N — Preferencias de idioma e internacionalización

**Módulo:** Usuarios, autenticación y comunicación  
**Prioridad:** Alta antes de integrar el perfil y los correos transaccionales  
**Estado:** Pendiente en backend. El frontend muestra traducciones y errores en inglés; persistencia tras recarga y cambio dinámico sin pérdida de datos pendientes de verificación.

### 1. Contrato propuesto

| Propiedad | Requisito |
|---|---|
| `preferredLanguage` | Preferencia de interfaz independiente de `country` |
| Idiomas iniciales | `es`, `en` |
| Idioma alternativo | `es` |
| Formato persistido | Código base canónico en minúsculas |
| Campo ausente en alta | Propuesta: usar `es` como valor por defecto; revisar tratamiento de cuentas antiguas |
| Campo ausente en PATCH | Conservar el valor existente |
| Valor no soportado, `null`, cadena vacía o tipo incorrecto | Rechazar cuando se proporcione explícitamente |
| Preferencia del visitante | `localStorage`, clave `onlineSchool.language`; no es una credencial |

La detección de navegador y la traducción de la interfaz pertenecen al frontend. El servidor no debe inferir idioma por nacionalidad, país, IP o proveedor de autenticación. No es necesario instalar React ni react-i18next en el servidor.

### 2. Checklist de implementación

- [ ] **BACK-I18N-001 — Constantes:** centralizar idiomas admitidos y alternativa; mantener paridad con `src/i18n/constants/languages.constants.js` sin duplicar definiciones dentro del mismo backend.
- [ ] **BACK-I18N-002 — Modelo:** incorporar `preferredLanguage` al perfil User, no a AuthIdentity; revisar default, enum y migración de documentos existentes.
- [ ] **BACK-I18N-003 — Validación:** comprobar tipo, normalizar con `trim().toLowerCase()` y validar contra la lista admitida. Propuesta: API acepta códigos base únicamente; el frontend resuelve variantes regionales como `en-US` antes de enviar.
- [ ] **BACK-I18N-004 — Actualización:** permitir modificar la preferencia mediante una ruta autenticada de perfil; autorizar solo al titular o actor explícitamente autorizado; utilizar lista de campos permitidos y validadores del modelo.
- [ ] **BACK-I18N-005 — Autenticación:** devolver la preferencia en el DTO del perfil al iniciar sesión o recuperar sesión. Aplicar la misma cuenta para LOCAL y GOOGLE; no sobrescribir preferencias existentes durante login. Definir si el registro inicial envía el idioma activo.
- [ ] **BACK-I18N-006 — Independencia:** un cambio de idioma nunca modifica `country`, credenciales, roles ni otros datos. Resolver la prioridad entre perfil autenticado y preferencia local.
- [ ] **BACK-I18N-007 — Correos:** localizar correos de verificación, recuperación y avisos con recursos del servidor, interpolación segura y fallback español. Usar la preferencia del destinatario; no confiar en texto arbitrario enviado por el cliente.
- [ ] **BACK-I18N-008 — Errores:** conservar códigos de error estables del diccionario existente y parámetros estructurados permitidos para que el frontend traduzca; no devolver claves internas de librerías como contrato público ni exponer secretos o errores internos.
- [ ] **BACK-I18N-009 — Calidad:** pruebas unitarias e integración, documentación OpenAPI/README, revisión de compatibilidad y commit independiente.

### 3. Referencia de implementación (orientativa)

```javascript
export const LANGUAGES = Object.freeze({ ES: 'es', EN: 'en' });
export const DEFAULT_LANGUAGE = LANGUAGES.ES;
export const SUPPORTED_LANGUAGES = Object.freeze(Object.values(LANGUAGES));

export const isValidLanguage = value =>
    typeof value === 'string' && SUPPORTED_LANGUAGES.includes(value);
```

Validar antes de persistir; no usar el idioma como autorización. Adaptar nombres y archivos a la arquitectura real sin crear duplicados. Si se proporciona un valor inválido, integrar un código como `INVALID_PREFERRED_LANGUAGE` en el diccionario existente y respetar el formato HTTP de errores del proyecto.

```json
{
    "country": "VE",
    "preferredLanguage": "en"
}
```

Ejemplo conceptual de respuesta de error (adaptar al contrato existente):

```json
{
    "code": "PASSWORD_TOO_SHORT",
    "details": { "min": 8 }
}
```

El frontend podrá mapear ese código a `validation:password.minLength`. El servidor obtiene `min` de sus constantes, no del cliente. No enviar contraseñas ni hashes como detalles.

### 4. Sincronización propuesta

```mermaid
flowchart TD
    A[Visitante] --> B[Preferencia local o navegador]
    B --> C[Interfaz traducida]
    C --> D[Login local o Google]
    D --> E[Perfil autenticado]
    E --> F[Aplicar preferencia del perfil si existe]
    F --> G[Cambio manual de idioma]
    G --> H[Actualizar preferencia por ruta autenticada]
    H --> I{Servidor acepta?}
    I -->|Sí| J[Persistir y sincronizar preferencia local]
    I -->|No| K[Informar fallo y reconciliar estado]
```

Decisión propuesta: el perfil autenticado prevalece al iniciar sesión si contiene una preferencia válida; si no existe, conservar la elección local y definir cuándo persistirla. No sobrescribir silenciosamente una preferencia válida cuando cambia el navegador. Definir comportamiento ante fallo de red y cierre de sesión antes de implementar.

### 5. Casos de prueba

| Caso | Resultado esperado |
|---|---|
| `es`, `en` | Aceptados |
| ` EN ` | Normalizado a `en` |
| `en-US`, `fr`, `he` | Rechazados por el contrato base inicial |
| `null`, `''`, Number, objeto, array | Rechazados |
| PATCH sin `preferredLanguage` | No modifica preferencia |
| Usuario no autenticado intenta actualizar perfil | Rechazado |
| Usuario intenta modificar perfil ajeno | Rechazado salvo autorización explícita |
| Cambiar `es` a `en` con `country: VE` | País permanece `VE` |
| Login local y Google de la misma cuenta | Misma preferencia de perfil |
| Error de contraseña corta | Código estable y parámetro `min` sin credenciales |
| Correo con preferencia válida | Plantilla del idioma correspondiente |
| Correo con preferencia antigua no soportada | Fallback español, sin fallo de envío por idioma |
| Fallo al guardar preferencia | No afirmar persistencia exitosa; reconciliar estado |

### 6. Criterio de finalización

- [ ] Contrato de idiomas, alta y prioridad de preferencias aprobado.
- [ ] Preferencia persistida y recuperada desde el perfil con autorización correcta.
- [ ] Paridad frontend/backend, errores traducibles y correos localizados verificados.
- [ ] No hay regresiones en Google Auth, registro local, país ni credenciales.
- [ ] Pruebas exitosas, documentación actualizada y cambios versionados.

```bash
git commit -m "feat(i18n): persist user language preferences and localize backend communications"
```

**Nota de seguimiento:** todas las tareas anteriores son pendientes. El contrato de persistencia, prioridad del perfil, default en alta y estrategia de correos son propuestas por aprobar. No se ha modificado ni probado el backend.
