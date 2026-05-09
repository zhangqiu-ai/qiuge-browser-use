import React, { useEffect } from "react";
import { useLocation } from "@docusaurus/router";

type RootProps = {
  children: React.ReactNode;
};

function patchLocaleDropdownLinks() {
  const localeLinks = document.querySelectorAll<HTMLAnchorElement>(
    ".navbar .dropdown__menu a[lang]",
  );

  for (const link of localeLinks) {
    const href = link.getAttribute("href");
    if (!href) {
      continue;
    }

    link.removeAttribute("target");
    link.removeAttribute("rel");

    if (link.dataset.qgLocalePatched === "true") {
      continue;
    }

    link.dataset.qgLocalePatched = "true";
    link.addEventListener("click", (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      event.preventDefault();
      window.location.assign(href);
    });
  }
}

export default function Root({ children }: RootProps) {
  const location = useLocation();

  useEffect(() => {
    patchLocaleDropdownLinks();

    const observer = new MutationObserver(() => {
      patchLocaleDropdownLinks();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
    };
  }, [location.pathname]);

  return <>{children}</>;
}
