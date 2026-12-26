// Injected by the local preview only. This script stays outside public/.
(() => {
  const version = document.currentScript.dataset.version;
  async function check() {
    try {
      if (document.hidden) return;
      const response = await fetch('/__preview-version', {cache:'no-store'});
      if (response.ok && await response.text() !== version) location.reload();
    } catch {
      // A stopped preview or a sleeping laptop can reconnect on the next check.
    } finally {
      setTimeout(check, 1800);
    }
  }
  setTimeout(check, 1800);
})();
