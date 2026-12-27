import { makeBridge } from "./platform.js";
export async function preparePortal(mute) {
  const bridge = makeBridge({ mute });
  const sdk = document.createElement("script");
  sdk.src = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
  const ready = new Promise((resolve) => {
    sdk.onload = async () => {
      await bridge.init(window.CrazyGames?.SDK);
      resolve();
    };
    sdk.onerror = () => resolve();
    document.head.append(sdk);
  });
  await Promise.race([
    ready,
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]);
  return bridge;
}
