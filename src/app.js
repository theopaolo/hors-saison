// The game as an application: on Android it can be installed, and then it plays without a network. See sw.js.
// main.js imports this first, before it waits for anything, or the offer to install would come too early.
const touch = matchMedia('(pointer: coarse)').matches;
const installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

if (import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').catch((error) => console.warn('Lossay', error));

async function keepEverything() {
  navigator.storage?.persist?.(); // the saved game too
  (await navigator.serviceWorker?.ready)?.active.postMessage('all');
}
if (installed && import.meta.env.PROD) addEventListener('load', () => setTimeout(keepEverything, 20000)); // the game loads first
addEventListener('appinstalled', keepEverything);

const button = document.getElementById('install');
addEventListener('beforeinstallprompt', (e) => {
  if (!touch) return; // on a computer the browser has its own button
  e.preventDefault();
  button.hidden = false;
  button.onclick = async () => {
    button.hidden = true;
    await e.prompt();
  };
});
