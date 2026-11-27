# Iya-chan 🧡 — mascota de escritorio

Una chica pixel-art que vive encima de tus ventanas y se viste a juego con tu fondo de pantalla. Le escribes en la barrita, te contesta en un bocadillo, y toda la charla se guarda en **una única conversación** continua.

## Puesta en marcha (5 minutos)

1. Instala **Node.js LTS** desde https://nodejs.org (si no lo tienes ya).
2. Descomprime esta carpeta y:
   - **Windows:** doble clic en `iniciar.bat`
   - **Mac / Linux:** en una terminal, `./iniciar.sh`
   (La primera vez descarga Electron, tarda un poco.)
3. Te preguntará con qué IA funcionar:

| Servicio | Precio | Qué necesitas |
|---|---|---|
| **Gemini** | Gratis, con límites | Clave de https://aistudio.google.com (sin tarjeta; en el plan gratis Google puede usar tus mensajes) |
| **Groq** | Gratis, con límites | Clave de https://console.groq.com |
| **OpenRouter** | Gratis (modelos «:free») | Clave de https://openrouter.ai/keys |
| **Cerebras** | Gratis, con límites | Clave de https://cloud.cerebras.ai |
| **Mistral** | Gratis, con límites | Clave de https://console.mistral.ai (el plan gratis puede entrenar con tus mensajes) |
| **Ollama** | Gratis e ilimitado, en tu PC | https://ollama.com + `ollama pull gemma3:4b` |
| **LM Studio** | Gratis, en tu PC | https://lmstudio.ai, carga un modelo y activa el servidor local |
| **Claude** | De pago | Clave de https://console.anthropic.com |
| **ChatGPT** | De pago | Clave de https://platform.openai.com |
| **DeepSeek** | De pago (muy barato) | Clave de https://platform.deepseek.com |
| **Otro** | — | Cualquier servicio compatible con OpenAI: `/personalizado URL MODELO [CLAVE]` |

Con clic derecho → *Modelo* puedes elegir entre los modelos que ofrece cada servicio.

Las claves se guardan cifradas en tu equipo. Puedes cambiar de proveedor cuando quieras con clic derecho → *Proveedor de IA*; la conversación se mantiene.

## Cómo se usa

| Acción | Qué pasa |
|---|---|
| Escribir en la barra + Enter | Le preguntas algo; piensa (mano en la barbilla) y contesta |
| ✕ en el bocadillo | Cierra el último mensaje |
| Clic en ella | Da un saltito y muestra/oculta la barra |
| Arrastrarla | La coges por la sudadera como a un gatito: patalea, se balancea y al soltarla cae al suelo |
| Sacudirla mucho mientras la llevas | Acaba mareada 😵 |
| Mover el ratón de lado a lado sobre su cabeza | Caricias ❤ |
| Clic derecho | Menú: ver la conversación entera, borrarla, proveedor de IA, cambiar clave, iniciar con el ordenador, salir |
| `Ctrl+Shift+Espacio` | Escribirle desde cualquier sitio |
| `/borrar`, `/proveedor`, `/key`, `/personalizado`, `/cumple DD-MM`, `/fiesta nombre`, `/ayuda` | Comandos en la barra |

Cuando no le haces caso tiene su vida: se sienta balanceando los pies, se toma un té, se come un onigiri, lee un libro, juega a la consola, baila, hace pompas de chicle, estornuda, da vueltas, tararea, se estira, te sigue con la mirada, se aburre y da golpecitos con el pie… y si pasan un par de minutos se queda dormida (de noche, con gorro). Mientras piensa una respuesta, a veces se pone la mano en la barbilla y a veces saca un portátil y teclea. Si su respuesta es graciosa, se ríe.

## Fiestas

Se disfraza sola según la fecha: bruja en Halloween (y vuela en escoba), Papá Noel en Navidad (con nieve y regalos), gorro de fiesta y las uvas en Nochevieja, corona en Reyes, corazones en San Valentín, antifaz en Carnaval, orejas de conejo en Pascua, corona de flores en mayo y gafas de sol en verano. Dile tu cumpleaños con `/cumple 25-12` y ese día se pone de fiesta y sopla una tarta. Para probar un disfraz: `/fiesta halloween` (y `/fiesta auto` para volver).

## Colores a juego con tu escritorio

Iya-chan mira tu fondo de pantalla y, en KDE, también tu esquema de colores (acento, ventanas y panel). Con un tema oscuro lleva sudadera negra y el bocadillo copia los colores de tus ventanas. Del fondo saca: el tono principal le tiñe el pelo, el segundo los lazos, los zapatos y los ojos, los oscuros la falda, y el bocadillo combina con todo. Si el fondo es casi gris, usa el color de acento de Windows o macOS. Si cambias el fondo, ella se actualiza sola en unos minutos (o al momento con clic derecho → *Colores* → *Actualizar con el fondo actual*). Ahí mismo puedes volver a los colores clásicos (terracota).

Funciona en Windows, macOS y Linux con GNOME. En macOS, los fondos dinámicos (.heic) pueden no leerse; en ese caso usa el color de acento.

## Dónde se guarda todo

En la carpeta de datos de la app (clic derecho → *Abrir carpeta de datos*):

- `conversacion.json` — toda la conversación
- `config.json` — ajustes y las claves (cifradas con el llavero del sistema cuando está disponible)

En `config.json` puedes cambiar:
- `models` — para cambiar el modelo de un proveedor, p. ej. `"models": { "ollama": "qwen3.5:4b", "gemini": "gemini-3.6-flash" }`. Por defecto: Gemini `gemini-3.5-flash-lite`, Groq `llama-3.3-70b-versatile`, Ollama `gemma3:4b`, Anthropic `claude-haiku-5-5`.
- `contextMessages` — cuántos mensajes recientes recuerda en cada pregunta (40 por defecto; todo se guarda igualmente).
- `hotkey` — el atajo global.

## Instaladores para Windows y Mac

El proyecto trae un proceso de GitHub Actions (`.github/workflows/instaladores.yml`) que crea los instaladores gratis en ordenadores Windows, Mac y Linux de GitHub:

1. Sube esta carpeta a un repositorio de GitHub.
2. Pestaña **Actions** → **Crear instaladores** → **Run workflow**.
3. A los ~5 minutos, abre la ejecución y descarga los archivos de la sección **Artifacts**:
   - `iya-chan-windows`: `Iya-chan-…-win-x64.exe` (instalador) y `Iya-chan-…-portable.exe` (sin instalar).
   - `iya-chan-mac`: `Iya-chan-…-mac-universal.dmg` (Mac con Intel y con Apple Silicon).
   - `iya-chan-linux`: `Iya-chan-…-linux-x86_64.AppImage`.

Si creas una etiqueta (`git tag v1.0.0 && git push --tags`), además publica una *Release* con los tres archivos, con un enlace fácil de compartir.

**Los instaladores no van firmados** (firmar cuesta dinero), así que la primera vez:
- **Windows:** SmartScreen dirá «Windows protegió su PC» → *Más información* → *Ejecutar de todas formas*.
- **Mac:** si dice que «está dañada» o que «no se puede abrir», arrastra la app a Aplicaciones y ejecuta en Terminal `xattr -cr /Applications/Iya-chan.app`, o clic derecho → *Abrir* → *Abrir*.

## Notas

- Con Gemini, Ollama o Groq quien responde es ese modelo (no Claude); Iya-chan lo dice con sinceridad si le preguntas. La conversación vive en tu ordenador, no en claude.ai.
- Los límites gratuitos los decide cada proveedor y pueden cambiar; si se alcanzan, la mascota avisa y puedes esperar o cambiar de proveedor.
- **Linux con Wayland (p. ej. KDE Plasma):** Iya-chan funciona en Wayland nativo. Ahí una ventana no puede moverse sola, así que la arrastras por el cuerpo (la mueve KDE), no pasea ni cae, y para que esté siempre encima ella misma te ofrece crear una regla de ventana de KDE. La zona transparente de su ventana no deja pasar los clics.
- Si tu XWayland sí muestra ventanas de Electron, puedes lanzarla con `IYA_X11=1 electron ~/iya-chan` para tener arrastre por la sudadera, caída y paseos.
