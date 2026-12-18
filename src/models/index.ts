import { DataTypes, Model, Sequelize } from 'sequelize';
import { config } from '../config';

export const sequelize = new Sequelize(config.databaseUrl || 'postgres://invalid:invalid@localhost/invalid', {
  dialect: 'postgres',
  logging: false,
  dialectOptions: config.databaseSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {}
});

export class User extends Model {
  declare id: number;
  declare name: string;
  declare email: string;
  declare location: string;
  declare passwordHash: string;
  declare readonly createdAt: Date;
}

User.init({
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  name: { type: DataTypes.STRING(100), allowNull: false },
  email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
  location: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },
  passwordHash: { type: DataTypes.STRING(255), allowNull: false }
}, { sequelize, modelName: 'User', tableName: 'users' });

export class Report extends Model {
  declare id: number;
  declare petName: string;
  declare description: string;
  declare status: 'perdida' | 'encontrada';
  declare photoUrl: string;
  declare photoPublicId: string;
  declare location: string;
  declare latitude: number;
  declare longitude: number;
  declare userId: number;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare owner?: User;
}

Report.init({
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  petName: { type: DataTypes.STRING(100), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.ENUM('perdida', 'encontrada'), allowNull: false, defaultValue: 'perdida' },
  photoUrl: { type: DataTypes.TEXT, allowNull: false },
  photoPublicId: { type: DataTypes.STRING(255), allowNull: false },
  location: { type: DataTypes.STRING(255), allowNull: false },
  latitude: { type: DataTypes.DOUBLE, allowNull: false },
  longitude: { type: DataTypes.DOUBLE, allowNull: false },
  userId: { type: DataTypes.INTEGER, allowNull: false, references: { model: User, key: 'id' } }
}, { sequelize, modelName: 'Report', tableName: 'reports', indexes: [{ fields: ['userId'] }] });

User.hasMany(Report, { foreignKey: 'userId' });
Report.belongsTo(User, { foreignKey: 'userId', as: 'owner' });

export function publicUser(user: User) {
  return { id: user.id, name: user.name, email: user.email, location: user.location, createdAt: user.createdAt };
}

export function publicReport(report: Report) {
  return {
    id: report.id, petName: report.petName, description: report.description,
    status: report.status, photoUrl: report.photoUrl, location: report.location,
    latitude: report.latitude, longitude: report.longitude, userId: report.userId,
    ownerName: report.owner?.name, createdAt: report.createdAt, updatedAt: report.updatedAt
  };
}
