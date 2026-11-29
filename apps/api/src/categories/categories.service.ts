import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  CategoryEntity,
  SseOutboxEntity,
  TaskEntity,
} from '@task-management/database';
import { checkVersion } from '@task-management/domain';
import { DataSource } from 'typeorm';

import { assertDatabaseConfigured } from '../common/database/database.guard';
import { AppException } from '../common/errors/app.exception';
import {
  CreateCategoryDto,
  DeleteCategoryDto,
  UpdateCategoryDto,
} from './dto/category.dto';

export type CategoryDto = {
  id: string;
  name: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class CategoriesService {
  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  private ds(): DataSource {
    assertDatabaseConfigured(this.databaseConfigured);
    if (!this.dataSource) throw AppException.databaseUnavailable();
    return this.dataSource;
  }

  toDto(c: CategoryEntity): CategoryDto {
    return {
      id: c.id,
      name: c.name,
      version: c.version,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }

  async list(ownerId: string): Promise<CategoryDto[]> {
    const rows = await this.ds()
      .getRepository(CategoryEntity)
      .find({ where: { ownerId }, order: { name: 'ASC' } });
    return rows.map((r) => this.toDto(r));
  }

  async get(ownerId: string, id: string): Promise<CategoryDto> {
    return this.toDto(await this.require(ownerId, id));
  }

  async create(ownerId: string, dto: CreateCategoryDto): Promise<CategoryDto> {
    const name = dto.name.trim();
    await this.assertUniqueName(ownerId, name);
    const ds = this.ds();
    return ds.transaction(async (manager) => {
      const entity = manager.create(CategoryEntity, {
        ownerId,
        name,
        version: 1,
      });
      await manager.save(entity);
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId: ownerId,
          eventType: 'category.created',
          payload: this.toDto(entity) as unknown as Record<string, unknown>,
        }),
      );
      return this.toDto(entity);
    });
  }

  async update(
    ownerId: string,
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryDto> {
    const ds = this.ds();
    const existing = await this.require(ownerId, id);
    const check = checkVersion(existing.version, dto.version);
    if (!check.ok) {
      if (check.reason === 'missing') {
        throw AppException.validation('version is required', [
          { field: 'version', code: 'REQUIRED', message: 'version is required' },
        ]);
      }
      throw AppException.versionConflict(this.toDto(existing));
    }
    const name = dto.name.trim();
    await this.assertUniqueName(ownerId, name, id);
    return ds.transaction(async (manager) => {
      existing.name = name;
      existing.version += 1;
      await manager.save(existing);
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId: ownerId,
          eventType: 'category.updated',
          payload: this.toDto(existing) as unknown as Record<string, unknown>,
        }),
      );
      return this.toDto(existing);
    });
  }

  async remove(
    ownerId: string,
    id: string,
    dto: DeleteCategoryDto,
    ifMatch?: string,
  ): Promise<void> {
    const expected = dto?.version ?? (ifMatch ? Number(ifMatch.replace(/"/g, '')) : undefined);
    const existing = await this.require(ownerId, id);
    const check = checkVersion(existing.version, expected);
    if (!check.ok) {
      if (check.reason === 'missing') {
        throw AppException.validation('version is required');
      }
      throw AppException.versionConflict(this.toDto(existing));
    }
    const ds = this.ds();
    await ds.transaction(async (manager) => {
      await manager.update(
        TaskEntity,
        { categoryId: id, ownerId },
        { categoryId: null },
      );
      await manager.delete(CategoryEntity, { id, ownerId });
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId: ownerId,
          eventType: 'category.deleted',
          payload: { id },
        }),
      );
    });
  }

  private async require(ownerId: string, id: string): Promise<CategoryEntity> {
    const row = await this.ds()
      .getRepository(CategoryEntity)
      .findOne({ where: { id, ownerId } });
    if (!row) throw AppException.notFound('Category not found');
    return row;
  }

  private async assertUniqueName(
    ownerId: string,
    name: string,
    excludeId?: string,
  ): Promise<void> {
    const qb = this.ds()
      .getRepository(CategoryEntity)
      .createQueryBuilder('c')
      .where('c.owner_id = :ownerId', { ownerId })
      .andWhere('LOWER(TRIM(c.name)) = LOWER(TRIM(:name))', { name });
    if (excludeId) {
      qb.andWhere('c.id != :excludeId', { excludeId });
    }
    const hit = await qb.getOne();
    if (hit) {
      throw AppException.validation('Category name must be unique', [
        {
          field: 'name',
          code: 'UNIQUE',
          message: 'Category name already exists',
        },
      ]);
    }
  }
}
