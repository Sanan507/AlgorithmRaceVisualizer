import type { CatalogResponse } from '../models/types';
import { BenchmarksDashboard } from '../components/BenchmarksDashboard';
import { algoDatabase } from '../data/algoDatabase';

export function HistoryPage({ catalog }: { catalog: CatalogResponse }) {
  return <BenchmarksDashboard catalog={catalog} algoDatabase={algoDatabase} />;
}
