import { RegisterUserCommand, UsersService } from '@app/users/domain/services/users.service';
import { LoginUserDtoRequest } from '@app/users/infrastructure/presentation/dtos/login-user.request.dto';
import { OAuthTokenResponseDto } from '@app/users/infrastructure/presentation/dtos/oauth-token.response.dto';
import { RegisterUserDtoRequest } from '@app/users/infrastructure/presentation/dtos/register-user.request.dto';
import { UpdateUserProfileDtoRequest } from '@app/users/infrastructure/presentation/dtos/update-user-profile.dto';
import { GoogleOAuthGuard } from '@app/users/infrastructure/presentation/guards/google-oauth.guard';
import { GoogleProfile } from '@app/users/infrastructure/presentation/strategies/google.strategy';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';

@Controller('/api/users')
@ApiTags('Users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Creating an account for SolidarianID' })
  @ApiBody({ type: RegisterUserDtoRequest })
  @ApiCreatedResponse({
    description: 'User created successfully',
  })
  @ApiConflictResponse({
    description: 'Either the username or the phone number (or both) were registered previously',
  })
  @ApiBadRequestResponse({ description: 'Invalid request payload' })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async register(@Body() dto: RegisterUserDtoRequest, @Res() res: Response): Promise<void> {
    const command: RegisterUserCommand = {
      fullName: dto.fullName,
      username: dto.username,
      mobilePhone: dto.mobilePhone,
      password: dto.password,
      city: dto.city,
      countryCode: dto.countryCode,
    };

    const userResult = await this.usersService.registerUser(command);
    if (userResult.isLeft()) {
      throw userResult.value;
    }

    // Si no hay error, retornar 201 Created con Location header
    res.setHeader('Location', `/users/${userResult.value}`);
    res.status(HttpStatus.CREATED).send();
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login for SolidarianID' })
  @ApiBody({ type: LoginUserDtoRequest })
  @ApiOkResponse({
    description: 'User logged in successfully',
  })
  @ApiBadRequestResponse({ description: 'Invalid request payload' })
  async login(@Body() dto: LoginUserDtoRequest, @Res() res: Response): Promise<void> {
    const loginResult = await this.usersService.loginUser(dto.username, dto.password);

    if (loginResult.isLeft()) {
      throw loginResult.value;
    }

    res.status(loginResult.value ? HttpStatus.OK : HttpStatus.UNAUTHORIZED).send();
  }

  @ApiOperation({ summary: 'Update user profile information' })
  @ApiBody({ type: UpdateUserProfileDtoRequest })
  @ApiNoContentResponse({ description: 'User profile updated successfully' })
  @ApiBadRequestResponse({ description: 'Invalid request payload' })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Patch(':id')
  async updateUserProfile(
    @Param('id') id: string,
    @Body() updateUserProfileDto: UpdateUserProfileDtoRequest,
    @Res() response: Response,
  ) {
    const user = await this.usersService.updateUserProfile(id, {
      fullName: updateUserProfileDto.fullName,
      username: updateUserProfileDto.username,
      mobilePhone: updateUserProfileDto.mobilePhone,
      city: updateUserProfileDto.city,
      countryCode: updateUserProfileDto.countryCode,
    });

    if (user.isLeft()) {
      throw user.value;
    }

    response.status(HttpStatus.NO_CONTENT).send();
  }

  @Get('auth/google')
  @UseGuards(GoogleOAuthGuard)
  @ApiOperation({ summary: 'Initiate Google OAuth2 authentication flow' })
  googleAuth(): void {
    // Guard redirects to Google -- no body needed
  }

  @Get('auth/google/callback')
  @UseGuards(GoogleOAuthGuard)
  @ApiOperation({ summary: 'Google OAuth2 callback -- returns a JWT access token' })
  @ApiOkResponse({ type: OAuthTokenResponseDto, description: 'JWT access token issued successfully' })
  @ApiInternalServerErrorResponse({ description: 'Internal server error' })
  async googleAuthCallback(@Req() req: Request, @Res() res: Response): Promise<void> {
    const profile = req.user as GoogleProfile;

    const result = await this.usersService.findOrCreateOAuthUser({
      googleId: profile.googleId,
      email: profile.email,
      fullName: profile.fullName,
    });

    if (result.isLeft()) {
      throw result.value;
    }

    const { userId, username, email } = result.value;

    const accessToken = this.jwtService.sign({ sub: userId, username, email });

    const response: OAuthTokenResponseDto = {
      accessToken,
      tokenType: 'Bearer',
      userId,
      username,
      email,
    };

    res.status(HttpStatus.OK).json(response);
  }
}
