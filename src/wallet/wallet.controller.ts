import { Controller, Get, Post, Body, Param, UsePipes, ValidationPipe } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { TransferFundsDto } from './dto/transfer-funds.dto';


@Controller('wallets')
export class WalletController {
    constructor(private readonly walletService: WalletService) { }

    @Post()
    @UsePipes(new ValidationPipe({ transform: true }))
    create(@Body() createWalletDto: CreateWalletDto) {
        return this.walletService.create(createWalletDto);
    }


    @Post(':id/fund')
    @UsePipes(new ValidationPipe({ transform: true }))
    fund(@Param('id') id: string, @Body() fundWalletDto: FundWalletDto) {
        return this.walletService.fund(id, fundWalletDto);
    }


    @Post('transfer')
    @UsePipes(new ValidationPipe({ transform: true }))
    transfer(@Body() transferFundsDto: TransferFundsDto) {
        // In a real app, we'd get the sender ID from the authenticated user
        return this.walletService.transfer(transferFundsDto.fromWalletId, transferFundsDto);
    }


    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.walletService.findOne(id);
    }
}
