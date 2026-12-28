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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · **🇧🇷 Português (Brasil)** · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

Boas-vindas ao **Philomena Multi-Booru**! Reúna o Derpibooru e outros sites baseados no Philomena em uma galeria personalizável. Pesquise em vários boorus, acompanhe seus artistas favoritos e veja obras em alta qualidade sem ficar trocando de aba.

## Documentação para agentes

Consulte [AGENTS.md](../AGENTS.md) para entender o código. Para conhecer o projeto, comece pelo índice [llms.txt](../public/llms.txt) e pelo guia do produto [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Recursos principais

- Conecte vários boorus e alterne entre eles.
- Pesquise em vários sites de uma só vez. O cache local preserva a paginação.
- O player Vidstack permite reprodução automática, repetição e início sem som.
- Personalize cores, estilos de texto e símbolos de interação no editor de temas.
- Abra imagens, leia comentários e explore perfis dentro do aplicativo, se preferir.

## 🚧 Limitações da API do Philomena

O aplicativo depende das APIs públicas do Philomena. Só posso adicionar recursos que a API oferece. À medida que ela evoluir, farei o possível para incorporar as novidades!

## 🔒 Privacidade e segurança em primeiro lugar

As pesquisas vão diretamente aos boorus selecionados. Os endereços das requisições podem conter os termos pesquisados e chaves de API. Imagens e vídeos podem vir de servidores externos. Oculte credenciais antes de compartilhar registros ou capturas de tela.

- O navegador salva registros de pesquisa e preferências em IndexedDB (JsStore) e localStorage. Ajuste o cache de imagens (Service Worker por padrão) em **Configurações → Aplicativo e armazenamento**. Os limites padrão são 150 imagens e 32 MiB. [Armazenamento e privacidade](../public/project.md#storage-and-privacy)
- **[Biblioteca offline · OPFS](../public/project.md#offline-library-opfs)** — Salvar originais ao adicionar aos favoritos locais · Salvar offline · Salvar originais ao abrir (requer armazenamento persistente) · 100 MB / Sem limite do aplicativo.
- Suas chaves de API ficam salvas no navegador e a responsabilidade por protegê-las é sua. Cuide da segurança do navegador e do dispositivo e nunca compartilhe dados exportados que contenham suas chaves.

## 🚀 Primeiros passos

1. Clone o repositório e entre na pasta.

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

4. Gere a versão otimizada para produção em `dist/`.

```bash
yarn build
```

### 🌐 Publicação

Publique o conteúdo de `dist/` na raiz do site via HTTPS. Após a ativação, o service worker `dist/sw.js` gerencia as rotas. Configure o servidor para entregar `index.html` em acessos diretos às rotas do aplicativo. O build inclui `404.html` para o GitHub Pages.

### Conectar um booru

Em **Configurações → Contas**, informe a URL de um booru confiável. Deixe a chave de API em branco para acesso anônimo ou use uma chave emitida pelo site. Selecione **Salvar conta**. Para mudar o idioma, acesse **Configurações → Aplicativo e armazenamento → Idioma**.

## 🛠️ Tecnologias

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (interface para IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Como contribuir

Contribua com artes originais para substituir as imagens geradas por IA no projeto.

## 🦄 Recado à equipe do Philomena

Fiquem à vontade para copiar, adaptar ou incorporar qualquer parte deste projeto ao Philomena oficial. Os créditos são opcionais, mas ficarei muito feliz em recebê-los!

---

Aproveite a galeria! Para relatar problemas ou sugerir recursos compatíveis com a API, use o GitHub. [Abrir uma issue](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 O [Gemini](https://gemini.google.com), assistente de IA do Google, escreveu o README original com base na estrutura do projeto e nas descrições do autor. Correções e sugestões são bem-vindas!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Feito com um pouquinho de amor! 🍮

</div>
