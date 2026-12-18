import { algoliasearch } from 'algoliasearch';
import { Op } from 'sequelize';
import { config } from '../config';
import { HttpError } from '../middleware/errors';
import { Report, User, publicReport } from '../models';

function client() {
  if (!config.algolia.appId || !config.algolia.apiKey) throw new HttpError(503, 'Falta configurar Algolia');
  return algoliasearch(config.algolia.appId, config.algolia.apiKey);
}

export async function indexReport(report: Report): Promise<void> {
  if (report.status === 'encontrada') {
    await removeFromIndex(report.id);
    return;
  }
  await client().saveObject({ indexName: config.algolia.indexName, body: {
    objectID: String(report.id), petName: report.petName, status: report.status,
    _geoloc: { lat: report.latitude, lng: report.longitude }
  } });
}

export async function removeFromIndex(id: number): Promise<void> {
  await client().deleteObject({ indexName: config.algolia.indexName, objectID: String(id) });
}

export async function nearbyReports(latitude: number, longitude: number, radius: number) {
  const result = await client().searchSingleIndex({
    indexName: config.algolia.indexName,
    searchParams: { query: '', aroundLatLng: `${latitude},${longitude}`, aroundRadius: radius,
      hitsPerPage: 100 }
  });
  const ids = result.hits.map(hit => Number(hit.objectID)).filter(Number.isInteger);
  if (!ids.length) return [];
  const reports = await Report.findAll({
    where: { id: { [Op.in]: ids }, status: 'perdida' },
    include: [{ model: User, as: 'owner', attributes: ['id', 'name'] }]
  });
  const byId = new Map(reports.map(report => [report.id, report]));
  return ids.map(id => byId.get(id)).filter((report): report is Report => !!report).map(publicReport);
}
