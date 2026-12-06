#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/87f18abe8a2cb207a64f3bc845efc40a161c93d5b581a1ec3f02054c24ecd966/contract';
import startContract from '../../snapshots/87f18abe8a2cb207a64f3bc845efc40a161c93d5b581a1ec3f02054c24ecd966/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/6326b39d4c25a1be6aed4f36acead1d959892ecb663c9be58420122367be092c/contract';
import endContract from '../../snapshots/6326b39d4c25a1be6aed4f36acead1d959892ecb663c9be58420122367be092c/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
} from '@prisma/orm-postgres/migration';

/**
 * Service-targeted reviews (authored manually: the planner refuses
 * check-constraint additions on existing tables combined with nullability
 * changes in a plain update, following the maya_method_check precedent).
 *
 * A review now targets exactly one thing: a completed appointment (as
 * before) or a service directly (shop-side reviews recorded by
 * ADMIN/MANAGER accounts without an appointment). appointment_id and
 * customer_id become nullable; service_id is the new nullable FK. Existing
 * appointment reviews keep service_id NULL and still satisfy the check.
 *
 * Classifications: addColumn/addForeignKey/dropNotNull/addCheckConstraint
 * = additive (widening).
 */
export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'reviews',
        column: col('service_id', 'uuid', {
          codecRef: { codecId: 'pg/uuid@1' },
        }),
      }),
      this.dropNotNull({ schema: 'public', table: 'reviews', column: 'appointment_id' }),
      this.dropNotNull({ schema: 'public', table: 'reviews', column: 'customer_id' }),
      this.addForeignKey({
        schema: 'public',
        table: 'reviews',
        foreignKey: {
          name: 'fk_review_service',
          columns: ['service_id'],
          references: { schema: 'public', table: 'services', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'reviews',
        constraint: 'review_exactly_one_target',
        expression: '((appointment_id IS NOT NULL) <> (service_id IS NOT NULL))',
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
