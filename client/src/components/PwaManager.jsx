import { useEffect, useState } from "react";

export default function PwaManager() {
  const [offline, setOffline] = useState(typeof navigator !== "undefined" ? !navigator.onLine : false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installDismissed, setInstallDismissed] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState(null);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    const onAppInstalled = () => setInstallPrompt(null);
    window.addEventListener("appinstalled", onAppInstalled);

    if ("serviceWorker" in navigator) {
      const canRegister =
        window.location.protocol === "https:" ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";
      if (canRegister && import.meta.env.PROD) {
        navigator.serviceWorker
          .register("/sw.js")
          .then((reg) => {
            if (reg.waiting) setWaitingWorker(reg.waiting);
            reg.addEventListener("updatefound", () => {
              const worker = reg.installing;
              if (!worker) return;
              worker.addEventListener("statechange", () => {
                if (worker.state === "installed" && navigator.serviceWorker.controller) {
                  setWaitingWorker(worker);
                }
              });
            });
          })
          .catch(() => {
            // Fail silently if service worker registration is blocked.
          });
      }
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function triggerInstall() {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    setInstallPrompt(null);
  }

  function applyUpdate() {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
  }

  return (
    <>
      {offline && (
        <div className="pwa-banner offline" role="status" aria-live="polite">
          <span>You are offline. Live prices, inventory, and checkout require a connection.</span>
        </div>
      )}
      {waitingWorker && (
        <div className="pwa-banner update" role="status" aria-live="polite">
          <span>A new version of Shopwise+ is ready.</span>
          <button type="button" className="preset-btn" onClick={applyUpdate}>
            Refresh to update
          </button>
        </div>
      )}
      {installPrompt && !installDismissed && (
        <div className="pwa-banner install" role="region" aria-label="Install Shopwise+ app">
          <span>Install Shopwise+ for quick access and offline shell support.</span>
          <div className="pwa-banner-actions">
            <button type="button" className="preset-btn active" onClick={triggerInstall}>
              Install app
            </button>
            <button type="button" className="text-button" onClick={() => setInstallDismissed(true)}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
}
