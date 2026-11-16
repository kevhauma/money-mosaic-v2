CREATE TABLE `rejectedTransferPairs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`userId` integer NOT NULL,
	`fromTransactionId` integer NOT NULL,
	`toTransactionId` integer NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`fromTransactionId`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`toTransactionId`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `rejectedTransferPairs_userId_idx` ON `rejectedTransferPairs` (`userId`);--> statement-breakpoint
CREATE INDEX `rejectedTransferPairs_fromTransactionId_idx` ON `rejectedTransferPairs` (`fromTransactionId`);--> statement-breakpoint
CREATE INDEX `rejectedTransferPairs_toTransactionId_idx` ON `rejectedTransferPairs` (`toTransactionId`);