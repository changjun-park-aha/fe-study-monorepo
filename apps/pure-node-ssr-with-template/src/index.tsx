import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import ejs from "ejs";
import pug from "pug";
import React from "react";
import {
  renderToPipeableStream,
  renderToStaticMarkup,
  renderToString,
} from "react-dom/server";
import ts from "typescript";

// Cache for transformed scripts to avoid repeated transpilation
const scriptCache = new Map<string, string>();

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

    if (url === "/react-markup" && method === "GET") {
      const { default: ServerSideRenderedPage } = await import(
        "../views/page.tsx"
      );

      const html = renderToStaticMarkup(
        <ServerSideRenderedPage message="Hello, React!" />
      );
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(html);
    }

    if (url === "/react-hydration" && method === "GET") {
      const { default: App } = await import("../views/App.tsx");
      const { pipe } = renderToPipeableStream(
        <html lang="en">
          <head>
            <title>My App</title>
            <meta name="description" content="My App description" />
            <meta charSet="UTF-8" />
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "BreadcrumbList",
                  itemListElement: [
                    {
                      "@type": "ListItem",
                      position: 1,
                      item: "https://www.a-ha.io",
                      name: "아하",
                    },
                    {
                      "@type": "ListItem",
                      position: 2,
                      item: "https://www.a-ha.io/topic?categoryType=expert",
                      name: "토픽 | 전문가 답변",
                    },
                    {
                      "@type": "ListItem",
                      position: 3,
                      item: "https://www.a-ha.io/topic/고민상담/회사생활",
                      name: "회사 생활",
                    },
                  ],
                }),
              }}
            />
          </head>
          <body>
            <div id="app">
              <App />
            </div>
          </body>
        </html>,
        {
          bootstrapModules: [`/static/index.js`], // Load script as modules
          onShellReady() {
            res.setHeader("content-type", "text/html");
            pipe(res);
          },
        }
      );

      return;
    }

    if (url === "/static/index.js" && method === "GET") {
      const clientScript = await fs.readFile(
        path.join(rootPath, "dist", "static", "index.js"),
        "utf8"
      );
      res.writeHead(200, { "Content-Type": "application/javascript" });
      return res.end(clientScript);
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    return res.end("Not Found\n");
  })
  .listen(3000, () => {
    console.log("Server running at http://localhost:3000/");
  });
