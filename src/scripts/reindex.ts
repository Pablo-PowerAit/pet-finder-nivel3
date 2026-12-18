import { requireStartupConfig } from '../config';
import { Report, sequelize } from '../models';
import { indexReport } from '../services/search';

async function main() {
  requireStartupConfig();
  await sequelize.authenticate();
  const reports = await Report.findAll();
  for (const report of reports) await indexReport(report);
  console.log(`Se indexaron ${reports.length} reportes`);
  await sequelize.close();
}
main().catch(error => { console.error(error); process.exitCode = 1; });
