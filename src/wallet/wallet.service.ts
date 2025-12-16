import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Wallet } from './entities/wallet.entity';
import { Transaction, TransactionType } from './entities/transaction.entity';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { TransferFundsDto } from './dto/transfer-funds.dto';

@Injectable()
export class WalletService {
    constructor(
        @InjectRepository(Wallet)
        private readonly walletRepository: Repository<Wallet>,
        @InjectRepository(Transaction)
        private readonly transactionRepository: Repository<Transaction>,
        private readonly dataSource: DataSource,
    ) { }

    async create(createWalletDto: CreateWalletDto): Promise<Wallet> {
        const wallet = this.walletRepository.create({
            currency: createWalletDto.currency || 'USD',
            balance: 0,
        });
        return this.walletRepository.save(wallet);
    }

    async fund(id: string, fundWalletDto: FundWalletDto): Promise<{ wallet: Wallet; transaction: Transaction }> {
        const { amount, idempotencyKey } = fundWalletDto;

        if (idempotencyKey) {
            const existingTransaction = await this.transactionRepository.findOneBy({ idempotencyKey });
            if (existingTransaction) {
                // If the transaction already exists, return the current state of the wallet and the existing transaction.
                // Alternatively, we could throw a specific exception or return a status indicating it was already processed.
                //  return the current wallet state and the existing transaction.
                const wallet = await this.walletRepository.findOneBy({ id });
                if (!wallet) {
                    throw new NotFoundException(`Wallet with ID ${id} not found`);
                }
                return { wallet, transaction: existingTransaction };
            }
        }

        const wallet = await this.walletRepository.findOneBy({ id });
        if (!wallet) {
            throw new NotFoundException(`Wallet with ID ${id} not found`);
        }

        // Convert balance to number for calculation (TypeORM returns decimal as string)
        wallet.balance = Number(wallet.balance) + amount;

        const transaction = this.transactionRepository.create({
            type: TransactionType.FUND,
            amount: amount,
            toWalletId: id,
            idempotencyKey,
        });

        await this.transactionRepository.save(transaction);
        const updatedWallet = await this.walletRepository.save(wallet);

        return { wallet: updatedWallet, transaction };
    }

    async transfer(fromId: string, transferFundsDto: TransferFundsDto): Promise<{ fromWallet: Wallet; toWallet: Wallet; transaction: Transaction }> {
        const { toWalletId, amount, idempotencyKey } = transferFundsDto;

        if (idempotencyKey) {
            const existingTransaction = await this.transactionRepository.findOneBy({ idempotencyKey });
            if (existingTransaction) {
                const fromWallet = await this.walletRepository.findOneBy({ id: fromId });
                const toWallet = await this.walletRepository.findOneBy({ id: toWalletId });

                if (!fromWallet || !toWallet) {
                    // This case is tricky if wallets were deleted, but assuming soft delete or existence
                    throw new NotFoundException('One of the wallets involved in the existing transaction was not found');
                }
                return { fromWallet, toWallet, transaction: existingTransaction };
            }
        }

        const queryRunner = this.dataSource.createQueryRunner();

        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Lock rows to prevent race conditions
            const fromWallet = await queryRunner.manager.findOne(Wallet, {
                where: { id: fromId },
                lock: { mode: 'pessimistic_write' },
            });

            if (!fromWallet) {
                throw new NotFoundException(`Sender wallet with ID ${fromId} not found`);
            }

            const toWallet = await queryRunner.manager.findOne(Wallet, {
                where: { id: toWalletId },
                lock: { mode: 'pessimistic_write' },
            });

            if (!toWallet) {
                throw new NotFoundException(`Receiver wallet with ID ${toWalletId} not found`);
            }

            if (Number(fromWallet.balance) < amount) {
                throw new BadRequestException('Insufficient balance');
            }

            fromWallet.balance = Number(fromWallet.balance) - amount;
            toWallet.balance = Number(toWallet.balance) + amount;

            await queryRunner.manager.save(fromWallet);
            await queryRunner.manager.save(toWallet);

            const transaction = queryRunner.manager.create(Transaction, {
                type: TransactionType.TRANSFER,
                amount,
                fromWalletId: fromId,
                toWalletId,
                idempotencyKey,
            });

            await queryRunner.manager.save(transaction);

            await queryRunner.commitTransaction();

            return { fromWallet, toWallet, transaction };
        } catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        } finally {
            await queryRunner.release();
        }
    }


    async findOne(id: string): Promise<{ wallet: Wallet; transactions: Transaction[] }> {
        const wallet = await this.walletRepository.findOneBy({ id });
        if (!wallet) {
            throw new NotFoundException(`Wallet with ID ${id} not found`);
        }

        const transactions = await this.transactionRepository.find({
            where: [
                { fromWalletId: id },
                { toWalletId: id },
            ],
            order: { timestamp: 'DESC' },
        });

        return { wallet, transactions };
    }
}
