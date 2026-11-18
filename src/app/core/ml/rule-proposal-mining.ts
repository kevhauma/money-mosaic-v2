import type { Rule, Transaction } from '@/core/data-access';
import { matchesRule } from '@/core/categorisation';

export type Prediction = { transactionId: number; categoryId: number; confidence: number };

export type RuleProposal = {
  counterpartyName: string;
  categoryId: number;
  /** Cluster size — every member is predicted as `categoryId`. */
  support: number;
  meanConfidence: number;
  /** Representative transaction for `createRuleFromCounterparty`. */
  sampleTransactionId: number;
  /** Every cluster member, so a caller can show exactly which transactions would match. */
  transactionIds: number[];
};

type ClusterMember = { transaction: Transaction; prediction: Prediction };

/**
 * Groups predictions by raw `counterpartyName` and proposes a rule for any cluster whose members
 * are all predicted as the same category, large and confident enough, and not already fully
 * covered by an existing enabled rule (FR-ML-3). A mixed cluster is never proposed: the rule
 * matches on counterparty alone, so it would file the dissenting rows too (TICKET-ML-19). Reuses
 * `matchesRule` rather than reimplementing coverage checks, so a mined proposal can never
 * disagree with the rules engine about what an enabled rule already catches.
 */
export const mineRuleProposals = (
  predictions: Prediction[],
  transactionsById: Map<number, Transaction>,
  enabledRules: Rule[],
  thresholds: { minSupport: number; minConfidence: number },
): RuleProposal[] => {
  const clusters = new Map<string, ClusterMember[]>();

  for (const prediction of predictions) {
    const transaction = transactionsById.get(prediction.transactionId);
    const counterpartyName = transaction?.counterpartyName?.trim();
    if (!transaction || !counterpartyName) continue;

    const members = clusters.get(counterpartyName) ?? [];
    members.push({ transaction, prediction });
    clusters.set(counterpartyName, members);
  }

  const proposals: RuleProposal[] = [];

  for (const [counterpartyName, members] of clusters) {
    const categoryId = members[0].prediction.categoryId;
    if (members.some((member) => member.prediction.categoryId !== categoryId)) continue;

    const support = members.length;
    const meanConfidence =
      members.reduce((sum, member) => sum + member.prediction.confidence, 0) / support;

    if (support < thresholds.minSupport || meanConfidence < thresholds.minConfidence) continue;

    const fullyCovered = members.every((member) =>
      enabledRules.some((rule) => matchesRule(member.transaction, rule)),
    );
    if (fullyCovered) continue;

    proposals.push({
      counterpartyName,
      categoryId,
      support,
      meanConfidence,
      sampleTransactionId: members[0].transaction.id!,
      transactionIds: members.map((member) => member.transaction.id!),
    });
  }

  return proposals.sort((a, b) => b.support - a.support || b.meanConfidence - a.meanConfidence);
};
