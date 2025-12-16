import { IsString, IsNumber, IsPositive, IsNotEmpty, IsOptional } from 'class-validator';

export class TransferFundsDto {
    @IsString()
    @IsNotEmpty()
    fromWalletId: string;

    @IsString()
    @IsNotEmpty()
    toWalletId: string;

    @IsNumber()
    @IsPositive()
    amount: number;

    @IsString()
    @IsOptional()
    idempotencyKey?: string;
}
