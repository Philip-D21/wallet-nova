"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const wallet_entity_1 = require("./entities/wallet.entity");
const transaction_entity_1 = require("./entities/transaction.entity");
let WalletService = class WalletService {
    walletRepository;
    transactionRepository;
    dataSource;
    constructor(walletRepository, transactionRepository, dataSource) {
        this.walletRepository = walletRepository;
        this.transactionRepository = transactionRepository;
        this.dataSource = dataSource;
    }
    async create(createWalletDto) {
        const wallet = this.walletRepository.create({
            currency: createWalletDto.currency || 'USD',
            balance: 0,
        });
        return this.walletRepository.save(wallet);
    }
    async fund(id, fundWalletDto) {
        const { amount, idempotencyKey } = fundWalletDto;
        if (idempotencyKey) {
            const existingTransaction = await this.transactionRepository.findOneBy({ idempotencyKey });
            if (existingTransaction) {
                const wallet = await this.walletRepository.findOneBy({ id });
                if (!wallet) {
                    throw new common_1.NotFoundException(`Wallet with ID ${id} not found`);
                }
                return { wallet, transaction: existingTransaction };
            }
        }
        const wallet = await this.walletRepository.findOneBy({ id });
        if (!wallet) {
            throw new common_1.NotFoundException(`Wallet with ID ${id} not found`);
        }
        wallet.balance = Number(wallet.balance) + amount;
        const transaction = this.transactionRepository.create({
            type: transaction_entity_1.TransactionType.FUND,
            amount: amount,
            toWalletId: id,
            idempotencyKey,
        });
        await this.transactionRepository.save(transaction);
        const updatedWallet = await this.walletRepository.save(wallet);
        return { wallet: updatedWallet, transaction };
    }
    async transfer(fromId, transferFundsDto) {
        const { toWalletId, amount, idempotencyKey } = transferFundsDto;
        if (idempotencyKey) {
            const existingTransaction = await this.transactionRepository.findOneBy({ idempotencyKey });
            if (existingTransaction) {
                const fromWallet = await this.walletRepository.findOneBy({ id: fromId });
                const toWallet = await this.walletRepository.findOneBy({ id: toWalletId });
                if (!fromWallet || !toWallet) {
                    throw new common_1.NotFoundException('One of the wallets involved in the existing transaction was not found');
                }
                return { fromWallet, toWallet, transaction: existingTransaction };
            }
        }
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        try {
            const fromWallet = await queryRunner.manager.findOne(wallet_entity_1.Wallet, {
                where: { id: fromId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!fromWallet) {
                throw new common_1.NotFoundException(`Sender wallet with ID ${fromId} not found`);
            }
            const toWallet = await queryRunner.manager.findOne(wallet_entity_1.Wallet, {
                where: { id: toWalletId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!toWallet) {
                throw new common_1.NotFoundException(`Receiver wallet with ID ${toWalletId} not found`);
            }
            if (Number(fromWallet.balance) < amount) {
                throw new common_1.BadRequestException('Insufficient balance');
            }
            fromWallet.balance = Number(fromWallet.balance) - amount;
            toWallet.balance = Number(toWallet.balance) + amount;
            await queryRunner.manager.save(fromWallet);
            await queryRunner.manager.save(toWallet);
            const transaction = queryRunner.manager.create(transaction_entity_1.Transaction, {
                type: transaction_entity_1.TransactionType.TRANSFER,
                amount,
                fromWalletId: fromId,
                toWalletId,
                idempotencyKey,
            });
            await queryRunner.manager.save(transaction);
            await queryRunner.commitTransaction();
            return { fromWallet, toWallet, transaction };
        }
        catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        }
        finally {
            await queryRunner.release();
        }
    }
    async findOne(id) {
        const wallet = await this.walletRepository.findOneBy({ id });
        if (!wallet) {
            throw new common_1.NotFoundException(`Wallet with ID ${id} not found`);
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
};
exports.WalletService = WalletService;
exports.WalletService = WalletService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(wallet_entity_1.Wallet)),
    __param(1, (0, typeorm_1.InjectRepository)(transaction_entity_1.Transaction)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.DataSource])
], WalletService);
//# sourceMappingURL=wallet.service.js.map