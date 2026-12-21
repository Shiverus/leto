function loadSdk() {
  if (window.YaGames) return Promise.resolve();
  const script = document.createElement('script');
  script.src = '/sdk.js';
  script.async = true;
  return new Promise((resolve, reject) => {
    script.addEventListener('load', resolve, { once: true });
    script.addEventListener('error', () => reject(new Error('Не загрузился /sdk.js')), { once: true });
    document.head.append(script);
  });
}

export function createPlatform({ enabled, onPauseChange }) {
  let sdk;
  let ready = false;
  let readySent = false;
  let active = false;
  let activeSent = false;

  function sync() {
    if (!sdk || !ready) return;

    if (!readySent && sdk.features?.LoadingAPI) {
      sdk.features.LoadingAPI.ready();
      readySent = true;
    }

    const gameplay = sdk.features?.GameplayAPI;
    if (gameplay && active !== activeSent) {
      if (active) gameplay.start();
      else gameplay.stop();
      activeSent = active;
    }
  }

  if (enabled) {
    void loadSdk()
      .then(() => window.YaGames.init())
      .then((instance) => {
        sdk = instance;
        sdk.on('game_api_pause', () => onPauseChange(true));
        sdk.on('game_api_resume', () => onPauseChange(false));
        sync();
      })
      .catch((error) => console.warn('SDK Яндекс Игр:', error));
  }

  return {
    ready() {
      ready = true;
      sync();
    },
    setActive(value) {
      active = value;
      sync();
    },
  };
}
