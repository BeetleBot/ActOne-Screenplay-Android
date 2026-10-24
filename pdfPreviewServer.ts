import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

// Local development only: use the same Rust engine as the Android application.
export function pdfPreviewServer(): Plugin {
  return {
    name: "actone-pdf-preview",
    configureServer(server) {
      server.middlewares.use("/__actone/pdf", async (request, response) => {
        const pagination = request.url === "/pagination";
        const fonts = request.method === "GET" && request.url === "/fonts";
        if (!fonts && request.method !== "POST") {
          response.writeHead(405).end();
          return;
        }
        const binary = resolve("src-tauri/target-pdf-check/debug/pdf-preview" + (process.platform === "win32" ? ".exe" : ""));
        if (!existsSync(binary)) {
          response.writeHead(503, { "Content-Type": "text/plain" });
          response.end("Build the PDF preview engine with npm run pdf:engine, then try again.");
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of request) {
          size += chunk.length;
          if (size > 20 * 1024 * 1024) { response.writeHead(413).end("Export is too large."); return; }
          chunks.push(Buffer.from(chunk));
        }
        const child = spawn(binary, fonts ? ["--fonts"] : pagination ? ["--pagination"] : [], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
        const output: Buffer[] = [];
        let errors = "";
        const timer = setTimeout(() => child.kill(), 120_000);
        child.stdout.on("data", (chunk: Buffer) => output.push(chunk));
        child.stderr.on("data", (chunk: Buffer) => { errors += chunk.toString(); });
        child.on("error", (error) => { clearTimeout(timer); response.writeHead(500).end(error.message); });
        child.on("close", (code) => {
          clearTimeout(timer);
          if (response.writableEnded) return;
          response.writeHead(code === 0 ? 200 : 500, { "Content-Type": fonts || pagination ? "application/json" : code === 0 ? "application/pdf" : "text/plain" });
          response.end(code === 0 ? Buffer.concat(output) : errors || "PDF generation failed.");
        });
        child.stdin.on("error", () => { /* Process errors are returned by close. */ });
        child.stdin.end(Buffer.concat(chunks));
      });
    },
  };
}
