import amqp, { ChannelModel, ConfirmChannel } from "amqplib";

class RabbitMQClient {
  private connection: ChannelModel | null = null;
  private channel: ConfirmChannel | null = null;
  private connectPromise: Promise<void> | null = null;
  private exchange: string = process.env.RABBITMQ_EXCHANGE || "quantumcart.events";

  async connect(): Promise<void> {
    if (this.connection && this.channel) {
      return;
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = this.openConnection();

    try {
      await this.connectPromise;
    } finally {
      this.connectPromise = null;
    }
  }

  private async openConnection(): Promise<void> {
    const user = process.env.RABBITMQ_USER;
    const password = process.env.RABBITMQ_PASSWORD;
    const host = process.env.RABBITMQ_HOST || "localhost";
    const port = process.env.RABBITMQ_PORT || "5672";

    if (!user || !password) {
      throw new Error("RabbitMQ credentials not configured");
    }

    const url = `amqp://${encodeURIComponent(user)}:${encodeURIComponent(
      password
    )}@${host}:${port}`;

    const connection = await amqp.connect(url);
    this.connection = connection;

    connection.on("error", (error) => {
      console.error("RabbitMQ connection error:", error);
    });

    connection.on("close", () => {
      if (this.connection === connection) {
        this.connection = null;
        this.channel = null;
      }
    });

    try {
      const channel = await connection.createConfirmChannel();
      this.channel = channel;

      channel.on("close", () => {
        if (this.channel === channel) {
          this.channel = null;
        }
      });

      await channel.assertExchange(this.exchange, "topic", { durable: true });
      console.log("RabbitMQ connected successfully.");
    } catch (error) {
      if (this.connection === connection) {
        this.connection = null;
        this.channel = null;
      }

      try {
        await connection.close();
      } catch {
        // The connection is already closed.
      }

      throw error;
    }
  }

  getChannel(): ConfirmChannel {
    if (!this.channel) {
      throw new Error("RabbitMQ channel is not initialized");
    }
    return this.channel;
  }

  getExchange(): string {
    return this.exchange;
  }

  async close(): Promise<void> {
    const channel = this.channel;
    const connection = this.connection;

    this.channel = null;
    this.connection = null;

    await channel?.close();
    await connection?.close();
    console.log("RabbitMQ connection closed.");
  }
}

export const rabbitMQClient = new RabbitMQClient();
