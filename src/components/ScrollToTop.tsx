import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * A new screen starts at its top. The router keeps the previous page's scroll
 * position, so a product opened from the bottom of the home page used to open
 * with its score out of view. Going back keeps the browser's own behaviour.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== "POP") {
      window.scrollTo(0, 0);
    }
  }, [pathname, navigationType]);

  return null;
}
