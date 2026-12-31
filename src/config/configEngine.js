import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const viewsDir = path.resolve(__dirname, "..", "views");
const publicDir = path.resolve(__dirname, "..", "public");
const studioAssetsDir = path.resolve(__dirname, "..", "..", "public", "assets", "aistudio");
const flagsDir = path.resolve(__dirname, "..", "..", "node_modules", "flag-icons", "flags", "4x3");

const LONG_CACHE_RE = /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|mp3|wav|ogg)$/i;
const ASSET_CACHE_RE = /\.(?:css|js|mjs)$/i;

const HASHED_ASSET_RE = /-[0-9a-f]{8}\.(?:css|js|png|jpe?g|webp|svg|woff2?|ttf)$/i;

function applyStaticCacheHeaders(res, filePath) {
  if (HASHED_ASSET_RE.test(filePath)) {
    res.setHeader("Cache-Control", "public, max-age=2592000, immutable");
  } else if (LONG_CACHE_RE.test(filePath)) {
    res.setHeader("Cache-Control", "public, max-age=2592000, stale-while-revalidate=86400");
  } else if (ASSET_CACHE_RE.test(filePath)) {
    res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
  }
}

const configViewEngine = (app) => {
  app.use("/assets/aistudio", express.static(studioAssetsDir, { etag: true, lastModified: true, setHeaders: applyStaticCacheHeaders }));
  app.use("/flags", express.static(flagsDir, { maxAge: "7d", immutable: true, etag: true }));
  app.use(express.static(publicDir, { redirect: false, etag: true, lastModified: true, setHeaders: applyStaticCacheHeaders }));
  app.set("view engine", "ejs");
  app.set("views", viewsDir);
};

export default configViewEngine;
