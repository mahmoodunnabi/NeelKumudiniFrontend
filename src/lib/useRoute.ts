import { useEffect, useState } from "react";

export type Route =
  | { name: "shop" }
  | { name: "cart" }
  | { name: "checkout" }
  | { name: "order"; id: string };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  if (path === "/cart") return { name: "cart" };
  if (path === "/checkout") return { name: "checkout" };
  const m = /^\/order\/([A-Za-z0-9-]+)$/.exec(path);
  if (m) return { name: "order", id: m[1] };
  return { name: "shop" };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const on = () => { setRoute(parseRoute(location.hash)); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
