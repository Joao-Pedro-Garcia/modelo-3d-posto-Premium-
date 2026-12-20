// Testes de lógica (sem navegador): carteira, maquininha, autoatendimento e rotatividade.
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { environment: 'node', include: ['tests/**/*.test.js'], setupFiles: ['tests/setup.js'] },
});
