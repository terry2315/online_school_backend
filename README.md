# Online School — Backend de autenticación y cuentas

> **Documentación técnica explicada en lenguaje sencillo.** Estado documentado: 12 de diciembre de 2026. Este README describe el backend que hemos desarrollado y probado hasta ahora; **no afirma que los módulos futuros ya estén implementados**.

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
16. [Gestión centralizada de errores](#16-gestión-centralizada-de-errores)
17. [API: rutas, cuerpos y respuestas](#17-api-rutas-cuerpos-y-respuestas)
18. [Pruebas y resultados obtenidos](#18-pruebas-y-resultados-obtenidos)
19. [Seguridad y límites actuales](#19-seguridad-y-límites-actuales)
20. [Integración con React](#20-integración-con-react)
21. [Pendientes y próximos módulos](#21-pendientes-y-próximos-módulos)
22. [Resolución de problemas habituales](#22-resolución-de-problemas-habituales)
23. [Cómo mantener esta documentación](#23-cómo-mantener-esta-documentación)

---

## 1. ¿Qué es Online School?

**Online School** es una plataforma de enseñanza en línea, orientada inicialmente a una escuela de Cábala. El proyecto pretende ofrecer cursos gratuitos, cursos de pago y acceso mediante suscripciones.

La parte que está desarrollada y probada de este backend se concentra en **identificar a las personas y administrar sus cuentas**. Antes de que un estudiante acceda a sus cursos, el sistema debe responder preguntas como: ¿quién es esta persona?, ¿ya tiene cuenta?, ¿ha iniciado sesión correctamente?, ¿puede entrar a una ruta privada?

### Objetivo principal de la autenticación

Una persona debe poder usar **una única cuenta de Online School** y autenticarse a través de distintos métodos:

- **LOCAL:** correo electrónico y contraseña.
- **GOOGLE:** iniciar sesión con una cuenta Google.

El perfil `User` no se duplica porque alguien use dos métodos de acceso. Los métodos de autenticación viven en documentos separados llamados `AuthIdentity`.

### Alcance actual

El backend de autenticación está probado mediante Postman y Google Identity Services. La interfaz definitiva de React y las funciones de cursos, lecciones, progreso, pagos y suscripciones forman parte del proyecto general, pero **no deben interpretarse como funcionalidades ya terminadas de este backend**.

---

## 2. Qué funciona actualmente

| Funcionalidad | Estado demostrado |
|---|---|
| Registro de usuario con email y contraseña | Probado: `201 Created` |
| Rechazo de registros locales repetidos | Probado: `409 USER_ALREADY_EXISTS` |
| Validación de contraseña | Probado: 21 casos unitarios |
| Hash y verificación con bcrypt | Probado: 6 comprobaciones |
| Inicio de sesión local | Probado: `200 OK` |
| Contraseña local incorrecta | Probado: `401 INVALID_CREDENTIALS` |
| Generación de JWT propio | Probado en las respuestas de login |
| Consulta de usuario autenticado | Probado: `GET /api/auth/me` |
| Verificación de Google ID Token | Probado mediante Google Identity Services |
| Vincular Google a una cuenta LOCAL | Probado anteriormente |
| Crear una cuenta nueva exclusivamente con Google | Probado: `201 Created` |
| Iniciar sesión después de registrarse con Google | Probado: `200 OK`, mismo `User._id` |
| Rechazar un segundo registro de la misma cuenta Google | Probado: `409 GOOGLE_ACCOUNT_ALREADY_EXISTS` |
| Rechazar la vinculación de Google a otra cuenta | Probado: `409 GOOGLE_IDENTITY_CONFLICT` |
| Índices únicos físicos en MongoDB Atlas | Verificados con `getIndexes()` |
| Catálogo internacional de países en backend | **Pendiente: BACK-COUNTRY** |
| `preferredLanguage` persistido en backend | **Pendiente: BACK-I18N** |
| Swagger/OpenAPI | **Pendiente de implementación/verificación** |
| Recuperación de contraseña y correos de verificación | **Pendiente** |
| Rate limiting y endurecimiento para producción | **Pendiente** |

> **Alcance de la palabra “probado”:** significa que se ejecutaron los casos indicados. No significa que exista todavía una suite completa de seguridad o de concurrencia para producción.

---

## 3. Cómo funciona una aplicación web

Imaginemos que un estudiante pulsa **Crear cuenta**:

```text
NAVEGADOR / POSTMAN
        │
        │ Envía una petición HTTP con JSON
        ▼
NODE.JS + EXPRESS
        │
        ▼
ROUTER  →  CONTROLLER  →  SERVICE  →  REPOSITORY  →  MONGOOSE
                                                        │
                                                        ▼
                                                   MONGODB ATLAS
                                                        │
                                                        ▼
                                               Respuesta HTTP / JSON
```

**En palabras simples:**

- **Frontend:** lo que el estudiante ve y utiliza.
- **Backend:** recibe peticiones, aplica reglas y toma decisiones.
- **Base de datos:** guarda la información de forma persistente.
- **API REST:** el conjunto de direcciones (`/api/auth/...`) por las que frontend y backend conversan.
- **JSON:** formato de datos utilizado para enviar solicitudes y respuestas.

La API **no debería confiar ciegamente en lo que recibe del navegador**: valida los datos nuevamente en el servidor.

---

## 4. Tecnologías y librerías

> **Importante sobre versiones:** en esta conversación no se ha adjuntado el `package.json` o `package-lock.json` definitivo. Por ello **no se inventan números de versión ni se afirma que toda dependencia opcional esté instalada**. La fuente de verdad para versiones y scripts es el código de tu repositorio. Ejecuta `npm ls --depth=0` y revisa `package.json` para completar el inventario exacto.

### 4.1 Tecnologías y dependencias empleadas en el backend

| Tecnología / paquete | Función | Uso o configuración conocida |
|---|---|---|
| **JavaScript (ES Modules)** | Lenguaje del servidor | Archivos `.js` con `import` y `export`; revisar `"type": "module"` en `package.json`. |
| **Node.js** | Ejecuta JavaScript fuera del navegador | Entrada observada con `node src/server.js`; se probó en Node.js 24.x. |
| **npm** | Instala y administra paquetes | `npm install`, `npm run dev`. |
| **Express (`express`)** | Servidor HTTP y rutas de la API | `express.json()`, archivos estáticos y rutas `/api/auth`. |
| **MongoDB Atlas** | Base de datos documental alojada | Colecciones `users` y `auth_identities`. |
| **Mongoose (`mongoose`)** | Esquemas y consultas MongoDB | Modelos, índices, validaciones y transacciones. |
| **bcrypt (`bcrypt`)** | Almacena contraseñas como hashes y las verifica | Factor de costo 10 en las pruebas; límite de 72 bytes UTF-8. |
| **jsonwebtoken (`jsonwebtoken`)** | Crea y valida JWT de Online School | Firma con secreto del backend; payload con `sub`. |
| **google-auth-library** | Comprueba Google ID Tokens | `OAuth2Client.verifyIdToken()` y audiencia `GOOGLE_CLIENT_ID`. |
| **Google Identity Services** | Biblioteca que abre el inicio de sesión Google en el navegador | Script `https://accounts.google.com/gsi/client`; entrega `response.credential`. |
| **dotenv (`dotenv`)** | Carga variables del archivo `.env` | Configuración del entorno; comprobar implementación exacta en `env.config.js`. |
| **cors (`cors`)** | Autoriza peticiones entre orígenes web distintos | Revisar orígenes permitidos antes de conectar React o publicar. |
| **nodemon (`nodemon`)** | Reinicia servidor al editar archivos en desarrollo | Se observó durante `npm run dev`; comprobar script exacto en `package.json`. |
| **node:assert/strict** | Aserciones de las pruebas unitarias | Módulo nativo de Node.js: no se instala por separado. |
| **node:buffer / `Buffer`** | Calcula bytes UTF-8 de contraseñas | API nativa de Node.js: `Buffer.byteLength(password, 'utf8')`. |

### 4.2 Qué NO es parte de la versión confirmada

- **Argon2id (`argon2`):** se evaluó, pero **se descartó** por decisión del proyecto; el algoritmo seleccionado es bcrypt.
- **`i18n-iso-countries`:** dependencia **planificada** para BACK-COUNTRY, todavía no verificada en el backend.
- **Winston:** logging estructurado **planificado**, no confirmado como instalado.
- **Swagger UI / OpenAPI:** documentación de API **planificada**, no confirmada como instalada.
- **`react`, `vite`, `sass`, `react-router-dom`, React Hook Form y Zod:** corresponden al **frontend** y no deben instalarse automáticamente en el backend.
- **`passport` o `passport-google-oauth20`:** no forman parte del flujo Google que hemos implementado; verificamos el ID Token con `google-auth-library`.

### 4.3 Inventario exacto de dependencias

Desde la raíz del backend:

```bash
npm ls --depth=0
npm ls express mongoose bcrypt jsonwebtoken google-auth-library dotenv cors nodemon --depth=0
```

Para instalar todas las dependencias declaradas por el proyecto:

```bash
npm ci
```

`npm ci` requiere un `package-lock.json` sincronizado con `package.json`, y es preferible para reproducir instalaciones existentes. Si el proyecto no tiene lockfile, utiliza `npm install` y registra el archivo generado.

---

## 5. Cómo instalar y ejecutar el backend

### Requisitos

- Node.js y npm instalados.
- Acceso a una instancia MongoDB Atlas; para transacciones se necesita una configuración compatible (Atlas es compatible).
- Un editor como VS Code.
- Postman o un cliente HTTP equivalente.
- Un **Google OAuth Client ID de tipo Web** para probar Google Identity Services.

### Pasos

1. Abre una terminal en la carpeta donde están `package.json` y `src/`.
2. Instala dependencias:

   ```bash
   npm ci
   ```

3. Crea `.env` a partir de `.env.example` y completa **tus propios valores**.
4. Comprueba que Atlas permita la conexión desde tu entorno y que el usuario de MongoDB tenga los permisos necesarios.
5. Ejecuta:

   ```bash
   npm run dev
   ```

6. En las pruebas del proyecto, el servidor quedó disponible en:

   ```text
   http://localhost:8080
   ```

7. Usa Postman para llamar a los endpoints o abre el archivo temporal:

   ```text
   http://localhost:8080/google-test.html
   ```

> **Nota:** estos son los pasos reproducibles esperados. La configuración exacta del comando `dev` se debe verificar en los scripts del `package.json` real.

### ¿Para qué existe `src/server.js` y `src/app.js`?

- `src/app.js`: configura Express, middlewares, archivos públicos, rutas y manejo de errores.
- `src/server.js`: inicia el servidor y participa en el arranque de infraestructura, como la conexión MongoDB.

Esta separación ayuda a mantener la aplicación organizada y facilita futuras pruebas automatizadas.

---

## 6. Variables de entorno y configuración

Un archivo `.env` guarda valores que dependen del entorno o son secretos. **Nunca se sube a GitHub.** El archivo `.env.example` muestra los nombres de las variables sin incluir credenciales reales.

### Variables relacionadas con esta implementación

| Variable | Para qué sirve | ¿Secreta? |
|---|---|---|
| `MONGODB_URI` | Dirección de conexión a MongoDB Atlas | **Sí** |
| `JWT_SECRET` | Clave con la que Online School firma y verifica sus JWT | **Sí** |
| `JWT_EXPIRES_IN` | Duración de los JWT de Online School | No, pero es configuración sensible al diseño de sesión |
| `GOOGLE_CLIENT_ID` | Identifica el cliente web autorizado ante Google | No es un secreto |
| `PORT` | Puerto donde escucha Express, si está implementado como configurable | No |
| `NODE_ENV` | Distingue desarrollo y producción, si se utiliza | No |
| `FRONTEND_ORIGIN` | Origen permitido para React en una futura configuración de CORS | No; **propuesta**, confirmar si existe |

### Ejemplo de `.env.example`

```dotenv
# Sustituye los valores de ejemplo en tu archivo .env privado.
MONGODB_URI=mongodb+srv://USUARIO:CONTRASENA@CLUSTER.example.mongodb.net/online_school
JWT_SECRET=REEMPLAZAR_CON_SECRETO_ALEATORIO_LARGO
JWT_EXPIRES_IN=1h
GOOGLE_CLIENT_ID=TU_CLIENT_ID.apps.googleusercontent.com
PORT=8080
NODE_ENV=development
# FRONTEND_ORIGIN=http://localhost:5173  # Configuración futura de CORS
```

No copies estas credenciales ficticias como credenciales reales. Si tu `env.config.js` define otros nombres, **prevalece el archivo real**.

### Configuración conocida de JWT

El proyecto genera un JWT cuyo identificador principal es el `User._id`:

```js
jwt.sign(
  { sub: userId.toString() },
  env.JWT_SECRET,
  { expiresIn: env.JWT_EXPIRES_IN || '1h', algorithm: 'HS256' }
);
```

- `sub` significa *subject*: la persona o cuenta identificada.
- `expiresIn` establece cuándo expira el token.
- `HS256` es el algoritmo de firma utilizado por la configuración que hemos trabajado.
- `JWT_SECRET` solamente debe conocerlo el backend.

### Configuración de Google

1. En Google Cloud, crea o selecciona un proyecto.
2. Configura la pantalla de consentimiento de la aplicación si corresponde.
3. Crea un **OAuth Client ID para aplicación web**.
4. Agrega el origen autorizado de pruebas: `http://localhost:8080`.
5. Configura el mismo Client ID público en `google-test.html` y como `GOOGLE_CLIENT_ID` en el backend.
6. En el backend, la librería verifica el ID Token indicando `audience: env.GOOGLE_CLIENT_ID`.
7. No uses el correo enviado por el navegador como prueba de identidad: recupera el email del **token validado**.

**Ojo:** el archivo temporal `public/google-test.html` y la variable global usada para copiar tokens son herramientas de desarrollo, no un sistema de sesiones apto para producción.

---

## 7. Estructura de archivos

Estructura construida a partir de los archivos observados y compartidos durante el desarrollo. **Los nombres y mayúsculas deben compararse con el árbol del repositorio antes de copiar rutas en imports.**

```text
online-school/
├── public/
│   └── google-test.html            # Prueba local de Google Identity Services
├── src/
│   ├── app.js                      # Configura Express
│   ├── server.js                   # Inicia el servidor
│   ├── config/
│   │   ├── env.config.js           # Variables de entorno (nombre observado previamente)
│   │   └── ...                     # Conexión a MongoDB (comprobar nombre exacto)
│   ├── constants/
│   │   ├── authProviders.constants.js
│   │   ├── passwordLength.constant.js
│   │   ├── regex.constants.js
│   │   └── roles.constants.js
│   ├── controller/
│   │   └── auth.controller.js
│   ├── routes/
│   │   └── auth.router.js
│   ├── services/
│   │   └── auth/
│   │       ├── auth.service.js
│   │       ├── linkGoogle.service.js
│   │       └── registerGoogle.Service.js  # Verificar capitalización exacta
│   ├── repositories/
│   │   ├── user.repository.js
│   │   └── authidentity.repository.js     # Verificar capitalización exacta
│   ├── models/
│   │   ├── user.model.js
│   │   └── authIdentity.model.js
│   ├── validators/
│   │   ├── auth/
│   │   │   ├── validateLogin.js
│   │   │   └── validateGoogleRegistration.js
│   │   └── user/
│   │       ├── common/
│   │       │   └── requiredFields.js
│   │       ├── validateBirthDate.js
│   │       ├── validateCreateUser.js
│   │       └── validatePassword.js
│   ├── utils/
│   │   ├── calculateAge.js
│   │   ├── generateToken.js
│   │   ├── passwordHash.js
│   │   └── verifyToken.js
│   ├── errors/
│   │   ├── createError.js
│   │   └── error.dictionary.js
│   ├── middleware/                # JWT, asyncHandler, errores y 404
│   └── test/
│       ├── validatePassword.test.js
│       └── passwordHash.test.js
├── .env                             # Privado: nunca incluir en git
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── BACKEND_TASKS.md                # Seguimiento de trabajo pendiente
└── README.md
```

### ¿Qué hace cada carpeta?

| Carpeta | Explicación humana |
|---|---|
| `config/` | Recuerda *cómo se conecta* el proyecto a los servicios externos y qué valores usa. |
| `constants/` | Guarda reglas y palabras que no queremos repetir por todo el código. |
| `routes/` | Decide a qué controlador llega cada URL. |
| `controller/` | Recibe la solicitud y construye la respuesta HTTP. |
| `services/` | Ejecuta la lógica de negocio y coordina el flujo. |
| `repositories/` | Hace consultas y operaciones sobre la base de datos. |
| `models/` | Define qué campos tiene cada documento y sus restricciones. |
| `validators/` | Comprueba la validez de lo que el usuario envió. |
| `utils/` | Funciones reutilizables como hash, JWT y cálculo de edad. |
| `errors/` | Define y construye errores consistentes. |
| `middleware/` | Ejecuta comprobaciones transversales: autenticación, manejo de errores, etc. |
| `test/` | Contiene las verificaciones automatizadas de funciones individuales. |
| `public/` | Recursos estáticos que Express sirve al navegador. |

---

## 8. Arquitectura por capas

El proyecto sigue la idea de **separación de responsabilidades**: cada capa realiza un trabajo concreto.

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
registerLocalService()               ← Regla de negocio
        │
        ├── validateCreateUser()      ← Validaciones de entrada
        │       └── validatePassword()
        │
        ├── passwordHash()            ← bcrypt
        │
        ▼
userRepository + authIdentityRepository
        │
        ▼
User + AuthIdentity (Mongoose)
        │
        ▼
MongoDB Atlas
        │
        ▼
HTTP 201 / 400 / 409 / 500
```

### Router

Declara una ruta, por ejemplo `POST /api/auth/login`. No necesita conocer cómo funciona bcrypt o MongoDB.

### Controller

Recibe `req.body`, llama al servicio y responde con `res.status(...).json(...)`. La lógica de negocio permanece fuera del controlador.

### Service

Decide el orden de las operaciones. Por ejemplo: validar, comprobar duplicados, crear hash, iniciar transacción, guardar documentos y devolver un objeto seguro.

### Repository

Concentra las operaciones de lectura/escritura, como `findByEmail()`, `findByProviderUserId()` y `create()`.

### Model

Define las propiedades de `User` y `AuthIdentity`, su tipo, obligatoriedad, validaciones e índices.

### Middleware

Se ejecuta entre la petición y el controlador o durante el manejo de una respuesta: `authenticateJWT()`, `asyncHandler()`, manejador de errores y 404.

---

## 9. Modelos de MongoDB y relaciones

### ¿Por qué hay dos colecciones?

Porque **la información de la persona es diferente de la manera en que demuestra su identidad**.

```text
                    USERS
               ┌──────────────┐
               │ _id          │
               │ first_name   │
               │ last_name    │
               │ email        │
               │ birthDate    │
               │ role         │
               │ ...          │
               └──────┬───────┘
                      │ 1
                      │
                      │ N
               ┌──────▼──────────┐
               │ AUTH_IDENTITIES │
               │ user (ref User) │
               │ provider        │
               │ passwordHash    │ ← SOLO LOCAL
               │ providerUserId  │ ← SOLO GOOGLE
               └─────────────────┘
```

### 9.1 `User` — perfil de una persona

Campos observados en el desarrollo:

| Campo | Significado |
|---|---|
| `_id` | Identificador interno de MongoDB |
| `first_name` | Nombre |
| `last_name` | Apellido |
| `email` | Correo normalizado; índice único |
| `birthDate` | Fecha de nacimiento |
| `emailVerified` | Indica si el correo está verificado |
| `phone` | Teléfono opcional |
| `country` | Código de país opcional; validación internacional completa pendiente |
| `role` | Rol (`user` por defecto; roles centralizados) |
| `isActive` | Control de cuenta activa |
| `createdAt`, `updatedAt` | Fechas de creación y actualización |

**Importante:** el modelo `User` **no almacena la contraseña**.

### 9.2 `AuthIdentity` — cómo se autentica la persona

El modelo compartido contiene:

```js
{
  user: ObjectId,              // Referencia a User
  provider: 'local' | 'google',
  providerUserId: String,       // Para Google
  passwordHash: String,        // Para LOCAL
  createdAt: Date,
  updatedAt: Date
}
```

Reglas fundamentales:

- `provider` es obligatorio y está marcado como `immutable`.
- `providerUserId` es obligatorio para GOOGLE y no corresponde a LOCAL.
- `passwordHash` es obligatorio para LOCAL y no corresponde a GOOGLE.
- `passwordHash` y `providerUserId` usan `select: false`.
- `toJSON` elimina `passwordHash` y `providerUserId` de documentos serializados mediante esa transformación.
- `User` y `AuthIdentity` son documentos distintos, relacionados por `AuthIdentity.user`.

### 9.3 Índices únicos — verificados en MongoDB Atlas

Colección `users`:

```js
{ email: 1 } // unique: true
```

Colección `auth_identities`:

```js
{ user: 1, provider: 1 }          // unique: true
{ provider: 1, providerUserId: 1 } // unique: true, filtro parcial
```

Para el último índice, el filtro es:

```js
{ providerUserId: { $type: 'string' } }
```

Estos índices impiden duplicaciones incluso si dos solicitudes llegan casi al mismo tiempo. En el código de servicio también comprobamos previamente la existencia de usuarios e identidades para devolver errores comprensibles.

**Cómo verificar los índices:**

```js
db.users.getIndexes()
db.auth_identities.getIndexes()
```

**Cómo comprobar un email sin mostrar credenciales:**

```js
db.users.countDocuments({ email: 'alejandro.martinez@example.com' })
```

En las pruebas se confirmó un conteo de `1` para ese correo.

---

## 10. Registro con email y contraseña

**Ruta:** `POST /api/auth/register`

### Qué ocurre paso a paso

1. El navegador envía nombre, apellido, correo, fecha de nacimiento y contraseña.
2. `validateCreateUser()` comprueba los datos y delega la contraseña en `validatePassword()`.
3. El servicio normaliza los datos que corresponda normalizar, **pero no modifica la contraseña**.
4. `userRepository.findByEmail()` verifica si el correo ya está registrado.
5. `passwordHash()` genera un hash bcrypt.
6. El servicio inicia una transacción MongoDB.
7. Se crea `User`.
8. Se crea `AuthIdentity` con `provider: 'local'` y el hash.
9. La transacción se confirma.
10. El servidor devuelve el perfil, **sin contraseña ni hash**.

```text
FORMULARIO
    │
    ▼
VALIDACIÓN
    │
    ▼
¿EMAIL EXISTE? ── SÍ ──► 409 USER_ALREADY_EXISTS
    │ NO
    ▼
HASH BCRYPT
    │
    ▼
TRANSACCIÓN
    ├─► CREATE USER
    └─► CREATE AUTHIDENTITY (LOCAL)
    │
    ▼
201 CREATED
```

### Ejemplo de solicitud

```http
POST http://localhost:8080/api/auth/register
Content-Type: application/json
```

```json
{
  "first_name": "Lucía",
  "last_name": "Martínez",
  "email": "lucia.martinez@example.com",
  "birthDate": "1997-03-21",
  "password": "Ejemplo123!",
  "phone": "",
  "country": ""
}
```

Los valores son ficticios. Para pruebas repetidas, usa otro correo de ejemplo o espera un error de duplicado.

---

## 11. Inicio de sesión tradicional

**Ruta:** `POST /api/auth/login`

Se envían `email` y `password`. El servidor:

1. Valida la estructura de entrada.
2. Busca el `User` por correo.
3. Busca su `AuthIdentity` LOCAL incluyendo expresamente `passwordHash`.
4. Compara la contraseña introducida con el hash mediante `bcrypt.compare()`.
5. Comprueba que la cuenta esté activa.
6. Genera un JWT propio.
7. Devuelve el usuario y el JWT.

```text
EMAIL + CONTRASEÑA
        │
        ▼
BUSCAR USER
        │
        ▼
BUSCAR AUTHIDENTITY LOCAL
        │
        ▼
bcrypt.compare()
        │
        ├── NO COINCIDE ──► 401 INVALID_CREDENTIALS
        │
        ▼
GENERAR JWT
        │
        ▼
200 OK
```

**Regla importante:** el login no vuelve a exigir toda la política de creación de contraseñas sobre credenciales históricas; se limita a validar la solicitud y verificar la credencial existente.

Ejemplo:

```json
{
  "email": "lucia.martinez@example.com",
  "password": "Ejemplo123!"
}
```

---

## 12. Autenticación con Google

Google Identity Services identifica al usuario ante Google; **Online School mantiene su propia cuenta y su propio JWT**.

### Dos tokens que NO debemos confundir

| Valor | Quién lo emite | Uso |
|---|---|---|
| **Google ID Token** (`idToken`) | Google | Demostrar la identidad ante el backend. |
| **JWT de Online School** (`accessToken` en la respuesta) | Nuestro backend | Acceder a rutas privadas de Online School. |

`response.credential`, recibido por el botón GIS, contiene el Google ID Token. El script `https://accounts.google.com/gsi/client` es **el programa de Google**, no el token.

### 12.1 Registro nuevo con Google

**Ruta:** `POST /api/auth/google/register`

1. El cliente obtiene un ID Token real desde Google.
2. Envía el token y los datos que Google no proporciona en este flujo, como `birthDate`.
3. El servidor verifica el ID Token y exige que el correo esté verificado.
4. Busca si el `sub` de Google ya tiene una identidad.
5. Busca si el correo ya pertenece a un `User`.
6. Si la cuenta es nueva, valida el perfil y crea en una transacción `User` + `AuthIdentity` GOOGLE.
7. Devuelve el nuevo perfil y un JWT de Online School.

```text
ID TOKEN GOOGLE
       │
       ▼
verifyGoogleToken()
       │
       ▼
¿GOOGLE YA EXISTE? ── SÍ ──► 409 GOOGLE_ACCOUNT_ALREADY_EXISTS
       │ NO
       ▼
¿EMAIL YA EXISTE? ───── SÍ ──► 409 USER_ALREADY_EXISTS
       │ NO
       ▼
VALIDAR NOMBRE + APELLIDO + FECHA
       │
       ▼
TRANSACCIÓN USER + AUTHIDENTITY GOOGLE
       │
       ▼
201 CREATED + JWT
```

**NUNCA** se registra o vincula una identidad Google confiando solo en un campo `email` enviado en JSON. La fuente de identidad es el token de Google **verificado por el backend**.

Ejemplo de solicitud:

```json
{
  "idToken": "ID_TOKEN_REAL_OBTENIDO_DE_GOOGLE",
  "first_name": "Lucía",
  "last_name": "Martínez",
  "birthDate": "1997-03-21"
}
```

**No hay contraseña LOCAL** en este registro.

### 12.2 Login con Google

**Ruta:** `POST /api/auth/google`

```json
{
  "idToken": "ID_TOKEN_REAL_OBTENIDO_DE_GOOGLE"
}
```

Se verifica el ID Token, se busca `AuthIdentity` por `provider='google'` y `providerUserId` (`sub` de Google), se obtiene `User`, se comprueba que esté activo y se crea un JWT de Online School.

**Prueba realizada:** después del registro con Google, el login devolvió `200 OK` y el mismo `User._id` que el registro.

### Cómo se consiguió un ID Token en desarrollo

1. Arrancar el backend.
2. Visitar `http://localhost:8080/google-test.html`.
3. Pulsar **Continuar con Google**.
4. El callback `handleCredentialResponse(response)` recibe `response.credential`.
5. En pruebas locales, el archivo guardaba temporalmente ese valor en `window.googleTestToken` para copiarlo con Chrome DevTools mediante `copy(window.googleTestToken)`.
6. Pegar el valor **sin publicarlo** en Postman.

**Retirar la variable global y el flujo de copia manual antes de producción.** No registrar ID Tokens en consola, logs ni repositorio.

---

## 13. Vinculación de Google con una cuenta existente

**Ruta:** `POST /api/auth/google/link` (**protegida**).

Caso: alguien ya se registró con email/contraseña y desea agregar Google sin perder su progreso ni crear otro perfil.

```text
LOGIN LOCAL
   │
   ▼
JWT DE ONLINE SCHOOL
   │
   ▼
POST /api/auth/google/link
   │
   ▼
authenticateJWT()
   │
   ▼
IDENTIFICAR req.user.id
   │
   ▼
COMPROBAR CONTRASEÑA LOCAL
   │
   ▼
VERIFICAR ID TOKEN GOOGLE
   │
   ▼
¿GOOGLE ESTÁ EN OTRA CUENTA?
   ├── SÍ ──► 409 GOOGLE_IDENTITY_CONFLICT
   └── NO ──► CREAR AUTHIDENTITY GOOGLE
                    │
                    ▼
               MISMO USER._id
```

Ejemplo:

```http
POST http://localhost:8080/api/auth/google/link
Authorization: Bearer <JWT_DE_ONLINE_SCHOOL>
Content-Type: application/json
```

```json
{
  "password": "CONTRASENA_LOCAL_ACTUAL",
  "idToken": "ID_TOKEN_REAL_DE_GOOGLE"
}
```

**Por seguridad:** el `userId` procede del JWT autenticado, no de un valor arbitrario del body. La vinculación **no** debe realizarse simplemente porque dos correos coincidan.

Un usuario que se registró primero mediante Google y desea añadir contraseña local necesitará un **flujo distinto de establecimiento seguro de credenciales**; está pendiente.

---

## 14. JWT y rutas protegidas

Un JWT funciona como una credencial temporal que el backend firma. El navegador la presenta al llamar a rutas privadas.

### GET `/api/auth/me`

```http
GET http://localhost:8080/api/auth/me
Authorization: Bearer <JWT_DE_ONLINE_SCHOOL>
```

**No requiere body**, email ni contraseña.

El middleware `authenticateJWT()`:

1. Lee el encabezado `Authorization`.
2. Comprueba el formato `Bearer <token>`.
3. Verifica firma y expiración del JWT.
4. Lee `sub` y valida el identificador.
5. Busca el usuario y comprueba que siga activo.
6. Coloca datos mínimos en `req.user`.
7. Permite continuar hacia el controlador.

Respuesta ilustrativa basada en las pruebas:

```json
{
  "status": "success",
  "message": "Usuario autenticado correctamente.",
  "data": {
    "user": {
      "id": "USER_ID",
      "role": "user",
      "email": "lucia.martinez@example.com"
    }
  }
}
```

En Postman selecciona **Authorization → Bearer Token** y pega el JWT de Online School, no el Google ID Token.

---

## 15. Validadores y reglas de negocio

### 15.1 Contraseñas: política seleccionada

La decisión vigente del proyecto es **bcrypt** (no Argon2id).

| Requisito | Regla |
|---|---|
| Mínimo | 8 puntos de código Unicode |
| Máximo | 64 puntos de código Unicode |
| Letras | Al menos una letra Unicode `/\p{L}/u` |
| Mayúsculas y minúsculas | No se exige una combinación específica |
| Dígitos y símbolos | Permitidos, no obligatorios |
| Espacios | Permitidos y conservados |
| Límite adicional | **72 bytes UTF-8 como máximo**, por bcrypt |
| Transformaciones | No hacer `trim`, `toLowerCase` o `toUpperCase` |
| Almacenamiento | Solo hash bcrypt, nunca contraseña legible |

```js
const passwordLength = Array.from(password).length;
const passwordBytes = Buffer.byteLength(password, 'utf8');
const containsLetter = /\p{L}/u.test(password);
```

**¿Por qué dos tamaños?** Un carácter Unicode puede ocupar varios bytes. Por ejemplo, `'ñ'.repeat(36)` representa 36 puntos de código, pero 72 bytes UTF-8. `'ñ'.repeat(37)` supera los 72 bytes y se rechaza.

**Validaciones probadas:** 21/21 casos de `validatePassword.test.js` y 6/6 verificaciones de `passwordHash.test.js`.

**Advertencia para React:** el validador del formulario debe adoptar la limitación adicional de 72 bytes. De lo contrario, aceptará contraseñas que el backend rechaza.

### 15.2 bcrypt: configuración y uso

Utilidades de `src/utils/passwordHash.js`:

```js
import bcrypt from 'bcrypt';

// Ejemplo equivalente a la implementación probada:
const hash = await bcrypt.hash(password, 10);
const isCorrect = await bcrypt.compare(password, hash);
```

- `10` es el **factor de costo** utilizado en las pruebas (no el número de caracteres del hash).
- Bcrypt incorpora sal en el hash generado; no se almacena una contraseña en texto plano.
- El hash suele empezar por `$2b$10$...`.
- `select: false` impide incluir el campo sensible en consultas Mongoose normales.
- El límite de 72 bytes debe estar controlado **antes de llamar a bcrypt** para evitar truncamiento silencioso.
- El coste debe evaluarse frente a la capacidad del servidor y combinarse con límites de intentos de login.

### 15.3 Otros validadores

| Dato | Regla observada / objetivo |
|---|---|
| Nombre y apellido | Caracteres de nombre Unicode, longitud de 2–50 en el esquema trabajado. |
| Email | Formato válido y normalización a minúsculas para el registro. |
| Fecha de nacimiento | Entrada `YYYY-MM-DD`; fecha real; rango de edad de 18 a 120 años. |
| Teléfono | Opcional; formato internacional E.164 en la validación diseñada. |
| País | Opcional; actualmente existe comprobación de formato Alpha-2; **catálogo ISO completo pendiente**. |
| Google ID Token | Debe ser válido, corresponder al Client ID y, para registro nuevo, tener email verificado. |

Los nombres concretos de los archivos incluyen `validateCreateUser.js`, `validateBirthDate.js`, `calculateAge.js`, `validateLogin.js` y `validateGoogleRegistration.js`.

---

## 16. Gestión centralizada de errores

En vez de responder errores diferentes desde cada archivo, el proyecto usa una convención común:

- `error.dictionary.js`: códigos, mensajes y estado HTTP.
- `createError.js`: construye un error operativo con `code`, `message`, `statusCode` y, si procede, `details`.
- `asyncHandler`: permite propagar errores de funciones async.
- `errorHandler`: convierte errores en respuestas JSON uniformes.
- Middleware 404: responde a rutas no existentes.

### Ejemplo real: contraseña sin letras

```json
{
  "status": "error",
  "code": "INVALID_USER_DATA",
  "message": "Los datos proporcionados para registrar el usuario no son válidos.",
  "details": {
    "password": "La contraseña debe contener al menos una letra."
  }
}
```

¿Por qué el código principal es `INVALID_USER_DATA`? Porque el formulario puede tener varios campos inválidos y el validador de registro agrupa errores en `details`.

### Códigos comprobados en pruebas

| HTTP | Código | Situación |
|---|---|---|
| 400 | `INVALID_USER_DATA` | Campos de registro inválidos, incluida contraseña |
| 401 | `INVALID_CREDENTIALS` | Login local incorrecto |
| 401 | `INVALID_GOOGLE_TOKEN` | Falta o falla verificación de Google ID Token |
| 409 | `USER_ALREADY_EXISTS` | Email existente al registrar |
| 409 | `GOOGLE_ACCOUNT_ALREADY_EXISTS` | Google ya registrado |
| 409 | `GOOGLE_IDENTITY_CONFLICT` | Google pertenece a otra cuenta |
| 500 | `INTERNAL_SERVER_ERROR` | Error interno imprevisto; no se filtra su detalle técnico |

También existen o se han preparado errores de contraseña como `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`, `PASSWORD_REQUIRES_LETTER` y `PASSWORD_TOO_MANY_BYTES`, aunque durante el registro aparecen agrupados bajo `INVALID_USER_DATA`.

### Mejora pendiente para traducir errores

Hoy `details.password` puede ser una cadena de texto en español. Para internacionalización conviene evolucionar a una estructura como:

```json
{
  "status": "error",
  "code": "INVALID_USER_DATA",
  "details": {
    "password": {
      "code": "PASSWORD_TOO_SHORT",
      "params": { "min": 8 }
    }
  }
}
```

**Este es un contrato propuesto, no el JSON que el backend devuelve actualmente.**

---

## 17. API: rutas, cuerpos y respuestas

URL base local: `http://localhost:8080/api/auth`

| Método | Ruta | ¿JWT de Online School requerido? | Uso |
|---|---|---|---|
| POST | `/register` | No | Registro con email y contraseña |
| POST | `/login` | No | Inicio de sesión LOCAL |
| POST | `/google/register` | No | Registro nuevo con Google ID Token |
| POST | `/google` | No | Login con Google ID Token |
| POST | `/google/link` | **Sí** | Vincular Google a cuenta local existente |
| GET | `/me` | **Sí** | Recuperar datos de la cuenta autenticada |

### Formato general de respuesta exitosa

```json
{
  "status": "success",
  "message": "Descripción de la operación realizada",
  "data": {
    "user": {
      "id": "USER_ID",
      "email": "usuario@example.com",
      "role": "user"
    },
    "accessToken": "JWT_PROPIO_SI_APLICA",
    "tokenType": "Bearer"
  }
}
```

**Este JSON es ilustrativo:** la forma exacta de `data` depende de la ruta. Por ejemplo, `/me` devuelve datos del usuario, `/google/link` devuelve información de vinculación, y el registro LOCAL observado devuelve datos del perfil pero no necesariamente un JWT.

### Respuestas HTTP que se comprobaron

- `201 Created`: registro nuevo local o Google.
- `200 OK`: login y acceso a `/me`.
- `400 Bad Request`: formulario inválido.
- `401 Unauthorized`: contraseña incorrecta o Google ID Token inválido.
- `409 Conflict`: correo o identidad duplicada, o vinculación prohibida.
- `500 Internal Server Error`: fallo imprevisto.

### Reglas para probar correctamente

- Usa **Body → raw → JSON** para rutas POST.
- `GET /me` no necesita body: usa **Authorization → Bearer Token**.
- `POST /google` y `/google/register` requieren un **Google ID Token** válido, no solo un email.
- `POST /google/link` necesita JWT propio + contraseña local actual + ID Token Google.
- No reutilices un token expirado.
- No compartas ni subas a GitHub tokens o contraseñas reales.

---

## 18. Pruebas y resultados obtenidos

### 18.1 Pruebas unitarias ejecutadas

```bash
node src/test/validatePassword.test.js
# Resultado observado: Pruebas superadas: 21/21

node src/test/passwordHash.test.js
# Resultado observado: Pruebas bcrypt superadas: 6/6
```

Estas pruebas cubrieron casos válidos e inválidos de longitud, Unicode, espacios, límites UTF-8 y comparación de hashes.

### 18.2 Pruebas manuales de integración mediante Postman

| Prueba | Evidencia obtenida |
|---|---|
| Registro LOCAL válido | 201 |
| Registro LOCAL con contraseña demasiado corta | 400 |
| Registro LOCAL sin letras en contraseña | 400 |
| Registro LOCAL con más de 64 puntos de código | 400 |
| Registro LOCAL con más de 72 bytes | 400 |
| Login LOCAL válido | 200 |
| Login LOCAL incorrecto | 401 |
| Acceso autenticado a `/me` | 200 |
| Registro nuevo por Google | 201 |
| Login Google de esa misma cuenta | 200; mismo `User._id` |
| Segundo registro LOCAL con mismo email | 409 `USER_ALREADY_EXISTS` |
| Segundo registro GOOGLE con misma identidad | 409 `GOOGLE_ACCOUNT_ALREADY_EXISTS` |
| Intento de vincular Google que pertenece a otro usuario | 409 `GOOGLE_IDENTITY_CONFLICT` |
| `users.getIndexes()` y `auth_identities.getIndexes()` | Índices únicos existentes en Atlas |
| `countDocuments()` para email duplicado | Resultado `1` |

### 18.3 Pruebas que aún faltan

- Suite automatizada completa de integración HTTP (por ejemplo con un framework de tests, si se decide instalar).
- Pruebas de concurrencia y recuperación de errores de duplicado en transacciones.
- Verificación exhaustiva de los códigos específicos de contraseña y de los errores traducibles.
- Auditoría integral de logs, DTO, tokens, secretos y protección frente a abuso.
- Pruebas del registro y perfil desde React, en ambos idiomas.

---

## 19. Seguridad y límites actuales

### Lo que hemos incorporado

1. **bcrypt** para proteger contraseñas en almacenamiento.
2. **Límite máximo de 72 bytes UTF-8** para evitar el truncamiento de bcrypt.
3. **JWT firmado** para rutas privadas.
4. **Verificación de Google ID Token** en el backend.
5. **Separación `User` / `AuthIdentity`** para no duplicar cuentas.
6. **`select: false`** para los campos sensibles en Mongoose.
7. **Transformación `toJSON`** de `AuthIdentity` que excluye credenciales.
8. **Índices únicos** en la base de datos.
9. **Comprobación de contraseña actual** para vincular Google a una cuenta local.
10. **Errores genéricos ante fallos internos** para no revelar implementaciones.

### Pendientes antes de producción

- HTTPS y configuración apropiada de proxy y cookies/sesiones.
- Rate limiting en login, registro, vinculación y recuperación.
- Protección contra intentos repetidos de contraseña.
- Protección de cuentas frente a enumeración y abuso.
- Política de revocación y renovación de sesiones JWT.
- Seguridad adicional del flujo de Google, seguimiento de sesión y protección ante CSRF según la integración definitiva.
- Verificación de email para cuentas LOCAL.
- Recuperación y cambio de contraseña.
- Auditoría de `select`, `lean()`, `toObject()` y DTO para evitar exposición.
- Gestión segura de logs (sin datos sensibles).
- Comprobación de contraseñas comprometidas.
- Evaluación de MFA.
- Pruebas de seguridad y carga.

**No debemos presentar esta versión como producción endurecida** hasta cerrar estos puntos.

---

## 20. Integración con React

La interfaz de Online School se construye por separado con **React y Vite**, empleando componentes reutilizables y una estructura inspirada en Atomic Design.

### Contrato básico

```text
REACT (formulario)
      │
      ├── Validación de experiencia de usuario
      │
      ▼
FETCH / API CLIENT
      │
      ▼
EXPRESS
      │
      ├── Validación definitiva en servidor
      ├── Lógica de negocio
      ├── MongoDB
      │
      ▼
RESPUESTA JSON
      │
      ▼
REACT MUESTRA ÉXITO / ERRORES
```

La validación de React mejora la experiencia del estudiante, pero **no sustituye** la del servidor.

### URL base del frontend en desarrollo

Si Vite se ejecuta en `http://localhost:5173`, puede utilizar:

```dotenv
VITE_API_URL=http://localhost:8080/api
```

Esta variable corresponde al **frontend**, no al archivo `.env` secreto del backend.

### CORS

Cuando React y Express usan puertos diferentes, el navegador los considera **orígenes distintos**. Debemos configurar el middleware `cors` de Express para aceptar únicamente los orígenes previstos para cada entorno.

El uso previo de `app.use(cors())` permite orígenes amplios; antes de publicar, debe limitarse. Una configuración orientativa (no confirmada como aplicada) sería:

```js
app.use(cors({
  origin: ['http://localhost:5173']
}));
```

### Componentes previstos

- Formulario de registro LOCAL.
- Login LOCAL y botón Google.
- Completar perfil tras primera autenticación Google.
- Perfil del estudiante y cierre de sesión.
- Vinculación de proveedores.
- Rutas públicas y privadas.

**Importante:** cuando un usuario se registre **solo con Google**, no se le debe exigir una contraseña LOCAL.

### Dos sincronizaciones pendientes antes de cerrar el formulario

1. **BACK-COUNTRY:** validar países y territorios Alpha-2 con el catálogo `i18n-iso-countries`.
2. **BACK-I18N:** persistir `preferredLanguage` (`es` / `en`) y mantener códigos de errores traducibles.

---

## 21. Pendientes y próximos módulos

### BACK-COUNTRY — Validación de país

**Aún no implementado/verificado en el backend:**

- Instalar `i18n-iso-countries` y registrar la versión elegida.
- Validar tipo y código Alpha-2 reconocido, no solo la forma de dos letras.
- Normalizar `" us "` a `"US"`.
- Mantener `country` opcional, distinguir `undefined` de `null`.
- Persistir códigos en vez de nombres traducidos.
- Usar las mismas reglas en registro LOCAL, Google y actualización de perfil.
- Probar `US`, `VE`, `IL`, `PR`, `ZZ`, valores numéricos y campos vacíos.

### BACK-I18N — Preferencia de idioma

**Aún no implementado/verificado en el backend:**

- Incorporar `preferredLanguage` en `User`.
- Admitir `es` y `en` inicialmente.
- Definir el idioma por defecto y la precedencia frente a la preferencia local.
- Permitir su actualización mediante ruta autenticada.
- Devolver la preferencia en los DTO de perfil/login.
- Diseñar errores estructurados traducibles.
- Localizar futuros correos de verificación y recuperación.

### Seguridad y cuentas

- Verificación de correo LOCAL.
- Recuperación, cambio y establecimiento de contraseña para cuentas Google-only.
- Gestión segura de sesiones y revocación de JWT.
- Protección frente a fuerza bruta y rate limiting.
- Documentación Swagger/OpenAPI.
- Logging y monitorización.

### Plataforma educativa (posterior)

- Cursos gratuitos y pagos.
- Inscripciones y acceso por suscripción.
- Lecciones y rutas de estudio.
- Progreso académico del estudiante.
- Pagos y gestión administrativa.

Para el listado detallado de tareas, revisar `BACKEND_TASKS.md` y el documento de planificación vigente; sus propuestas deben actualizarse cuando una decisión cambie (por ejemplo, se **decidió mantener bcrypt**).

---

## 22. Resolución de problemas habituales

### `MONGODB_URI` aparece como `undefined`

Revisa que `.env` exista en la raíz, que `dotenv` se ejecute antes de leer variables y que el nombre coincida con `env.config.js`. **Nunca imprimas la URI completa en logs públicos**.

### Google devuelve `INVALID_GOOGLE_TOKEN`

Verifica que realmente envías `{ "idToken": "..." }`, que el token proviene de Google Identity Services, que no expiró y que `GOOGLE_CLIENT_ID` coincide con el cliente web que lo emitió.

### Google devuelve `GOOGLE_ACCOUNT_ALREADY_EXISTS`

No es un fallo técnico: ya existe una identidad con ese `providerUserId`. Se debe usar el **login con Google**, no repetir el registro.

### El email ya existe en una cuenta LOCAL

No crear otro `User` ni vincular Google de forma automática. Iniciar sesión en la cuenta LOCAL y utilizar el flujo protegido de vinculación.

### El login falla después de cambiar el hashing

Un hash `$2b$...` es bcrypt y debe comprobarse con `bcrypt.compare()`. El proyecto finalmente conservó bcrypt y descartó Argon2id. No mezclar verificadores.

### Aparece `ReferenceError: userRepository is not defined`

Revisa que `registerGoogleService` importe y utilice `userRepository` desde `repositories`, no que intente buscar emails en `authIdentityRepository`.

### Importaciones funcionan en Windows pero fallan en Linux

Los nombres deben coincidir **exactamente** en mayúsculas y minúsculas, por ejemplo `authIdentity.repository.js` frente a `authidentity.repository.js`. Normaliza el nombre real y todas sus importaciones antes de desplegar.

### El registro Unicode falla por tamaño

Comprueba por separado `Array.from(password).length` y `Buffer.byteLength(password, 'utf8')`. El segundo no puede superar **72 bytes** bajo la política actual de bcrypt.

### Un índice está declarado en Mongoose pero falta en Atlas

Compara la declaración del modelo con `db.collection.getIndexes()`. La existencia en el esquema no garantiza que se haya creado físicamente. Antes de crear un índice único nuevo, comprueba que no existan duplicados.

---

## 23. Cómo mantener esta documentación

Este README debe evolucionar junto con el código. Al terminar un módulo:

1. Actualizar el estado de funcionalidades con resultados **realmente probados**.
2. Actualizar dependencias según `package.json` y `package-lock.json`.
3. Documentar nuevas variables de entorno **sin incluir valores privados**.
4. Registrar las rutas, ejemplos HTTP, estados y códigos de error reales.
5. Ejecutar las pruebas correspondientes y guardar sus resultados.
6. Comprobar `git status` y el diff antes de hacer commit.
7. Actualizar el seguimiento de `BACKEND_TASKS.md` y registrar un commit de alcance claro.

Comandos útiles:

```bash
npm ls --depth=0
node src/test/validatePassword.test.js
node src/test/passwordHash.test.js
git status
git diff
git add README.md
git commit -m "docs(auth): document backend architecture and authentication flows"
```

### Nota editorial sobre esta versión

Esta documentación se elaboró a partir del desarrollo y las pruebas compartidas del proyecto y del plan de tareas de backend. **No se recibió el contenido actual del README ni del `package.json` completo**, por lo que los números de versiones, algunos nombres concretos de archivos de configuración y el inventario exhaustivo de dependencias **deben contrastarse con el repositorio antes de publicar**. Esto es deliberado: es mejor marcar lo que falta confirmar que documentar una configuración inventada.

---

**Online School — una cuenta por estudiante, varias formas seguras de autenticarse.**
