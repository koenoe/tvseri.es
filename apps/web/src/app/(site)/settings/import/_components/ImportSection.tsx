import { loadImporter } from '../_data/importer';
import Importer from './Importer';

export default async function ImportSection() {
  const data = await loadImporter();
  return (
    <Importer
      lastImport={data.lastImport}
      posters={data.posters}
      providers={data.providers}
      username={data.username}
    />
  );
}
