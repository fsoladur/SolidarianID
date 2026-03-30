import { Either, left, right } from '@app/ddd/either';
import { RepositoryException } from '@app/ddd/repository/exceptions/repository.exception';
import { UserConflictError } from '@app/users/domain/errors/userconflict-error';
import { User } from '@app/users/domain/model/user';
import { UsersPublisherPort } from '@app/users/domain/ports/users.publisher.port';
import { UsersRepositoryPort } from '@app/users/domain/ports/users.repository.port';
import {
  OAuthProfile,
  OAuthUserResult,
  RegisterUserCommand,
  UpdateUserProfileCommand,
  UsersService,
} from '@app/users/domain/services/users.service';
import { PasswordManager } from '@app/utils/security/password-manager';
import { ValidationError } from '@app/value-objects/errors/validation/validation-error';
import { MobilePhone } from '@app/value-objects/model/mobile-phone';
import { Username } from '@app/value-objects/model/username';
import { Injectable } from '@nestjs/common';
import { EventType } from '@solidarianid/kafka';

/** Maximum characters taken from the email local-part when deriving an OAuth username. */
const MAX_OAUTH_USERNAME_LENGTH = 14;

/** Default city assigned to OAuth users who have not yet completed their profile. */
const DEFAULT_OAUTH_CITY = 'Unknown';

/** Default ISO 3166-1 alpha-2 placeholder for OAuth users who have not yet set their location. */
const DEFAULT_OAUTH_COUNTRY_CODE = 'XX';

@Injectable()
export class UsersServiceImpl extends UsersService {
  constructor(
    private readonly usersRepository: UsersRepositoryPort,
    private readonly passwordManager: PasswordManager,
    private readonly usersPublisher: UsersPublisherPort,
  ) {
    super();
  }

  async registerUser(command: RegisterUserCommand): Promise<Either<Error, string>> {
    // 1. Hashear la contraseña desde el principio para evitar trabajo innecesario
    const passwordHashingResult = await this.passwordManager.validateAndHashPassword(command.password);
    if (passwordHashingResult.isLeft()) return left(passwordHashingResult.value);

    // 2. Crear Value Objects móvil y username para comprobar unicidad
    const phoneResult = MobilePhone.create(command.mobilePhone);
    if (phoneResult.isLeft()) return left(phoneResult.value);

    const usernameResult = Username.create(command.username);
    if (usernameResult.isLeft()) return left(usernameResult.value);

    // 2a. Comprobar si el numero de telefono ya existe
    const userPhoneExists = await this.usersRepository.existsByMobilePhone(phoneResult.value.value);
    if (userPhoneExists.isLeft()) return left(userPhoneExists.value);

    if (userPhoneExists.value)
      return left(new UserConflictError('The provided mobile phone is already signed up in SolidarianID.'));

    // 2b. Comprobar si el nombre de usuario existe
    const userNameExists = await this.usersRepository.existsByUsername(usernameResult.value.value);
    if (userNameExists.isLeft()) return left(userNameExists.value);

    if (userNameExists.value)
      return left(new UserConflictError('The provided user name is already signed up in SolidarianID.'));

    // 3. Crear el usuario
    const user = User.create({
      fullName: command.fullName,
      username: command.username,
      mobilePhone: command.mobilePhone,
      passwordHash: passwordHashingResult.value,
      city: command.city,
      countryCode: command.countryCode,
    });

    if (user.isLeft()) return left(user.value);

    // 5. Persistir en BD
    const res = await this.usersRepository.save(user.value);

    if (res.isLeft()) return left(res.value);

    await this.usersPublisher.publish(EventType.USER_CREATED, user.value);

    // 6. Retornar ID del usuario creado
    return right(user.value.id.value);
  }

  async loginUser(username: string, password: string): Promise<Either<Error, boolean>> {
    const usernameOrError = Username.create(username);
    if (usernameOrError.isLeft()) return left(usernameOrError.value);

    const userOrError = await this.usersRepository.findByUsername(usernameOrError.value.value);

    if (userOrError.isLeft()) return left(userOrError.value);

    const passwordMatch = await this.passwordManager.comparePassword(password, userOrError.value.passwordHash ?? '');

    return right(passwordMatch);
  }

  async updateUserProfile(
    userId: string,
    updateUserProfileCommand: UpdateUserProfileCommand,
  ): Promise<Either<ValidationError | RepositoryException, void>> {
    const { fullName, username, mobilePhone, city, countryCode } = updateUserProfileCommand;

    const userOrError = await this.usersRepository.findById(userId);

    if (userOrError.isLeft()) {
      return left(userOrError.value);
    }

    const user = userOrError.value;

    const mobilePhoneUnavailable = await this.isMobilePhoneUnavailable(mobilePhone, userId);
    if (mobilePhoneUnavailable.isLeft()) return left(mobilePhoneUnavailable.value);
    if (mobilePhoneUnavailable.value)
      return left(new UserConflictError('The provided mobile phone is already signed up in SolidarianID.'));

    const usernameUnavailable = await this.isUsernameUnavailable(username, userId);
    if (usernameUnavailable.isLeft()) return left(usernameUnavailable.value);
    if (usernameUnavailable.value)
      return left(new UserConflictError('The provided user name is already signed up in SolidarianID.'));

    const userUpdateOrError = user.updateUserProfile(fullName, username, mobilePhone, city, countryCode);

    if (userUpdateOrError.isLeft()) {
      return left(userUpdateOrError.value);
    }

    const saveResult = await this.usersRepository.save(user);

    if (saveResult.isLeft()) {
      return left(saveResult.value);
    }

    await this.usersPublisher.publish(EventType.USER_UPDATED, user);

    return right(undefined);
  }

  private async isMobilePhoneUnavailable(
    mobilePhone: string | undefined,
    excludeUserId?: string,
  ): Promise<Either<RepositoryException, boolean>> {
    if (mobilePhone) {
      const mobilePhoneExists = await this.usersRepository.existsByMobilePhone(mobilePhone, excludeUserId);
      return mobilePhoneExists;
    }

    return right(false);
  }

  private async isUsernameUnavailable(
    username: string | undefined,
    excludeUserId?: string,
  ): Promise<Either<RepositoryException, boolean>> {
    if (username) {
      const usernameExists = await this.usersRepository.existsByUsername(username, excludeUserId);
      return usernameExists;
    }

    return right(false);
  }

  async findOrCreateOAuthUser(profile: OAuthProfile): Promise<Either<Error, OAuthUserResult>> {
    // Check if user already exists by googleId
    const existingByGoogleId = await this.usersRepository.findByGoogleId(profile.googleId);
    if (existingByGoogleId.isLeft()) return left(existingByGoogleId.value);

    if (existingByGoogleId.value) {
      const existingUser = existingByGoogleId.value;
      return right({
        userId: existingUser.id.value,
        username: existingUser.username,
        email: existingUser.email ?? profile.email,
      });
    }

    // Check if a user with the same email already exists (link accounts)
    const existingByEmail = await this.usersRepository.findByEmail(profile.email);
    if (existingByEmail.isLeft()) return left(existingByEmail.value);

    if (existingByEmail.value) {
      const existingUser = existingByEmail.value;
      return right({
        userId: existingUser.id.value,
        username: existingUser.username,
        email: profile.email,
      });
    }

    // Create a new OAuth user with a derived username from the email local part
    const baseUsername =
      profile.email
        .split('@')[0]
        .replace(/[^A-Za-z0-9._]/g, '')
        .slice(0, MAX_OAUTH_USERNAME_LENGTH) || 'user';
    const username = await this.generateUniqueUsername(baseUsername);

    const userOrError = User.createFromOAuth({
      fullName: profile.fullName,
      username,
      email: profile.email,
      googleId: profile.googleId,
      city: DEFAULT_OAUTH_CITY,
      countryCode: DEFAULT_OAUTH_COUNTRY_CODE,
    });

    if (userOrError.isLeft()) return left(userOrError.value);

    const user = userOrError.value;
    const saveResult = await this.usersRepository.save(user);
    if (saveResult.isLeft()) return left(saveResult.value);

    await this.usersPublisher.publish(EventType.USER_CREATED, user);

    return right({
      userId: user.id.value,
      username: user.username,
      email: profile.email,
    });
  }

  private async generateUniqueUsername(base: string): Promise<string> {
    let candidate = base;
    let attempt = 0;
    while (true) {
      const exists = await this.usersRepository.existsByUsername(candidate);
      if (exists.isRight() && !exists.value) {
        return candidate;
      }
      attempt++;
      candidate = `${base}${attempt}`;
    }
  }
}
