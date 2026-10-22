import { useEffect, useState } from "react";

export type Route =
  | { name: "shop" }
  | { name: "cart" }
  | { name: "checkout" }
  | { name: "order"; id: string }
  | { name: "login" }
  | { name: "register" }
  | { name: "forgot" }
  | { name: "reset"; token: string }
  | { name: "account" }
  | { name: "mailbox" };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  if (path === "/cart") return { name: "cart" };
  if (path === "/checkout") return { name: "checkout" };
  if (path === "/login") return { name: "login" };
  if (path === "/register") return { name: "register" };
  if (path === "/forgot") return { name: "forgot" };
  if (path === "/account") return { name: "account" };
  if (path === "/mailbox") return { name: "mailbox" };
  const r = /^\/reset\/([A-Za-z0-9_-]+)$/.exec(path);
  if (r) return { name: "reset", token: r[1] };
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
