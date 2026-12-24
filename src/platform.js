import { useState, useEffect, useRef } from "react";
import { STORAGE_KEY, freshData } from "./constants.js";
import { sanitize } from "./lib.js";

/* =========================================================
   3. PLATFORM: storage, downloads, sound, wake lock
   ========================================================= */
export function loadData() {
  let raw = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return { data: freshData(), problem: "This browser is blocking storage, so nothing will be saved." }; }
  if (!raw) return { data: freshData(), problem: "" };
  try { return { data: sanitize(JSON.parse(raw)), problem: "" }; }
  catch (e) {
    try { localStorage.setItem(STORAGE_KEY + ":damaged", raw); } catch (_) { /* full */ }
    return { data: freshData(), problem: "Saved data could not be read. A copy was kept under “ironlog:v1:damaged”." };
  }
}

/* Returns "saved", "cancelled" or "failed". Uses the Claude viewer's save prompt when
   previewing there, and a normal browser download everywhere else. */
export async function saveFile(filename, content, mime) {
  try {
    if (window.claude?.use) {
      const downloads = await window.claude.use("downloads");
      if (!downloads) return "failed";
      await downloads.save({ filename, data: content });
      return "saved";
    }
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "saved";
  } catch (e) {
    return e?.code === "declined" ? "cancelled" : "failed";
  }
}

export let audioCtx = null;
export function unlockAudio() { // must be called from a tap, or mobile browsers stay silent
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx && AC) audioCtx = new AC();
    if (audioCtx?.state === "suspended") audioCtx.resume();
  } catch (e) { /* no audio */ }
}
export function beep() {
  if (!audioCtx) return;
  [0, 0.25, 0.5].forEach((t, i) => {
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), at = audioCtx.currentTime + t;
    osc.frequency.value = i === 2 ? 1320 : 880;
    gain.gain.setValueAtTime(0.4, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(at); osc.stop(at + 0.2);
  });
}
export function fanfare() {
  if (!audioCtx) return;
  [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.38]].forEach(([freq, t], i) => {
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), at = audioCtx.currentTime + t, len = i === 3 ? 0.6 : 0.14;
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.4, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + len);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(at); osc.stop(at + len);
  });
}
export function useWakeLock(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock = null, dead = false;
    const request = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((l) => (dead ? l.release() : (lock = l))).catch(() => {});
    };
    request();
    document.addEventListener("visibilitychange", request);
    return () => { dead = true; document.removeEventListener("visibilitychange", request); lock?.release().catch(() => {}); };
  }, [on]);
}
/* Android back button: close the top panel instead of leaving the app. */
export const backStack = [];
export const armBack = () => { if (backStack.length && !window.history.state?.panel) window.history.pushState({ panel: true }, ""); };
window.addEventListener("popstate", () => {
  if (window.history.state?.panel) return;
  if (!backStack.length) return;
  backStack[backStack.length - 1].current();
  setTimeout(armBack, 0);
});
export function useBack(onClose) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    backStack.push(ref);
    armBack();
    return () => { backStack.splice(backStack.indexOf(ref), 1); };
  }, []);
}
export function useNow(on) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [on]);
  return now;
}

/* ---------- background rest alerts ----------
   Not available in the Claude preview. Android may still freeze a hidden page. */
export const canNotify = () => !window.claude && "Notification" in window && "serviceWorker" in navigator;
export async function askNotify() {
  try { return (await Notification.requestPermission()) === "granted"; } catch (e) { return false; }
}
export async function showRestNotification() {
  try {
    if (!canNotify() || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification("Rest over", {
      body: "Start your next set.", tag: "ironlog-rest", renotify: true,
      icon: "icons/icon-192.png", vibrate: [300, 150, 300, 150, 500],
    });
  } catch (e) { /* notifications blocked */ }
}
/* A page that is playing audio is not frozen, so play a very faint low tone during the rest. */
export function startKeepAlive() {
  if (!audioCtx) return () => {};
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.frequency.value = 30;
  gain.gain.value = 0.002;
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  return () => { try { osc.stop(); osc.disconnect(); gain.disconnect(); } catch (e) { /* already stopped */ } };
}
export function useKeepAlive(on) {
  useEffect(() => (on ? startKeepAlive() : undefined), [on]);
}
