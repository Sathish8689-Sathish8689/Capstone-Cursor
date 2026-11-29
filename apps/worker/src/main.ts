import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Worker');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  logger.log('Worker process started (WU-09/WU-14 jobs registered)');
  process.on('SIGTERM', () => {
    void app.close().then(() => process.exit(0));
  });
}

void bootstrap();
