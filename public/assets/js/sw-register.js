if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(function(error) {
    console.warn('Service worker registration failed:', error);
  });
}
