// Adapt the built, DOM-free browser worker to a disposable Node thread.
import {parentPort,workerData} from "node:worker_threads";
globalThis.self={postMessage:msg=>parentPort.postMessage(msg)};
await import(workerData);
parentPort.once("message",data=>self.onmessage({data}));
