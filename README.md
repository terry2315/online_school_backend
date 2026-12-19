# Online School — Backend de autenticación y cuentas

> **Documentación técnica en lenguaje sencillo.** Actualizada el **12 de diciembre de 2026** con las implementaciones y pruebas de **BACK-AUTH, BACK-COUNTRY y BACK-I18N (errores estructurados)**. Se distingue entre funciones comprobadas y trabajo pendiente. Este documento corresponde al **backend Node.js**, no al frontend React.

## Índice

1. [¿Qué es Online School?](#1-qué-es-online-school)
2. [Qué funciona actualmente](#2-qué-funciona-actualmente)
3. [Cómo funciona una aplicación web](#3-cómo-funciona-una-aplicación-web)
4. [Tecnologías y librerías](#4-tecnologías-y-librerías)
5. [Cómo instalar y ejecutar el backend](#5-cómo-instalar-y-ejecutar-el-backend)
6. [Variables de entorno y configuración](#6-variables-de-entorno-y-configuración)
7. [Estructura de archivos](#7-estructura-de-archivos)
8. [Arquitectura por capas](#8-arquitectura-por-capas)
9. [Modelos de MongoDB y relaciones](#9-modelos-de-mongodb-y-relaciones)
10. [Registro con email y contraseña](#10-registro-con-email-y-contraseña)
11. [Inicio de sesión tradicional](#11-inicio-de-sesión-tradicional)
12. [Autenticación con Google](#12-autenticación-con-google)
13. [Vinculación de Google con una cuenta existente](#13-vinculación-de-google-con-una-cuenta-existente)
14. [JWT y rutas protegidas](#14-jwt-y-rutas-protegidas)
15. [Validadores y reglas de negocio](#15-validadores-y-reglas-de-negocio)
16. [Gestión centralizada de errores y BACK-I18N](#16-gestión-centralizada-de-errores-y-back-i18n)
17. [API: rutas, cuerpos y respuestas](#17-api-rutas-cuerpos-y-respuestas)
18. [Pruebas y resultados obtenidos](#18-pruebas-y-resultados-obtenidos)
19. [Seguridad y límites actuales](#19-seguridad-y-límites-actuales)
20. [Integración con React](#20-integración-con-react)
21. [Pendientes y próximos módulos](#21-pendientes-y-próximos-módulos)
22. [Resolución de problemas habituales](#22-resolución-de-problemas-habituales)
23. [Cómo mantener esta documentación](#23-cómo-mantener-esta-documentación)

---

## 1. ¿Qué es Online School?

**Online School** es una plataforma de enseñanza en línea, orientada inicialmente a una escuela de Cábala. Está planificada para alojar cursos gratuitos, cursos pagos y planes por suscripción. El código desarrollado y probado en este repositorio se concentra en **registro, autenticación e identidad de usuarios**; todavía no representa un sistema completo de cursos o pagos.

La regla central es **una persona = un perfil `User`**, al que pueden asociarse distintos métodos de acceso (`AuthIdentity`): contraseña LOCAL y/o cuenta GOOGLE. No se duplica el perfil cuando una persona vincula otro proveedor.

## 2. Qué funciona actualmente

| Funcionalidad | Estado confirmado |
|---|---|
| Registro LOCAL con email y contraseña | ✅ HTTP 201 y persistencia verificados |
| Login LOCAL con bcrypt | ✅ HTTP 200 y JWT generado |
| Ruta privada `GET /api/auth/me` | ✅ HTTP 200 con JWT válido |
| Registro GOOGLE nuevo | ✅ HTTP 201, identidad y usuario persistidos |
| Login GOOGLE | ✅ HTTP 200, mismo identificador de usuario |
| Vinculación GOOGLE a cuenta LOCAL | ✅ Flujo probado anteriormente |
| Rechazo de usuarios / identidades duplicadas | ✅ HTTP 409 e índices únicos verificados |
| Contraseñas Unicode (8–64 puntos de código, máximo 72 bytes UTF-8) | ✅ Validadores y bcrypt probados |
| Países ISO Alpha-2 reconocidos | ✅ `i18n-iso-countries`, normalización y persistencia LOCAL/GOOGLE |
| Errores por campo `{code, message, params}` | ✅ LOCAL y GOOGLE, pruebas unitarias y HTTP |
| Pruebas automatizadas de las áreas anteriores | ✅ 106 comprobaciones funcionales reportadas; 42 entradas del diccionario verificadas |
| Preferencia de idioma `preferredLanguage` persistida | ⏳ No implementada ni verificada |
| CORS restringido por ambiente y conexión definitiva con React | ⏳ Próximo módulo |
| Swagger, recuperación de contraseña, cursos, pagos, suscripciones | ⏳ No implementados o no verificados |

**Nota:** una prueba satisfactoria demuestra el escenario probado, no la ausencia de vulnerabilidades ni preparación automática para producción.

## 3. Cómo funciona una aplicación web

```text
NAVEGADOR / REACT / POSTMAN
           │ HTTP + JSON
           ▼
        EXPRESS
           │
           ▼
ROUTER → CONTROLLER → SERVICE → REPOSITORY → MODELO MONGOOSE
                                             │
                                             ▼
                                         MONGODB ATLAS
           ▲
           └──────────── RESPUESTA HTTP / JSON
```

El **frontend** presenta formularios; el **backend** valida, toma decisiones y protege recursos; la **base de datos** guarda los documentos. Aunque React valide un campo, el servidor siempre debe validarlo de nuevo.

## 4. Tecnologías y librerías

| Tecnología / paquete | Función | Configuración o uso conocido |
|---|---|---|
| JavaScript (ES Modules) | Lenguaje de backend | `import`, `export`, módulos `.js` |
| Node.js | Entorno de ejecución | Servidor arrancado con Node y `nodemon` |
| Express | API HTTP REST | `express.json()`, middlewares, rutas y archivos estáticos |
| MongoDB Atlas | Persistencia documental | Colecciones `users` y `auth_identities` |
| Mongoose | Modelos, índices, transacciones, validaciones | Se observó `mongoose@9.13.4` después de la actualización de seguridad |
| MongoDB Node.js Driver | Conexión subyacente de Mongoose | Se observó `mongodb@7.9.1` después de `npm audit fix` |
| bcrypt | Hash y comparación de contraseñas | Costo 10; no exceder 72 bytes UTF-8 |
| jsonwebtoken | JWT propio de Online School | `sub` y algoritmo `HS256` |
| google-auth-library | Validación de Google ID Tokens | `OAuth2Client.verifyIdToken({ idToken, audience })` |
| Google Identity Services | Botón de Google en navegador de pruebas | Script `https://accounts.google.com/gsi/client` |
| i18n-iso-countries | Catálogo ISO de países y territorios | `isValidCountry()` valida códigos existentes |
| dotenv | Carga de variables del entorno | Archivo privado `.env` |
| cors | Control de orígenes del navegador | Configuración definitiva por ambiente pendiente |
| nodemon | Recarga de servidor en desarrollo | `npm run dev` |
| `node:assert/strict` | Pruebas unitarias | Módulo incorporado en Node.js; no requiere instalación |
| `Buffer` | Tamaño real de contraseña en UTF-8 | `Buffer.byteLength(password, 'utf8')` |

**Elección de seguridad:** se evaluó Argon2id, pero se mantuvo **bcrypt** por la decisión de recursos del proyecto. No debe describirse Argon2id como algoritmo activo.

Para conocer **todas las versiones exactas instaladas**, utiliza `npm ls --depth=0` y `npm list mongoose mongodb --depth=1`. La fuente de verdad es `package-lock.json`; los números citados arriba corresponden a las comprobaciones realizadas en el desarrollo.

## 5. Cómo instalar y ejecutar el backend

Requisitos: Node.js, npm, una conexión accesible a MongoDB Atlas y un cliente HTTP como Postman. Las transacciones de MongoDB requieren una implementación compatible con transacciones (por ejemplo, Atlas).

```bash
# Desde la carpeta online-school/
npm ci
# Crear .env a partir de .env.example y completar las variables
npm run dev
```

En el ambiente probado, Express atiende en `http://localhost:8080`. La página temporal de Google está disponible en `http://localhost:8080/google-test.html` cuando el servidor sirve `public/`.

**`src/app.js`** configura la aplicación Express y los middlewares; **`src/server.js`** ejecuta el arranque y la conexión de infraestructura. La configuración y el nombre exacto del script `dev` deben verificarse en `package.json`.

## 6. Variables de entorno y configuración

| Variable | Propósito | ¿Es secreta? |
|---|---|---|
| `MONGODB_URI` | Conexión a la base de datos | Sí |
| `JWT_SECRET` | Firma y verificación de JWT propios | Sí |
| `JWT_EXPIRES_IN` | Duración del token (`1h` como valor de ejemplo) | No |
| `GOOGLE_CLIENT_ID` | Identificador público de aplicación web Google | No |
| `PORT` | Puerto del servidor, si lo consume la configuración | No |
| `NODE_ENV` | Entorno de ejecución, si lo consume la configuración | No |
| `FRONTEND_ORIGIN` | Origen permitido de React | **Propuesto para BACK-CORS-ENV; no confirmado en el código actual** |

Ejemplo de valores ficticios para `.env.example`:

```dotenv
MONGODB_URI=mongodb+srv://USUARIO:CLAVE@cluster.example.mongodb.net/online_school
JWT_SECRET=REEMPLAZAR_POR_UN_SECRETO_LARGO_Y_ALEATORIO
JWT_EXPIRES_IN=1h
GOOGLE_CLIENT_ID=TU_CLIENT_ID.apps.googleusercontent.com
PORT=8080
NODE_ENV=development
# FRONTEND_ORIGIN=http://localhost:5173
```

Nunca publiques `.env`, hashes, ID Tokens de Google, JWT, claves o capturas que los contengan. El `GOOGLE_CLIENT_ID` debe coincidir con la audiencia que valida el backend y el cliente configurado en Google Cloud. En las pruebas se utilizó el origen autorizado `http://localhost:8080`.

## 7. Estructura de archivos

La estructura siguiente recoge los **archivos mostrados o utilizados durante este desarrollo**. Confirma mayúsculas y nombres contra tu explorador antes de cambiar imports, especialmente `registerGoogle.Service.js` y `passwordLength.constant.js`.

```text
online-school/
├── public/
│   └── google-test.html
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config/
│   │   └── ...                        # Configuración de entorno y conexión
│   ├── constants/
│   │   ├── authProviders.constants.js
│   │   ├── passwordLength.constant.js
│   │   ├── regex.constants.js
│   │   └── roles.constants.js
│   ├── controller/
│   │   └── auth.controller.js
│   ├── errors/
│   │   ├── createError.js
│   │   ├── createFieldError.js        # BACK-I18N
│   │   └── error.dictionary.js
│   ├── middleware/
│   │   ├── asyncHandler.js
│   │   ├── authenticateJWT.js
│   │   ├── errorHandler.middleware.js
│   │   └── notFoundHandler.middleware.js
│   ├── models/
│   │   ├── authIdentity.model.js
│   │   └── user.model.js
│   ├── repositories/
│   │   ├── authidentity.repository.js
│   │   └── user.repository.js
│   ├── routes/
│   │   └── auth.router.js
│   ├── services/
│   │   └── auth/
│   │       ├── auth.service.js
│   │       ├── linkGoogle.service.js
│   │       └── registerGoogle.Service.js
│   ├── utils/
│   │   ├── calculateAge.js
│   │   ├── generateToken.js
│   │   ├── isValidCountry.js          # BACK-COUNTRY
│   │   ├── passwordHash.js
│   │   └── verifyToken.js
│   ├── validators/
│   │   ├── validateBirthDate.js
│   │   ├── auth/
│   │   │   ├── validateGoogleRegistration.js
│   │   │   └── validateLogin.js
│   │   └── user/
│   │       ├── common/
│   │       │   ├── requiredFilds.js   # Confirmar grafía en el repositorio
│   │       │   └── validateCountry.js
│   │       ├── validateCreateUser.js
│   │       └── validatePassword.js
│   └── test/
│       ├── createFieldError.test.js
│       ├── errorDictionary.test.js
│       ├── isValidCountry.test.js
│       ├── passwordHash.test.js
│       ├── userCountryModel.test.js
│       ├── validateCreateUserCountry.test.js
│       ├── validateCreateUserI18n.test.js
│       ├── validateGoogleRegistrationCountry.test.js
│       ├── validateGoogleRegistrationI18n.test.js
│       └── validatePassword.test.js
├── .env.example
├── .gitignore
├── BACKEND_TASKS.md
├── package.json
├── package-lock.json
└── README.md
```

> **Observación de mantenimiento:** en las capturas recientes aparece `requiredFilds.js` (sin «e» en `Fields`). Usa el nombre real en los imports; renombrarlo es una tarea de limpieza independiente. Si existe también `READMEE.md`, revisa su contenido antes de eliminar el duplicado.

| Carpeta | ¿Qué hace? |
|---|---|
| `routes/` | Asocia una URL a un controlador |
| `controller/` | Recibe datos HTTP y devuelve respuestas |
| `services/` | Coordina reglas de negocio y transacciones |
| `repositories/` | Encapsula las consultas a MongoDB |
| `models/` | Describe documentos, índices y restricciones |
| `validators/` | Comprueba y normaliza entradas |
| `errors/` | Centraliza códigos y objetos de error |
| `middleware/` | JWT, propagación de errores, 404 |
| `utils/` | Funciones auxiliares reutilizables |
| `test/` | Pruebas automatizadas |

## 8. Arquitectura por capas

```text
POST /api/auth/register
        │
        ▼
   auth.router.js
        │
        ▼
 auth.controller.js
        │
        ▼
 registerLocalService()
        ├── validateCreateUser()
        │       ├── validatePassword()
        │       ├── validateCountry() → isValidCountry()
        │       └── validateBirthDate() → calculateAge()
        ├── passwordHash() → bcrypt
        └── transacción MongoDB
                ├── userRepository → User
                └── authIdentityRepository → AuthIdentity
                                       │
                                       ▼
                                  MongoDB Atlas
```

La regla práctica es **Controller → Service → Repository → Model → MongoDB**. El controlador no necesita consultar Mongoose. Los validadores y utilidades se usan desde la capa que corresponda. Los errores operacionales viajan al middleware `errorHandler` para obtener respuestas consistentes.

## 9. Modelos de MongoDB y relaciones

**`User`** representa a una persona: `_id`, `first_name`, `last_name`, `email`, `birthDate`, `emailVerified`, `phone`, `country`, `role`, `isActive` y marcas de tiempo. El campo `country`, cuando se proporciona, se almacena como código **ISO Alpha-2**, por ejemplo `VE`; no como «Venezuela». El modelo utiliza validación con `isValidCountry()` además del formato. `email` tiene índice único.

**`AuthIdentity`** representa **cómo** inicia sesión esa persona:

```js
{
  user: ObjectId,                       // Referencia a User
  provider: 'local' | 'google',
  passwordHash: String,                 // Solo LOCAL
  providerUserId: String,               // Solo GOOGLE (sub)
  createdAt: Date,
  updatedAt: Date
}
```

Las credenciales no se almacenan en `User`. `passwordHash` y `providerUserId` están excluidos de consultas ordinarias (`select: false`) y del JSON transformado por el modelo. No deben enviarse al frontend.

Índices únicos verificados en MongoDB Atlas:

```js
// users
{ email: 1 }                          // unique
// auth_identities
{ user: 1, provider: 1 }              // unique
{ provider: 1, providerUserId: 1 }    // unique con filtro parcial
// Filtro parcial: { providerUserId: { $type: 'string' } }
```

Una persona puede tener identidad LOCAL y GOOGLE, pero solamente una por proveedor. Una misma identidad externa Google no puede asignarse a dos usuarios. `User` y `AuthIdentity` se crean juntos mediante transacciones en los registros nuevos.

## 10. Registro con email y contraseña

**`POST /api/auth/register`**. El usuario envía nombre, apellido, email, fecha de nacimiento y contraseña. `phone` y `country` son opcionales.

```json
{
  "first_name": "Daniel",
  "last_name": "Rodríguez",
  "email": "daniel.ejemplo@example.com",
  "birthDate": "1995-08-20",
  "password": "Daniel123!",
  "country": " ve "
}
```

Flujo: `validateCreateUser()` normaliza y valida; `validatePassword()` verifica la política; bcrypt crea un hash; una transacción guarda `User` y `AuthIdentity` con `provider: 'local'`. El país del ejemplo se almacena como `VE`. El servidor devuelve **201 Created** sin contraseña ni hash. El registro local no implica que el email ya haya sido verificado: inicialmente `emailVerified` puede ser `false`.

Un email duplicado devuelve **409 `USER_ALREADY_EXISTS`**. Los campos inválidos producen **400 `INVALID_USER_DATA`** con `details` estructurado (sección 16).

## 11. Inicio de sesión tradicional

**`POST /api/auth/login`**:

```json
{ "email": "daniel.ejemplo@example.com", "password": "Daniel123!" }
```

El servicio busca el perfil, recupera exclusivamente la identidad LOCAL y compara la contraseña con bcrypt. Si coincide y la cuenta está activa, genera un JWT propio. Responde **200 OK** con `data.user`, `data.accessToken` y `data.tokenType: "Bearer"`. Una contraseña incorrecta responde **401 `INVALID_CREDENTIALS`**.

La política de creación de contraseñas no debe reutilizarse automáticamente en login: el inicio de sesión verifica credenciales existentes.

## 12. Autenticación con Google

**Google ID Token** y **JWT de Online School** son cosas distintas. Google emite el primero para identificar al usuario; el backend verifica su firma, audiencia y vigencia y genera el segundo para acceder a su propia API.

### Registro Google nuevo: `POST /api/auth/google/register`

```json
{
  "idToken": "TOKEN_REAL_DE_GOOGLE",
  "first_name": "Alejandro",
  "last_name": "Martínez",
  "birthDate": "1994-05-18",
  "country": " ve "
}
```

Flujo: verificar token → exigir email verificado → comprobar identidad/email existentes → validar nombre, apellido, edad y país → transacción `User + AuthIdentity GOOGLE` → **201 Created** y JWT propio. **No se requiere contraseña LOCAL.** El email para crear la cuenta proviene del **token verificado**, no de un campo de email enviado por el cliente.

La prueba real de registro Google confirmó que `country: " ve "` se guardó como `VE`, que `emailVerified` quedó en `true` y que existe una identidad `provider: 'google'` asociada al mismo `User._id`.

### Login Google: `POST /api/auth/google`

```json
{ "idToken": "TOKEN_REAL_DE_GOOGLE" }
```

Si la identidad ya existe, el servicio identifica al usuario y entrega un JWT de Online School. Se probó **200 OK** después de registrar una cuenta Google.

Para pruebas locales se utilizó `public/google-test.html`, que carga Google Identity Services y recibe `response.credential`. **Nunca publiques tokens reales** ni conserves el mecanismo de copiar tokens desde variables globales en producción.

## 13. Vinculación de Google con una cuenta existente

**`POST /api/auth/google/link`** requiere el JWT **propio** de Online School en `Authorization: Bearer ...`, la contraseña LOCAL actual y un ID Token Google real.

```json
{ "password": "ContraseñaLocalDeEjemplo!", "idToken": "TOKEN_REAL_DE_GOOGLE" }
```

El backend identifica al usuario por el JWT (`req.user.id`), confirma su contraseña actual, verifica el ID Token Google y comprueba que no pertenezca a otra cuenta. Si todo es correcto, añade una identidad GOOGLE **sin crear otro `User`**. Si esa identidad pertenece a otra persona devuelve **409 `GOOGLE_IDENTITY_CONFLICT`**. No se vinculan cuentas automáticamente por coincidencia de email.

## 14. JWT y rutas protegidas

`generateToken()` genera un token con `sub` igual al identificador del usuario. El middleware `authenticateJWT()` verifica firma, expiración, `sub` y que la cuenta se encuentre habilitada. La ruta **`GET /api/auth/me`** requiere el encabezado:

```http
Authorization: Bearer JWT_PROPIO_DE_ONLINE_SCHOOL
```

Respuesta de ejemplo (campos relevantes):

```json
{
  "status": "success",
  "data": { "user": { "id": "ID_USUARIO", "role": "user", "email": "daniel.ejemplo@example.com" } }
}
```

Un Google ID Token no sustituye al JWT propio para las rutas privadas. Nunca compartas JWT activos en capturas, incidencias ni repositorios.

## 15. Validadores y reglas de negocio

### 15.1 Contraseña

| Regla | Política actual |
|---|---|
| Longitud | De **8 a 64 puntos de código Unicode** |
| Letras | Al menos una letra de cualquier alfabeto (`/\p{L}/u`) |
| Números, mayúsculas, símbolos y espacios | Permitidos; no todos son obligatorios |
| Tamaño UTF-8 | Máximo **72 bytes** por la implementación bcrypt |
| Transformación | No aplicar `trim()`, cambio de mayúsculas ni modificación silenciosa |
| Almacenamiento | Solo hash bcrypt, nunca texto plano |

El validador usa `Array.from(password).length` para la longitud en puntos de código y `Buffer.byteLength(password, 'utf8')` para bytes. La comparación utiliza `bcrypt.compare()`. La prueba de contraseña aprobó **21/21** casos; bcrypt **6/6**.

### 15.2 Nombre, email, edad y teléfono

- Nombres y apellidos: entre **2 y 50 caracteres**, letras Unicode y separadores permitidos.
- Email: formato validado y normalización a minúsculas.
- `birthDate`: entrada `YYYY-MM-DD`, fecha real y edad entre **18 y 120** años.
- `phone`: opcional; cuando se indica, formato internacional tipo E.164.

### 15.3 BACK-COUNTRY — validación internacional de países

Se incorporaron tres niveles de comprobación:

```text
validateCreateUser() ─┐
                      ├── validateCountry() ── isValidCountry() ── i18n-iso-countries
validateGoogleRegistration() ┘                           │
                                                        ▼
                                                  Modelo User
                                                        │
                                                        ▼
                                                    MongoDB
```

El campo `country` es opcional. `undefined`, `""` o espacios en blanco se omiten durante el registro; `null`, números y códigos inexistentes son inválidos. Los códigos válidos se normalizan a mayúsculas: `" ve "` → `"VE"`. La expresión regular **por sí sola no basta**: `ZZ` tiene dos letras pero no es un país reconocido por el catálogo utilizado.

Validaciones comprobadas: **16/16** utilidad, **15/15** integración LOCAL, **14/14** integración GOOGLE y **13/13** modelo Mongoose. También se confirmó persistencia real en Atlas para ambos tipos de registro, y que un registro LOCAL con `ZZ` fue rechazado con HTTP 400 sin crear el usuario.

La validación Mongoose es una segunda barrera, pero **no reemplaza** las verificaciones de entrada ni constituye una restricción nativa de MongoDB para escrituras ajenas a Mongoose.

## 16. Gestión centralizada de errores y BACK-I18N

La API ya utiliza un **contrato estructurado de errores por campo**, preparado para que React muestre traducciones. **Esto no significa que `preferredLanguage` ya esté persistido ni que el servidor esté traduciendo mensajes.**

| Archivo | Responsabilidad |
|---|---|
| `errors/error.dictionary.js` | Define `code`, `statusCode` y mensaje base de cada tipo de error |
| `errors/createFieldError.js` | Construye `{ code, message, params }` para un campo |
| `errors/createError.js` | Construye un `AppError` operacional |
| `middleware/errorHandler.middleware.js` | Convierte el error en JSON HTTP consistente |
| `middleware/asyncHandler.js` | Propaga excepciones asíncronas al manejador |
| `validators/user/validateCreateUser.js` | Agrupa errores de registro LOCAL |
| `validators/auth/validateGoogleRegistration.js` | Agrupa errores de registro GOOGLE |

### 16.1 Ejemplo real de respuesta LOCAL: HTTP 400

```json
{
  "status": "error",
  "code": "INVALID_USER_DATA",
  "message": "Los datos proporcionados para registrar el usuario no son válidos.",
  "details": {
    "first_name": {
      "code": "INVALID_FIRST_NAME",
      "message": "El nombre debe contener entre 2 y 50 caracteres y solo puede incluir letras y separadores válidos.",
      "params": { "min": 2, "max": 50 }
    },
    "password": {
      "code": "PASSWORD_TOO_SHORT",
      "message": "La contraseña debe contener al menos 8 caracteres.",
      "params": { "min": 8 }
    },
    "country": {
      "code": "INVALID_COUNTRY",
      "message": "Selecciona un país válido de la lista de países y territorios disponibles.",
      "params": {}
    }
  }
}
```

### 16.2 Ejemplo GOOGLE: HTTP 400

```json
{
  "status": "error",
  "code": "INVALID_GOOGLE_REGISTRATION_DATA",
  "message": "Los datos proporcionados para el registro con Google no son válidos.",
  "details": {
    "first_name": { "code": "INVALID_FIRST_NAME", "message": "Nombre inválido.", "params": { "min": 2, "max": 50 } },
    "country": { "code": "INVALID_COUNTRY", "message": "Selecciona un país válido.", "params": {} }
  }
}
```

> El ejemplo GOOGLE es **ilustrativo**: el servidor devuelve los textos completos de `ERROR_DICTIONARY`; el código y la estructura son los aspectos que React debe consumir.

### 16.3 Significado del contrato

| Propiedad | Uso recomendado |
|---|---|
| `status` | Indica que la operación falló |
| `code` principal | Identifica el tipo general de error |
| `message` principal | Texto predeterminado para clientes, pruebas o diagnóstico |
| `details` | Objeto cuyas claves coinciden con los nombres de campos |
| `details[field].code` | **Clave estable de traducción** |
| `details[field].message` | Texto predeterminado del backend; no debe compararse para traducir |
| `details[field].params` | Variables como `min`, `max`, `maxBytes` |

Los errores generales, como `INVALID_CREDENTIALS`, `INVALID_GOOGLE_TOKEN` o `USER_ALREADY_EXISTS`, pueden devolver solamente `status`, `code` y `message`, sin `details`. React debe manejar ambos formatos.

### 16.4 Qué se implementó en BACK-I18N

- Se revisó `ERROR_DICTIONARY`, eliminando claves duplicadas y verificando **42 definiciones** existentes.
- `createFieldError()` pasó **4/4** pruebas.
- Registro LOCAL: **9/9** pruebas de errores traducibles.
- Registro GOOGLE: **7/7** pruebas, más una comprobación de acumulación de errores.
- Se confirmó mediante Postman que LOCAL y GOOGLE devuelven objetos `{ code, message, params }` y que una sola respuesta incluye varios errores por campo.
- Se repitieron las pruebas anteriores sin regresiones observadas y se comprobó registro, login y acceso a `/me` por HTTP.

### 16.5 Uso previsto en React

React debe traducir mediante `code` y sustituir `params`, por ejemplo:

```js
const fieldError = apiError.details?.password;
// fieldError.code === 'PASSWORD_TOO_SHORT'
// fieldError.params.min === 8
// Ejemplo conceptual: t(`apiErrors.${fieldError.code}`, fieldError.params)
```

El backend **no necesita recibir un idioma** para producir estos códigos. Persistir la preferencia de idioma del usuario es **una tarea separada y pendiente**.

## 17. API: rutas, cuerpos y respuestas

| Método | Endpoint | Autenticación | Función |
|---|---|---|---|
| POST | `/api/auth/register` | Pública | Registro LOCAL |
| POST | `/api/auth/login` | Pública | Login LOCAL |
| POST | `/api/auth/google/register` | Pública con Google ID Token válido | Registro GOOGLE |
| POST | `/api/auth/google` | Pública con Google ID Token válido | Login GOOGLE |
| POST | `/api/auth/google/link` | JWT propio + contraseña LOCAL + Google ID Token | Vincular proveedor |
| GET | `/api/auth/me` | JWT propio | Consultar la identidad autenticada |

### Respuestas y errores habituales

| HTTP | Código | Significado |
|---|---|---|
| 201 | — | Usuario registrado |
| 200 | — | Login o consulta correctos |
| 400 | `INVALID_USER_DATA` | Campos del registro LOCAL inválidos |
| 400 | `INVALID_GOOGLE_REGISTRATION_DATA` | Campos del registro GOOGLE inválidos |
| 401 | `INVALID_CREDENTIALS` | Email o contraseña incorrectos |
| 401 | `INVALID_AUTH_TOKEN` | JWT de Online School inválido o expirado |
| 401 | `INVALID_GOOGLE_TOKEN` | Google ID Token inválido o expirado |
| 403 | `ACCOUNT_DISABLED` | Cuenta deshabilitada |
| 409 | `USER_ALREADY_EXISTS` | Email ya registrado |
| 409 | `GOOGLE_ACCOUNT_ALREADY_EXISTS` | Cuenta Google ya registrada |
| 409 | `GOOGLE_IDENTITY_CONFLICT` | Identidad Google asociada a otra cuenta |
| 500 | `INTERNAL_SERVER_ERROR` | Error inesperado; no se exponen detalles internos |

**Las rutas aquí documentadas son las que se han trabajado y probado**. Si el router cambia, actualiza la tabla junto con sus pruebas.

## 18. Pruebas y resultados obtenidos

Comandos ejecutados satisfactoriamente en el desarrollo:

```bash
node src/test/errorDictionary.test.js
node src/test/createFieldError.test.js
node src/test/validatePassword.test.js
node src/test/passwordHash.test.js
node src/test/isValidCountry.test.js
node src/test/validateCreateUserCountry.test.js
node src/test/validateCreateUserI18n.test.js
node src/test/validateGoogleRegistrationCountry.test.js
node src/test/validateGoogleRegistrationI18n.test.js
node src/test/userCountryModel.test.js
```

| Prueba | Resultado reportado |
|---|---:|
| `errorDictionary.test.js` | 42 definiciones válidas |
| `createFieldError.test.js` | 4/4 |
| `validatePassword.test.js` | 21/21 |
| `passwordHash.test.js` | 6/6 |
| `isValidCountry.test.js` | 16/16 |
| `validateCreateUserCountry.test.js` | 15/15 |
| `validateCreateUserI18n.test.js` | 9/9 |
| `validateGoogleRegistrationCountry.test.js` | 14/14 |
| `validateGoogleRegistrationI18n.test.js` | 7/7 + acumulación de errores |
| `userCountryModel.test.js` | 13/13 |
| **Total funcional reportado** | **106** comprobaciones (incluida acumulación) |

Además se realizaron pruebas manuales en **Postman** y comprobaciones de documentos e índices en **MongoDB Atlas**: registro LOCAL/GOOGLE válido, rechazo de datos inválidos, transformación `" ve " → "VE"`, login, autenticación JWT y consulta `/api/auth/me`.

Las pruebas del modelo usan `await user.validate()` en lugar de `validateSync()`, método advertido como deprecado en Mongoose 9. Estas pruebas no sustituyen escenarios de concurrencia, pentesting o pruebas de carga.

## 19. Seguridad y límites actuales

**Controles implementados o verificados:** bcrypt en identidades LOCAL, comprobación de tamaño de contraseña, validación de ID Tokens Google, JWT propios, rutas protegidas, índices únicos de email/identidad, transacciones de registro, exclusión de hashes e identidades sensibles en serialización y respuestas de errores controladas.

**Pendiente antes de producción:** CORS limitado por ambiente, rate limiting para rutas sensibles, verificación del email LOCAL, recuperación y cambio de contraseña, controles anti-enumeración, pruebas de concurrencia, estrategia de expiración y revocación de sesiones, HTTPS, auditoría de consultas sensibles y logs, protecciones apropiadas del flujo Google y pruebas de seguridad.

El resultado `npm audit: found 0 vulnerabilities` se obtuvo después de actualizar a `mongoose@9.13.4` y `mongodb@7.9.1`; **no garantiza que dependencias posteriores o el código completo carezcan de vulnerabilidades**. Volver a ejecutar auditorías en cada ciclo de cambios.

## 20. Integración con React

El frontend React/Vite se construye en un repositorio o proyecto separado. En desarrollo, Vite puede utilizar `http://localhost:5173` y Express `http://localhost:8080`.

**Variable del frontend (propuesta):**

```dotenv
VITE_API_URL=http://localhost:8080/api
```

La configuración definitiva de CORS en Express está pendiente de BACK-CORS-ENV. No publicar `app.use(cors())` sin revisar su política de orígenes; configurar explícitamente desarrollo y producción.

### Contrato mínimo para el formulario

- `POST /api/auth/register`: datos personales + contraseña, sin `confirmPassword` salvo que el contrato lo requiera expresamente.
- `POST /api/auth/google/register`: Google `idToken` + datos complementarios; no pedir contraseña LOCAL.
- Si responde HTTP 400, recorrer `details` por nombre de campo y traducir cada `details[field].code` con sus `params`.
- Si responde un error general sin `details` (por ejemplo, email duplicado), traducir `code` principal.
- `accessToken` es el JWT de Online School, no el token de Google; definir estrategia segura de almacenamiento y sesión antes de producción.
- Usar controles accesibles y mostrar los errores asociados al input correspondiente.

El frontend puede usar el mensaje predeterminado como fallback, pero **no debe emplearlo como clave para traducir**.

## 21. Pendientes y próximos módulos

| Módulo / tarea | Estado |
|---|---|
| BACK-AUTH: registro, login, Google, vínculo y JWT | ✅ Probado dentro del alcance descrito |
| BACK-COUNTRY: catálogo ISO y registro LOCAL/GOOGLE | ✅ Implementado y probado |
| BACK-I18N: errores estructurados LOCAL/GOOGLE | ✅ Implementado y probado; documentado aquí |
| BACK-I18N: persistir `preferredLanguage` (`es` / `en`) | ⏳ Pendiente; tarea distinta al contrato de errores |
| BACK-CORS-ENV: orígenes y URL API por ambiente | ⏳ Siguiente etapa |
| Actualización de perfil, incluida edición/eliminación de país | ⏳ Pendiente |
| Autenticación: verificación email LOCAL, recuperación/cambio contraseña | ⏳ Pendiente |
| Endurecimiento: rate limiting, sesiones y seguridad producción | ⏳ Pendiente |
| OpenAPI/Swagger y documentación completa de API | ⏳ Pendiente |
| Integración React definitiva, cursos, progreso y pagos | ⏳ Pendiente |

## 22. Resolución de problemas habituales

**`README.md` no aparece en Git:** verificar la carpeta actual con `pwd` y `ls -la README*`. Para preparar el archivo, usar `git add README.md` solamente si existe. Revisar si hay un segundo archivo `READMEE.md`.

**Git apunta a `C:/Users/...` en lugar de este proyecto:** ejecutar `git rev-parse --show-toplevel` y comprobar que la raíz sea `online-school`; no agregar accidentalmente archivos del perfil de Windows.

**MongoDB no conecta:** comprobar `MONGODB_URI`, permisos y conectividad. No imprimir la URI completa en logs o tickets.

**Google responde `INVALID_GOOGLE_TOKEN`:** enviar `idToken` real obtenido por Google Identity Services; verificar vigencia y que `GOOGLE_CLIENT_ID` coincida con la audiencia.

**Google responde `GOOGLE_ACCOUNT_ALREADY_EXISTS`:** esa identidad ya se registró. Usar el endpoint de login, no intentar crearla de nuevo.

**`country: "ZZ"` devuelve 400:** es correcto; la política exige un código real del catálogo ISO. `" ve "` se normaliza como `VE`.

**`PASSWORD_TOO_MANY_BYTES`:** Unicode puede ocupar más de un byte por carácter. Reducir el tamaño UTF-8 de la contraseña, aunque contenga menos de 64 puntos de código.

**Mongoose avisa sobre `validateSync()`:** usar `await document.validate()` en pruebas del modelo.

**La respuesta de errores cambió:** desde BACK-I18N, el registro LOCAL/GOOGLE entrega `details[field]` como objeto `{ code, message, params }`, no como cadena. Actualizar el cliente React y las aserciones que comparaban textos directamente.

**Git muestra LF/CRLF:** son avisos de normalización de finales de línea. No significan necesariamente una falla de los archivos.

## 23. Cómo mantener esta documentación

Actualiza este README cuando cambien las rutas, librerías, política de contraseñas, reglas de país, estructuras JSON o decisiones de arquitectura. Registra las pruebas **realmente ejecutadas**; no marques como terminados endpoints o módulos que aún no existan. No copies ejemplos con tokens reales a GitHub.

### Flujo de publicación recomendado

```bash
# 1. Verificar cambios y pruebas
git status
git diff --stat
# 2. Agregar únicamente los archivos del módulo y el README
git add README.md src/
git diff --cached --stat
# 3. Confirmar y publicar
git commit -m "docs(auth): document structured errors and country validation"
git push origin main
```

Si existen cambios ajenos al módulo, no los incluyas accidentalmente. El mensaje del commit debe describir las modificaciones realmente preparadas.

---

**Online School · Backend de cuentas y autenticación.** Documentación centrada en código probado, contratos HTTP verificables y evolución incremental hacia la integración completa con React.
