import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import { CsrfGuard } from '../auth/csrf.guard';
import { SessionGuard } from '../auth/session.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { DatabaseConfiguredGuard } from '../common/database/database.guard';
import {
  CreateTaskDto,
  DeleteTaskDto,
  TaskActionDto,
  UpdateTaskDto,
} from './dto/task.dto';
import { TaskListQuery, TasksService } from './tasks.service';

@Controller('tasks')
@UseGuards(DatabaseConfiguredGuard, SessionGuard, CsrfGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: TaskListQuery) {
    return this.tasks.list(user.id, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tasks.get(user.id, id);
  }

  @Post()
  @HttpCode(201)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskDto) {
    return this.tasks.create(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasks.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: DeleteTaskDto,
    @Headers('if-match') ifMatch?: string,
  ): Promise<void> {
    await this.tasks.remove(user.id, id, dto, ifMatch);
  }

  @Post(':id/complete')
  complete(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: TaskActionDto,
  ) {
    return this.tasks.complete(user.id, id, dto);
  }

  @Post(':id/pending')
  pending(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: TaskActionDto,
  ) {
    return this.tasks.pending(user.id, id, dto);
  }

  @Post(':id/archive')
  archive(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: TaskActionDto,
  ) {
    return this.tasks.archive(user.id, id, dto);
  }

  @Post(':id/restore')
  restore(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: TaskActionDto,
  ) {
    return this.tasks.restore(user.id, id, dto);
  }
}
