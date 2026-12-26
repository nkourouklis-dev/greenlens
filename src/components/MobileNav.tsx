import { ArrowLeft, History, Home, ScanLine } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppChromeHidden } from "../hooks/useAppChrome";

const tabs = [
  { path: "/", label: "Αρχική", icon: Home },
  { path: "/scan", label: "Σάρωση", icon: ScanLine },
  { path: "/history", label: "Ιστορικό", icon: History },
];

export default function MobileNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const canGoBack = location.pathname !== "/";
  const chromeHidden = useAppChromeHidden();

  // On the product page the floating back button would sit on top of the
  // content being read, so it hides while scrolling down and returns on
  // scrolling up. Other pages keep it always visible.
  const hidesOnScroll = location.pathname.startsWith("/product/");
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    if (!hidesOnScroll) return;
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 8) return;
      setScrolledDown(y > lastY && y > 80);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      setScrolledDown(false);
    };
  }, [hidesOnScroll]);

  // With the on-screen keyboard open the floating bar would sit on top of the
  // field being typed into (iOS keeps fixed elements above the keyboard).
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const isTextField = (target: EventTarget | null) =>
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLInputElement &&
        !["button", "checkbox", "radio", "submit", "file", "range"].includes(target.type));

    const onFocusIn = (event: FocusEvent) => setTyping(isTextField(event.target));
    const onFocusOut = () => setTyping(false);

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);

    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  // The camera screens (CameraScreen.tsx) are full-screen with their own
  // back button and controls; the floating nav would sit on the shutter.
  // Opened directly (a shared link, a reload) there is no in-app page behind
  // this one, and navigate(-1) would leave the app or do nothing.
  function goBack() {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate("/");
    }
  }

  if (chromeHidden) {
    return null;
  }

  return (
    <>
      <div aria-hidden className="gl-status-scrim" />
      {canGoBack && <div aria-hidden className="h-[calc(3.75rem+env(safe-area-inset-top))]" />}
      {canGoBack && (
        <button
          type="button"
          onClick={goBack}
          aria-label="Πίσω"
          className={`fixed left-4 top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex h-11 w-11 items-center justify-center rounded-full border border-line-subtle bg-surface/90 text-ink shadow-md backdrop-blur transition active:scale-95 ${
            hidesOnScroll && scrolledDown
              ? "pointer-events-none -translate-y-16 opacity-0"
              : ""
          }`}
        >
          <ArrowLeft size={20} />
        </button>
      )}
      <nav
        aria-label="Κύρια πλοήγηση"
        hidden={typing}
        className="fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-full border border-line-subtle bg-surface/90 p-1.5 shadow-xl shadow-black/10 backdrop-blur"
      >
        <div className="flex items-center justify-around">
          {tabs.map(({ path, label, icon: Icon }) => {
            const active = location.pathname === path;
            return (
              <button
                key={path}
                type="button"
                onClick={() => navigate(path)}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                className="flex h-14 w-24 flex-col items-center justify-center gap-0.5 transition active:scale-95"
              >
                {active ? (
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg shadow-emerald-500/30">
                    <Icon size={24} />
                  </span>
                ) : (
                  <>
                    <Icon size={22} className="text-ink" />
                    <span className="text-[11px] font-semibold text-ink-faint">{label}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
