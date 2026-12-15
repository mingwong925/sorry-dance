import "@fontsource/fredoka/latin-700.css";
import "./games/pet-kimchi/styles.css";
import "./stage.css";
import { PetKimchiView } from "./games/pet-kimchi/view";

const container = document.querySelector<HTMLElement>("#app");
if (!container) throw new Error("Missing #app");
container.classList.add("circle-preview");

const game = new PetKimchiView({
  container,
  surface: matchMedia("(pointer: coarse)").matches ? "mobile" : "overlay",
});
game.start();
import.meta.hot?.dispose(() => game.dispose());
