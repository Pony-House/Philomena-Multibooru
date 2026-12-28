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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · **🇵🇹 Português (Portugal)** · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

Boas-vindas ao **Philomena Multi-Booru**! Junte o Derpibooru e outros sítios baseados no Philomena numa galeria personalizável. Pesquise em vários boorus, acompanhe os seus artistas favoritos e veja obras de alta qualidade sem mudar de separador.

## Documentação para agentes

Consulte [AGENTS.md](../AGENTS.md) para conhecer a estrutura do código. Para explorar o projeto, comece pelo índice [llms.txt](../public/llms.txt) e pelo guia do produto [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Funcionalidades principais

- Ligue vários boorus e alterne entre eles.
- Pesquise em vários sítios em simultâneo. A cache local mantém a paginação.
- O leitor Vidstack permite a reprodução automática, a repetição e o arranque sem som.
- Altere as cores, os estilos de texto e os símbolos de interação no editor de temas.
- Se preferir, abra imagens, leia comentários e consulte perfis na aplicação.

## 🚧 Limitações da API do Philomena

A aplicação depende das APIs públicas do Philomena. Só posso adicionar funcionalidades que a API oferece. À medida que ela evoluir, farei o possível para incorporar as novidades!

## 🔒 Privacidade e segurança em primeiro lugar

As pesquisas seguem diretamente para os boorus selecionados. Os endereços dos pedidos podem incluir termos de pesquisa e chaves de API. As imagens e os vídeos podem vir de servidores externos. Oculte as credenciais antes de partilhar registos ou capturas de ecrã.

- O navegador guarda registos de pesquisa e preferências em IndexedDB (JsStore) e localStorage. Ajuste a cache de imagens (Service Worker por predefinição) em **Definições → Aplicação e armazenamento**. Os limites predefinidos são 150 imagens e 32 MiB. [Armazenamento e privacidade](../public/project.md#storage-and-privacy)
- **[Biblioteca offline · OPFS](../public/project.md#offline-library-opfs)** — Guardar originais ao adicionar aos favoritos locais · Guardar offline · Guardar originais ao abrir (requer armazenamento persistente) · 100 MB / Sem limite da aplicação.
- As suas chaves de API ficam guardadas no navegador e a responsabilidade por protegê-las é sua. Cuide da segurança do navegador e do dispositivo e nunca partilhe dados exportados que contenham as suas chaves.

## 🚀 Primeiros passos

1. Clone o repositório e entre na respetiva pasta.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Instale as dependências.

```bash
yarn
```

3. Inicie o servidor de desenvolvimento com recarregamento automático.

```bash
yarn dev
```

4. Crie a versão otimizada para produção em `dist/`.

```bash
yarn build
```

### 🌐 Publicação

Publique o conteúdo de `dist/` na raiz do sítio através de HTTPS. Após a ativação, o service worker `dist/sw.js` gere as rotas. Configure o servidor para devolver `index.html` nos acessos diretos às rotas da aplicação. A compilação inclui `404.html` para o GitHub Pages.

### Ligar um booru

Em **Definições → Contas**, introduza o URL de um booru de confiança. Deixe a chave de API em branco para acesso anónimo ou utilize uma chave fornecida pelo sítio. Selecione **Guardar conta**. Para alterar o idioma, aceda a **Definições → Aplicação e armazenamento → Idioma**.

## 🛠️ Tecnologias

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (interface para IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Como contribuir

Contribua com ilustrações originais para substituir as imagens geradas por IA no projeto.

## 🦄 Mensagem à equipa do Philomena

Podem copiar, adaptar ou integrar qualquer parte deste projeto na versão oficial do Philomena. Os créditos são facultativos, mas agradeço muito a referência!

---

Desfrute da galeria! Para comunicar problemas ou sugerir funcionalidades compatíveis com a API, utilize o GitHub. [Abrir uma questão](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 O [Gemini](https://gemini.google.com), assistente de IA da Google, escreveu o README original com base na estrutura do projeto e nas descrições do autor. Agradecemos correções e sugestões!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Feito com um bocadinho de amor! 🍮

</div>
