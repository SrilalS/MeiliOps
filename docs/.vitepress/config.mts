import { defineConfig } from "vitepress";

const repo = "https://github.com/SrilalS/MeiliOps";
const site = "https://srilals.github.io/MeiliOps/";
const siteDescription = "The admin console for self-hosted Meilisearch: a web app for a team with single sign-on and roles, or a small desktop app.";

export default defineConfig({
  title: "MeiliOps",
  description: siteDescription,
  // Served from GitHub Pages at https://srilals.github.io/MeiliOps/
  base: "/MeiliOps/",
  cleanUrls: true,
  lastUpdated: true,
  // So search engines find every page. Each page says what it is about in its own
  // frontmatter (`title`, `description`); the tags below repeat that for link previews.
  sitemap: { hostname: site },
  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: "/MeiliOps/logo.svg" }],
    ["meta", { name: "theme-color", content: "#ff5cb2" }],
    ["meta", { property: "og:site_name", content: "MeiliOps" }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:image", content: `${site}screenshots/documents.png` }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ],
  transformHead({ pageData }) {
    const path = pageData.relativePath.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "");
    const title = pageData.frontmatter.layout === "home" ? "MeiliOps: the admin console for self-hosted Meilisearch" : `${pageData.title} | MeiliOps`;
    return [
      ["link", { rel: "canonical", href: site + path }],
      ["meta", { property: "og:url", content: site + path }],
      ["meta", { property: "og:title", content: title }],
      ["meta", { property: "og:description", content: pageData.description || siteDescription }],
    ];
  },
  themeConfig: {
    logo: "/logo.svg",
    nav: [
      { text: "Guide", link: "/guide/getting-started", activeMatch: "/guide/" },
      { text: "Reference", link: "/reference/api-coverage", activeMatch: "/reference/" },
      { text: "Development", link: "/development/", activeMatch: "/development/" },
      { text: "Notes", link: "/notes/", activeMatch: "/notes/" },
      { text: "Download", link: `${repo}/releases/latest` },
    ],
    sidebar: {
      "/guide/": [
        {
          text: "Start here",
          items: [
            { text: "Getting started", link: "/guide/getting-started" },
            { text: "Connections", link: "/guide/connections" },
            { text: "Local instances", link: "/guide/local-instances" },
            { text: "Web hosting (Kubernetes)", link: "/guide/hosted" },
            { text: "Access for a team", link: "/guide/team-access" },
          ],
        },
        {
          text: "Working with indexes",
          items: [
            { text: "Documents", link: "/guide/documents" },
            { text: "Search playground", link: "/guide/search" },
            { text: "Schema", link: "/guide/schema" },
            { text: "Map", link: "/guide/map" },
            { text: "Index settings", link: "/guide/settings" },
          ],
        },
        {
          text: "Server administration",
          items: [
            { text: "Tasks and batches", link: "/guide/tasks" },
            { text: "API keys", link: "/guide/keys" },
            { text: "Operations", link: "/guide/operations" },
            { text: "Search features", link: "/guide/search-features" },
          ],
        },
        {
          text: "Help",
          items: [
            { text: "Appearance", link: "/guide/appearance" },
            { text: "Updates", link: "/guide/updates" },
            { text: "Troubleshooting", link: "/guide/troubleshooting" },
          ],
        },
      ],
      "/reference/": [
        {
          text: "Reference",
          items: [
            { text: "API coverage", link: "/reference/api-coverage" },
            { text: "Security", link: "/reference/security" },
            { text: "Performance", link: "/reference/performance" },
          ],
        },
      ],
      "/notes/": [
        {
          text: "Notes",
          items: [
            { text: "All notes", link: "/notes/" },
            { text: "API coverage, checked by CI", link: "/notes/api-coverage-in-ci" },
            { text: "A map with no tile server", link: "/notes/map-without-tiles" },
          ],
        },
      ],
      "/development/": [
        {
          text: "Development",
          items: [
            { text: "Contributing", link: "/development/" },
            { text: "Architecture", link: "/development/architecture" },
            { text: "Releasing", link: "/development/releasing" },
            { text: "New Meilisearch versions", link: "/development/meilisearch-updates" },
          ],
        },
      ],
    },
    socialLinks: [{ icon: "github", link: repo }],
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: "Edit this page on GitHub" },
    search: { provider: "local" },
    footer: {
      message: "Released under the MIT License. Not affiliated with Meilisearch.",
      copyright: "© MeiliOps contributors",
    },
  },
});
