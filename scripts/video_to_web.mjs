#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const makeScript = path.join(__dirname, "make_sticker.mjs");
const uploadScript = path.join(__dirname, "upload_to_supabase.mjs");

function main() {
  const passthrough = [];
  let category = "viral";
  let premium = false;
  let price = "";
  let waUrl = "";
  let checkoutUrl = "";

  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--category" || arg === "-c") {
      category = argv[++i] || "viral";
    } else if (arg === "--premium") {
      premium = true;
    } else if (arg === "--free") {
      premium = false;
    } else if (arg === "--price") {
      price = argv[++i] || "0";
    } else if (arg === "--wa-url") {
      waUrl = argv[++i] || "";
    } else if (arg === "--checkout-url") {
      checkoutUrl = argv[++i] || "";
    } else {
      passthrough.push(arg);
    }
  }

  console.log("1/2 Convirtiendo video a sticker con audio...");
  const makeOut = execFileSync(process.execPath, [makeScript, ...passthrough], {
    encoding: "utf8",
  });
  const parsed = JSON.parse(makeOut);
  if (!parsed?.output_dir) {
    throw new Error("make_sticker.mjs no devolvió output_dir.");
  }

  console.log("2/2 Subiendo assets y metadata a Supabase...");
  const uploadArgs = [uploadScript, "--dir", parsed.output_dir, "--category", category];
  if (premium) uploadArgs.push("--premium");
  if (price) uploadArgs.push("--price", price);
  if (waUrl) uploadArgs.push("--wa-url", waUrl);
  if (checkoutUrl) uploadArgs.push("--checkout-url", checkoutUrl);
  const upOut = execFileSync(process.execPath, uploadArgs, { encoding: "utf8" });
  console.log(upOut);
}

try {
  main();
} catch (err) {
  console.error("ERROR:", err.message || err);
  process.exit(1);
}
