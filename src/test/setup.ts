import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { _setKdfIterations } from "../lib/auth";

_setKdfIterations(1000);

afterEach(() => {
  cleanup();
  localStorage.clear();
});
