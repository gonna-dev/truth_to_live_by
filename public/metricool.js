const trackerSrc = document.currentScript?.dataset.trackerSrc;
if (trackerSrc) {
  const tracker = document.createElement('script');
  tracker.src = trackerSrc;
  tracker.addEventListener('load', () => {
    window.beTracker?.t({ hash: '116267ae41e4db20d3ab6721665729d0' });
  }, { once: true });
  document.head.append(tracker);
}
