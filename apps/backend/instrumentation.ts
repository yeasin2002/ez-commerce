import { startErrorMonitoring } from "./src/utils/error-monitoring";

// Medusa calls this once, before the server starts
export function register() {
  startErrorMonitoring();
}
