import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'series_skipped_occurrences' })
export class SeriesSkippedOccurrenceEntity {
  @PrimaryColumn({ name: 'series_id', type: 'uuid' })
  seriesId!: string;

  @PrimaryColumn({ name: 'occurrence_key', type: 'text' })
  occurrenceKey!: string;

  @Column({ name: 'skipped_at', type: 'timestamptz' })
  skippedAt!: Date;
}
