if ('serviceWorker' in navigator) {
  // After a deployment, the open page can use old files. Load it again, once.
  // A first visit has no controller yet, and needs no reload.
  if (navigator.serviceWorker.controller) {
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function() {
      if (!reloaded) {
        reloaded = true;
        location.reload();
      }
    });
  }
  navigator.serviceWorker.register('/sw.js').catch(function(error) {
    console.warn('Service worker registration failed:', error);
  });
}
