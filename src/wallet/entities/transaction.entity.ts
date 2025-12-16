import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export enum TransactionType {
    FUND = 'FUND',
    TRANSFER = 'TRANSFER',
}

@Entity()
export class Transaction {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({
        type: 'enum',
        enum: TransactionType,
    })
    type: TransactionType;

    @Column('decimal', { precision: 10, scale: 2 })
    amount: number;

    @Column({ nullable: true })
    fromWalletId?: string;

    @Column({ nullable: true })
    toWalletId?: string;

    @Column({ nullable: true, unique: true })
    idempotencyKey?: string;

    @CreateDateColumn()
    timestamp: Date;

    constructor(partial: Partial<Transaction>) {
        Object.assign(this, partial);
    }
}
