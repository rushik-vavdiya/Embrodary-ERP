import { Worker } from "node:worker_threads";
import { ApiError } from "../utils/ApiError.js";

const SIZE = 2, TIMEOUT = 45_000, MAX_QUEUE = 50;
const MESSAGES = {
  EMPTY_DESIGN: "The design has no stitches", TOO_MANY_STITCHES: "The design has too many stitches", ROUND_TRIP_FAILED: "The file did not pass its self-check, so it was not created",
  BAD_HEADER: "This file is not a valid embroidery file", BAD_STITCH_DATA: "This file is not a valid embroidery file", UNKNOWN_FORMAT: "This file format is not supported", TOO_MANY_COLORS: "The design has too many colours for this format",
};
const workers = [];
const queue = [];
let nextId = 1;

const spawn = () => {
  const w = { thread: new Worker(new URL("../workers/stitch.worker.js", import.meta.url)), job: null };
  w.thread.unref();
  w.thread.on("message", ({ id, result, error } = {}) => {
    // Under `node --watch` Node sends its own messages on this channel; only a reply to the current job counts
    if (!w.job || id !== w.job.id) return;
    finish(w, error && new ApiError(422, MESSAGES[error] || "The design could not be processed", { code: "DESIGN_ERROR" }), result);
  });
  w.thread.on("error", (e) => { console.error("stitch worker:", e.message); replace(w, new ApiError(422, "The design could not be processed")); });
  workers.push(w);
};
const finish = (w, error, result) => {
  const job = w.job;
  if (!job) return;
  clearTimeout(job.timer);
  w.job = null;
  error ? job.reject(error) : job.resolve(result);
  next();
};
const replace = (w, error) => { workers.splice(workers.indexOf(w), 1); w.thread.terminate(); finish(w, error); if (workers.length < SIZE) spawn(); next(); };
const next = () => {
  const w = workers.find((x) => !x.job);
  if (!w || !queue.length) return;
  w.job = queue.shift();
  w.job.timer = setTimeout(() => replace(w, new ApiError(422, "The design took too long to process")), TIMEOUT);
  w.thread.postMessage({ id: w.job.id, task: w.job.task, data: w.job.data });
};
export const runTask = (task, data) => new Promise((resolve, reject) => {
  if (queue.length >= MAX_QUEUE) return reject(new ApiError(503, "The server is busy. Please try again."));
  while (workers.length < SIZE) spawn();
  queue.push({ id: nextId++, task, data, resolve, reject });
  next();
});
