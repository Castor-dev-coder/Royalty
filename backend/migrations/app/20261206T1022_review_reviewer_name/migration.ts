#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/e95115496f02f6aa097a770e36bb8cc4641aad1134daa2e6f41da301a67b4a72/contract';
import startContract from '../../snapshots/e95115496f02f6aa097a770e36bb8cc4641aad1134daa2e6f41da301a67b4a72/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/87f18abe8a2cb207a64f3bc845efc40a161c93d5b581a1ec3f02054c24ecd966/contract';
import endContract from '../../snapshots/87f18abe8a2cb207a64f3bc845efc40a161c93d5b581a1ec3f02054c24ecd966/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
} from '@prisma/orm-postgres/migration';

/**
 * Reviewed-by name for shop-side reviews: managers and administrators type
 * the customer's name when recording a review in the back office, and that
 * name is what the public site displays. Nullable — customer-filed reviews
 * keep displaying the customer profile name, and existing rows are
 * unaffected. Additive only.
 */
export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'reviews',
        column: col('reviewer_name', 'character varying(100)', {
          codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
