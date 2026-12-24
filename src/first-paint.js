(() => {
  // The markup is the default Thai home page, which a first visit can show before the app script arrives.
  // Other pages and returning visitors wait for it, so default content never flashes in place of their own.
  let wait = !['/', '/index.html'].includes(location.pathname);
  try {
    wait ||= ['koomean_portal_prefs_v3', 'koomean_portal_public_catalog_v1'].some(key => localStorage.getItem(key) !== null);
  } catch { /* Without storage every visit is a first visit. */ }
  if (wait) document.documentElement.classList.add('first-paint-wait');
})();
