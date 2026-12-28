<div align="center">
<img src="../img/logo/original/transparent.png" height="300" alt="Philomena Multi-Booru" />
<p>
    <a href="https://www.patreon.com/JasminDreasond"><img src="https://img.shields.io/badge/donate-patreon-F96854.svg?logo=patreon" alt="Patreon" /></a>
    <a href="https://ko-fi.com/jasmindreasond"><img src="https://img.shields.io/badge/donate-ko%20fi-29ABE0.svg?logo=ko-fi" alt="Ko-Fi" /></a>
    <a href="https://chain.so/address/BTC/bc1qnk7upe44xrsll2tjhy5msg32zpnqxvyysyje2g"><img src="https://img.shields.io/badge/donate-bitcoin-F7931A.svg?logo=bitcoin" alt="Bitcoin" /></a>
    <a href="https://chain.so/address/LTC/ltc1qchk520v4u8334n5dntmgeja55gc5g5rrkgpd4f"><img src="https://img.shields.io/badge/donate-litecoin-345D9D.svg?logo=litecoin" alt="Litecoin" /></a>
</p>
</div>

# Philomena Multi-Booru 🦄

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · **🇪🇸 Español** · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

¡Te damos la bienvenida a **Philomena Multi-Booru**! Reúne Derpibooru y otros sitios basados en Philomena en una galería personalizable. Busca en varios boorus, sigue a tus artistas favoritos y disfruta de obras de alta calidad sin cambiar de pestaña.

## Documentación para agentes

Consulta [AGENTS.md](../AGENTS.md) para orientarte en el código. Para conocer el proyecto, empieza por el índice [llms.txt](../public/llms.txt) y la guía del producto [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Funciones principales

- Conecta varios boorus y alterna entre ellos.
- Busca en varios sitios a la vez. La caché local conserva la paginación.
- Configura la reproducción automática, el bucle y el inicio sin sonido en el reproductor Vidstack.
- Personaliza colores, estilos de texto y símbolos de interacción con el editor de temas.
- Si lo prefieres, abre imágenes, lee comentarios y explora perfiles sin salir de la aplicación.

## 🚧 Limitaciones de la API de Philomena

La aplicación depende de la API pública de Philomena. Solo puedo integrar funciones compatibles e intentaré añadirlas a medida que evolucione la API.

## 🔒 Privacidad y seguridad ante todo

Las búsquedas se envían directamente a los boorus seleccionados. Las URL de las solicitudes pueden incluir consultas y claves de API. Las imágenes y los vídeos pueden proceder de servidores externos. Oculta las credenciales antes de compartir registros o capturas de pantalla.

- El navegador guarda registros de búsqueda y preferencias en IndexedDB (JsStore) y localStorage. Ajusta la caché de imágenes (Service Worker de forma predeterminada) en **Ajustes → Aplicación y almacenamiento**. Los límites predeterminados son 150 imágenes y 32 MiB. [Almacenamiento y privacidad](../public/project.md#storage-and-privacy)
- **[Biblioteca sin conexión · OPFS](../public/project.md#offline-library-opfs)** — Guardar originales al añadir a favoritos locales · Guardar sin conexión · Guardar originales al abrir (requiere almacenamiento persistente) · 100 MB / Sin límite de la aplicación.
- Las claves se guardan en tu navegador. Tú eres responsable de protegerlas. Cuida la seguridad del dispositivo y el navegador y nunca compartas exportaciones con claves.

## 🚀 Primeros pasos

1. Clona el repositorio y entra en su directorio.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Instala las dependencias.

```bash
yarn
```

3. Inicia el servidor de desarrollo con recarga automática.

```bash
yarn dev
```

4. Genera la versión optimizada para producción en `dist/`.

```bash
yarn build
```

### 🌐 Despliegue

Publica el contenido de `dist/` en la raíz del sitio mediante HTTPS. Una vez activo, el service worker `dist/sw.js` gestiona las rutas. Configura el servidor para devolver `index.html` al abrir directamente una ruta de la aplicación. La compilación incluye `404.html` para GitHub Pages.

### Conectar un booru

En **Ajustes → Cuentas**, introduce la URL de un booru de confianza. Deja la clave de API en blanco para el acceso anónimo o usa una clave del sitio. Pulsa **Guardar cuenta**. Cambia el idioma en **Ajustes → Aplicación y almacenamiento → Idioma**.

## 🛠️ Tecnologías

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (interfaz para IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Cómo contribuir

Aporta ilustraciones originales para sustituir las imágenes generadas por IA.

## 🦄 Mensaje al equipo de Philomena

Podéis copiar, adaptar o incorporar cualquier parte del proyecto a la versión oficial de Philomena. Los créditos son opcionales, ¡pero me haría mucha ilusión recibirlos!

---

¡Disfruta de la galería! Usa GitHub para comunicar problemas o sugerir funciones compatibles con la API. [Abrir una incidencia](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 [Gemini](https://gemini.google.com), el asistente de IA de Google, redactó el README original a partir de la estructura del proyecto y las descripciones del autor. ¡Agradecemos las correcciones y sugerencias!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

¡Hecho con un poquito de amor! 🍮

</div>
