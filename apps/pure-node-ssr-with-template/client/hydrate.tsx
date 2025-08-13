import React from "react";
import { hydrateRoot } from "react-dom/client";
import ServerSideRenderedPage from "../views/page.tsx";

// Get the initial props from the server-rendered data
const initialProps = (window as any).__INITIAL_PROPS__ || {
  message: "Hello, React!",
};

// Hydrate the server-rendered content
const root = document.getElementById("root");
if (root) {
  hydrateRoot(root, <ServerSideRenderedPage {...initialProps} />);
}
