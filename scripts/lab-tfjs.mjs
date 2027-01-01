// Copy this entry into a scratch folder and run
// npm install --ignore-scripts @tensorflow/tfjs-core@4.22.0 @tensorflow/tfjs-backend-cpu@4.22.0 esbuild@0.25.12
// ./node_modules/.bin/esbuild lab-tfjs.mjs --bundle --format=esm --minify --outfile=tfjs.js
// Trim trailing spaces in the bundled Node-only message before committing.
// Copy tfjs.js into site_src/explorer/lab/vendor alongside the licences.
import { registerKernel, tidy, tensor, matMul, add, relu, softmax } from "@tensorflow/tfjs-core";
import "@tensorflow/tfjs-backend-cpu/dist/base.js";
import { batchMatMulConfig } from "@tensorflow/tfjs-backend-cpu/dist/kernels/BatchMatMul.js";
import { addConfig } from "@tensorflow/tfjs-backend-cpu/dist/kernels/Add.js";
import { reshapeConfig } from "@tensorflow/tfjs-backend-cpu/dist/kernels/Reshape.js";
import { reluConfig } from "@tensorflow/tfjs-backend-cpu/dist/kernels/Relu.js";
import { identityConfig } from "@tensorflow/tfjs-backend-cpu/dist/kernels/Identity.js";
import { softmaxConfig } from "@tensorflow/tfjs-backend-cpu/dist/kernels/Softmax.js";

for (const kernel of [batchMatMulConfig, addConfig, reshapeConfig, reluConfig, identityConfig, softmaxConfig])
  registerKernel(kernel);

export function infer(model, rows) {
  return tidy(() => {
    const [w, b, u, c] = model.map((x) => tensor(x));
    const hidden = relu(add(matMul(tensor(rows), w), b));
    return softmax(add(matMul(hidden, u), c)).arraySync();
  });
}
