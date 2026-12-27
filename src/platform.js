// The regular website and Basic Launch archive never load an advertising SDK.
export const portal =
  typeof __PARTY_PORTAL__ !== "undefined" && __PARTY_PORTAL__;
export const integrated =
  typeof __PARTY_FULL__ !== "undefined" && __PARTY_FULL__;
export const asset = (name) => (portal ? "./" : "/") + name;

// Only used in the separate portal build after the publisher approves Full Launch.
export function makeBridge({
  mute,
  now = () => performance.now(),
  schedule = setTimeout,
  cancel = clearTimeout,
}) {
  let sdk,
    playing = false,
    since = 0,
    playMs = 0,
    completed = 0,
    forced = false,
    ad = false;
  const settings = (options) => {
    forced = !!options?.muteAudio;
    mute(forced || ad);
  };
  function gameplay(active) {
    if (!sdk || active === playing) return;
    playing = active;
    if (active) since = now();
    else playMs += Math.max(0, now() - since);
    try {
      if (active) sdk.game.gameplayStart();
      else sdk.game.gameplayStop();
    } catch {}
  }
  return {
    async init(api) {
      if (!api) return;
      try {
        await api.init();
        if (api.environment === "disabled") return;
        sdk = api;
        settings(api.game.settings);
        api.game.addSettingsChangeListener?.(settings);
      } catch {
        sdk = null;
        settings(null);
      }
    },
    gameplay,
    finish() {
      gameplay(false);
      completed++;
    },
    get busy() {
      return ad;
    },
    async betweenRounds() {
      // Only after a completed match, at least two rounds and 3 min of active play.
      if (!sdk?.ad || playing || ad || completed < 2 || playMs < 180000) return;
      completed = playMs = 0;
      ad = true;
      mute(true);
      await new Promise((resolve) => {
        let done = false,
          timer;
        const finish = () => {
          if (done) return;
          done = true;
          cancel(timer);
          ad = false;
          mute(forced);
          resolve();
        };
        timer = schedule(finish, 7000);
        try {
          const request = sdk.ad.requestAd("midgame", {
            adStarted() {
              if (done) return;
              cancel(timer);
              timer = schedule(finish, 120000);
            },
            adError: finish,
            adFinished: finish,
          });
          request?.catch?.(finish);
        } catch {
          finish();
        }
      });
    },
  };
}
