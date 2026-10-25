import {
  PoolConnection,
  ResultSetHeader,
  RowDataPacket
} from "mysql2/promise";

import pool from "../config/database";
import { outboxQueries } from "../queries/outbox.queries";

export interface OutboxEventRecord extends RowDataPacket {
  id: string;
  event_type: string;
  aggregate_type: string;
  aggregate_id: string;
  payload: string | object;
  status: "PENDING" | "PUBLISHED" | "FAILED";
  retry_count: number;
  created_at: Date;
  published_at: Date | null;
  updated_at: Date;
}

export interface CreateOutboxEvent {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: object;
}

export class OutboxRepository {
  async create(
    connection: PoolConnection,
    event: CreateOutboxEvent
  ): Promise<void> {
    await connection.execute<ResultSetHeader>(
      outboxQueries.create,
      [
        event.id,
        event.eventType,
        event.aggregateType,
        event.aggregateId,
        JSON.stringify(event.payload)
      ]
    );
  }

  async findPendingEvents(limit: number): Promise<OutboxEventRecord[]> {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<OutboxEventRecord[]>(
        `${outboxQueries.findPendingEvents.replace('LIMIT ?', `LIMIT ${Number(limit)}`)} FOR UPDATE`
      );
      await connection.commit();
      return rows;
    } catch (error) {
      await connection.rollback();
      try {
        const [rows] = await pool.query<OutboxEventRecord[]>(
          outboxQueries.findPendingEvents.replace('LIMIT ?', `LIMIT ${Number(limit)}`)
        );
        return rows;
      } catch (e2) {
        throw error;
      }
    } finally {
      connection.release();
    }
  }

  async markAsPublished(id: string): Promise<void> {
    await pool.execute<ResultSetHeader>(outboxQueries.markAsPublished, [
      id
    ]);
  }

  async markAsFailed(id: string): Promise<void> {
    await pool.execute<ResultSetHeader>(outboxQueries.markAsFailed, [id]);
  }
}
