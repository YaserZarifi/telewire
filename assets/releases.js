const releasePage = document.querySelector('[data-release-page]');
const repository = 'YaserZarifi/TeleDownloader-Telegram-Download-Manager-';
const releases = `https://github.com/${repository}/releases`;
const installers = {
  exe: /_x64-setup\.exe$/i,
  msi: /_x64(?:_[\w-]+)?\.msi$/i,
  deb: /_amd64\.deb$/i,
  appimage: /_amd64\.AppImage$/i,
};

async function showLatestDownloads() {
  const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!response.ok) return;

  const release = await response.json();
  if (!Array.isArray(release.assets) || typeof release.tag_name !== 'string') return;

  releasePage.textContent = `Latest release ${release.tag_name} on GitHub`;
  const assetPrefix = `${releases}/download/`;
  for (const link of document.querySelectorAll('[data-release-asset]')) {
    const pattern = installers[link.dataset.releaseAsset];
    const asset = release.assets.find((item) =>
      typeof item?.name === 'string' && pattern.test(item.name) &&
      typeof item.browser_download_url === 'string' && item.browser_download_url.startsWith(assetPrefix)
    );
    if (!asset) continue;
    link.href = asset.browser_download_url;
    link.hidden = false;
  }
}

// The standalone GitHub link stays available if the API is offline or rate-limited.
showLatestDownloads().catch(() => {});
