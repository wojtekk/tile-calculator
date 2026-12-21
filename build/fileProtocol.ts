import type { Plugin } from "vite";

// file:// blocks ES module scripts and CORS-mode (crossorigin) requests, so the
// built index.html must reference plain classic scripts and stylesheets.
export function fileProtocol(): Plugin {
  return {
    name: "planner:file-protocol",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const clean = html.replace(/\s+type="module"/g, "").replace(/\s+crossorigin(="[^"]*")?/g, "");
        // Vite puts the app script in <head>. Move it, deferred, after the
        // locale scripts so window.PLANNER_LOCALES is filled before it runs.
        const app = /\s*<script\b[^>]*\bsrc="[^"]*assets\/[^"]+\.js"[^>]*><\/script>/;
        const tag = clean.match(app)?.[0].trim();
        if (!tag) throw new Error("fileProtocol: app script tag not found in index.html");
        return clean.replace(app, "").replace("</body>", `  ${tag.replace("<script ", "<script defer ")}\n  </body>`);
      },
    },
  };
}
