// Sign-in details for the demo business only. They are test values: change DEMO_PASSWORD
// (environment variable) before seeding a database that other people can reach.
export const DEMO_BUSINESS = "Demo Embroidery (sample data)";
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "DemoStitch#2026";
export const DEMO_USERS = {
  owner: { name: "Demo Owner", email: "owner@demo.test", phone: "+919000000001" },
  manager: { name: "Demo Manager", email: "manager@demo.test", phone: "+919000000002", role: "manager" },
  operator: { name: "Ramesh Patel", email: "operator@demo.test", phone: "+919000000003", role: "operator" },
  accountant: { name: "Demo Accountant", email: "accounts@demo.test", phone: "+919000000004", role: "accountant" },
};
