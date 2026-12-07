const repository = 'YaserZarifi/TeleDownloader-Telegram-Download-Manager-';
const releasesUrl = `https://github.com/${repository}/releases`;
const apiUrl = `https://api.github.com/repos/${repository}/releases`;
const assetBase = `${releasesUrl}/download/`;
const installers = {
  exe: { pattern: /_x64-setup\.exe$/i, label: 'Windows', arch: 'x64', format: 'Installer' },
  msi: { pattern: /_x64(?:_[\w-]+)?\.msi$/i, label: 'Windows', arch: 'x64', format: 'MSI' },
  deb: { pattern: /_(?:amd64|x86_64)\.deb$/i, label: 'Linux', arch: 'x86_64', format: 'DEB' },
  appimage: { pattern: /_(?:amd64|x86_64)\.AppImage$/i, label: 'Linux', arch: 'x86_64', format: 'AppImage' },
};

const latestReleaseLink = document.querySelector('[data-release-page]');
const releaseStatus = document.querySelector('[data-release-status]');
const releaseList = document.querySelector('[data-release-list]');

function safeDownloadUrl(value) {
  return typeof value === 'string' && value.startsWith(assetBase) ? value : null;
}

function formattedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Release date unavailable'
    : new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

function makeReleaseCard(release) {
  const card = document.createElement('article');
  card.className = 'release-card';

  const heading = document.createElement('div');
  heading.className = 'release-heading';
  const title = document.createElement('h3');
  const notes = document.createElement('a');
  notes.href = `${releasesUrl}/tag/${encodeURIComponent(release.tag_name)}`;
  notes.target = '_blank';
  notes.rel = 'noopener noreferrer';
  notes.textContent = release.name || release.tag_name;
  title.append(notes);

  const date = document.createElement('span');
  date.className = 'release-date';
  const downloads = (release.assets || []).reduce((sum, asset) => {
    const matchesInstaller = Object.values(installers).some((candidate) => candidate.pattern.test(asset?.name || ''));
    return sum + (matchesInstaller && Number.isFinite(asset?.download_count) ? asset.download_count : 0);
  }, 0);
  const downloadLabel = downloads ? ` · ${downloads.toLocaleString()} downloads` : '';
  date.textContent = `${release.prerelease ? 'Pre-release · ' : ''}${formattedDate(release.published_at)}${downloadLabel}`;
  heading.append(title, date);
  card.append(heading);

  const assetRow = document.createElement('div');
  assetRow.className = 'release-assets';
  const usedAssets = new Set();
  for (const asset of release.assets || []) {
    if (typeof asset?.name !== 'string') continue;
    const kind = Object.values(installers).find((candidate) => candidate.pattern.test(asset.name));
    const url = safeDownloadUrl(asset.browser_download_url);
    if (!kind || !url || usedAssets.has(`${kind.label}-${kind.format}`)) continue;
    usedAssets.add(`${kind.label}-${kind.format}`);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', '');
    link.setAttribute('aria-label', `Download ${release.tag_name} for ${kind.label} ${kind.arch} as ${kind.format}`);
    link.textContent = `↓ ${kind.label} ${kind.arch}`;
    const format = document.createElement('small');
    format.textContent = kind.format;
    link.append(format);
    assetRow.append(link);
  }

  if (assetRow.childElementCount) card.append(assetRow);
  else {
    const empty = document.createElement('p');
    empty.className = 'release-empty';
    empty.textContent = 'No Windows or Linux installer is attached to this release.';
    card.append(empty);
  }
  return card;
}

async function fetchAllReleases() {
  const results = [];
  for (let page = 1; ; page += 1) {
    const response = await fetch(`${apiUrl}?per_page=100&page=${page}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Unexpected GitHub release response');
    results.push(...batch.filter((release) => release && typeof release.tag_name === 'string'));
    if (batch.length < 100) return results;
  }
}

function showLatestDownloads(releases) {
  const release = releases.find((item) => !item.draft && !item.prerelease && Array.isArray(item.assets));
  if (!release) return;

  if (latestReleaseLink) {
    latestReleaseLink.href = `${releasesUrl}/tag/${encodeURIComponent(release.tag_name)}`;
    latestReleaseLink.textContent = `Latest release ${release.tag_name} on GitHub`;
  }
  for (const link of document.querySelectorAll('[data-release-asset]')) {
    const definition = installers[link.dataset.releaseAsset];
    const asset = release.assets.find((item) =>
      definition && typeof item?.name === 'string' && definition.pattern.test(item.name) && safeDownloadUrl(item.browser_download_url)
    );
    if (!asset) continue;
    link.href = asset.browser_download_url;
    link.hidden = false;
  }
}

async function loadReleases() {
  if (!releaseList || !releaseStatus) return;
  try {
    const releases = await fetchAllReleases();
    const published = releases.filter((release) => !release.draft && release.tag_name);
    showLatestDownloads(published);

    if (!published.length) {
      releaseStatus.textContent = 'No published releases are available yet.';
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const release of published) fragment.append(makeReleaseCard(release));
    releaseList.replaceChildren(fragment);
    releaseStatus.textContent = `${published.length} release${published.length === 1 ? '' : 's'} available · installer links are served by GitHub.`;
  } catch {
    releaseStatus.textContent = 'Release downloads could not load right now. Use the GitHub releases page to browse and download files.';
    if (latestReleaseLink) latestReleaseLink.href = `${releasesUrl}/latest`;
  }
}

loadReleases();
