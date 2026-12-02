if (window.opener) {
    window.opener.postMessage({ type: "fnt-oauth", url: location.href }, location.origin);
    setTimeout(() => window.close(), 300);
  }
