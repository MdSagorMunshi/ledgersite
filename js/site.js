import { hydrateHomePage, hydrateVersionPage, hydrateVersionsPage } from "./releases.js";

function hydrateYear() {
  document.querySelectorAll("[data-year]").forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
}

async function bootstrap() {
  hydrateYear();

  const page = document.body.dataset.page;
  if (page === "home") {
    await hydrateHomePage();
  } else if (page === "versions") {
    await hydrateVersionsPage();
  } else if (page === "version") {
    await hydrateVersionPage();
  }
}

bootstrap();
