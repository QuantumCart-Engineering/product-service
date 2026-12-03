import { rabbitMQClient } from "../../../clients/rabbitmq.client";
import { outboxQueries } from "../../../queries/outbox.queries";
import { OutboxRepository } from "../../../repositories/outbox.repository";
import { OutboxPublisherService } from "../../../services/outbox-publisher.service";

jest.mock("../../../clients/rabbitmq.client", () => ({
  rabbitMQClient: {
    connect: jest.fn(),
    getChannel: jest.fn(),
    getExchange: jest.fn()
  }
}));

const mockedRabbitMQClient = rabbitMQClient as unknown as {
  connect: jest.Mock;
  getChannel: jest.Mock;
  getExchange: jest.Mock;
};

const createOutboxRepository = () => {
  return {
    findPendingEvents: jest.fn(),
    markAsPublished: jest.fn(),
    markAsFailed: jest.fn()
  } as unknown as OutboxRepository & {
    findPendingEvents: jest.Mock;
    markAsPublished: jest.Mock;
    markAsFailed: jest.Mock;
  };
};

describe("ProductCreated outbox", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockedRabbitMQClient.getExchange.mockReturnValue(
      "quantumcart.events"
    );
  });

  it("retries PENDING and FAILED events with a bounded attempt count", () => {
    expect(outboxQueries.findPendingEvents).toContain(
      "status IN ('PENDING', 'FAILED')"
    );
    expect(outboxQueries.findPendingEvents).toContain(
      "retry_count < 5"
    );
  });

  it("publishes ProductCreated with its event type as the routing key", async () => {
    const outboxRepository =
      createOutboxRepository();

    const payload = {
      eventType: "ProductCreated",
      productId: "product-1",
      sku: "QC-AUD-001",
      stockQuantity: 10,
      initialQuantity: 10
    };

    outboxRepository.findPendingEvents.mockResolvedValue([
      {
        id: "event-1",
        event_type: "ProductCreated",
        aggregate_type: "product",
        aggregate_id: "product-1",
        payload: JSON.stringify(payload),
        status: "PENDING",
        retry_count: 0,
        created_at: new Date(),
        published_at: null,
        updated_at: new Date()
      }
    ]);

    const publish = jest.fn();
    const waitForConfirms = jest
      .fn()
      .mockResolvedValue(undefined);

    mockedRabbitMQClient.getChannel.mockReturnValue({
      publish,
      waitForConfirms
    });

    const service = new OutboxPublisherService(
      outboxRepository
    );

    await service.publishPendingEvents();

    expect(publish).toHaveBeenCalledTimes(1);

    const [
      exchange,
      routingKey,
      content,
      options
    ] = publish.mock.calls[0];

    expect(exchange).toBe("quantumcart.events");
    expect(routingKey).toBe("ProductCreated");
    expect(JSON.parse(content.toString())).toEqual(
      payload
    );
    expect(options).toMatchObject({
      persistent: true,
      contentType: "application/json",
      messageId: "event-1",
      type: "ProductCreated"
    });

    expect(waitForConfirms).toHaveBeenCalledTimes(1);
    expect(
      outboxRepository.markAsPublished
    ).toHaveBeenCalledWith("event-1");
    expect(
      outboxRepository.markAsFailed
    ).not.toHaveBeenCalled();
  });

  it("marks the event failed when the broker nacks", async () => {
    const outboxRepository =
      createOutboxRepository();

    outboxRepository.findPendingEvents.mockResolvedValue([
      {
        id: "event-2",
        event_type: "ProductCreated",
        aggregate_type: "product",
        aggregate_id: "product-2",
        payload: JSON.stringify({
          eventType: "ProductCreated",
          productId: "product-2"
        }),
        status: "FAILED",
        retry_count: 1,
        created_at: new Date(),
        published_at: null,
        updated_at: new Date()
      }
    ]);

    mockedRabbitMQClient.getChannel.mockReturnValue({
      publish: jest.fn(),
      waitForConfirms: jest
        .fn()
        .mockRejectedValue(new Error("message nacked"))
    });

    const service = new OutboxPublisherService(
      outboxRepository
    );

    await service.publishPendingEvents();

    expect(
      outboxRepository.markAsPublished
    ).not.toHaveBeenCalled();
    expect(
      outboxRepository.markAsFailed
    ).toHaveBeenCalledWith("event-2");
  });
});
