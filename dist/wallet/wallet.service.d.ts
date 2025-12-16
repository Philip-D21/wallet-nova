import { Repository, DataSource } from 'typeorm';
import { Wallet } from './entities/wallet.entity';
import { Transaction } from './entities/transaction.entity';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { TransferFundsDto } from './dto/transfer-funds.dto';
export declare class WalletService {
    private readonly walletRepository;
    private readonly transactionRepository;
    private readonly dataSource;
    constructor(walletRepository: Repository<Wallet>, transactionRepository: Repository<Transaction>, dataSource: DataSource);
    create(createWalletDto: CreateWalletDto): Promise<Wallet>;
    fund(id: string, fundWalletDto: FundWalletDto): Promise<{
        wallet: Wallet;
        transaction: Transaction;
    }>;
    transfer(fromId: string, transferFundsDto: TransferFundsDto): Promise<{
        fromWallet: Wallet;
        toWallet: Wallet;
        transaction: Transaction;
    }>;
    findOne(id: string): Promise<{
        wallet: Wallet;
        transactions: Transaction[];
    }>;
}
