import { useState } from "react";

const KEY = "nk.district.v1";

/** The delivery area is chosen once (in the cart or at checkout) and remembered for both. */
export function useDistrict(): [string, (d: string) => void] {
  const [d, setD] = useState(() => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } });
  return [d, (next) => { setD(next); try { localStorage.setItem(KEY, next); } catch { /* not remembered */ } }];
}
