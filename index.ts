import { watch } from "fs";

const DEV = process.env.NODE_ENV !== "production";

// Injected into the page in dev so the browser reloads on file changes.
const LIVE_RELOAD = `
<script>
  (function () {
    const ws = new WebSocket("ws://" + location.host + "/__livereload");
    ws.onmessage = () => location.reload();
    ws.onclose = () => setTimeout(() => location.reload(), 1000);
  })();
</script>`;

const sockets = new Set<import("bun").ServerWebSocket>();

const server = Bun.serve({
  port: 3000,
  async fetch(req, server) {
    const url = new URL(req.url);

    if (url.pathname === "/__livereload") {
      if (server.upgrade(req)) return;
      return new Response("Expected WebSocket", { status: 426 });
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      let html = await Bun.file("./index.html").text();
      if (DEV) html = html.replace("</body>", `${LIVE_RELOAD}</body>`);
      return new Response(html, { headers: { "Content-Type": "text/html" } });
    }

    return new Response("Not Found", { status: 404 });
  },
  websocket: {
    open(ws) {
      sockets.add(ws);
    },
    close(ws) {
      sockets.delete(ws);
    },
    message() {},
  },
});

if (DEV) {
  watch(".", { recursive: true }, (_event, filename) => {
    if (filename?.endsWith(".html")) {
      for (const ws of sockets) ws.send("reload");
    }
  });
  console.log("Live reload enabled");
}

console.log(`Listening on http://localhost:${server.port}`);
