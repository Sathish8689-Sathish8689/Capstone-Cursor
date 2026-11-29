import { Injectable } from '@nestjs/common';
import { Response } from 'express';

export type SseClient = {
  userId: string;
  res: Response;
};

@Injectable()
export class SseHub {
  private readonly clients = new Set<SseClient>();

  add(client: SseClient): void {
    this.clients.add(client);
  }

  remove(client: SseClient): void {
    this.clients.delete(client);
  }

  clientsFor(userId: string): SseClient[] {
    return [...this.clients].filter((c) => c.userId === userId);
  }

  writeEvent(
    res: Response,
    event: { id?: string; event: string; data: unknown },
  ): void {
    if (event.id) {
      res.write(`id: ${event.id}\n`);
    }
    res.write(`event: ${event.event}\n`);
    res.write(`data: ${JSON.stringify(event.data)}\n\n`);
  }

  writeHeartbeat(res: Response): void {
    res.write(`:heartbeat\n\n`);
  }
}
