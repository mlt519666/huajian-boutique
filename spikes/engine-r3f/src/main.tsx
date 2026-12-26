import { createRoot } from 'react-dom/client';
import { registerFleurBenchSync } from './bench/api';
import { App } from './App';
import './index.css';

// Register window.__FLEUR_BENCH__ synchronously at the earliest possible moment
registerFleurBenchSync();

const rootEl = document.getElementById('root');
if (rootEl) {
  // Deliberately omit React.StrictMode so WebGL contexts are not double-mounted during perf benchmarks
  createRoot(rootEl).render(<App />);
}
