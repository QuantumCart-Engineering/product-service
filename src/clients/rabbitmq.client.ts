import amqp, { ChannelModel, ConfirmChannel } from "amqplib";

class RabbitMQClient {
  private connection: ChannelModel | null = null;
  private channel: ConfirmChannel | null = null;
  private exchange: string = process.env.RABBITMQ_EXCHANGE || "quantumcart.events";

  async connect(): Promise<void> {
    if (this.connection && this.channel) {
      return;
    }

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

    this.connection = await amqp.connect(url);
    this.channel = await this.connection.createConfirmChannel();
    await this.channel.assertExchange(this.exchange, "topic", { durable: true });
    console.log("RabbitMQ connected successfully.");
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
    await this.channel?.close();
    await this.connection?.close();
    this.channel = null;
    this.connection = null;
    console.log("RabbitMQ connection closed.");
  }
}

export const rabbitMQClient = new RabbitMQClient();
