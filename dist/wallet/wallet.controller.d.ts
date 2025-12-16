import { WalletService } from './wallet.service';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { TransferFundsDto } from './dto/transfer-funds.dto';
export declare class WalletController {
    private readonly walletService;
    constructor(walletService: WalletService);
    create(createWalletDto: CreateWalletDto): Promise<import("./entities/wallet.entity").Wallet>;
    fund(id: string, fundWalletDto: FundWalletDto): Promise<{
        wallet: import("./entities/wallet.entity").Wallet;
        transaction: import("./entities/transaction.entity").Transaction;
    }>;
    transfer(transferFundsDto: TransferFundsDto): Promise<{
        fromWallet: import("./entities/wallet.entity").Wallet;
        toWallet: import("./entities/wallet.entity").Wallet;
        transaction: import("./entities/transaction.entity").Transaction;
    }>;
    findOne(id: string): Promise<{
        wallet: import("./entities/wallet.entity").Wallet;
        transactions: import("./entities/transaction.entity").Transaction[];
    }>;
}
