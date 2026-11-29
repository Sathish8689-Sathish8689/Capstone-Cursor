import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

import { StoragePort, StoredObject } from './storage.port';

/** Local filesystem adapter when MinIO is absent (Path-1). */
@Injectable()
export class LocalStorageAdapter implements StoragePort {
  private readonly logger = new Logger(LocalStorageAdapter.name);
  private readonly root: string;

  constructor() {
    this.root = path.resolve(
      process.env.UPLOAD_DIR ?? path.join(process.cwd(), '.data', 'uploads'),
    );
  }

  async putObject(
    key: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<StoredObject> {
    void contentType;
    const full = path.join(this.root, key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, buffer);
    this.logger.log(`Stored object ${key} (${buffer.length} bytes)`);
    return {
      key,
      url: `/uploads/${key.replace(/\\/g, '/')}`,
    };
  }

  async deleteObject(key: string): Promise<void> {
    const full = path.join(this.root, key);
    try {
      await fs.unlink(full);
    } catch {
      // ignore missing
    }
  }
}
