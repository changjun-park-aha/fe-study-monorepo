import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import ejs from "ejs";
import pug from "pug";
import React from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import ts from "typescript";

// Cache for transformed scripts to avoid repeated transpilation
const scriptCache = new Map<string, string>();

// Helper function to read and cache client script
async function readClientScript(rootPath: string): Promise<string> {
  const clientScriptPath = path.join(rootPath, "client", "hydrate.tsx");

  try {
    return await fs.readFile(clientScriptPath, "utf8");
  } catch (error) {
    throw new Error(
      `Failed to read client script: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

// Helper function to render page with error handling
async function renderPageWithErrorHandling(
  PageComponent: React.ComponentType<any>,
  props: any
): Promise<string> {
  try {
    return renderToString(<PageComponent {...props} />);
  } catch (error) {
    console.error("Page rendering error:", error);
    // Return fallback content instead of crashing
    return renderToString(
      <div>
        <h1>Error occurred while rendering</h1>
        <p>Please try again later.</p>
      </div>
    );
  }
}

// Helper function to generate optimized client script
function generateClientScript(clientScript: string): string {
  const cacheKey = clientScript;

  if (scriptCache.has(cacheKey)) {
    return scriptCache.get(cacheKey)!;
  }

  try {
    // Transform the TypeScript client script to JavaScript
    const transformedClientScript = ts.transpileModule(clientScript, {
      compilerOptions: {
        module: ts.ModuleKind.ES2015,
        target: ts.ScriptTarget.ES2017,
        jsx: ts.JsxEmit.React,
        strict: true,
      },
    }).outputText;

    const optimizedScript = `
      // Load React and ReactDOM from local server
      (function() {
        // Ensure React and ReactDOM are available
        if (typeof window.React === 'undefined' || typeof window.ReactDOM === 'undefined') {
          console.error('React or ReactDOM not loaded');
          return;
        }
        
        // Wait for React to load, then execute transformed client script
        if (typeof reactDomScript !== 'undefined') {
          reactDomScript.onload = function() {
            window.React = window.React || React;
            window.ReactDOM = window.ReactDOM || ReactDOM;
            
            try {
              ${transformedClientScript}
            } catch (error) {
              console.error('Client hydration error:', error);
            }
          };
        } else {
          // Execute immediately if already loaded
          try {
            ${transformedClientScript}
          } catch (error) {
            console.error('Client hydration error:', error);
          }
        }
      })();
    `;

    scriptCache.set(cacheKey, optimizedScript);
    return optimizedScript;
  } catch (error) {
    console.error("Script transformation error:", error);
    return "// Script transformation failed";
  }
}

// Helper function to send error responses
function sendErrorResponse(res: http.ServerResponse, error: Error): void {
  const isDevelopment = process.env.NODE_ENV !== "production";
  const statusCode = 500;

  res.writeHead(statusCode, {
    "Content-Type": "text/html; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });

  const errorHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Server Error</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; }
          .error { background: #f5f5f5; padding: 20px; border-radius: 4px; }
          .stack { background: #f0f0f0; padding: 10px; margin-top: 10px; font-family: monospace; }
        </style>
      </head>
      <body>
        <h1>Server Error</h1>
        <div class="error">
          <p><strong>Message:</strong> ${error.message}</p>
          ${isDevelopment ? `<div class="stack"><pre>${error.stack}</pre></div>` : ""}
        </div>
      </body>
    </html>
  `;

  res.end(errorHtml);
}

async function findRootDirectory() {
  let dir = process.cwd();
  while (true) {
    const pkgPath = path.join(dir, "package.json");
    try {
      await fs.access(pkgPath);
      return dir;
    } catch {
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  throw new Error("package.json not found");
}

http
  .createServer(async (req, res) => {
    const rootPath = await findRootDirectory();

    const { method, url } = req;

    // Serve React from node_modules
    if (url === "/react.js" && method === "GET") {
      const reactPath = path.join(
        rootPath,
        "node_modules",
        "react",
        "umd",
        "react.development.js"
      );
      const reactContent = await fs.readFile(reactPath, "utf8");
      res.writeHead(200, { "Content-Type": "application/javascript" });
      return res.end(reactContent);
    }

    // Serve React-DOM from node_modules
    if (url === "/react-dom.js" && method === "GET") {
      const reactDomPath = path.join(
        rootPath,
        "node_modules",
        "react-dom",
        "umd",
        "react-dom.development.js"
      );
      const reactDomContent = await fs.readFile(reactDomPath, "utf8");
      res.writeHead(200, { "Content-Type": "application/javascript" });
      return res.end(reactDomContent);
    }

    if (url === "/" && method === "GET") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      return res.end("Hello, World!?\n");
    }
    if (url === "/pug" && method === "GET") {
      const pugFile = await fs.readFile(
        path.join(rootPath, "views", "index.pug"),
        "utf8"
      );
      const compiledFile = pug.compile(pugFile);
      const compiled = compiledFile({ message: "Hello, pug!" });

      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(compiled);
    }
    if (url === "/ejs" && method === "GET") {
      const ejsFile = await fs.readFile(
        path.join(rootPath, "views", "index.ejs"),
        "utf8"
      );
      const message = "Hello, ejs!";

      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(ejs.render(ejsFile, { message }));
    }
    if (url === "/react" && method === "GET") {
      const { default: ServerSideRenderedPage } = await import(
        "../views/page.tsx"
      );

      // 하이드레이션 하느라고 주석이 들어감
      const html = renderToString(
        <ServerSideRenderedPage message="Hello, React!" />
      );
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(html);
    }
    if (url === "/react-hydration" && method === "GET") {
      try {
        // Cache compiled modules and transformed scripts for better performance
        const [
          { default: ServerSideRenderedPage },
          { default: HtmlTemplate },
          clientScript,
        ] = await Promise.all([
          import("../views/page.tsx"),
          import("../views/html-template.tsx"),
          readClientScript(rootPath),
        ]);

        const initialProps = { message: "Hello, React!" };

        // Server-side render the page component with error boundary
        const pageContent = await renderPageWithErrorHandling(
          ServerSideRenderedPage,
          initialProps
        );

        // Generate optimized client script
        const optimizedClientScript = generateClientScript(clientScript);

        // Server-side render the complete HTML document
        const fullHtml = renderToStaticMarkup(
          <HtmlTemplate
            initialProps={initialProps}
            clientScript={optimizedClientScript}
          >
            <div dangerouslySetInnerHTML={{ __html: pageContent }} />
          </HtmlTemplate>
        );

        // Set proper headers with security considerations
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache, no-store, must-revalidate",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
        });

        return res.end("<!DOCTYPE html>" + fullHtml);
      } catch (error) {
        console.error("SSR Error:", error);
        return sendErrorResponse(
          res,
          error instanceof Error ? error : new Error(String(error))
        );
      }
    }
    if (url === "/react-markup" && method === "GET") {
      const { default: ServerSideRenderedPage } = await import(
        "../views/page.tsx"
      );

      const html = renderToStaticMarkup(
        <ServerSideRenderedPage message="Hello, React!" />
      );
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(html);
    } else {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not Found\n");
    }
  })
  .listen(3000, () => {
    console.log("Server running at http://localhost:3000/");
  });
