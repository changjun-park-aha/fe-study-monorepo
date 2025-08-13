import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import ejs from "ejs";
import pug from "pug";
import React from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";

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
      const { default: ServerSideRenderedPage } = await import(
        "../views/page.tsx"
      );
      const { default: HtmlTemplate } = await import(
        "../views/html-template.tsx"
      );

      const initialProps = { message: "Hello, React!" };

      // Read the client hydration script
      const clientScript = await fs.readFile(
        path.join(rootPath, "client", "hydrate.tsx"),
        "utf8"
      );

      // Transform the TypeScript client script to JavaScript (basic transformation)
      const transformedClientScript = clientScript
        .replace(/import .+ from .+;/g, "") // Remove imports
        .replace(/export .*/g, "") // Remove exports
        .replace(/ServerSideRenderedPage/g, "window.ServerSideRenderedPage")
        .replace(/React\./g, "window.React.")
        .replace(/hydrateRoot/g, "window.ReactDOM.hydrateRoot");

      // Server-side render the page component
      const pageContent = renderToString(
        <ServerSideRenderedPage {...initialProps} />
      );

      // Server-side render the complete HTML document
      const fullHtml = renderToStaticMarkup(
        <HtmlTemplate
          initialProps={initialProps}
          clientScript={`
            // Load React and ReactDOM from local server
            (function() {              
              // Wait for React to load, then execute transformed client script
              reactDomScript.onload = function() {
                window.React = window.React || React;
                window.ReactDOM = window.ReactDOM || ReactDOM;
                
                // Execute the transformed client script
                ${transformedClientScript}
              };
            })();
          `}
        >
          <div dangerouslySetInnerHTML={{ __html: pageContent }} />
        </HtmlTemplate>
      );

      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end("<!DOCTYPE html>" + fullHtml);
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
