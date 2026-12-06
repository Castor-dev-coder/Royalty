#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/dd7cc65afaedd614c250be11a053264a7b74d9e1450a9c2a9917cd8163514a2e/contract';
import startContract from '../../snapshots/dd7cc65afaedd614c250be11a053264a7b74d9e1450a9c2a9917cd8163514a2e/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e95115496f02f6aa097a770e36bb8cc4641aad1134daa2e6f41da301a67b4a72/contract';
import endContract from '../../snapshots/e95115496f02f6aa097a770e36bb8cc4641aad1134daa2e6f41da301a67b4a72/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
} from '@prisma/orm-postgres/migration';

/**
 * Service photo gallery + wider review-photo range (authored manually: the
 * planner refuses check-constraint modifications as "unsupportedOperation"
 * and directs `migration new`, following the maya_method_check precedent).
 *
 * 1. Widen review_photo_position_range from 1–3 to 1–5: a review may carry
 *    up to five photos now.
 * 2. Create service_photos: up to ten uploaded photos per service, ordered
 *    by position 1–10, cascading with the service. The legacy
 *    services.image_url column continues to mirror position 1 in code.
 *
 * The start contract is the hosted marker dd7cc… (produced by the earlier
 * legacy-table db:update, which has no on-disk migration edge); the
 * operations do not touch the tables that update dropped.
 *
 * Classifications: dropCheckConstraint = destructive (constraint swap);
 * addCheckConstraint = additive; createTable/addUnique/createIndex/
 * addForeignKey/enableRowLevelSecurity = additive.
 */
export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'review_photos',
        constraint: 'review_photo_position_range',
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'review_photos',
        constraint: 'review_photo_position_range',
        expression: '((position >= 1) AND (position <= 5))',
      }),
      this.createTable({
        schema: 'public',
        table: 'service_photos',
        columns: [
          col('created_at', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'uuid', {
            notNull: true,
            default: fn('gen_random_uuid()'),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('position', 'int2', { notNull: true, codecRef: { codecId: 'pg/int2@1' } }),
          col('service_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('storage_path', 'character varying(500)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 500 } },
          }),
          col('url', 'character varying(500)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 500 } },
          }),
        ],
        constraints: [
          primaryKey(['id'], { name: 'service_photos_pkey' }),
          checkExpression('service_photo_position_range', '((position >= 1) AND (position <= 10))'),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'service_photos',
        constraint: 'service_photos_service_position_key',
        columns: ['service_id', 'position'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'service_photos',
        index: 'idx_service_photos_service_id',
        columns: ['service_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'service_photos',
        foreignKey: {
          name: 'fk_service_photo_service',
          columns: ['service_id'],
          references: { schema: 'public', table: 'services', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'service_photos' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
