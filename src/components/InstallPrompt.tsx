import React, { useState, useEffect } from "react";
import { Download, Share, PlusSquare, X, Smartphone, CheckCircle } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);

  useEffect(() => {
    // 1. Check if app is already running in standalone (PWA) mode
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes("android-app://");

    if (isStandalone) {
      setIsInstalled(true);
      return;
    }

    // 2. Track visit count per session (only increment once per browser session)
    let visitCount = 1;
    let isDismissed = false;
    try {
      if (!sessionStorage.getItem("pof_session_counted")) {
        sessionStorage.setItem("pof_session_counted", "true");
        const currentVisits = parseInt(localStorage.getItem("pof_visit_count") || "0", 10);
        localStorage.setItem("pof_visit_count", (currentVisits + 1).toString());
      }
      visitCount = parseInt(localStorage.getItem("pof_visit_count") || "1", 10);
      isDismissed = localStorage.getItem("pof_pwa_dismissed") === "true";
    } catch {}

    // 3. Detect iOS device and desktop
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isAppleDevice = /iphone|ipad|ipod/.test(userAgent) && !(window as any).MSStream;
    const isDesktop = window.innerWidth >= 1024 || (!/android|iphone|ipad|ipod|mobile/.test(userAgent));
    setIsIOS(isAppleDevice);

    // 4. Listen for Chromium/Android 'beforeinstallprompt'
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // ONLY show after 2nd visit, on mobile/tablet devices, and ONLY if NOT dismissed
      if (visitCount >= 2 && !isDismissed && !isDesktop) {
        setShowBanner(true);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // Manual install trigger (e.g. from Mobile Hamburger Menu — single clean entry point)
    const handleManualTrigger = () => {
      if (isAppleDevice) {
        setShowIOSModal(true);
      } else if (deferredPrompt) {
        deferredPrompt.prompt().catch(() => {});
      } else {
        alert("To install Planet of Films, open your browser menu (⋮) and tap 'Install App' or 'Add to Home screen'.");
      }
    };
    window.addEventListener("pof-open-install", handleManualTrigger);

    // If on iOS mobile and not dismissed, show banner only after 2nd visit
    if (isAppleDevice && !isDesktop && visitCount >= 2 && !isDismissed) {
      const timer = setTimeout(() => setShowBanner(true), 4000);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
        window.removeEventListener("pof-open-install", handleManualTrigger);
      };
    }

    // Listen for successful installation
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowBanner(false);
      setInstallSuccess(true);
      setTimeout(() => setInstallSuccess(false), 5000);
    };
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("pof-open-install", handleManualTrigger);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSModal(true);
      return;
    }

    if (!deferredPrompt) {
      alert("To install Planet of Films, open your browser menu (⋮) and tap 'Install App' or 'Add to Home screen'.");
      return;
    }

    try {
      await deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === "accepted") {
        setShowBanner(false);
        setDeferredPrompt(null);
      }
    } catch (err) {
      console.warn("[PWA] Prompt error:", err);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    try {
      localStorage.setItem("pof_pwa_dismissed", "true");
      localStorage.setItem("pof_pwa_dismissed_at", Date.now().toString());
    } catch {}
  };

  if (isInstalled) {
    return null;
  }

  return (
    <>
      {/* 1. SUCCESS TOAST */}
      {installSuccess && (
        <div className="fixed top-4 right-4 z-[9999] bg-[#0E0E0E] border border-accent text-white px-5 py-3 shadow-2xl flex items-center gap-3 animate-fade-in">
          <CheckCircle className="w-5 h-5 text-accent flex-shrink-0" />
          <div>
            <p className="font-bold text-sm">Planet of Films Installed!</p>
            <p className="text-xs text-[#AAA]">You can now launch the app directly from your home screen.</p>
          </div>
        </div>
      )}

      {/* 2. NON-BLOCKING TOP APP INSTALL BANNER (Mobile/Tablet Only — Never covers polls, footer, or cards) */}
      {showBanner && (
        <aside
          aria-label="Install Planet of Films App"
          className="fixed top-0 left-0 right-0 z-[60] bg-[#0E0E0E] text-white border-b border-[#333] shadow-xl px-4 py-2.5 animate-fade-in lg:hidden"
        >
          <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/icons/icon-192x192.png"
                alt="Planet of Films"
                className="w-8 h-8 rounded-md object-cover border border-[#333] flex-shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <Smartphone className="w-3 h-3 text-accent" />
                  <span className="text-[10px] kicker uppercase font-bold text-accent tracking-wider truncate">
                    Planet of Films App
                  </span>
                </div>
                <p className="text-xs text-[#AAA] truncate">
                  Fast offline cinema reading & premiere alerts
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={handleInstallClick}
                className="px-3 py-1.5 bg-accent text-black font-bold text-xs kicker uppercase tracking-wider hover:bg-white transition flex items-center gap-1 rounded-sm shadow-sm"
              >
                <Download className="w-3 h-3" /> Install
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="text-[#888] hover:text-white p-1 transition-colors rounded"
                aria-label="Dismiss install banner"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* 3. iOS INSTRUCTION MODAL */}
      {showIOSModal && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#141414] border border-[#333] text-white w-full max-w-md p-6 shadow-2xl relative rounded-sm">
            <button
              onClick={() => setShowIOSModal(false)}
              className="absolute top-4 right-4 text-[#888] hover:text-white p-1"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <img
                src="/icons/icon-192x192.png"
                alt="Planet of Films"
                className="w-12 h-12 rounded-lg border border-[#333]"
              />
              <div>
                <h3 className="font-display font-bold text-lg text-white">
                  Install on iPhone & iPad
                </h3>
                <p className="text-xs text-[#AAA]">Install via Safari in 3 easy steps:</p>
              </div>
            </div>

            <ol className="space-y-4 my-6 text-sm font-sans">
              <li className="flex items-start gap-3 bg-[#1A1A1A] p-3 border border-[#262626] rounded-sm">
                <div className="w-7 h-7 bg-[#2A2A2A] text-accent font-bold flex items-center justify-center flex-shrink-0 text-xs rounded-sm">
                  1
                </div>
                <div>
                  <p className="font-medium text-white flex items-center gap-1.5">
                    Tap the <Share className="w-4 h-4 text-accent inline" /> <strong>Share</strong> button
                  </p>
                  <p className="text-xs text-[#888] mt-0.5">Located at the bottom of your Safari browser.</p>
                </div>
              </li>

              <li className="flex items-start gap-3 bg-[#1A1A1A] p-3 border border-[#262626] rounded-sm">
                <div className="w-7 h-7 bg-[#2A2A2A] text-accent font-bold flex items-center justify-center flex-shrink-0 text-xs rounded-sm">
                  2
                </div>
                <div>
                  <p className="font-medium text-white flex items-center gap-1.5">
                    Select <PlusSquare className="w-4 h-4 text-accent inline" /> <strong>Add to Home Screen</strong>
                  </p>
                  <p className="text-xs text-[#888] mt-0.5">Scroll down in the share menu to find this option.</p>
                </div>
              </li>

              <li className="flex items-start gap-3 bg-[#1A1A1A] p-3 border border-[#262626] rounded-sm">
                <div className="w-7 h-7 bg-[#2A2A2A] text-accent font-bold flex items-center justify-center flex-shrink-0 text-xs rounded-sm">
                  3
                </div>
                <div>
                  <p className="font-medium text-white">
                    Tap <strong>Add</strong> in the top-right corner
                  </p>
                  <p className="text-xs text-[#888] mt-0.5">The app icon will now appear on your home screen!</p>
                </div>
              </li>
            </ol>

            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full py-2.5 bg-accent text-black font-bold kicker uppercase text-xs tracking-wider hover:bg-white transition rounded-sm"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
