export declare enum TransactionType {
    FUND = "FUND",
    TRANSFER = "TRANSFER"
}
export declare class Transaction {
    id: string;
    type: TransactionType;
    amount: number;
    fromWalletId?: string;
    toWalletId?: string;
    idempotencyKey?: string;
    timestamp: Date;
    constructor(partial: Partial<Transaction>);
}
