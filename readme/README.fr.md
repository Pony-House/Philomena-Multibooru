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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · **🇫🇷 Français** · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

Bienvenue sur **Philomena Multi-Booru** ! Regroupez Derpibooru et d’autres sites basés sur Philomena dans une galerie personnalisable. Lancez une recherche sur plusieurs boorus, suivez vos artistes préférés et admirez leurs œuvres en haute qualité sans multiplier les onglets.

## Documentation pour les agents

Consultez [AGENTS.md](../AGENTS.md) pour vous repérer dans le code. Pour découvrir le projet, commencez par l’index [llms.txt](../public/llms.txt) et le guide du produit [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Fonctions principales

- Connectez plusieurs boorus et passez de l’un à l’autre.
- Recherchez des images sur plusieurs sites. Le cache local conserve la pagination.
- Réglez la lecture automatique, la boucle et le démarrage sans son dans le lecteur Vidstack.
- Personnalisez les couleurs, le style du texte et les symboles d’interaction dans l’éditeur de thèmes.
- Vous pouvez ouvrir les images, lire les commentaires et consulter les profils dans l’application.

## 🚧 Limites de l’API Philomena

L’application dépend des API publiques de Philomena. Je peux uniquement intégrer les fonctions prises en charge et ferai de mon mieux pour en ajouter au fil des évolutions de l’API.

## 🔒 Priorité à la confidentialité et à la sécurité

Les recherches sont envoyées directement aux boorus sélectionnés. Les URL peuvent contenir vos recherches et vos clés API. Des serveurs externes peuvent fournir les images et vidéos. Masquez vos identifiants avant de partager des journaux ou des captures d’écran.

- Le navigateur conserve les recherches et les préférences dans IndexedDB (JsStore) et localStorage. Réglez le cache d’images (Service Worker par défaut) dans **Paramètres → Application et stockage**. Les limites par défaut sont de 150 images et 32 MiB. [Stockage et confidentialité](../public/project.md#storage-and-privacy)
- **[Bibliothèque hors ligne · OPFS](../public/project.md#offline-library-opfs)** — Enregistrer les originaux lors de l’ajout aux favoris locaux · Enregistrer hors ligne · Enregistrer à l’ouverture (stockage persistant requis) · 100 MB / Sans limite applicative.
- Vos clés sont enregistrées dans votre navigateur. Leur sécurité relève de votre responsabilité. Protégez votre appareil et votre navigateur et ne partagez jamais d’export contenant vos clés.

## 🚀 Premiers pas

1. Clonez le dépôt et ouvrez son répertoire.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Installez les dépendances.

```bash
yarn
```

3. Lancez le serveur de développement avec rechargement automatique.

```bash
yarn dev
```

4. Générez la version optimisée pour la production dans `dist/`.

```bash
yarn build
```

### 🌐 Déploiement

Publiez le contenu de `dist/` à la racine du site en HTTPS. Une fois actif, le service worker `dist/sw.js` gère les routes. Configurez le serveur pour renvoyer `index.html` lors des accès directs aux routes de l’application. La compilation inclut `404.html` pour GitHub Pages.

### Connecter un booru

Dans **Paramètres → Comptes**, saisissez l’URL d’un booru de confiance. Laissez la clé API vide pour un accès anonyme ou utilisez une clé fournie par le site. Cliquez sur **Enregistrer le compte**. Changez de langue dans **Paramètres → Application et stockage → Langue**.

## 🛠️ Technologies

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (interface pour IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Contribuer

Proposez des illustrations originales pour remplacer les images générées par IA.

## 🦄 Message à l’équipe de Philomena

Vous pouvez copier, adapter ou intégrer toute partie de ce projet dans la version officielle de Philomena. La mention de mon nom est facultative et me ferait très plaisir !

---

Bonne visite ! Signalez les problèmes ou proposez des fonctionnalités compatibles avec l’API sur GitHub. [Ouvrir un ticket](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 [Gemini](https://gemini.google.com), l’assistant IA de Google, a rédigé le README initial à partir de la structure du projet et des descriptions de l’auteur. Vos corrections et suggestions sont les bienvenues !

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Avec un peu d’amour ! 🍮

</div>
