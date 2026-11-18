import { Injectable, inject } from '@angular/core';
import {
  RulesRepository,
  TransactionsRepository,
  type Rule,
  type Transaction,
} from '@/core/data-access';
import { applyRules } from './rule-matching';
import { categoriseThenTag } from './co-owner-contribution';
import { CoOwnerContributionService } from './co-owner-contribution.service';

export type RuleApplyUpdate = { id: number; categoryId: number };

@Injectable({ providedIn: 'root' })
export class RulesEngineService {
  private readonly rulesRepository = inject(RulesRepository);
  private readonly transactionsRepository = inject(TransactionsRepository);
  private readonly coOwnerContributionService = inject(CoOwnerContributionService);

  /**
   * Never touches a manually categorised row nor a transfer leg — see `applyRules` in
   * `shared/rule-matching.ts`, which the server's `run_rules` tool runs too (TICKET-MCP-03).
   */
  applyToTransactions = (transactions: Transaction[], rules: Rule[]): RuleApplyUpdate[] =>
    applyRules(transactions, rules).map(({ id, categoryId }) => ({ id, categoryId }));

  runAndPersist = async (transactions: Transaction[]): Promise<RuleApplyUpdate[]> => {
    const rules = await this.rulesRepository.getAll();
    const updates = this.applyToTransactions(transactions, rules);
    await this.persist(updates);
    return updates;
  };

  /**
   * "Run rules" (FR-CAT-3): the rules, then the co-owner tag over their result, with the same
   * precedence as import (TICKET-CAT-15). Both are worked out in memory first, so only each row's
   * net change is saved, in one write, and a tagged row is never saved as the rule's category.
   */
  runWithCoOwnerTagAndPersist = async (transactions: Transaction[]): Promise<RuleApplyUpdate[]> => {
    const rules = await this.rulesRepository.getAll();
    const updates = await categoriseThenTag(
      transactions,
      (rows) => this.applyToTransactions(rows, rules),
      (rows) => this.coOwnerContributionService.resolve(rows),
    );
    await this.persist(updates);
    return updates;
  };

  private persist = async (updates: RuleApplyUpdate[]): Promise<void> => {
    if (updates.length > 0) {
      await this.transactionsRepository.bulkUpdate(
        updates.map((update) => ({ id: update.id, changes: { categoryId: update.categoryId } })),
      );
    }
  };
}
