import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOAuthFields1768200000000 implements MigrationInterface {
  name = 'AddOAuthFields1768200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" ALTER COLUMN "MobilePhone" DROP NOT NULL`);
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" ALTER COLUMN "PasswordHash" DROP NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "tbl_Usuarios" ADD COLUMN IF NOT EXISTS "Email" character varying DEFAULT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "tbl_Usuarios" ADD COLUMN IF NOT EXISTS "GoogleId" character varying DEFAULT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" ADD CONSTRAINT "UQ_tbl_Usuarios_Email" UNIQUE ("Email")`);
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" ADD CONSTRAINT "UQ_tbl_Usuarios_GoogleId" UNIQUE ("GoogleId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" DROP CONSTRAINT IF EXISTS "UQ_tbl_Usuarios_GoogleId"`);
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" DROP CONSTRAINT IF EXISTS "UQ_tbl_Usuarios_Email"`);
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" DROP COLUMN IF EXISTS "GoogleId"`);
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" DROP COLUMN IF EXISTS "Email"`);
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" ALTER COLUMN "PasswordHash" SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE "tbl_Usuarios" ALTER COLUMN "MobilePhone" SET NOT NULL`);
  }
}
