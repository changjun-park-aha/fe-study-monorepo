import { hydrateRoot } from "react-dom/client";
import Page from "../views/page";

// Hydrate pre-renderer #app element
hydrateRoot(
  document.getElementById("app") as HTMLElement,
  <Page message="Hello, react hydration!" />
);
