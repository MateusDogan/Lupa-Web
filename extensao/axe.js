// axe-core para injetar na aba, com os títulos das regras em português. Fica em globalThis.__qaAxe.
// Só os títulos (rules): o resto da tradução usa modelos que geram código em tempo de execução,
// o que o Chrome proíbe dentro de extensões.
import axe from 'axe-core';
import ptBR from 'axe-core/locales/pt_BR.json';

try {
  axe.configure({ locale: { lang: ptBR.lang, rules: ptBR.rules } });
} catch (e) {
  // sem tradução, o axe continua funcionando em inglês
  globalThis.__qaAxeErro = String(e?.message || e);
}
globalThis.__qaAxe = axe;
