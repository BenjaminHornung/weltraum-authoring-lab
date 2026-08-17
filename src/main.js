import "./styles.css";
import { mountAuthoringLab } from "./ui/app.js";

const root = document.querySelector("#app");

try {
  mountAuthoringLab(root);
} catch (error) {
  console.error(error);
  root.innerHTML = `
    <main class="fatal-state" role="alert">
      <strong>G03A fixture failed closed.</strong>
      <p>${error instanceof Error ? error.message : "Unknown bootstrap error"}</p>
    </main>
  `;
}
