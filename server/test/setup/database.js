import { MongoMemoryReplSet } from "mongodb-memory-server";

// A private, temporary MongoDB. Transactions need a replica set, so one node acts as one.
let server;
export const setup = async ({ provide }) => {
  server = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  provide("mongo", server.getUri());
};
export const teardown = async () => { await server?.stop(); };
