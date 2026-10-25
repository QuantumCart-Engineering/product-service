import { PoolConnection } from "mysql2/promise";
import { OutboxRepository } from "./outbox.repository";

export const outboxRepo = new OutboxRepository();
