import { app } from './app';
import { config, requireStartupConfig } from './config';
import { sequelize } from './models';

async function start() {
  requireStartupConfig();
  await sequelize.authenticate();
  await sequelize.sync();
  app.listen(config.port, () => console.log(`Pet Finder: http://localhost:${config.port}`));
}

start().catch(error => { console.error('No se pudo iniciar Pet Finder:', error); process.exitCode = 1; });
