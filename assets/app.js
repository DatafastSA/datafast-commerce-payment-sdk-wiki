(() => {
'use strict';
const script = document.querySelector('script[data-app]');
const siteBase = new URL('../', script.src).pathname;

const environments = {
  dev: 'https://api-dev.datafast.ec', qa: 'https://api-qa.datafast.ec',
  uat: 'https://api-uat.datafast.ec', prod: 'https://api-prod.datafast.com.ec'
};
const routeMatch = location.pathname.match(/\/(dev|qa|uat|prod)(?:\/|$)/);
const queryEnv = new URLSearchParams(location.search).get('env');
let environment = routeMatch?.[1] || (Object.hasOwn(environments, queryEnv) ? queryEnv : 'uat');
let authorizationToken = '';
let sessionApiKey = '';
let requestController = null;
let generation = 0;
const article = document.getElementById('article');
const envSelect = document.getElementById('environment');
const uatDownload = 'https://app.bitrise.io/app/49affc485b3b76ee/installable-artifacts/2ab0a7481b8a4613/public-install-page/3092caa8c3be6828539663e3b76be537';
const productionDownload = 'https://play.google.com/store/apps/details?id=ec.com.datafast.app';
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const code = value => {
  const language = /^\s*(?:#|-keep|-dontwarn)/.test(value) ? 'ProGuard' : /^\s*\{/.test(value) ? 'JSON' : 'Kotlin';
  const tokens = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|\b(?:val|var|fun|class|object|import|package|internal|private|public|override|suspend|return|when|if|else|true|false|null)\b|\b\d+(?:\.\d+)?\b|\b[A-Z][A-Za-z0-9_]*\b)/g;
  let output = '', cursor = 0;
  for (const match of value.matchAll(tokens)) {
    output += escapeHtml(value.slice(cursor, match.index));
    const token = match[0];
    const kind = token.startsWith('//') ? 'comment' : /^["']/.test(token) ? 'string' : /^\d/.test(token) ? 'number' : /^[A-Z]/.test(token) ? 'type' : 'keyword';
    output += `<span class="syntax-${kind}">${escapeHtml(token)}</span>`;
    cursor = match.index + token.length;
  }
  output += escapeHtml(value.slice(cursor));
  return `<div class="code-editor"><div class="code-editor-bar"><span class="editor-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${language}</span></div><pre><code>${output}</code></pre></div>`;
};
const notice = (title, text) => `<div class="notice"><strong>${title}</strong>${text}</div>`;
const intro = (eyebrow, title, text) => `<div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p class="lead">${text}</p>`;
const steps = items => `<ol class="steps">${items.map((item, i) => `<li><span class="num">${i + 1}</span><div><strong>${item[0]}</strong><p>${item[1]}</p></div></li>`).join('')}</ol>`;
const external = (url, label, className = 'button') => `<a class="${className}" href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
const next = (hash, label) => `<div class="next"><a href="#${hash}">${label} →</a></div>`;
const table = (headers, rows) => `<div class="table-wrap"><table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const journey = [
 ['Afíliate en TenTén UAT', 'Completa el registro de tu comercio y obtén las credenciales para las pruebas.'],
 ['Integra el SDK y las APIs', 'Valida los flujos de cobro, anulación y consulta de transacciones en UAT.'],
 ['Certifica la integración con Datafast', 'Datafast revisa y certifica la correcta implementación de este SDK en UAT.'],
 ['Habilita producción', 'Después de la certificación, Datafast proporciona el acceso productivo y las credenciales correspondientes.']
];
// Credenciales, dominios autorizados y obtención del TID (página Afiliación y credenciales).
const integrationCredentials = () =>
  '<h2>Credenciales de integración</h2><p>Datafast entrega a cada comercio un <code>x-df-key</code> por ambiente. Esta credencial identifica al comercio y se envía en el header <code>x-df-key</code> al iniciar sesión.</p>'
  + '<p>Debes:</p><ul><li>Conservar el <code>x-df-key</code> de forma segura, solo en tu servidor.</li><li>No incluirlo en tu aplicación móvil, repositorios, código fuente, capturas, URLs ni logs.</li><li>Utilizar la credencial únicamente en el ambiente para el que fue emitida.</li><li>Informar a Datafast los dominios desde los que realizarás las solicitudes.</li><li>Solicitar a Datafast la actualización de los dominios autorizados cuando cambie alguno.</li></ul>'
  + notice('Credenciales del login', 'El <code>x-df-key</code> autoriza a tu comercio. El login además requiere el email y la contraseña con los que ingresas a la aplicación TenTén. No envíes <code>x-api-key</code> en el login.')
  + '<p>Si cambias la contraseña en TenTén, actualízala también en tu servidor.</p>'
  + '<h2>Dominios autorizados</h2><p>Al solicitar tu credencial, comparte con Datafast los dominios desde los que realizarás las solicitudes. Datafast los asocia a tu <code>x-df-key</code>. Puedes registrar hasta 10.</p><p>El login debe incluir un <code>Origin</code> que sea uno de esos dominios. Los navegadores lo agregan automáticamente. Postman y los servidores deben configurarlo explícitamente.</p>'
  + table(['Ambiente', 'Validación del Origin'], [
    ['DEV', 'No se valida. Registrar el dominio es opcional.'],
    ['QA', 'Registro obligatorio. Envía el <code>Origin</code> registrado, igual que en UAT y PROD.'],
    ['UAT', 'Obligatorio. Se rechaza la solicitud si falta o no coincide.'],
    ['PROD', 'Obligatorio. Se rechaza la solicitud si falta o no coincide.']
  ])
  + '<p>Si el dominio registrado es <code>https://pagos.comercio.example</code>, estos orígenes no son equivalentes:</p><ul><li><code>http://pagos.comercio.example</code></li><li><code>https://www.pagos.comercio.example</code></li><li><code>https://pagos.comercio.example:8443</code></li><li><code>https://otro.comercio.example</code></li></ul>'
  + '<p>Consideraciones:</p><ul><li>En QA, UAT y PROD solo se aceptan dominios HTTPS. No se aceptan <code>localhost</code> ni direcciones IP.</li><li>El protocolo, el dominio y el puerto forman parte del origen. El puerto 443 es el predeterminado de HTTPS: <code>https://pagos.comercio.example:443</code> equivale a <code>https://pagos.comercio.example</code>.</li><li>Los subdominios se registran individualmente.</li><li>No incluyas rutas, parámetros, fragmentos ni credenciales en <code>Origin</code>.</li><li><code>Referer</code> no se utiliza como alternativa.</li></ul>'
  + '<h2>Obtén tu TID antes de integrar el SDK</h2><p>El <code>tid</code> es un dato obligatorio de <code>initialize()</code>. Si todavía no lo tienes, obtenlo una sola vez por ambiente desde tu servidor:</p>'
  + steps([
    ['Recibe tus credenciales', 'Datafast te entrega el <code>x-df-key</code> y registra tus dominios.'],
    ['Inicia sesión', 'Llama al <a href="#productos/t2p/apis/login">login</a> con tu <code>x-df-key</code>, el <code>Origin</code> registrado y el email y la contraseña con los que ingresas a TenTén. Guarda el <code>idToken</code> y el <code>apiKey</code> de la respuesta.'],
    ['Crea la terminal', 'Llama a <a href="#productos/t2p/apis/terminal">crear terminal</a> con el <code>idToken</code> y el <code>apiKey</code>.'],
    ['Usa el tid recibido', 'Envíalo en <code>initialize()</code>. Comienza con el prefijo <code>TP</code>.']
  ])
  + notice('Crea una terminal solo si necesitas un TID nuevo', 'Cada solicitud exitosa crea una terminal nueva. Si ya tienes un <code>tid</code>, úsalo y no repitas la solicitud.');
// Recomendaciones para proteger las credenciales (página Soporte).
const securityTips = () =>
  '<h2>Recomendaciones de seguridad</h2><ul><li>Guarda el <code>x-df-key</code> y la contraseña del usuario solo en tu servidor, en un almacén de secretos.</li><li>No registres <code>x-df-key</code>, contraseñas, <code>idToken</code>, <code>refreshToken</code> ni <code>apiKey</code> en logs.</li><li>No envíes credenciales en parámetros de consulta ni en URLs.</li><li>No reintentes el login automáticamente cuando falle: varios intentos con una contraseña incorrecta pueden bloquear el acceso temporalmente.</li><li>Mantén las credenciales separadas por ambiente y no reutilices las de DEV, QA o UAT en PROD.</li><li>Informa a Datafast antes de cambiar los dominios desde los que realizas las solicitudes.</li><li>Si una credencial queda expuesta, avisa de inmediato a Datafast para que la reemplace.</li></ul>';
const pages = {
 inicio: () => intro('COMMERCE PAYMENT SDK', 'Tus cobros, en tu aplicación', 'Integra el flujo de cobro de TenTén de Datafast en Android. Comienza con la afiliación en UAT y avanza a producción después de la certificación.') + steps(journey) + `<div class="links"><a class="link-card" href="#afiliacion"><strong>Comenzar con la afiliación →</strong><span>El primer paso para obtener tus credenciales de UAT.</span></a><a class="link-card" href="#productos/tenten/inicio"><strong>Cobro con celular (TenTén) →</strong><span>Checkout con la UI nativa de TenTén y anulación desde el SDK.</span></a><a class="link-card" href="#productos/t2p/inicio"><strong>Cobro con celular (Cloud Commerce) →</strong><span>Conoce el producto e integra su flujo de cobro.</span></a></div>`,
 afiliacion: () => intro('PRIMEROS PASOS', 'Afiliación y credenciales', environment === 'prod' ? 'Afilia tu comercio en TenTén para operar en producción después de completar la certificación de Datafast.' : 'Antes de integrar el SDK, afilia tu comercio en la aplicación TenTén del ambiente UAT.') + (environment === 'prod' ? notice('Certificación en UAT', 'La certificación de la integración se realiza en UAT. Datafast debe aprobarla antes de habilitar las credenciales y el acceso a producción, incluso si tu comercio ya está afiliado en PROD.') : '') + `<h2>¿Qué es TenTén?</h2><p>TenTén es la aplicación de Datafast que permite a los comercios registrarse, recibir pagos con tarjetas y consultar sus ventas. La afiliación identifica al comercio; el SDK permite integrar el flujo de cobro dentro de tu propia aplicación.</p><h2>Afiliación en ${environment === 'prod' ? 'PROD' : 'UAT'}</h2><p>${environment === 'prod' ? 'Instala TenTén desde Google Play, completa la afiliación y solicita a Datafast las credenciales productivas después de la certificación.' : 'Instala TenTén UAT, completa la afiliación y solicita a Datafast las credenciales necesarias para integrar este SDK.'}</p><div class="actions">${environment === 'uat' ? external(uatDownload,'Descargar TenTén UAT','button primary') : environment === 'prod' ? external(productionDownload,'Descargar TenTén · Google Play','button primary') : ''}${external('https://tenten.datafast.com.ec/','Conocer TenTén','button secondary')}</div>` + notice('Ambiente de pruebas', 'UAT está sujeto a cambios, mantenimiento y disponibilidad de conexión con bancos y proveedores externos. Durante las pruebas pueden presentarse interrupciones o errores. Repórtalos a Datafast indicando versión, fecha, hora, pasos para reproducirlos y código recibido; no incluyas contraseñas, tokens ni datos completos de tarjetas.') + `<h2>Comercios que ya están en producción</h2><p>También debes crear el comercio en UAT. La afiliación y certificación en este ambiente validan la correcta implementación de este SDK. La afiliación productiva existente no sustituye esa certificación.</p><h2>API de afiliación</h2><p>API en construcción. Disponible próximamente.</p><h2>Afiliación productiva</h2><p>Después de la certificación de Datafast, utiliza la aplicación productiva para completar la afiliación cuando corresponda.</p>` + integrationCredentials() + next('productos/t2p/inicio','Cobro con celular (T2P)'),
 android: () => intro('INTEGRACIÓN', 'SDK Android', 'Configura los AAR locales e inicializa DataFastCommerceManager con las credenciales proporcionadas por Datafast.') + `<h2>Requisitos</h2><ul><li>Android 10 (API 29) o superior.</li><li>Activity basada en AndroidX ComponentActivity.</li><li>Conexión a internet y comercio afiliado en el ambiente correspondiente.</li><li>NFC disponible y habilitado, incluida la prueba con la mock.</li></ul><h2>Dependencias locales</h2><p>Incluye el AAR release de Commerce y los AAR de Mastercard Sonic y Visa Sensory.</p><a class="button secondary" href="https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/DataTapDemo-source.zip">Descargar proyecto demo · ZIP</a>` + code(`dependencies {
    implementation(files("libs/datafast-commerce-payment-sdk-<version>.aar"))
    implementation(files("libs/sonic-sdk-release-1.5.4.aar"))
    implementation(files("libs/visa-sensory-branding-2.3.aar"))
}`) + `<h2>Dependencias del SDK</h2><p>Al integrar AAR locales, declara sus dependencias en el módulo de la aplicación. Versiones utilizadas por el SDK:</p>` + code("dependencies {\n    implementation(\"com.airbnb.android:lottie-compose:4.0.0\")\n    implementation(\"androidx.activity:activity-compose:1.9.3\")\n    implementation(platform(\"androidx.compose:compose-bom:2025.06.00\"))\n    implementation(\"androidx.compose.ui:ui\")\n    implementation(\"androidx.compose.material3:material3\")\n    implementation(\"androidx.compose.foundation:foundation\")\n    implementation(\"androidx.compose.ui:ui-tooling-preview\")\n    implementation(\"se.warting.signature:signature-pad:0.1.2\")\n    implementation(\"androidx.activity:activity-ktx:1.9.3\")\n    implementation(\"androidx.constraintlayout:constraintlayout:2.2.2\")\n    implementation(\"androidx.core:core-ktx:1.10.1\")\n    implementation(\"org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1\")\n    implementation(\"androidx.lifecycle:lifecycle-viewmodel-ktx:2.8.7\")\n    implementation(\"androidx.lifecycle:lifecycle-runtime-ktx:2.8.7\")\n    implementation(\"androidx.appcompat:appcompat:1.7.1\")\n    implementation(\"com.google.android.material:material:1.12.0\")\n    implementation(\"javax.inject:javax.inject:1\")\n    implementation(\"com.squareup.retrofit2:retrofit:2.9.0\")\n    implementation(\"com.squareup.retrofit2:converter-moshi:2.9.0\")\n    implementation(\"com.squareup.okhttp3:logging-interceptor:4.12.0\")\n    implementation(\"com.amazonaws:aws-android-sdk-core:2.73.0\")\n    implementation(\"com.amazonaws:aws-android-sdk-cognitoidentityprovider:2.73.0\")\n    implementation(\"com.amazonaws:aws-android-sdk-logs:2.73.0\")\n}") + `<h2>Permisos e instalación</h2><p>El manifiesto del AAR incorpora INTERNET para las APIs y descargas, NFC para la lectura, y REQUEST_INSTALL_PACKAGES y REQUEST_DELETE_PACKAGES para gestionar Cloud Commerce con confirmación del usuario.</p><p>En DEV, QA y UAT, el SDK descarga la variante correspondiente y abre la configuración de instalación desde esta fuente cuando Android lo requiere. Los archivos se guardan en la caché privada de la aplicación.</p><p>En PROD, la instalación se realiza desde Google Play. Para una variante dedicada a producción, elimina los permisos de instalación y desinstalación del manifiesto fusionado:</p>` + code(`<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">
    <uses-permission
        android:name="android.permission.REQUEST_INSTALL_PACKAGES"
        tools:node="remove" />
    <uses-permission
        android:name="android.permission.REQUEST_DELETE_PACKAGES"
        tools:node="remove" />
</manifest>`) + `<p>Coloca esta configuración en el AndroidManifest.xml del source set de producción. Si release también se utiliza para UAT, usa un flavor de producción para separar esta configuración. StageEnum selecciona el ambiente durante la ejecución; los permisos del manifiesto se definen al compilar.</p><h2>Inicialización</h2>` + code(`private val commerceManager = DataFastCommerceManager()

commerceManager.initialize(
    context = this,
    credentials = credentials,
    tid = "TP001912",
    listener = object : InitializeListener {
        override fun onSuccess() { /* SDK listo para cobrar */ }
        override fun onError(error: DataFastPaymentException) { /* Gestiona el error */ }
        override fun onLog(message: String) { /* Estados y logs del comercio */ }
    },
    stage = StageEnum.UAT,
    debugProperties = null
)`) + notice('Lector (TID)', 'El tid es obligatorio y debe comenzar con el prefijo TP (sin distinguir mayúsculas). Durante initialize(), al cargar la configuración del comercio, el SDK lo valida contra los lectores habilitados; si está vacío, no empieza con TP o no coincide con ningún lector del comercio, initialize() devuelve DF016 por el listener de inicialización. Si aún no tienes tu tid, créalo con <a href="#productos/t2p/apis/terminal">Crear terminal</a>.') + `<h2>Realizar un cobro</h2><p><code>taxableAmount</code> incluye IVA; <code>zeroAmount</code> es el monto de tarifa cero. <code>amount</code> debe ser la suma de ambos. No agregues el IVA otra vez.</p>` + code(`val request = PaymentRequest(
    amount = BigDecimal("11.50"),
    taxableAmount = BigDecimal("11.50"),
    zeroAmount = BigDecimal("0.00")
)
commerceManager.charge(this, request, object : CommerceListener {
    override fun onSuccess(result: ChargeResult) { /* Cobro aprobado */ }
    override fun onError(error: DataFastPaymentException) { /* Gestiona el error */ }
})`) + next('sandbox','Ambientes y modo sandbox'),
 pruebas: () => intro('PRUEBAS', 'Ambientes y pruebas', 'El ambiente de las APIs de Datafast y la variante de Cloud Commerce son configuraciones independientes.') + table(['Ambiente','Base de las APIs','Cloud Commerce predeterminado'],Object.entries(environments).map(([env, url]) => [env.toUpperCase(),`<code>${url}</code>`,env === 'prod' ? 'Release · Google Play' : 'Debug / MTF'])) + notice('UAT por defecto en la wiki', 'El selector del encabezado actualiza la ruta /dev, /qa, /uat o /prod y el destino de las peticiones. Sin un ambiente indicado, se utiliza UAT.') + `<h2>Permisos y dispositivo</h2><p>El SDK valida NFC antes de abrir el lector. Cloud Commerce gestiona sus permisos de ubicación, micrófono y Bluetooth. Para instalar MTF o mock, Android puede solicitar autorización para instalar desde esta fuente.</p><h2>Escenarios de la mock</h2>` + table(['Monto USD','Respuesta simulada'],[['1.11','Mastercard aprobada'],['1.12','Visa aprobada'],['1.13','Amex aprobada'],['2.23','Fondos insuficientes'],['2.24','Tarjeta expirada']]) + next('sandbox','Modo sandbox'),
 sandbox: () => intro('PRUEBAS', 'Modo sandbox', 'Prueba el flujo con la aplicación mock de Cloud Commerce. La lectura devuelve respuestas simuladas y no representa un cobro bancario real.') + code(`debugProperties = DebugProperties(
    sandbox = true,
    forceSignature = false,
    demoLogin = false
)`) + table(['Opción','Valor por defecto','Comportamiento'],[['sandbox','false','true selecciona la APK mock; false o null usa MTF en DEV, QA y UAT.'],['forceSignature','false','Fuerza la captura de firma para probar ese flujo.'],['demoLogin','false','true usa el login interno de email/password; false utiliza credentials como x-df-key.']]) + notice('Opciones independientes', 'Sandbox no cambia el stage de las APIs de Datafast. Por ejemplo, StageEnum.UAT continúa utilizando UAT aunque la lectura se simule con la mock.') + `<h2>Instalación de Cloud Commerce</h2><p>Si no está instalada la variante correcta, la UI del SDK ofrece descargarla. Una APK incompatible debe desinstalarse antes de instalar la correspondiente. El usuario confirma los permisos y la instalación en Android.</p>` + notice('Restricción de producción', 'En PROD, todo el objeto debugProperties debe ser null. Enviar un objeto, incluso con todas sus propiedades en false, produce DF011 en initialize().') + next('certificacion','Certificación Datafast'),
 certificacion: () => intro('PASA A PRODUCCIÓN', 'Certificación Datafast', 'Datafast debe validar y certificar la correcta integración del SDK en UAT antes de habilitar el acceso productivo.') + `<h2>Proceso de validación</h2><p>Coordina con Datafast la revisión de los flujos implementados y los escenarios que deban validarse. La certificación aplica también a comercios que ya están afiliados en producción.</p><h2>Información para la revisión</h2><ul><li>Aplicación y versión del SDK integradas.</li><li>Evidencia de las pruebas realizadas en UAT.</li><li>Resultados de los flujos de cobro, anulación, consulta y manejo de errores.</li></ul>` + notice('La mock no sustituye la certificación', 'Utiliza la mock para validar escenarios simulados; coordina con Datafast las pruebas necesarias de la integración en UAT.') + `<h2>Producción · R8 y ProGuard</h2><p>El AAR incluye reglas de consumidor que Android aplica automáticamente. Configura la minificación de tu aplicación en release:</p>` + code(`android {
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
}`) + `<p>Agrega las reglas específicas de tu aplicación en <code>proguard-rules.pro</code>. Valida inicialización, cobro y firma con la variante release antes de la certificación.</p>` + `<h2>Reglas ProGuard incluidas en el AAR</h2><p>Estas reglas preservan las firmas y anotaciones que utiliza Retrofit, los campos CREATOR de Parcelable y los nombres de enums utilizados en los contratos. Se aplican automáticamente desde el AAR durante la compilación de la aplicación.</p>` + code("# Retrofit lee por reflexi\u00f3n las firmas suspend y los tipos de Response<T>.\n-keepattributes Signature,InnerClasses,EnclosingMethod,RuntimeVisibleAnnotations,RuntimeVisibleParameterAnnotations,AnnotationDefault\n-keep,allowobfuscation interface ec.com.datafast.commerce.payment.abstracts.endpoints.** {\n    @retrofit2.http.* <methods>;\n}\n-keep,allowoptimization,allowshrinking,allowobfuscation class kotlin.coroutines.Continuation\n-keep,allowoptimization,allowshrinking,allowobfuscation class retrofit2.Response\n\n# Android reconstruye los Parcelable mediante su campo CREATOR.\n-keepclassmembers class ec.com.datafast.commerce.payment.** implements android.os.Parcelable {\n    public static final android.os.Parcelable$Creator CREATOR;\n}\n\n# Nombres de los enums utilizados en el contrato JSON y de CVM.\n-keepclassmembers enum ec.com.datafast.commerce.payment.data.enums.TaxRegimen { <fields>; }\n-keepclassmembers enum ec.com.datafast.commerce.payment.business.charge.data.enums.CvmResult { <fields>; }\n\n# Moshi/KSP y Retrofit incluyen sus reglas propias en META-INF/proguard.\n") + next('produccion','Habilitación productiva'),
 produccion: () => intro('PASA A PRODUCCIÓN', 'Habilitación productiva', 'Después de la certificación, Datafast proporciona el acceso a la API productiva y las credenciales correspondientes.') + steps([['Certificación aprobada','Datafast confirma la correcta integración en UAT.'],['Afiliación productiva','Completa la afiliación en TenTén productivo cuando corresponda.'],['Configura producción','Utiliza credenciales productivas, StageEnum.PROD y debugProperties = null.']]) + external(productionDownload,'Descargar TenTén productivo') + (environment === 'prod' ? external('https://play.google.com/store/apps/details?id=com.mastercard.cpos','Descargar Cloud Commerce · Google Play','button primary') : environment === 'uat' ? external('https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/cloud-commerce-debug-6.10.0.apk','Descargar Cloud Commerce · UAT','button primary') : '') + notice('Cloud Commerce en producción', 'El SDK exige la variante release no depurable de Cloud Commerce. Si falta o es incompatible, muestra la acción correspondiente para instalarla desde Google Play.'),
 errores: () => intro('CONSULTA', 'Errores y diagnóstico', 'Consulta los códigos de error del SDK y las acciones recomendadas.') + table(['Código','Descripción','Acción recomendada'],[['DF001','Cloud Commerce no instalada','Instala la variante ofrecida por el SDK.'],['DF002','Solicitud de cobro inválida','Revisa montos, decimales y Activity compatible.'],['DF005','No se pudo procesar la transacción','Consulta el estado antes de repetir un cobro si existe duda sobre su resultado.'],['DF006','Transacción declinada','Verifica los datos o utiliza otro método de pago.'],['DF007','Cobro cancelado','Inicia otro cobro cuando el usuario lo solicite.'],['DF008','SDK no inicializado','Espera el onSuccess de initialize().'],['DF009','Cobro en curso','Espera el resultado de la operación actual.'],['DF010','Error de autenticación','Revisa el ambiente y las credenciales.'],['DF011','Inicialización inválida','Revisa credentials; en PROD envía debugProperties = null.'],['DF012 / DF013','Cloud Commerce incompatible','Instala la variante compatible con la configuración.'],['DF014','NFC no disponible','Utiliza un dispositivo con NFC.'],['DF015','NFC desactivado','Abre los ajustes y activa NFC.'],['DF016','Lector no válido','Verifica el tid: debe empezar con TP y estar habilitado para el comercio.']]) + `<h2>Logs del comercio</h2><p><code>InitializeListener.onLog(message)</code> recibe los cambios de estado y el request/response del lector con secretos ocultos.</p>` + code(`🔷 [initialize] state=READY
🚀 [CloudCommerce] request=...
⚠️ [CloudCommerce] response={"status":"DECLINED", ...}
❌ [charge] No se pudo procesar la transacción`) + ``,
 referencia: () => intro('REFERENCIA', 'API pública del SDK', 'Clases y contratos para integrar el flujo de cobro en tu aplicación.') + `<div class="reference-grid">${[
  ['DataFastCommerceManager', 'Inicializa el SDK y comienza un cobro.', ['initialize()', 'charge()']],
  ['InitializeListener', 'Recibe el resultado de inicialización y los eventos del SDK.', ['onSuccess()', 'onError(error)', 'onLog(message)']],
  ['CommerceListener', 'Recibe el resultado del cobro.', ['onSuccess(result)', 'onError(error)']],
  ['PaymentRequest', 'Define los montos del cobro.', ['amount', 'taxableAmount', 'zeroAmount']],
  ['ChargeResult', 'Contiene los datos de la transacción procesada.', ['transactionId', 'providerTransactionId', 'cardName', 'cardholder', 'date', 'status', 'maskedPan']],
  ['DebugProperties', 'Configura las opciones de prueba.', ['sandbox', 'forceSignature', 'demoLogin']],
  ['StageEnum', 'Selecciona el ambiente de la integración.', ['DEV', 'QA', 'UAT', 'PROD']],
  ['PaymentMethod', 'Selecciona el método de cobro.', ['CLOUD_COMMERCE']],
  ['DataFastPaymentException', 'Contiene el código público del error y los detalles disponibles.', []],
  ['DataFastPaymentErrorEnum', 'Define los códigos y mensajes de error del SDK.', []]
].map(([name, description, members]) => `<section class="reference-card reference-card-expanded"><h2><code>${name}</code></h2><p>${description}</p>${members.length ? `<div class="reference-members">${members.map(member => `<code>${member}</code>`).join('')}</div>` : ''}${publicReferenceDetails(name)}</section>`).join('')}</div><h2>Fecha del resultado</h2><p><code>ChargeResult.date</code> expresa milisegundos Unix. Los campos opcionales dependen de la información recibida del proveedor.</p>`,
 descargas: () => intro('RECURSOS', 'Demo y descargas', 'Descarga una versión específica del SDK e integra sus AAR en tu aplicación.') + `<div class="try-panel"><div class="try-header"><h2>Descargar AAR</h2></div><form id="download-form" class="try-form"><div class="field"><label for="artifact-version">Versión publicada</label><input id="artifact-version" required placeholder="Ej.: 1.39.54-ALPHA" pattern="[0-9]+[.][0-9]+[.][0-9]+(-ALPHA)?"><small>Ingresa una versión existente. Los ALPHA se eliminan automáticamente después de 30 días.</small></div><div class="actions"><button type="submit" class="button primary" name="variant" value="release">Descargar release</button></div><p id="download-result" class="api-note" aria-live="polite"></p></form></div>${environment === 'uat' ? '<h2>Prueba la experiencia</h2><p>Descarga la demo para conocer la experiencia de cobro.</p><div class="actions"><a class="button primary" href="https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/DataTapDemo.apk">Descargar demo sandbox</a><a class="button secondary" href="https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/DataTapDemo-uat.apk">Descargar demo UAT</a></div>' : ''}<h2>Demo independiente</h2><p>El proyecto de ejemplo consume los AAR locales de Commerce y los dos AAR de branding, sin depender del código fuente del SDK.</p><div class="actions"><a class="button primary" href="https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/DataTapDemo-source.zip">Descargar proyecto demo · ZIP</a></div>` + `${environment === 'uat' ? '<h2>Cloud Commerce · UAT</h2><p>Instala Cloud Commerce MTF para realizar pruebas en UAT.</p>' + external('https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/cloud-commerce-debug-6.10.0.apk','Descargar Cloud Commerce · UAT','button primary') : environment === 'prod' ? '<h2>Cloud Commerce · Producción</h2><p>Instala la aplicación oficial para realizar cobros en producción.</p>' + external('https://play.google.com/store/apps/details?id=com.mastercard.cpos','Descargar Cloud Commerce · Google Play','button primary') : ''}<h2>Dependencias de branding</h2><div class="branding-downloads"><a class="branding-download" href="https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/sonic-sdk-release-1.5.4.aar"><img src="assets/brand-mastercard.png" alt="Mastercard"><span><strong>Descargar Sonic</strong><small>Versión 1.5.4 · AAR</small></span></a><a class="branding-download" href="https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/visa-sensory-branding-2.3.aar"><img src="assets/brand-visa.png" alt="Visa"><span><strong>Descargar Visa Sensory</strong><small>Versión 2.3 · AAR</small></span></a></div><h2>Convención de nombres</h2>` + code(`datafast-commerce-payment-sdk-<version>.aar`),
 soporte: () => intro('AYUDA', 'Soporte de la integración', 'Reporta a Datafast los problemas encontrados para que el equipo pueda revisar tu caso.') + `<h2>Incluye en tu reporte</h2><ul><li>Ambiente y versión de la aplicación, SDK y Cloud Commerce.</li><li>Fecha y hora del incidente.</li><li>Código público y mensaje recibido.</li><li>Pasos para reproducirlo y capturas relevantes.</li><li>Identificador de transacción, si está disponible.</li></ul>` + notice('Protege la información', 'No compartas contraseñas, API keys, tokens, firmas ni datos completos de tarjetas en capturas, issues o repositorios públicos.') + securityTips() + `<div class="actions">${external('https://www.datafast.com.ec/','Ir a Datafast')}${external('https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/Deep-Linking-Integration-Guide-3.1.0.pdf','Documentación de Mastercard · PDF','button secondary')}</div>`
};

// Factory de páginas: cada producto registra sus secciones y selecciona una plantilla.
const productRegistry = window.DatafastProducts;
const productPageFactories = {
  overview: product => intro('PRODUCTOS', product.title, product.description)
    + `<h2>Antes de integrar</h2><p>Completa primero la <a href="#afiliacion">afiliación en TenTén UAT</a> y obtén las credenciales proporcionadas por Datafast.</p>`
    + `<h2>Cómo funciona el cobro</h2>`
    + steps([
      ['Inicializa el SDK', 'Envía credentials y el tid del lector (prefijo TP) y espera el onSuccess del listener de inicialización.'],
      ['Inicia el cobro', 'Construye PaymentRequest con el monto gravado, el monto de tarifa cero y el total.'],
      ['Lee la tarjeta con Cloud Commerce', 'El SDK abre la aplicación compatible para realizar la lectura NFC.'],
      ['Recibe el resultado', 'El SDK valida la respuesta, presenta éxito o error y solicita firma cuando corresponde. El resultado vuelve a CommerceListener.']
    ])
    + `<div class="links">${product.sections.filter(section => section.id !== 'inicio').map(section => `<a class="link-card" href="#productos/${product.id}/${section.id}"><strong>${escapeHtml(section.title)} →</strong><span>Guía de ${escapeHtml(product.title)}</span></a>`).join('')}</div>`,
  afiliacion: () => pages.afiliacion(),
  android: () => pages.android(),
  pruebas: () => pages.pruebas(),
  certificacion: () => pages.certificacion(),
  produccion: () => pages.produccion(),
  soporte: () => pages.soporte(),
  api: () => '',
  sandbox: () => pages.sandbox(),
  errores: () => pages.errores(),
  referencia: () => pages.referencia(),
  descargas: () => pages.descargas()
};
// Plantillas del producto TenTén (assets/tenten.js). Cloud Commerce usa las de arriba.
const tentenPages = () => window.DatafastTentenPages({intro, notice, code, table, steps, external, next, escapeHtml, environments, productionDownload, environment: () => environment});
for (const name of ['overview', 'android', 'pruebas', 'sandbox', 'produccion', 'errores', 'referencia', 'descargas']) {
  productPageFactories[`tenten-${name}`] = product => tentenPages()[name](product);
}
function renderProductNavigation(productId, sectionId) {
  document.getElementById('product-navigation').innerHTML = productRegistry.all().map(product =>
    `<a class="product-heading" href="#productos/${product.id}/inicio" ${product.id === productId ? 'aria-current="page"' : ''}>${escapeHtml(product.title)}</a>`
    + (product.id === productId ? product.sections.map(section => `${section.group ? `<div class="product-nav-group">${escapeHtml(section.group)}</div>` : ''}<a class="subnav" href="#productos/${product.id}/${section.id}" ${section.id === sectionId ? 'aria-current="page"' : ''}>${escapeHtml(section.title)}</a>`).join('') : '')
  ).join('');
}
function createProductPage(productId, sectionId) {
  const product = productRegistry.get(productId);
  const section = product?.sections.find(item => item.id === sectionId);
  const factory = section && productPageFactories[section.template];
  if(!factory) {
    article.innerHTML = intro('PRODUCTOS', 'Sección no disponible', 'El producto o la sección solicitados no están registrados en esta wiki.');
    document.getElementById('breadcrumb-current').textContent = 'Productos';
    return;
  }
  if(section.template === 'api' && product.apis[section.api]?.sdkOnly) {
    // Operación del SDK (anulación con TenTén): documentación sin probador REST.
    article.innerHTML = tentenPages().voidApi(product);
    document.getElementById('breadcrumb-current').textContent = `${product.title} · APIs · ${product.apis[section.api].title}`;
    return;
  }
  if(section.template === 'api') {
    renderApi(section.api, product);
    return;
  }
  article.innerHTML = factory(product);
  document.getElementById('breadcrumb-current').textContent = `${product.title} · ${section.title}`;
  // Los enlaces de la guía quedan dentro del producto actual.
  for(const link of article.querySelectorAll('a[href^="#"]')) {
    const target = link.getAttribute('href').slice(1);
    if(product.sections.some(item => item.id === target)) link.setAttribute('href', `#productos/${product.id}/${target}`);
    // Las plantillas compartidas enlazan a t2p; dentro de TenTén se mantienen en TenTén.
    else if(product.id !== 't2p' && target.startsWith('productos/t2p/')) link.setAttribute('href', `#productos/${product.id}/${target.slice('productos/t2p/'.length)}`);
  }
  if(section.template === 'descargas' || section.template === 'tenten-descargas') wireDownload();
}
function routeToEnvironment(nextEnv, replace = false) {
  if (!Object.hasOwn(environments, nextEnv)) nextEnv = 'uat';
  requestController?.abort(); generation++;
  authorizationToken = '';
  sessionApiKey = '';
  environment = nextEnv;
  const url = `${siteBase}${environment}${location.hash || '#inicio'}`;
  history[replace ? 'replaceState' : 'pushState']({environment}, '', url);
  render();
}
function updateEnvironmentHeader() {
  envSelect.value = environment;
  document.getElementById('sidebar-environment').textContent = `${environment.toUpperCase()} · ${environment === 'prod' ? 'Producción' : 'Ambiente de pruebas'}`;
}
function publicReferenceDetails(name) {
  if(name === 'DataFastCommerceManager') return `<div class="reference-details"><h3>initialize()</h3><p>Inicializa la sesión del comercio. Espera <code>InitializeListener.onSuccess()</code> antes de habilitar el cobro.</p>${code(`fun initialize(
    context: Context,
    credentials: String,
    tid: String,
    listener: InitializeListener,
    stage: StageEnum = StageEnum.UAT,
    debugProperties: DebugProperties? = null
)`)}<dl><dt>context</dt><dd>Contexto Android de la aplicación o Activity.</dd><dt>credentials</dt><dd>Credencial del comercio proporcionada por Datafast para el ambiente seleccionado.</dd><dt>tid</dt><dd>Identificador del lector. Es obligatorio, debe comenzar con el prefijo TP y pertenecer a los lectores habilitados del comercio. Si está vacío, no empieza con TP o no coincide, initialize() devuelve DF016.</dd><dt>listener</dt><dd>Recibe la confirmación, los errores de inicialización y los eventos de diagnóstico.</dd><dt>stage</dt><dd>Ambiente de conexión. El valor predeterminado es UAT.</dd><dt>debugProperties</dt><dd>Opciones de prueba para DEV, QA y UAT. En PROD debe ser null.</dd></dl><h3>charge()</h3><p>Inicia el cobro, abre la aplicación de lectura y presenta las pantallas de resultado y firma cuando corresponde. El resultado se recibe mediante CommerceListener.</p>${code(`fun charge(
    activity: Activity,
    request: PaymentRequest,
    listener: CommerceListener,
    method: PaymentMethod = PaymentMethod.CLOUD_COMMERCE
)`)}<dl><dt>activity</dt><dd>Activity AndroidX basada en ComponentActivity que inicia el cobro.</dd><dt>request</dt><dd>Montos de la transacción. amount debe ser la suma de taxableAmount y zeroAmount; taxableAmount incluye IVA.</dd><dt>listener</dt><dd>Recibe la aprobación o el error del cobro.</dd><dt>method</dt><dd>Método de lectura. El valor predeterminado es CLOUD_COMMERCE.</dd></dl><p>Si llamas charge() antes de inicializar el SDK, recibirás un error de inicialización mediante el listener del cobro.</p></div>`;
  if(name === 'InitializeListener') return `<div class="reference-details">${code(`interface InitializeListener {
    fun onSuccess()
    fun onError(error: DataFastPaymentException)
    fun onLog(message: String) {}
}`)}<h3>onSuccess()</h3><p>Confirma que la inicialización terminó correctamente y puedes iniciar un cobro.</p><h3>onError(error)</h3><p>Informa que la inicialización falló. Usa <code>error.code</code> para identificar el error y <code>error.message</code> para obtener su mensaje.</p><h3>onLog(message)</h3><p>Callback opcional para recibir eventos del SDK y seguir el progreso de la integración. No representa el resultado final de un cobro.</p><p>El resultado de inicialización se entrega en el hilo principal.</p>${code(`val initializationListener = object : InitializeListener {
    override fun onSuccess() {
        enableChargeButton()
    }

    override fun onError(error: DataFastPaymentException) {
        showError(error.message.orEmpty())
    }

    override fun onLog(message: String) {
        appendDiagnosticEvent(message)
    }
}`)}<p>Implementa enableChargeButton(), showError() y appendDiagnosticEvent() en tu aplicación.</p></div>`;
  if(name === 'CommerceListener') return `<div class="reference-details">${code(`interface CommerceListener {
    fun onSuccess(result: ChargeResult)
    fun onError(error: DataFastPaymentException)
}`)}<h3>onSuccess(result)</h3><p>Recibe la transacción aprobada al completar el flujo del SDK. <code>result.transactionId</code> identifica la transacción de Datafast; <code>result.providerTransactionId</code> identifica la del proveedor. El resultado también incluye marca, titular, PAN enmascarado, fecha y estado según la información disponible.</p><h3>onError(error)</h3><p>Recibe el error del cobro. Consulta <code>error.code</code> y <code>error.message</code> para gestionar el resultado. Si necesitas confirmar el estado de una transacción, utiliza la API de consulta antes de iniciar otro cobro.</p>${code(`val chargeListener = object : CommerceListener {
    override fun onSuccess(result: ChargeResult) {
        showApprovedTransaction(result.transactionId)
    }

    override fun onError(error: DataFastPaymentException) {
        showError(error.message.orEmpty())
    }
}

commerceManager.charge(this, request, chargeListener)`)}<p>Implementa showApprovedTransaction() y showError() en tu aplicación.</p></div>`;
  if(name === "PaymentRequest") return `<div class="reference-details"><h3>Contrato</h3>${code("data class PaymentRequest(\n    val amount: BigDecimal,\n    val taxableAmount: BigDecimal,\n    val zeroAmount: BigDecimal\n)")}<p><code>amount</code> es el total; <code>taxableAmount</code> es el monto gravado con IVA incluido y <code>zeroAmount</code> es el monto de tarifa cero. Usa BigDecimal para representar valores monetarios.</p><p>La suma de taxableAmount y zeroAmount debe coincidir con amount.</p><h3>Ejemplo de uso</h3>${code("val request = PaymentRequest(\n    amount = BigDecimal(\"15.50\"),\n    taxableAmount = BigDecimal(\"11.50\"),\n    zeroAmount = BigDecimal(\"4.00\")\n)")}</div>`;
  if(name === "ChargeResult") return `<div class="reference-details"><h3>Contrato</h3>${code("data class ChargeResult(\n    val transactionId: String,\n    val providerTransactionId: String?,\n    val cardName: String?,\n    val cardholder: String?,\n    val date: Long,\n    val status: String,\n    val maskedPan: String? = null\n)")}<p><code>transactionId</code> identifica la transacción de Datafast y permite consultar su detalle. <code>providerTransactionId</code> corresponde al identificador del proveedor.</p><p><code>cardName</code> es la marca, <code>cardholder</code> el titular y <code>maskedPan</code> el número enmascarado. Los tipos String? pueden ser null según los datos recibidos.</p><p><code>date</code> es una fecha Unix en milisegundos y <code>status</code> contiene el estado de la transacción.</p><h3>Ejemplo de uso</h3>${code("override fun onSuccess(result: ChargeResult) {\n    val transactionId = result.transactionId\n    val maskedPan = result.maskedPan.orEmpty()\n    val date = java.util.Date(result.date)\n}")}</div>`;
  if(name === "DebugProperties") return `<div class="reference-details"><h3>Contrato</h3>${code("data class DebugProperties(\n    val sandbox: Boolean = false,\n    val forceSignature: Boolean = false,\n    val demoLogin: Boolean = false\n)")}<p><code>sandbox = true</code> utiliza la app mock para simular la lectura. Con false, los ambientes DEV, QA y UAT utilizan MTF.</p><p><code>forceSignature = true</code> solicita firma para probar ese flujo. <code>demoLogin = true</code> utiliza el usuario demo; con false se utiliza la credencial del comercio.</p><p>Estas opciones se permiten en ambientes de prueba. En PROD, debugProperties debe ser null; enviar un objeto produce el error DF011.</p><h3>Ejemplo de uso</h3>${code("debugProperties = DebugProperties(\n    sandbox = true,\n    forceSignature = true,\n    demoLogin = true\n)")}</div>`;
  if(name === "StageEnum") return `<div class="reference-details"><h3>Contrato</h3>${code("enum class StageEnum(val stage: String) {\n    TEST, UAT, DEV, QA, PROD\n}")}<p><code>UAT</code> es el ambiente predeterminado para integrar y certificar. <code>DEV</code> y <code>QA</code> se orientan a pruebas internas de Datafast. <code>PROD</code> corresponde a la operación productiva después de la certificación.</p><p>El enum también contiene TEST. Para la integración documentada utiliza DEV, QA, UAT o PROD. La propiedad stage contiene el nombre del ambiente en minúsculas.</p><h3>Ejemplo de uso</h3>${code("stage = StageEnum.UAT\n\n// Configuraci\u00f3n productiva\nstage = StageEnum.PROD\ndebugProperties = null")}</div>`;
  if(name === "PaymentMethod") return `<div class="reference-details"><h3>Contrato</h3>${code("enum class PaymentMethod {\n    CLOUD_COMMERCE\n}")}<p><code>CLOUD_COMMERCE</code> realiza la lectura mediante la aplicación Cloud Commerce y es el valor predeterminado del parámetro method en charge().</p><h3>Ejemplo de uso</h3>${code("commerceManager.charge(\n    activity = this,\n    request = request,\n    listener = chargeListener,\n    method = PaymentMethod.CLOUD_COMMERCE\n)")}</div>`;
  if(name === "DataFastPaymentException") return `<div class="reference-details"><h3>Contrato</h3>${code("class DataFastPaymentException(\n    val code: DataFastPaymentErrorEnum = DataFastPaymentErrorEnum.GENERIC_ERROR,\n    val details: String? = null,\n    val throwable: Throwable = Throwable(code.message)\n) : Exception(code.message, throwable)")}<p><code>code</code> identifica el error como enum. Accede a <code>error.code.code</code> para obtener el código de texto, por ejemplo DF008.</p><p><code>message</code> contiene el mensaje del error. <code>details</code> aporta información opcional y <code>throwable</code> contiene la causa. Los errores se reciben mediante onError().</p><h3>Ejemplo de uso</h3>${code("override fun onError(error: DataFastPaymentException) {\n    val publicCode = error.code.code\n    val message = error.message.orEmpty()\n    val details = error.details.orEmpty()\n}")}</div>`;
  if(name === "DataFastPaymentErrorEnum") return `<div class="reference-details"><h3>Contrato</h3>${code("val code: String\nval message: String\nval localMessage: String\nval title: String\n\nfun getError(code: String): DataFastPaymentErrorEnum")}<p><code>code</code> contiene el identificador del error y <code>message</code> su descripción. <code>title</code> y <code>localMessage</code> proporcionan textos para presentar al usuario.</p><p><code>getError()</code> resuelve un código o nombre de enum sin distinguir mayúsculas. Si no encuentra coincidencia, devuelve GENERIC_ERROR. Consulta el catálogo de <a href="#productos/t2p/errores">errores y diagnóstico</a> para ver los códigos y las acciones recomendadas.</p><h3>Ejemplo de uso</h3>${code("when (error.code) {\n    DataFastPaymentErrorEnum.NFC_DISABLED -> {\n        // Solicitar al usuario que active NFC.\n    }\n    DataFastPaymentErrorEnum.NOT_INITIALIZED -> {\n        // Inicializar el SDK antes de cobrar.\n    }\n    else -> {\n        // Presentar error.code.localMessage.\n    }\n}")}</div>`;
  return '';
}
function decorateDownloadButtons() {
  const icon = '<svg class="download-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
  article.querySelectorAll('a, button').forEach(element => {
    if (!element.textContent.trim().startsWith('Descargar') && !element.classList.contains('branding-download')) return;
    element.classList.add('download-control');
    element.insertAdjacentHTML(element.classList.contains('branding-download') ? 'beforeend' : 'afterbegin', icon);
  });
}
function render() {
  requestController?.abort(); generation++;
  let hash = location.hash.slice(1) || 'inicio';
  const sharedLegacySections = ['afiliacion','android','sandbox','errores','referencia','descargas','pruebas','certificacion','produccion','soporte'];
  if(hash.startsWith('apis/') || sharedLegacySections.includes(hash)) {
    hash = `productos/t2p/${hash}`;
    history.replaceState({environment}, '', `${siteBase}${environment}#${hash}`);
  }
  const [section, api = 't2p'] = hash.split('/');
  const productSection = hash.split('/').slice(2).join('/') || 'inicio';
  renderProductNavigation(section === 'productos' ? api : null, productSection);
  updateEnvironmentHeader();
  document.querySelectorAll('aside [data-section]').forEach(link => {
    link.toggleAttribute('aria-current', link.dataset.section === section);
    if (link.dataset.section === section) link.setAttribute('aria-current','page');
  });
  document.querySelectorAll('aside [data-api]').forEach(link => {
    link.removeAttribute('aria-current');
    if(section === 'apis' && link.dataset.api === api) link.setAttribute('aria-current','page');
  });
  if(section === 'productos') createProductPage(api, productSection);

  else {
    const page = Object.hasOwn(pages, section) ? section : 'inicio';
    article.innerHTML = pages[page]();
    document.getElementById('breadcrumb-current').textContent = article.querySelector('h1').textContent;
    if(page === 'descargas') wireDownload();
  }
  if(['dev', 'qa'].includes(environment)) {
    article.insertAdjacentHTML('afterbegin', `<div class="internal-environment-banner" role="note"><strong>${environment.toUpperCase()} · Pruebas internas</strong><span>Este ambiente está orientado a pruebas internas del equipo de desarrollo de Datafast.</span></div>`);
  }
  decorateDownloadButtons();
  document.title = `${article.querySelector('h1').textContent} · Datafast`;
}
function apiUrl(path) {
  if(environment === 'prod') throw new Error('El probador no está disponible en producción.');
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('#')) throw new Error('Ingresa una ruta relativa que comience con /, sin dominio ni fragmento.');
  const url = new URL(environments[environment] + path);
  if(url.origin !== environments[environment]) throw new Error('El destino debe pertenecer al ambiente seleccionado.');
  return url.href;
}
function apiResponseSchema(key) {
  if(key === 'consulta') {
    const response = {
      id: '<transactionId>', ticketNumber: '<ticketNumber>', date: '<fecha>', time: '<hora>',
      deviceModel: '<modelo del dispositivo>',
      amountInfo: {
        ivaTax: 0, iva0: 0, amount: 0, regimen: null, businessType: null,
        ivaPercentage: 15, mdrPercentage: null, ivaMdrPercentage: null,
        mdrAmount: null, ivaMdrAmount: null, taxDeductions: null,
        receiveAmount: 0, ivaAmount: 0
      },
      cancellable: true, hash: '<hash>', token: '<token>', status: '<estado>', type: '<tipo>',
      batchNumber: '<lote>', providerTransactionId: '<identificador del proveedor>', provider: 'T2P',
      cardInfo: {
        cardBrand: '<marca>', cardLastFour: '<últimos cuatro dígitos>', readMethod: '<método de lectura>',
        maskedCardNumber: '<número enmascarado>', cardBin: '<BIN>'
      },
      isHolidayShop: null, aid: null
    };
    return `<section class="api-schema"><h2>Respuesta · 200 OK</h2><p class="api-note">Estructura de referencia. Los valores entre &lt; &gt; y los montos son ilustrativos. Los campos opcionales pueden contener null.</p>${code(JSON.stringify(response, null, 2))}</section>`;
  }
  if(key === 'terminal') {
    return `<section class="api-schema"><h2>Respuesta exitosa</h2><p class="api-note">Estructura de referencia. Los valores son ilustrativos.</p>${code(JSON.stringify({
      tid: 'TP001912',
      status: 'actived'
    }, null, 2))}</section>`;
  }
  if(key !== 'login') return '';
  return `<section class="api-schema"><h2>Respuesta exitosa</h2><p class="api-note">Estructura de referencia. Con forceChangePassword en true, la respuesta no incluye idToken, accessToken, refreshToken ni createdAt.</p>${code(JSON.stringify({
    idToken: '<idToken>',
    accessToken: '<accessToken>',
    refreshToken: '<refreshToken>',
    expiresIn: 3600,
    apiKey: '<apiKey>',
    createdAt: '<fecha de creación>',
    forceChangePassword: false
  }, null, 2))}</section>`;
}
// Contrato de las APIs de integración: headers, body, campos de respuesta y errores.
function apiReference(key) {
  const rows = items => items.map(([name, text]) => [`<code>${name}</code>`, text]);
  const authorizationErrors = {
    login: [
      ['Falta <code>x-df-key</code>', 'Solicitud no autorizada.'],
      ['<code>x-df-key</code> inexistente o inactivo', 'Solicitud rechazada.'],
      ['Falta <code>Origin</code> en un ambiente que lo exige', 'Solicitud rechazada.'],
      ['<code>Origin</code> no registrado', 'Solicitud rechazada.'],
      ['<code>Origin</code> mal formado', 'Solicitud rechazada.']
    ],
    terminal: [
      ['Falta <code>Authorization</code> o el <code>idToken</code> está vencido', 'Solicitud rechazada.'],
      ['Falta <code>x-api-key</code> o no es válido', 'Solicitud rechazada.'],
      ['El body contiene campos', 'Solicitud rechazada con estado 400 por validación del body.']
    ]
  };
  if(key === 'login') {
    return '<h2>Headers</h2>' + table(['Header', 'Descripción'], rows([
        ['x-df-key', 'Credencial entregada por Datafast para el ambiente.'],
        ['Origin', 'Uno de los dominios registrados con Datafast. Envíalo en QA, UAT y PROD; en UAT y PROD se rechaza la solicitud si falta o no coincide. Los navegadores lo agregan automáticamente; Postman y los servidores deben configurarlo.'],
        ['Content-Type', '<code>application/json</code>']
      ]))
      + '<p>No envíes <code>x-api-key</code> en el login.</p>'
      + '<h2>Body</h2><p>El body requiere <code>email</code> y <code>password</code>. El email debe tener un formato válido y la contraseña debe contener al menos 8 caracteres. No envíes otros campos.</p>'
      + code(JSON.stringify({email: 'usuario@comercio.com', password: '<contraseña del usuario>'}, null, 2))
      + '<h2>Campos de la respuesta</h2>' + table(['Campo', 'Descripción'], rows([
        ['idToken', 'Token de sesión. Se envía en el header <code>Authorization</code> de las APIs que lo requieren.'],
        ['accessToken', 'Token de acceso.'],
        ['refreshToken', 'Token para renovar la sesión.'],
        ['expiresIn', 'Vigencia de la sesión en segundos.'],
        ['apiKey', 'Clave de acceso a las APIs de Datafast del ambiente. Se envía en el header <code>x-api-key</code> de las APIs que la requieren.'],
        ['createdAt', 'Fecha y hora de creación de la sesión.'],
        ['forceChangePassword', '<code>true</code> cuando debes cambiar la contraseña antes de continuar. En ese caso la respuesta no incluye <code>idToken</code>, <code>accessToken</code>, <code>refreshToken</code> ni <code>createdAt</code>.']
      ]))
      + notice('apiKey y x-df-key', 'El <code>apiKey</code> de esta respuesta es diferente del <code>x-df-key</code> entregado por Datafast. No se pueden intercambiar.')
      + '<h2>Errores de autorización</h2>' + table(['Situación', 'Resultado'], authorizationErrors.login)
      + '<p>Si recibes un rechazo, verifica el ambiente, el <code>x-df-key</code> y el <code>Origin</code> enviado. Si el problema continúa, repórtalo a Datafast indicando ambiente, fecha y hora, sin incluir la credencial.</p>'
      + '<h2>Errores del login</h2>' + table(['Código', 'Descripción', 'Acción recomendada'], [
        ['<code>USER008</code>', 'Credenciales inválidas.', 'Verifica el email y la contraseña. Si el problema continúa, repórtalo a Datafast indicando ambiente, fecha y hora. No reintentes en bucle.']
      ])
      + '<p>El cuerpo del error incluye los campos <code>code</code> y <code>message</code>.</p>'
      + '<p>Si envías una contraseña incorrecta varias veces seguidas, el acceso puede bloquearse temporalmente. No reintentes el login automáticamente.</p>';
  }
  if(key === 'terminal') {
    return '<h2>Headers</h2>' + table(['Header', 'Descripción'], rows([
        ['Authorization', 'El <code>idToken</code> de la respuesta del login, tal cual y sin el prefijo <code>Bearer</code>.'],
        ['x-api-key', 'El <code>apiKey</code> de la respuesta del login.'],
        ['Content-Type', '<code>application/json</code>']
      ]))
      + '<p>Esta solicitud no usa <code>x-df-key</code> ni <code>Origin</code>.</p>'
      + '<h2>Body</h2><p>Envía un objeto JSON vacío. El comercio se identifica con tu sesión; no envíes <code>ruc</code> ni otros campos.</p>'
      + code('{}')
      + '<h2>Campos de la respuesta</h2>' + table(['Campo', 'Descripción'], rows([
        ['tid', 'Identificador de la terminal. Envíalo en <code>initialize()</code>; comienza con el prefijo <code>TP</code>.'],
        ['status', 'Estado de la terminal.']
      ]))
      + '<h2>Errores de autorización</h2>' + table(['Situación', 'Resultado'], authorizationErrors.terminal)
      + '<p>Si recibes un rechazo, vuelve a iniciar sesión y verifica los headers. Si el problema continúa, repórtalo a Datafast indicando ambiente, fecha y hora, sin incluir tokens ni contraseñas.</p>'
      + '<h2>Errores de la operación</h2>' + table(['Código', 'Descripción', 'Acción recomendada'], [
        ['<code>TRML001</code>', 'No fue posible obtener un TID.', 'Repórtalo a Datafast indicando ambiente, fecha y hora.'],
        ['<code>TRML004</code>', 'No se encontró un comercio para el usuario de la sesión.', 'Inicia sesión con el usuario titular del comercio y verifica que esté afiliado.'],
        ['<code>TRML005</code>', 'El comercio no tiene un subcomercio configurado.', 'Repórtalo a Datafast indicando ambiente, fecha y hora.']
      ])
      + '<p>El cuerpo del error incluye los campos <code>code</code> y <code>message</code>.</p>';
  }
  return '';
}
function renderApi(key, product) {
  const apiDefinitions = product.apis;
  const api = apiDefinitions[key];
  document.getElementById('breadcrumb-current').textContent = `${product.title} · APIs · ${api.title}`;
  if(!api.path || api.available === false) {
    article.innerHTML = intro('APIS DE INTEGRACIÓN', api.title, 'API en construcción. Disponible próximamente.')
      + notice('En construcción', 'Disponible próximamente.');
    return;
  }
  if(environment === 'prod') {
    article.innerHTML = intro('APIS DE INTEGRACIÓN', api.title, api.description)
      + `<div class="api-topline"><span class="method ${api.method === 'GET' ? 'get' : ''}">${api.method}</span><code>${escapeHtml(environments.prod + (api.path || '/…'))}</code></div>`
      + `<div class="api-tabs">${Object.entries(apiDefinitions).map(([id, def]) => `<a href="#productos/${product.id}/apis/${id}" ${id === key ? 'aria-current="page"' : ''}>${def.title}</a>`).join('')}</div>`
      + apiResponseSchema(key)
      + apiReference(key)
      + notice('Producción · Solo documentación', 'El probador de APIs está disponible únicamente en DEV, QA y UAT. No se solicitan credenciales ni se envían peticiones productivas desde esta wiki.')
      + '<button class="button primary" id="switch-to-uat" type="button">Probar en UAT →</button>';
    document.getElementById('switch-to-uat').addEventListener('click', () => routeToEnvironment('uat'));
    return;
  }
  article.innerHTML = intro('APIS DE INTEGRACIÓN',api.title,api.description) + `<div class="api-topline"><span class="method ${api.method === 'GET' ? 'get' : ''}">${api.method}</span><code id="endpoint-label">${escapeHtml(environments[environment] + (api.path || '/…'))}</code></div><div class="api-tabs">${Object.entries(apiDefinitions).map(([id, def]) => `<a href="#productos/${product.id}/apis/${id}" ${id === key ? 'aria-current="page"' : ''}>${def.title}</a>`).join('')}</div>${!api.path ? notice('Contrato pendiente', 'No se ha precargado un endpoint ni un request inventado. Completa los campos usando el contrato proporcionado por Datafast.') : ''}${key === 'terminal' ? notice('Crea una terminal solo si necesitas un TID nuevo', 'Cada solicitud exitosa crea una terminal nueva. Si ya tienes un <code>tid</code>, úsalo y no repitas la solicitud.') : ''}<div class="try-panel"><div class="try-header"><h2>Probar esta API</h2><span class="env-badge">${environment.toUpperCase()}</span></div><form id="api-form" class="try-form"><div class="field"><label for="api-path">Ruta del endpoint</label><input id="api-path" required value="${api.path}" ${key === 'login' ? 'readonly' : ''} placeholder="/ruta/proporcionada/por/datafast" autocomplete="off" spellcheck="false"><small>Base: ${environments[environment]}</small></div><div class="field ${key !== 'login' ? 'token-field' : ''}" ${key !== 'login' ? 'hidden' : ''}><label for="api-secret">${key === 'login' ? 'Credencial · x-df-key' : 'Token · Authorization'}</label><div class="input-row"><input id="api-secret" type="password" ${key === 'login' ? 'required' : ''} autocomplete="off" spellcheck="false" placeholder="${key === 'login' ? 'Ingresa tu credencial de este ambiente' : 'Pega el token obtenido en el login'}"><button class="button secondary" type="button" id="show-secret" aria-label="Mostrar credencial" aria-pressed="false">Mostrar</button></div><small>Solo se conserva en memoria durante esta sesión. Al cambiar de ambiente se elimina el token.</small></div>${key === 'login' ? '<div class="field"><label for="api-email">Email · usuario de TenTén</label><input id="api-email" type="email" required autocomplete="off" spellcheck="false" placeholder="usuario@comercio.com"></div><div class="field"><label for="api-password">Contraseña · usuario de TenTén</label><div class="input-row"><input id="api-password" type="password" required minlength="8" autocomplete="off" spellcheck="false" placeholder="Ingresa tu contraseña"><button class="button secondary" type="button" id="show-password" aria-label="Mostrar contraseña" aria-pressed="false">Mostrar</button></div><small>Solo se conserva en memoria durante esta sesión. No se guarda.</small></div>' : ''}${key !== 'login' ? '<p id="token-note" class="token-note"></p>' : ''}${key === 'terminal' ? '<div class="field"><label for="terminal-confirm"><input id="terminal-confirm" type="checkbox"> Entiendo que se creará una terminal nueva</label></div>' : ''}<div class="field body-editor" ${api.method === 'GET' || key === 'login' ? 'hidden' : ''}><label for="api-body">Body · application/json</label><textarea id="api-body" spellcheck="false" ${key === 'login' || key === 'terminal' ? 'readonly' : ''}>{}</textarea></div><div class="field-title">Vista previa del request</div><pre class="request-preview" id="request-preview"></pre><div class="actions"><button id="send-request" type="submit" class="button primary">Enviar petición →</button><button id="copy-curl" type="button" class="button secondary">Copiar cURL</button><button id="cancel-request" type="button" class="button secondary" hidden>Cancelar</button></div><p id="request-error" class="request-error" role="alert" hidden></p><p class="api-note">Las peticiones salen directamente desde tu navegador. Si el backend no permite CORS para este sitio, puedes probar el cURL en tu terminal o Postman.</p></form><div class="response"><div class="response-bar"><strong>Respuesta</strong><span id="response-meta">Sin ejecutar</span></div><div id="response-empty" class="response-empty">La respuesta aparecerá aquí cuando envíes una petición.</div><pre id="response-body" hidden></pre></div></div>${apiResponseSchema(key)}${apiReference(key)}`;
  const form = document.getElementById('api-form');
  const pathField = document.getElementById('api-path');
  const secret = document.getElementById('api-secret');
  const emailField = document.getElementById('api-email');
  const passwordField = document.getElementById('api-password');
  const terminalConfirm = document.getElementById('terminal-confirm');
  const body = document.getElementById('api-body');
  const errorBox = document.getElementById('request-error');
  if(key !== 'login') document.getElementById('token-note').textContent=authorizationToken ? 'Sesión lista. La autorización se aplica automáticamente.' : 'Inicia sesión en Login para probar esta API.';
  async function buildRequest() {
    const url = apiUrl(pathField.value.trim());
    const headers = {Accept:'application/json'};
    if(api.method !== 'GET') headers['Content-Type']='application/json';
    let payload;
    if(key === 'login') {
      if(!secret.value.trim()) throw new Error('Ingresa la credencial x-df-key.');
      if(!emailField.value.trim() || !passwordField.value) throw new Error('Ingresa el email y la contraseña del usuario de TenTén.');
      headers['x-df-key']=secret.value.trim();
      payload=JSON.stringify({email:emailField.value.trim(),password:passwordField.value});
    } else {
      if(!authorizationToken) throw new Error('Primero inicia sesión en Login.');
      if(!sessionApiKey) throw new Error('La sesión no incluyó apiKey. Vuelve a iniciar sesión en Login.');
      // El idToken se envía tal cual, sin el prefijo Bearer.
      headers.Authorization=authorizationToken.replace(/^Bearer\s+/i,'');
      headers['x-api-key']=sessionApiKey;
      payload=api.method === 'GET' ? undefined : JSON.stringify(JSON.parse(body.value));
    }
    return {url,headers,payload};
  }
  function preview() {
    const path=pathField.value.trim();
    document.getElementById('endpoint-label').textContent=environments[environment]+(path || '/…');
    document.getElementById('request-preview').textContent=`${api.method} ${environments[environment]}${path || '/…'}\n${api.method !== 'GET' ? 'Content-Type: application/json\n' : ''}${key === 'login' ? 'x-df-key: ••••••••' : 'Authorization: ••••••••\nx-api-key: ••••••••'}${api.method !== 'GET' && key !== 'login' && body.value.trim() !== '{}' ? '\n\n'+body.value : ''}`;
    document.getElementById('send-request').disabled=!path || (key === 'login' ? !secret.value.trim() || !emailField.value.trim() || !passwordField.value : !authorizationToken || (key === 'terminal' && !terminalConfirm.checked));
  }
  function showError(message) {errorBox.textContent=message;errorBox.hidden=false;}
  pathField.addEventListener('input',preview);secret.addEventListener('input',preview);body.addEventListener('input',preview);
  emailField?.addEventListener('input',preview);passwordField?.addEventListener('input',preview);terminalConfirm?.addEventListener('change',preview);
  document.getElementById('show-secret').addEventListener('click',e=>{const visible=secret.type==='password';secret.type=visible?'text':'password';e.currentTarget.textContent=visible?'Ocultar':'Mostrar';e.currentTarget.setAttribute('aria-pressed',String(visible));});
  document.getElementById('show-password')?.addEventListener('click',e=>{const visible=passwordField.type==='password';passwordField.type=visible?'text':'password';e.currentTarget.textContent=visible?'Ocultar':'Mostrar';e.currentTarget.setAttribute('aria-pressed',String(visible));});
  document.getElementById('cancel-request').addEventListener('click',()=>requestController?.abort());
  document.getElementById('copy-curl').addEventListener('click',async e=>{
    const copyButton = e.currentTarget;
    errorBox.hidden=true;
    try {
      const req=await buildRequest();const quote=v=>"'"+v.replace(/'/g,"'\\''")+"'";
      let curl=`curl --request ${api.method} ${quote(req.url)}`;
      for(const [header,value] of Object.entries(req.headers)) curl+=` \\\n  --header ${quote(header+': '+value)}`;
      if(req.payload !== undefined) curl+=` \\\n  --data-raw ${quote(req.payload)}`;
      await navigator.clipboard.writeText(curl);copyButton.textContent='Copiado';setTimeout(()=>{if(copyButton.isConnected)copyButton.textContent='Copiar cURL';},1800);
    } catch(error){showError(error instanceof SyntaxError ? 'El body debe ser un JSON válido.' : error.message);}
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();errorBox.hidden=true;
    if(key === 'terminal' && !terminalConfirm.checked){showError('Confirma que se creará una terminal nueva.');return;}
    let req;try{req=await buildRequest();}catch(error){showError(error instanceof SyntaxError ? 'El body debe ser un JSON válido.' : error.message);return;}
    const current=++generation;const controller=new AbortController();requestController=controller;
    const button=document.getElementById('send-request'),cancel=document.getElementById('cancel-request');
    button.disabled=true;button.textContent='Enviando…';cancel.hidden=false;
    const started=performance.now();
    try {
      const response=await fetch(req.url,{method:api.method,headers:req.headers,body:req.payload,signal:controller.signal,credentials:'omit',redirect:'error',cache:'no-store'});
      const raw=await response.text();if(current!==generation)return;
      const elapsed=Math.round(performance.now()-started);let parsed;
      try{parsed=JSON.parse(raw);}catch{parsed=null;}
      document.getElementById('response-meta').innerHTML=`<span class="http-badge ${response.ok?'':'error'}">HTTP ${response.status}</span> · ${elapsed} ms`;
      const output=document.getElementById('response-body');output.textContent=parsed!==null?JSON.stringify(parsed,(name,value)=> /^(idToken|accessToken|refreshToken|apiKey)$/i.test(name) ? '[oculto]' : value,2):(raw || '(Sin contenido)');output.hidden=false;document.getElementById('response-empty').hidden=true;
      if(key==='login' && response.ok && parsed){
        const token=parsed.idToken || parsed.data?.idToken || parsed.body?.idToken;
        // Un login sin tokens (forceChangePassword) no deja ninguna sesión previa activa.
        authorizationToken=typeof token==='string' ? token : '';
        sessionApiKey=typeof parsed.apiKey==='string' ? parsed.apiKey : '';
        if(parsed.forceChangePassword===true) showError('Debes cambiar la contraseña antes de continuar. La respuesta no incluye tokens.');
      }
      if(key==='terminal' && response.ok) terminalConfirm.checked=false;
    } catch(error) {
      if(current!==generation)return;
      document.getElementById('response-meta').textContent=error.name==='AbortError'?'Cancelada':'Sin respuesta HTTP';
      showError(error.name==='AbortError'?'Petición cancelada.':'No se pudo leer la respuesta. Revisa la conexión y CORS del backend. Puedes copiar el cURL para probar fuera del navegador.');
    } finally {
      if(current===generation){button.textContent='Enviar petición →';cancel.hidden=true;requestController=null;preview();}
    }
  });
  preview();
}
function wireDownload() {
  document.getElementById('download-form').addEventListener('submit',event=>{
    event.preventDefault();const version=document.getElementById('artifact-version').value.trim();
    if(!/^\d+\.\d+\.\d+(?:-ALPHA)?$/.test(version)) {
      document.getElementById('download-result').textContent='Ingresa una versión válida, por ejemplo 1.39.54 o 1.39.54-ALPHA.';
      return;
    }
    const file=`datafast-commerce-payment-sdk-${version}.aar`;
    const path=/ALPHA/i.test(version)?'alpha/':'';
    const url=`https://d3qduyc2dlz2jg.cloudfront.net/datafast-commerce-payment-sdk/${path}${encodeURIComponent(file)}`;
    const result=document.getElementById('download-result');result.replaceChildren();
    const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=file;result.append(a);
    a.click();
  });
}
function initializeSearch() {
  const input = document.getElementById('wiki-search');
  const panel = document.getElementById('search-results');
  const links = document.getElementById('search-links');
  const status = document.getElementById('search-status');
  const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const entries = productRegistry.all().flatMap(product => product.sections.map(section => {
    const container = document.createElement('div');
    const api = section.api && product.apis[section.api];
    container.innerHTML = api ? api.description + apiReference(section.api) + apiResponseSchema(section.api) : productPageFactories[section.template](product);
    container.querySelectorAll('pre, .actions, .reference-members').forEach(node => node.remove());
    return {title: section.title, product: product.title, hash: `#productos/${product.id}/${section.id}`, text: container.textContent.replace(/\s+/g, ' ').trim()};
  }));
  const close = () => { panel.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  function search() {
    const query = normalize(input.value.trim());
    links.replaceChildren();
    if(query.length < 2) { close(); return; }
    const words = query.split(/\s+/);
    const results = entries.filter(entry => words.every(word => normalize(entry.title + ' ' + entry.text).includes(word)))
      .sort((a,b) => Number(normalize(b.title).includes(query)) - Number(normalize(a.title).includes(query))).slice(0,8);
    status.textContent = results.length ? `${results.length} resultado${results.length === 1 ? '' : 's'}` : 'No se encontraron resultados. Prueba con otra palabra.';
    for(const entry of results) {
      const link = document.createElement('a'); link.href = entry.hash;
      const title = document.createElement('strong'); title.textContent = entry.title;
      const product = document.createElement('small'); product.textContent = entry.product;
      const summary = document.createElement('span');
      const position = normalize(entry.text).indexOf(words[0]);
      const start = Math.max(0, position - 35);
      summary.textContent = (start ? '…' : '') + entry.text.slice(start,start + 140) + (entry.text.length > start + 140 ? '…' : '');
      link.append(product, title, summary); link.addEventListener('click',close); links.append(link);
    }
    panel.hidden = false; input.setAttribute('aria-expanded','true');
  }
  input.addEventListener('input',search);
  input.addEventListener('focus',search);
  input.addEventListener('keydown',event => {
    if(event.key === 'Escape') close();
    if(event.key === 'ArrowDown' && links.firstElementChild) {event.preventDefault();links.firstElementChild.focus();}
    if(event.key === 'Enter' && !panel.hidden && links.firstElementChild) {event.preventDefault();links.firstElementChild.click();}
  });
  panel.addEventListener('keydown',event => {
    const current = document.activeElement;
    if(event.key === 'Escape') {close();input.focus();close();}
    if(event.key === 'ArrowDown' && current.nextElementSibling) {event.preventDefault();current.nextElementSibling.focus();}
    if(event.key === 'ArrowUp') {event.preventDefault();(current.previousElementSibling || input).focus();}
  });
  document.addEventListener('click',event => {if(!event.target.closest('.wiki-search'))close();});
  document.addEventListener('keydown',event => {if((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'){event.preventDefault();input.focus();}});
  window.addEventListener('hashchange',close);
}
initializeSearch();
// GitHub Pages sirve rutas profundas mediante 404.html y esta normalización.
history.replaceState({environment},'',`${siteBase}${environment}${location.hash || '#inicio'}`);
envSelect.addEventListener('change',()=>routeToEnvironment(envSelect.value));
window.addEventListener('hashchange',()=>{render();document.getElementById('sidebar').classList.remove('open');document.getElementById('menu').setAttribute('aria-expanded','false');});
window.addEventListener('popstate',()=>{const match=location.pathname.match(/\/(dev|qa|uat|prod)(?:\/|$)/);const restored=match?.[1] || 'uat';if(restored!==environment){authorizationToken='';sessionApiKey='';environment=restored;}render();});
document.getElementById('menu').addEventListener('click',e=>{const open=document.getElementById('sidebar').classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',String(open));});
render();
})();
