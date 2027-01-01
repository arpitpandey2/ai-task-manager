import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The port is fixed because the backend's CORS setting names it.
export default defineConfig({ plugins: [react()], server: { port: 5173, strictPort: true } });
