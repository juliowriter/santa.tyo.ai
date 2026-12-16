import { markPaid } from "@/server/orders";
import { pool } from "@/server/db";
async function main() { console.log("markPaid", await markPaid(process.argv[2])); await pool.end(); }
void main();
