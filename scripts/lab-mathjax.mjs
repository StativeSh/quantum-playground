// Local MathJax SVG bundle, Apache-2.0. Copy this entry to an empty directory, then run
// npm install --no-audit --no-fund --ignore-scripts mathjax-full@3.2.2 esbuild@0.25.12
// ./node_modules/.bin/esbuild lab-mathjax.mjs --bundle --minify --format=esm --outfile=mathjax.js
// Copy mathjax.js and node_modules/mathjax-full/LICENSE (as mathjax-LICENSE.txt)
// into site_src/explorer/lab/vendor/.
import { mathjax } from "mathjax-full/js/mathjax.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import "mathjax-full/js/input/tex/ams/AmsConfiguration.js";
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const doc = mathjax.document("", {
  InputJax: new TeX({
    packages: ["base", "ams"],
    maxBuffer: 2000,
    maxMacros: 200,
    formatError(_jax, err) {
      throw err;
    },
  }),
  OutputJax: new SVG({ fontCache: "none" }),
});
export function renderTeX(tex, display) {
  const node = doc.convert(tex, { display });
  return adaptor.innerHTML(node);
}
