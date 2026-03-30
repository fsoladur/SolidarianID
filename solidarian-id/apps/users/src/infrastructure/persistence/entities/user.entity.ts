import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity({ name: 'tbl_Usuarios' })
export class UserEntity {
  @PrimaryColumn('uuid', { name: 'Id' })
  id: string;

  @Column({ name: 'FullName' })
  fullName: string;

  @Column({
    name: 'MobilePhone',
    unique: true,
    nullable: true,
    default: null,
  })
  mobilePhone: string | null;

  @Column({ name: 'Username', unique: true })
  username: string;

  @Column({ name: 'PasswordHash', nullable: true, default: null })
  passwordHash: string | null;

  @Column({ name: 'City' })
  city: string;

  @Column({ name: 'CountryCode', length: 2 })
  countryCode: string;

  @Column({ name: 'Email', nullable: true, default: null, unique: true })
  email: string | null;

  @Column({ name: 'GoogleId', nullable: true, default: null, unique: true })
  googleId: string | null;
}
