import React, { useState, useEffect } from "react";
import { Cookie, X, ShieldCheck } from "lucide-react";

interface CookieBannerProps {
  onNavigate: (page: string) => void;
}

export default function CookieBanner({ onNavigate }: CookieBannerProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    // Check if user has already made a choice
    try {
      const stored = localStorage.getItem("pof_cookie_consent");
      if (!stored) {
        // Show after a brief delay for smooth entrance
        const timer = setTimeout(() => {
          setIsVisible(true);
          setIsAnimating(true);
        }, 600);
        return () => clearTimeout(timer);
      }
    } catch {
      setIsVisible(true);
      setIsAnimating(true);
    }

    // Listen for manual trigger from footer "Cookie Preferences"
    const handleOpenSettings = () => {
      setIsVisible(true);
      setIsAnimating(true);
    };

    window.addEventListener("open-cookie-settings", handleOpenSettings);
    return () => window.removeEventListener("open-cookie-settings", handleOpenSettings);
  }, []);

  const handleAcceptAll = () => {
    try {
      localStorage.setItem("pof_cookie_consent", "all");
      localStorage.setItem("pof_cookie_consent_date", new Date().toISOString());
    } catch {}
    closeBanner();
  };

  const handleNecessaryOnly = () => {
    try {
      localStorage.setItem("pof_cookie_consent", "necessary");
      localStorage.setItem("pof_cookie_consent_date", new Date().toISOString());
    } catch {}
    closeBanner();
  };

  const closeBanner = () => {
    setIsAnimating(false);
    setTimeout(() => {
      setIsVisible(false);
    }, 300);
  };

  if (!isVisible) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie Consent Banner"
      className={`fixed bottom-0 left-0 right-0 w-full z-[95] bg-[#0E0E0E] text-white border-t border-[#2E2E2E] shadow-[0_-12px_40px_rgba(0,0,0,0.85)] transition-all duration-300 ease-out
        ${isAnimating ? "opacity-100 translate-y-0" : "opacity-0 translate-y-full"}`}
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-4 sm:py-5 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Left Section: Icon & Information */}
        <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0 w-full">
          <div className="w-9 h-9 rounded-full bg-[#1A1A1A] border border-[#333] flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-0">
            <Cookie className="w-5 h-5 text-accent" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-bold text-sm sm:text-base tracking-wide text-white mb-1">
              We Value Your Privacy & Cookies
            </h3>
            <p className="text-xs font-serif text-[#CCC] leading-relaxed">
              Planet of Films uses essential cookies to ensure secure navigation and performance, and analytical cookies to understand how readers engage with our editorial cinema journalism.{" "}
              <button
                type="button"
                onClick={() => {
                  onNavigate("cookie-policy");
                  closeBanner();
                }}
                className="text-accent hover:underline font-sans font-medium inline-flex items-center gap-0.5 ml-1 cursor-pointer"
              >
                <span>Read our Cookie Policy</span>
                <ShieldCheck className="w-3 h-3 ml-0.5 inline" />
              </button>
            </p>
          </div>
        </div>

        {/* Right Section: Action Buttons */}
        <div className="flex items-center justify-end gap-3 w-full md:w-auto flex-shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#222]">
          <button
            type="button"
            onClick={handleNecessaryOnly}
            className="flex-1 md:flex-none px-4 py-2.5 text-xs font-sans font-semibold uppercase tracking-wider text-[#BBB] hover:text-white bg-[#1A1A1A] hover:bg-[#252525] border border-[#333] rounded-sm transition-colors text-center cursor-pointer"
          >
            Necessary Only
          </button>
          <button
            type="button"
            onClick={handleAcceptAll}
            className="flex-1 md:flex-none px-6 py-2.5 text-xs font-sans font-bold uppercase tracking-wider bg-accent text-black hover:bg-white transition-colors rounded-sm shadow-md text-center cursor-pointer"
          >
            Accept All
          </button>
          <button
            type="button"
            onClick={closeBanner}
            className="text-[#777] hover:text-white p-2 transition-colors rounded hover:bg-[#1A1A1A] hidden sm:block cursor-pointer"
            aria-label="Dismiss cookie notice"
            title="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
