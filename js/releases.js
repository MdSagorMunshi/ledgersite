import { SITE_CONFIG } from "./config.js";

const RELEASE_CACHE_KEY = "ledger-site-releases-cache-v1";
const RELEASE_CACHE_TTL_MS = 15 * 60 * 1000;

const ASSET_PRIORITY = {
  universal: 0,
  arm64: 1,
  armv7: 2,
  x86_64: 3,
  x86: 4,
  other: 5,
};

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function applyInlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function formatDate(value) {
  if (!value) return "Unknown date";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Unknown size";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  const decimals = unitIndex === 0 ? 0 : size >= 100 ? 0 : 1;
  return `${size.toFixed(decimals)} ${units[unitIndex]}`;
}

function assetKindFromName(name) {
  const lowered = name.toLowerCase();
  if (lowered.includes("universal")) {
    return {
      key: "universal",
      label: "Universal APK",
      description: "Recommended for most users. Includes all supported ABIs.",
    };
  }
  if (lowered.includes("arm64-v8a")) {
    return {
      key: "arm64",
      label: "ARM64-v8a APK",
      description: "For most modern Android phones and tablets.",
    };
  }
  if (lowered.includes("armeabi-v7a")) {
    return {
      key: "armv7",
      label: "armeabi-v7a APK",
      description: "For older 32-bit ARM Android devices.",
    };
  }
  if (lowered.includes("x86_64")) {
    return {
      key: "x86_64",
      label: "x86_64 APK",
      description: "For 64-bit x86 emulators and compatible Intel-based systems.",
    };
  }
  if (lowered.includes("x86")) {
    return {
      key: "x86",
      label: "x86 APK",
      description: "For 32-bit x86 emulators and selected Intel-based systems.",
    };
  }
  return {
    key: "other",
    label: "Release asset",
    description: "Additional downloadable asset.",
  };
}

function normalizeAsset(asset) {
  const kind = assetKindFromName(asset.name);
  return {
    id: asset.id,
    name: asset.name,
    url: asset.browser_download_url,
    size: asset.size,
    downloads: asset.download_count,
    kind,
  };
}

function sortAssets(assets) {
  return [...assets].sort((left, right) => {
    const leftPriority = ASSET_PRIORITY[left.kind.key] ?? ASSET_PRIORITY.other;
    const rightPriority = ASSET_PRIORITY[right.kind.key] ?? ASSET_PRIORITY.other;
    if (leftPriority !== rightPriority) {
      return leftPriority - rightPriority;
    }
    return left.name.localeCompare(right.name);
  });
}

function normalizeRelease(release) {
  const apkAssets = sortAssets(
    (release.assets ?? [])
      .filter((asset) => asset.name.toLowerCase().endsWith(".apk"))
      .map(normalizeAsset)
  );

  return {
    id: release.id,
    tag: release.tag_name,
    name: release.name || release.tag_name,
    url: release.html_url,
    body: release.body || "",
    draft: release.draft,
    prerelease: release.prerelease,
    createdAt: release.created_at,
    publishedAt: release.published_at,
    assets: apkAssets,
  };
}

function renderTable(lines) {
  const rows = lines
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) =>
      line
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((cell) => applyInlineMarkdown(cell.trim()))
    );

  if (rows.length < 2) return "";

  const [header, , ...body] = rows;
  const bodyRows = body
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`
    )
    .join("");

  return `
    <table class="markdown-table">
      <thead>
        <tr>${header.map((cell) => `<th>${cell}</th>`).join("")}</tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
  `;
}

export function markdownToHtml(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let index = 0;

  while (index < lines.length) {
    const rawLine = lines[index];
    const line = rawLine.trim();

    if (!line) {
      index += 1;
      continue;
    }

    if (
      line.includes("|") &&
      index + 1 < lines.length &&
      /^\s*\|?[\s:-]+(\|[\s:-]+)+\|?\s*$/.test(lines[index + 1])
    ) {
      const tableLines = [rawLine, lines[index + 1]];
      index += 2;
      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) {
        tableLines.push(lines[index]);
        index += 1;
      }
      html.push(renderTable(tableLines));
      continue;
    }

    if (line.startsWith("### ")) {
      html.push(`<h3>${applyInlineMarkdown(line.slice(4))}</h3>`);
      index += 1;
      continue;
    }

    if (line.startsWith("## ")) {
      html.push(`<h2>${applyInlineMarkdown(line.slice(3))}</h2>`);
      index += 1;
      continue;
    }

    if (line.startsWith("# ")) {
      html.push(`<h1>${applyInlineMarkdown(line.slice(2))}</h1>`);
      index += 1;
      continue;
    }

    if (line.startsWith("- ")) {
      const items = [];
      while (index < lines.length && lines[index].trim().startsWith("- ")) {
        items.push(`<li>${applyInlineMarkdown(lines[index].trim().slice(2))}</li>`);
        index += 1;
      }
      html.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items = [];
      while (index < lines.length && /^\d+\.\s/.test(lines[index].trim())) {
        items.push(
          `<li>${applyInlineMarkdown(lines[index].trim().replace(/^\d+\.\s/, ""))}</li>`
        );
        index += 1;
      }
      html.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    const paragraphLines = [line];
    index += 1;
    while (index < lines.length) {
      const next = lines[index].trim();
      if (
        !next ||
        next.startsWith("#") ||
        next.startsWith("- ") ||
        /^\d+\.\s/.test(next) ||
        next.includes("|")
      ) {
        break;
      }
      paragraphLines.push(next);
      index += 1;
    }
    html.push(`<p>${applyInlineMarkdown(paragraphLines.join(" "))}</p>`);
  }

  return html.join("");
}

function renderFailure(container) {
  container.innerHTML = `
    <div class="error-card">
      <h3>Release data unavailable</h3>
      <p>
        The site could not load GitHub Releases right now. You can still browse the
        official release page directly.
      </p>
      <a class="button button-primary" href="${SITE_CONFIG.repoUrl}/releases" target="_blank" rel="noreferrer">
        Open GitHub Releases
      </a>
    </div>
  `;
}

async function readReleaseCache() {
  try {
    const raw = window.localStorage.getItem(RELEASE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed.timestamp || !Array.isArray(parsed.releases)) return null;
    if (Date.now() - parsed.timestamp > RELEASE_CACHE_TTL_MS) return null;
    return parsed.releases.map(normalizeRelease);
  } catch {
    return null;
  }
}

function writeReleaseCache(releases) {
  try {
    window.localStorage.setItem(
      RELEASE_CACHE_KEY,
      JSON.stringify({
        timestamp: Date.now(),
        releases,
      })
    );
  } catch {
    // ignore storage failures
  }
}

export async function fetchReleases() {
  const cached = await readReleaseCache();
  if (cached) return cached;

  const response = await fetch(SITE_CONFIG.releasesApi, {
    headers: {
      Accept: "application/vnd.github+json",
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub API request failed with status ${response.status}`);
  }

  const data = await response.json();
  writeReleaseCache(data);
  return data.map(normalizeRelease).filter((release) => !release.draft);
}

export function getReleaseByTag(releases, tag) {
  return releases.find((release) => release.tag === tag) ?? null;
}

function assetButton(asset) {
  return `
    <a class="asset-card" href="${asset.url}" target="_blank" rel="noreferrer">
      <div>
        <strong>${asset.kind.label}</strong>
        <p>${asset.kind.description}</p>
      </div>
      <span>${formatBytes(asset.size)}</span>
    </a>
  `;
}

function releaseBadge(release, isLatest) {
  if (isLatest) {
    return `<span class="release-badge release-badge-primary">Latest</span>`;
  }
  if (release.prerelease) {
    return `<span class="release-badge">Prerelease</span>`;
  }
  return `<span class="release-badge">Release</span>`;
}

export function renderReleaseSpotlight(container, release, isLatest = true) {
  if (!release) {
    renderFailure(container);
    return;
  }

  const topAssets = release.assets.slice(0, 3).map(assetButton).join("");
  container.innerHTML = `
    <div class="release-meta-row">
      <div>
        <p class="mono-label">${release.tag}</p>
        <h3>${release.name}</h3>
        <p class="release-date">Published ${formatDate(release.publishedAt)}</p>
      </div>
      ${releaseBadge(release, isLatest)}
    </div>
    <p class="release-summary">
      Download the latest APK directly or open the full version page for release notes,
      architecture-specific assets, and long-form release details.
    </p>
    <div class="asset-grid">${topAssets}</div>
    <div class="release-actions">
      <a class="button button-primary" href="version.html?tag=${encodeURIComponent(
        release.tag
      )}">Open version page</a>
      <a class="button button-secondary" href="${release.url}" target="_blank" rel="noreferrer">View on GitHub</a>
    </div>
  `;
}

function getPreferredDownloadAsset(release) {
  if (!release?.assets?.length) return null;
  return (
    release.assets.find((asset) => asset.kind.key === "universal") ??
    release.assets[0] ??
    null
  );
}

export function renderReleaseArchive(container, releases) {
  if (!releases.length) {
    renderFailure(container);
    return;
  }

  container.innerHTML = releases
    .map((release, index) => {
      const assetCount = release.assets.length;
      return `
        <article class="archive-card">
          <div class="release-meta-row">
            <div>
              <p class="mono-label">${release.tag}</p>
              <h3>${release.name}</h3>
              <p class="release-date">Published ${formatDate(release.publishedAt)}</p>
            </div>
            ${releaseBadge(release, index === 0)}
          </div>
          <p class="archive-copy">
            ${assetCount} APK asset${assetCount === 1 ? "" : "s"} available for this release.
          </p>
          <div class="release-actions">
            <a class="button button-primary" href="version.html?tag=${encodeURIComponent(
              release.tag
            )}">Open details</a>
            <a class="button button-secondary" href="${release.url}" target="_blank" rel="noreferrer">GitHub release</a>
          </div>
        </article>
      `;
    })
    .join("");
}

export function renderVersionPage(root, release, releases) {
  if (!release) {
    renderFailure(root);
    return;
  }

  const releaseIndex = releases.findIndex((entry) => entry.tag === release.tag);
  const newer = releaseIndex > 0 ? releases[releaseIndex - 1] : null;
  const older =
    releaseIndex >= 0 && releaseIndex < releases.length - 1
      ? releases[releaseIndex + 1]
      : null;

  const releaseNotes = release.body
    ? markdownToHtml(release.body)
    : "<p>No release notes were published for this version.</p>";

  root.innerHTML = `
    <section class="page-hero compact">
      <span class="eyebrow">Release page</span>
      <h1>${escapeHtml(release.name)}</h1>
      <p>${escapeHtml(release.tag)} - Published ${formatDate(release.publishedAt)}</p>
      <div class="release-actions">
        <a class="button button-primary" href="${release.url}" target="_blank" rel="noreferrer">Open on GitHub</a>
        <a class="button button-secondary" href="versions.html">Back to versions</a>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <span class="eyebrow">Downloads</span>
        <h2>APK assets</h2>
        <p>Select the universal APK for the safest default or choose an ABI-specific build if you know your device architecture.</p>
      </div>
      <div class="asset-grid">${release.assets.map(assetButton).join("")}</div>
    </section>

    <section class="panel release-notes-panel">
      <div class="section-heading">
        <span class="eyebrow">Release notes</span>
        <h2>Version details</h2>
      </div>
      <div class="markdown-body">${releaseNotes}</div>
    </section>

    <section class="panel version-nav-panel">
      <div class="version-nav-grid">
        <div class="version-nav-card">
          <span class="mono-label">Newer</span>
          ${
            newer
              ? `<a href="version.html?tag=${encodeURIComponent(newer.tag)}">${escapeHtml(
                  newer.name
                )}</a>`
              : "<p>No newer release.</p>"
          }
        </div>
        <div class="version-nav-card">
          <span class="mono-label">Older</span>
          ${
            older
              ? `<a href="version.html?tag=${encodeURIComponent(older.tag)}">${escapeHtml(
                  older.name
                )}</a>`
              : "<p>No older release.</p>"
          }
        </div>
      </div>
    </section>
  `;
}

export async function hydrateHomePage() {
  const container = document.getElementById("home-release-spotlight");
  const heroDownload = document.getElementById("hero-download-latest");
  if (!container) return;
  try {
    const releases = await fetchReleases();
    const latestRelease = releases[0];
    renderReleaseSpotlight(container, latestRelease, true);

    if (heroDownload && latestRelease) {
      const preferredAsset = getPreferredDownloadAsset(latestRelease);
      heroDownload.href =
        preferredAsset?.url ??
        `version.html?tag=${encodeURIComponent(latestRelease.tag)}`;
      if (preferredAsset) {
        heroDownload.setAttribute("target", "_blank");
        heroDownload.setAttribute("rel", "noreferrer");
      }
    }
  } catch {
    renderFailure(container);
  }
}

export async function hydrateVersionsPage() {
  const latestContainer = document.getElementById("versions-latest");
  const archiveContainer = document.getElementById("versions-archive");
  if (!latestContainer || !archiveContainer) return;

  try {
    const releases = await fetchReleases();
    renderReleaseSpotlight(latestContainer, releases[0], true);
    renderReleaseArchive(archiveContainer, releases);
  } catch {
    renderFailure(latestContainer);
    renderFailure(archiveContainer);
  }
}

export async function hydrateVersionPage() {
  const root = document.getElementById("version-page-root");
  if (!root) return;

  try {
    const releases = await fetchReleases();
    const params = new URLSearchParams(window.location.search);
    const requestedTag = params.get("tag");
    const release = requestedTag
      ? getReleaseByTag(releases, requestedTag)
      : releases[0];
    renderVersionPage(root, release, releases);
    if (release) {
      document.title = `${release.name} - LEDGER`;
    }
  } catch {
    renderFailure(root);
  }
}
