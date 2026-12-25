import { createFontMaker } from "./node_modules/maplibre-font-maker-node/dist/index.js";
console.log("Module loaded successfully");
const maker = createFontMaker();
console.log("Font maker type:", typeof maker);
