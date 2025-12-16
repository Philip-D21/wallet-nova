import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity()
export class Wallet {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ default: 'USD' })
  currency: string;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  balance: number;

  constructor(partial: Partial<Wallet>) {
    Object.assign(this, partial);
  }
}