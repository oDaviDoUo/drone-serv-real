import fs from 'fs/promises';
import fetch from 'node-fetch';
import path from 'path';

const DRZ_URL =
  'https://drz.lv/api/v1/export-history/UASZoneVersion';

const DATA_PATH = path.resolve('src/data/flyzones.json');

export async function updateFlyZones() {
  const res = await fetch(DRZ_URL);

  if (!res.ok) {
    throw new Error(`DRZ fetch failed: ${res.status}`);
  }

  const data = await res.json();
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2));
  console.log('[FLYZONES] updated');
}
