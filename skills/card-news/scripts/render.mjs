// cards.html의 카드 8장을 1080x1350 PNG로 저장한다. 외부 패키지가 필요 없다(Node 22 이상, Chrome 또는 Edge).
// 사용법: node render.mjs <카드 폴더>
// 문제가 있으면 이미지를 저장하지 않고 카드 번호와 이유를 출력한 뒤 종료 코드 1로 끝난다.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const W = 1080, H = 1350, COUNT = 8, SAFE = 60, MIN_FONT = 26;
const dir = resolve(process.argv[2] ?? "");
const source = join(dir, "cards.html");
if (!process.argv[2] || !existsSync(source)) fail(`cards.html을 찾지 못했습니다: ${source}`);
// 실패했을 때 이전 이미지가 완성본처럼 남지 않게 먼저 지운다.
for (let n = 1; n <= COUNT; n++) rmSync(join(dir, `0${n}.png`), { force: true });

const env = process.env;
const browserPath = [
  env.CHROME_PATH,
  "/usr/bin/google-chrome", "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ...[env.ProgramFiles, env["ProgramFiles(x86)"]].filter(Boolean).flatMap((p) => [
    join(p, "Google/Chrome/Application/chrome.exe"), join(p, "Microsoft/Edge/Application/msedge.exe")]),
].find((p) => p && existsSync(p));
if (!browserPath) fail("Chrome이나 Edge를 찾지 못했습니다. CHROME_PATH로 위치를 알려 주세요.");

const assets = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
const font = readFileSync(join(assets, "PretendardVariable.woff2")).toString("base64");
const page = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<style>@font-face{font-family:"Pretendard";font-weight:45 920;src:url(data:font/woff2;base64,${font}) format("woff2")}
${readFileSync(join(assets, "style.css"), "utf8")}</style></head><body>
${readFileSync(source, "utf8")}
</body></html>`;

// 브라우저에는 토큰 같은 환경 변수를 넘기지 않는다.
const keep = ["PATH", "HOME", "TMPDIR", "TEMP", "TMP", "SystemRoot", "SYSTEMROOT", "USERPROFILE", "LOCALAPPDATA", "APPDATA", "ProgramFiles", "ProgramFiles(x86)", "ProgramData"];
const profile = mkdtempSync(join(tmpdir(), "card-news-"));
const browser = spawn(browserPath, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
  "--no-first-run", "--disable-extensions", "--hide-scrollbars", "about:blank"],
  { env: Object.fromEntries(keep.filter((k) => env[k]).map((k) => [k, env[k]])), stdio: ["ignore", "ignore", "pipe"] });
const timer = setTimeout(() => { browser.kill(); fail("브라우저가 60초 안에 끝나지 않았습니다."); }, 60_000);

let problems = [];
try {
  const send = await connect(await devtoolsUrl());
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const cdp = (method, params) => send(method, params, sessionId);

  // 카드 HTML은 웹에서 조사한 내용으로 만들어지므로 스크립트와 외부·로컬 파일 요청을 막는다.
  await cdp("Emulation.setScriptExecutionDisabled", { value: true });
  await cdp("Network.enable");
  await cdp("Network.setBlockedURLs", { urls: ["http://*", "https://*", "file://*", "ftp://*", "ws://*", "wss://*"] });
  await cdp("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.enable");
  const { frameTree } = await cdp("Page.getFrameTree");
  await cdp("Page.setDocumentContent", { frameId: frameTree.frame.id, html: page });

  const { result, exceptionDetails } = await cdp("Runtime.evaluate",
    { expression: `(${inspect})(${COUNT}, ${SAFE}, ${MIN_FONT})`, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  problems = result.value;

  for (let i = 0; !problems.length && i < COUNT; i++) {
    const { data } = await cdp("Page.captureScreenshot",
      { format: "png", captureBeyondViewport: true, clip: { x: 0, y: i * H, width: W, height: H, scale: 1 } });
    writeFileSync(join(dir, `${String(i + 1).padStart(2, "0")}.png`), Buffer.from(data, "base64"));
  }
  await send("Browser.close").catch(() => {});
} catch (error) {
  problems.push(`변환 실패: ${error.message}`);
} finally {
  clearTimeout(timer);
  if (browser.exitCode === null && browser.signalCode === null) {
    const exited = new Promise((r) => browser.once("exit", r));
    browser.kill();
    await exited;
  }
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
}

if (problems.length) fail(problems.join("\n"));
console.log(`이미지 저장 완료: ${dir} (01.png ~ 08.png)`);

// 페이지 안에서 실행된다. 카드 수, 글자 크기, 넘침, 겹침을 검사한다.
async function inspect(count, safe, minFont) {
  await document.fonts.load('700 40px "Pretendard"', "가");
  await document.fonts.ready;
  const found = [];
  const cards = [...document.querySelectorAll("main > .card")];
  if (cards.length !== count) found.push(`카드가 ${cards.length}장입니다. ${count}장이어야 합니다.`);
  if (document.body.scrollHeight !== count * 1350) found.push("main 안에는 1080x1350 카드만 있어야 합니다.");
  cards.forEach((card, i) => {
    const box = card.getBoundingClientRect();
    const say = (text) => found.push(`${i + 1}번 카드: ${text}`);
    const blocks = [...card.children].filter((el) => el.getClientRects().length);
    const style = getComputedStyle(card);
    const top = box.top + parseFloat(style.paddingTop), bottom = box.bottom - parseFloat(style.paddingBottom);
    const flow = blocks.filter((el) => getComputedStyle(el).position !== "absolute").map((el) => el.getBoundingClientRect());
    const over = Math.max(top - Math.min(...flow.map((r) => r.top)), Math.max(...flow.map((r) => r.bottom)) - bottom);
    if (over > 1) say(`본문이 영역보다 ${Math.ceil(over)}px 넘칩니다. 문구나 그림을 줄이세요.`);
    const texts = [];
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.data.trim() || node.parentElement.closest("style")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      const label = node.data.trim().slice(0, 16);
      if (r.left < box.left + safe || r.right > box.right - safe || r.top < box.top + safe || r.bottom > box.bottom - safe)
        say(`"${label}" 글자가 여백을 벗어났습니다. 문구를 줄이세요.`);
      if (!node.parentElement.closest("svg") && parseFloat(getComputedStyle(node.parentElement).fontSize) < minFont)
        say(`"${label}" 글자가 ${minFont}px보다 작습니다.`);
      texts.push({ r, label, block: blocks.find((b) => b.contains(node)) });
    }
    for (const a of texts) for (const b of texts)
      if (a !== b && a.block !== b.block && a.label <= b.label && a.r.left < b.r.right && b.r.left < a.r.right && a.r.top + 4 < b.r.bottom && b.r.top + 4 < a.r.bottom)
        say(`"${a.label}"와 "${b.label}"가 겹칩니다. 문구를 줄이세요.`);
  });
  return [...new Set(found)];
}

function devtoolsUrl() {
  return new Promise((ok, no) => {
    let log = "";
    browser.stderr.on("data", (d) => { log += d; const m = log.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]); });
    browser.once("error", no);
    browser.once("exit", () => no(new Error(`브라우저가 바로 종료됐습니다. ${log.slice(-300)}`)));
  });
}

async function connect(url) {
  const ws = new WebSocket(url);
  const waiting = new Map();
  let id = 0;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error("브라우저에 연결하지 못했습니다.")); });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    const w = waiting.get(m.id);
    if (!w) return;
    waiting.delete(m.id);
    m.error ? w.no(new Error(m.error.message)) : w.ok(m.result);
  };
  ws.onclose = () => { for (const w of waiting.values()) w.no(new Error("브라우저 연결이 끊겼습니다.")); };
  return (method, params = {}, sessionId) => new Promise((ok, no) => {
    waiting.set(++id, { ok, no });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

function fail(message) { console.error(message); process.exit(1); }
