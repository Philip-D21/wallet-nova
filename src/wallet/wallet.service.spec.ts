import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { WalletService } from './wallet.service';
import { Wallet } from './entities/wallet.entity';
import { Transaction, TransactionType } from './entities/transaction.entity';
import { NotFoundException, BadRequestException } from '@nestjs/common';

type MockRepository<T = any> = Partial<Record<keyof Repository<any>, jest.Mock>> & {
  create: jest.Mock;
  save: jest.Mock;
  findOneBy: jest.Mock;
  find: jest.Mock;
};

const createMockRepository = <T = any>(): MockRepository<T> => ({
  create: jest.fn(),
  save: jest.fn(),
  findOneBy: jest.fn(),
  find: jest.fn(),
});

const createMockQueryRunner = () => ({
  connect: jest.fn(),
  startTransaction: jest.fn(),
  commitTransaction: jest.fn(),
  rollbackTransaction: jest.fn(),
  release: jest.fn(),
  manager: {
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
  },
});

describe('WalletService', () => {
  let service: WalletService;
  let walletRepository: MockRepository;
  let transactionRepository: MockRepository;
  let dataSource: DataSource;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WalletService,
        {
          provide: getRepositoryToken(Wallet),
          useValue: createMockRepository(),
        },
        {
          provide: getRepositoryToken(Transaction),
          useValue: createMockRepository(),
        },
        {
          provide: DataSource,
          useValue: {
            createQueryRunner: jest.fn().mockReturnValue(createMockQueryRunner()),
          },
        },
      ],
    }).compile();

    service = module.get<WalletService>(WalletService);
    walletRepository = module.get(getRepositoryToken(Wallet));
    transactionRepository = module.get(getRepositoryToken(Transaction));
    dataSource = module.get<DataSource>(DataSource);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a wallet', async () => {
      const walletDto = { currency: 'USD' };
      const expectedWallet = { id: '1', currency: 'USD', balance: 0 };

      walletRepository.create.mockReturnValue(expectedWallet);
      walletRepository.save.mockResolvedValue(expectedWallet);

      const result = await service.create(walletDto);

      expect(walletRepository.create).toHaveBeenCalledWith({
        currency: 'USD',
        balance: 0,
      });
      expect(result).toEqual(expectedWallet);
    });
  });

  describe('fund', () => {
    it('should fund a wallet', async () => {
      const walletId = '1';
      const fundDto = { amount: 100 };
      const existingWallet = { id: walletId, balance: 0 };
      const updatedWallet = { id: walletId, balance: 100 };
      const transaction = { id: 't1', amount: 100, type: TransactionType.FUND };

      walletRepository.findOneBy.mockResolvedValue(existingWallet);
      transactionRepository.create.mockReturnValue(transaction);
      transactionRepository.save.mockResolvedValue(transaction);
      walletRepository.save.mockResolvedValue(updatedWallet);

      const result = await service.fund(walletId, fundDto);

      expect(walletRepository.findOneBy).toHaveBeenCalledWith({ id: walletId });
      expect(walletRepository.save).toHaveBeenCalledWith(expect.objectContaining({ balance: 100 }));
      expect(result.wallet).toEqual(updatedWallet);
    });

    it('should throw error if wallet not found', async () => {
      walletRepository.findOneBy.mockResolvedValue(null);
      await expect(service.fund('1', { amount: 100 })).rejects.toThrow(NotFoundException);
    });

    it('should be idempotent', async () => {
      const walletId = '1';
      const idempotencyKey = 'key1';
      const fundDto = { amount: 100, idempotencyKey };
      const existingTransaction = { id: 't1', amount: 100, type: TransactionType.FUND, idempotencyKey };
      const wallet = { id: walletId, balance: 100 };

      transactionRepository.findOneBy.mockResolvedValue(existingTransaction);
      walletRepository.findOneBy.mockResolvedValue(wallet);

      const result = await service.fund(walletId, fundDto);

      expect(transactionRepository.findOneBy).toHaveBeenCalledWith({ idempotencyKey });
      expect(walletRepository.save).not.toHaveBeenCalled();
      expect(result.transaction).toEqual(existingTransaction);
    });
  });

  describe('transfer', () => {
    it('should transfer funds successfully', async () => {
      const fromId = '1';
      const toId = '2';
      const amount = 50;
      const transferDto = { fromWalletId: fromId, toWalletId: toId, amount };

      const fromWallet = { id: fromId, balance: 100 };
      const toWallet = { id: toId, balance: 0 };

      const queryRunner = dataSource.createQueryRunner();
      (queryRunner.manager.findOne as jest.Mock)
        .mockResolvedValueOnce(fromWallet)
        .mockResolvedValueOnce(toWallet);
      (queryRunner.manager.create as jest.Mock).mockReturnValue({});

      await service.transfer(fromId, transferDto);

      expect(queryRunner.startTransaction).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(queryRunner.manager.save).toHaveBeenCalledTimes(3); // fromWallet, toWallet, transaction
      expect(queryRunner.release).toHaveBeenCalled();
    });

    it('should rollback transaction on error', async () => {
      const queryRunner = dataSource.createQueryRunner();
      (queryRunner.manager.findOne as jest.Mock).mockRejectedValue(new Error('DB Error'));

      await expect(service.transfer('1', { fromWalletId: '1', toWalletId: '2', amount: 50 })).rejects.toThrow('DB Error');

      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });

    it('should be idempotent', async () => {
      const fromId = '1';
      const toId = '2';
      const idempotencyKey = 'key2';
      const transferDto = { fromWalletId: fromId, toWalletId: toId, amount: 50, idempotencyKey };
      const existingTransaction = { id: 't2', amount: 50, type: TransactionType.TRANSFER, idempotencyKey };
      const fromWallet = { id: fromId, balance: 50 };
      const toWallet = { id: toId, balance: 50 };

      transactionRepository.findOneBy.mockResolvedValue(existingTransaction);
      walletRepository.findOneBy.mockResolvedValueOnce(fromWallet).mockResolvedValueOnce(toWallet);

      const result = await service.transfer(fromId, transferDto);

      expect(transactionRepository.findOneBy).toHaveBeenCalledWith({ idempotencyKey });
      expect(dataSource.createQueryRunner).not.toHaveBeenCalled();
      expect(result.transaction).toEqual(existingTransaction);
    });
  });
});
