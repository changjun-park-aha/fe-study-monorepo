import React from "react";

interface HtmlTemplateProps {
  children: React.ReactNode;
  initialProps: any;
  clientScript?: string;
}

export default function HtmlTemplate({
  children,
  initialProps,
  clientScript,
}: HtmlTemplateProps) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>React SSR with Hydration</title>
        <style>{`
          body {
            font-family: Arial, sans-serif;
            margin: 40px;
          }
          button {
            background-color: #007bff;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 4px;
            cursor: pointer;
          }
          button:hover {
            background-color: #0056b3;
          }
        `}</style>
      </head>
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__INITIAL_PROPS__ = ${JSON.stringify(initialProps)};`,
          }}
        />
        <script src="/react.js"></script>
        <script src="/react-dom.js"></script>
        {clientScript && (
          <script
            dangerouslySetInnerHTML={{
              __html: clientScript,
            }}
          />
        )}
      </body>
    </html>
  );
}
