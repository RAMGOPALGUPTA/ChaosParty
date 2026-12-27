import { portal } from "./platform.js";
import { bundles, hats, wheel } from "./catalog.js";
import { user as u, save, today } from "./profile.js";
import { panel, btn, icon, toast, renderHome, $, dialog } from "./ui.js";
import { lobby } from "./view.js";
import { effect } from "./input.js";

let wallet = { items: [], balance: 0, pending: [], mode: "offline" },
  working = false,
  turn = 0;
const api = async (action, body = {}) => {
  const res = await fetch("/api/shop/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json();
  if (data.error) throw Error(data.error);
  if (!res.ok) throw Error("Could not reach the store.");
  return data;
};
function page() {
  const enabled = !portal && wallet.mode !== "offline";
  const items = hats
    .map((item, i) => {
      const have = u.unlocked.includes(i) || wallet.items.includes(i);
      return (
        '<div class="goods"><i class="item' +
        i +
        '">' +
        icon(["UserRound", "Crown", "Orbit", "Zap"][i]) +
        "</i><div>" +
        item.name +
        "<small>" +
        (have ? "Owned" : item.cost + " coins") +
        "</small></div>" +
        (have
          ? btn("wear-" + i, u.hat === i ? "Equipped" : "Equip", "small")
          : btn("buy-" + i, "Unlock", "small gold")) +
        "</div>"
      );
    })
    .join("");
  panel(
    "Party shop",
    '<div class="stats"><b>' +
      u.coins +
      "<small>Earned coins</small></b><b>" +
      (enabled
        ? wallet.balance +
          "<small>" +
          (wallet.mode === "test" ? "Test" : "Pack") +
          " coins</small></b><b>"
        : "") +
      (u.spins + u.extra) +
      "<small>Spins</small></b></div>" +
      '<div class="store-links">' +
      btn("wheel", icon("Orbit") + "Spin wheel", "solid violet") +
      (enabled ? btn("packs", icon("Plus") + "Coin packs", "solid gold") : "") +
      "</div>" +
      "<h2>Headgear</h2>" +
      items +
      btn("locker", "Characters & trails", "small"),
  );
}
function packs() {
  panel(
    "Coin packs",
    "<p>" +
      (wallet.mode === "offline"
        ? "Razorpay is not connected. You can still earn coins from matches, quests and free spins."
        : wallet.mode === "test"
          ? "Razorpay test checkout. No real payment."
          : "Razorpay checkout · INR. This wallet is linked to this browser. Clearing cookies removes access.") +
      "</p>" +
      bundles
        .map(
          (b) =>
            '<div class="goods"><i>' +
            icon("Star") +
            "</i><div>" +
            b.coins +
            " pack coins<small>₹" +
            b.price +
            "</small></div>" +
            (wallet.mode === "offline"
              ? "<small>Unavailable</small>"
              : btn("order-" + b.id, "Checkout", "small gold")) +
            "</div>",
        )
        .join("") +
      "<p>Pack coins unlock headgear. One purchase uses either earned coins or pack coins. Spins are free.</p>" +
      wallet.pending
        .map((o) =>
          btn(
            "verify-" + o.ref,
            "Check " +
              bundles.find((b) => b.id === o.sku)?.coins +
              " coins · " +
              o.ref.slice(0, 5),
            "small",
          ),
        )
        .join("") +
      btn("shop", "Back to shop", "small"),
  );
}
function wheelPage() {
  today();
  panel(
    "Prize wheel",
    '<div class="spinner"><div id="disc">' +
      wheel
        .map((n, i) => '<b style="--a:' + i * 45 + 'deg">' + n + "</b>")
        .join("") +
      '</div></div><p id="won">Each slice has a 1 in 8 chance. Win earned coins.</p>' +
      (u.spins + u.extra
        ? btn("roll", "Spin · " + (u.spins + u.extra) + " left", "solid gold")
        : "<p>One free spin daily. Complete three rounds for an extra spin.</p>") +
      btn("shop", "Back to shop", "small"),
  );
}
export async function market(key) {
  const [id, ...parts] = key.split("-"),
    k = parts.join("-"),
    i = Number(k);
  if (working && !["shop", "wheel", "roll", "packs"].includes(id)) return;
  working = true;
  const ticket = ++turn;
  try {
    if (id === "shop") {
      today();
      page();
      if (portal) return;
      working = false;
      try {
        wallet = await api("wallet");
      } catch {
        wallet = { items: [], balance: 0, pending: [], mode: "offline" };
      }
      if (
        dialog.open &&
        $("h1")?.textContent === "Party shop" &&
        turn === ticket
      )
        page();
    } else if (id === "wheel") wheelPage();
    else if (id === "roll") {
      if (!u.spins && !u.extra) return;
      if (u.spins) u.spins--;
      else u.extra--;
      const n = crypto.getRandomValues(new Uint8Array(1))[0] % 8;
      u.coins += wheel[n];
      save();
      renderHome();
      const el = $("#disc"),
        button = $('[data-action="roll"]');
      button.disabled = true;
      el.style.transform = "rotate(" + (1800 - n * 45) + "deg)";
      effect(130, 750, 1.5, 0.08, "triangle");
      setTimeout(() => {
        if (!el.isConnected) return;
        $("#won").textContent = "You won " + wheel[n] + " coins!";
        effect(950, 1450, 0.22);
        button.disabled = false;
        button.dataset.action = "wheel";
        button.textContent = "Spin menu";
      }, 2550);
    } else if (id === "packs") packs();
    else if (id === "wear" || id === "buy") {
      if (!hats[i]) return;
      if (!u.unlocked.includes(i) && !wallet.items.includes(i)) {
        if (u.coins >= hats[i].cost) {
          u.coins -= hats[i].cost;
          u.unlocked.push(i);
        } else if (wallet.balance >= hats[i].cost)
          wallet = await api("redeem", { item: i });
        else return toast("Earn more coins in matches or spin the wheel.");
      }
      u.hat = i;
      save();
      renderHome();
      lobby(u.skin, u.hat);
      page();
    } else if (id === "order") {
      const payment = await api("order", { sku: k });
      if (!dialog.open || $("h1")?.textContent !== "Coin packs") return;
      panel(
        "Checkout",
        '<p>Open Razorpay, then return here to verify the purchase.</p><a class="solid gold" id="checkout" rel="noopener noreferrer" target="_blank">Open Razorpay' +
          (payment.mode === "test" ? " test" : "") +
          "</a>" +
          btn("verify-" + payment.ref, "Verify payment", "small") +
          btn("shop", "Back to shop", "small"),
      );
      $("#checkout").href = payment.url;
    } else if (id === "verify") {
      wallet = await api("check", { ref: k });
      if (dialog.open) {
        page();
        toast("Verified · wallet updated");
      }
    }
  } catch (e) {
    toast(e.message);
  } finally {
    if (ticket === turn) working = false;
  }
}
