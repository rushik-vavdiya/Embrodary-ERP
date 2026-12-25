// A throwaway local MongoDB for trying the app without touching a real database.
// Everything in it is lost when it stops. Prints the address to use as MONGODB_URI.
import { MongoMemoryReplSet } from "mongodb-memory-server";

const port = Number(process.env.TEMP_DB_PORT) || 27999;
const server = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" }, instanceOpts: [{ port }] });
console.log(`Temporary MongoDB ready: ${server.getUri()}`);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, async () => { await server.stop(); process.exit(0); });
