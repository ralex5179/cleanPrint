function queryAllDeep(selector, root = document) {
  const results = [];

  function traverse(node) {
    if (!node) return;

    if (node.querySelectorAll) {
      node.querySelectorAll(selector).forEach((el) => results.push(el));
    }

    // Recurse into open shadow roots
    if (node.querySelectorAll) {
      node.querySelectorAll("*").forEach((el) => {
        if (el.shadowRoot && el.shadowRoot.mode === "open") {
          traverse(el.shadowRoot);
        }
      });
    }
  }

  traverse(root);
  return results;
}

function expandAllCommentsDeep() {
  // Find all <details role="article"> in light DOM + all open shadow DOMs
  const detailsList = queryAllDeep("details[role='article']");

  detailsList.forEach((details) => {
    // Keep only those whose composed ancestor is a shreddit-comment
    details.setAttribute("open", "");
  });
}

function expandCommentsWithRetries() {
  let tries = 0;
  const maxTries = 10;
  const intervalMs = 500;

  const timer = setInterval(() => {
    tries += 1;
    expandAllCommentsDeep();

    if (tries >= maxTries) {
      clearInterval(timer);
    }
  }, intervalMs);
}

function removeInShadowRoots(selector) {
  function traverse(root) {
    // Remove matches in this root
    root.querySelectorAll(selector).forEach((el) => el.remove());

    // Then look for hosts that themselves have a shadowRoot
    root.querySelectorAll("*").forEach((el) => {
      if (el.shadowRoot && el.shadowRoot.mode === "open") {
        traverse(el.shadowRoot);
      }
    });
  }

  traverse(document);
}

function removeUnwantedElements() {
  // Everything you listed as "remove"
  const selectors = [
    "reddit-header-large",            // top large header
    "flex-left-nav-container",        // left navbar
    "#right-sidebar-container",       // right sidebar (that may move to bottom)
    "pdp-back-button",                // back arrow top-left
    "shreddit-post-overflow-menu",    // three-dots top-right
    ".shreddit-post-container",       // post like/dislike bar
    "comment-composer-host",          // comment composer at bottom/top
    "comment-body-header",            // comment body header bar
    "shreddit-comment-action-row"     // per-comment action bar (votes, reply, etc.)
  ];

  document.querySelectorAll(selectors.join(",")).forEach((node) => node.remove());
  
  // Remove post like/dislike bar, even when inside open shadow DOM
  removeInShadowRoots(".shreddit-post-container");
}

function adjustLayout() {
  // Make main post area full width
  const mainContainer = document.querySelector("div.main-container");
  if (mainContainer) {
    mainContainer.style.removeProperty("grid-template-columns");
    // Force a single column that uses full width
    mainContainer.style.gridTemplateColumns = "minmax(0, 1fr)";
    mainContainer.style.maxWidth = "none";
    mainContainer.style.width = "100%";
  }

  // Neutralize header-related padding from shreddit-app
  const app = document.querySelector("shreddit-app");
  if (app) {
    app.style.removeProperty("--shreddit-header-height");
    app.style.removeProperty("--page-y-padding");

    // Just in case they come from CSS rather than inline styles
    app.style.setProperty("--shreddit-header-height", "0px", "important");
    app.style.setProperty("--page-y-padding", "0px", "important");
  }
}

function injectPrintStyles() {
  // Only inject once
  if (document.getElementById("reddit-clean-print-style")) {
    return;
  }

  const style = document.createElement("style");
  style.id = "reddit-clean-print-style";
  style.textContent = `
    @media print {
      @page {
        size: A4 portrait;
        margin: 0;
      }

      html, body {
        margin: 0;
        padding: 0;
      }

      /* Try to avoid unnecessary page breaks inside comments */
      shreddit-comment, shreddit-comment * {
        break-inside: avoid;
        page-break-inside: avoid;
      }
    }
  `;

  document.head.appendChild(style);
}

async function prepareAndPrint() {
  expandCommentsWithRetries();   // repeatedly open comments (including in shadow DOM)
  removeUnwantedElements();
  adjustLayout();
  injectPrintStyles();

  setTimeout(() => {
    window.print();
  }, 2000); // give retries time to complete
}

// Listen for the background trigger
browser.runtime.onMessage.addListener((message) => {
  if (message && message.type === "prepare-and-print") {
    prepareAndPrint();
  }
});
