import { IsInt, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name!: string;
}

export class UpdateCategoryDto {
  @IsInt()
  version!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name!: string;
}

export class DeleteCategoryDto {
  @IsInt()
  version!: number;
}
