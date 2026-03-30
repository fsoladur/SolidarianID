import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KafkaDynamicModule } from '@solidarianid/kafka';
import { UsersService } from './domain/services/users.service';
import { UsersPublisherPort } from './domain/ports/users.publisher.port';
import { UsersRepositoryPort } from './domain/ports/users.repository.port';
import { UsersServiceImpl } from './application/services/users.service.impl';
import { GoogleStrategy } from './infrastructure/presentation/strategies/google.strategy';
import { JwtStrategy } from './infrastructure/presentation/strategies/jwt.strategy';
import { UsersController } from './infrastructure/presentation/controllers/users.controller';
import { UserEntity } from './infrastructure/persistence/entities/user.entity';
import { UserMapper } from './infrastructure/persistence/mappers/user.mapper';
import { UserEventMapper } from './infrastructure/messaging/mappers/user.event.mapper';
import { UsersRepositoryTypeORM } from './infrastructure/persistence/repositories/users-typeorm.repository';
import { UsersKafkaPublisherAdapter } from './infrastructure/messaging/producer/user.publisher';
import { DatabaseModule } from '@app/users/infrastructure/persistence/database.module';
import { PasswordManager } from '@app/utils/security/password-manager';
import { PasswordManagerBcrypt } from '@app/utils/security/password-manager-bcrypt';

@Module({
  imports: [
    DatabaseModule,
    TypeOrmModule.forFeature([UserEntity]),
    KafkaDynamicModule.register(process.env.KAFKA_USERS_CLIENT_ID ?? 'users'),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET') ?? 'solidarianid-secret',
        signOptions: { expiresIn: '1d' as const },
      }),
    }),
  ],
  controllers: [UsersController],
  providers: [
    UserMapper,
    UserEventMapper,
    GoogleStrategy,
    JwtStrategy,
    {
      provide: UsersService,
      useClass: UsersServiceImpl,
    },
    {
      provide: UsersPublisherPort,
      useClass: UsersKafkaPublisherAdapter,
    },
    {
      provide: UsersRepositoryPort,
      useClass: UsersRepositoryTypeORM,
    },
    {
      provide: PasswordManager,
      useClass: PasswordManagerBcrypt,
    },
  ],
})
export class UsersModule {}
