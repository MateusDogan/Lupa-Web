// Página de opções: salva a cada mudança.
import { lerConfiguracoes, salvarConfiguracoes } from './configuracoes.js';

const $ = (id) => document.getElementById(id);
let aviso;
const salvo = () => { $('salvo').textContent = 'Salvo.'; clearTimeout(aviso); aviso = setTimeout(() => { $('salvo').textContent = ''; }, 1500); };

const cfg = await lerConfiguracoes();
$('detalhado').checked = cfg.detalhado;
$('simularCelular').checked = cfg.simularCelular;
$('simularCelular').addEventListener('change', async (e) => { await salvarConfiguracoes({ simularCelular: e.target.checked }); salvo(); });
$('recusamRobos').value = cfg.recusamRobos.join('\n');

$('detalhado').addEventListener('change', async (e) => { await salvarConfiguracoes({ detalhado: e.target.checked }); salvo(); });
$('recusamRobos').addEventListener('change', async (e) => {
  const lista = e.target.value.split(/[\s,]+/).map((d) => d.trim().toLowerCase()).filter(Boolean);
  await salvarConfiguracoes({ recusamRobos: [...new Set(lista)] });
  e.target.value = [...new Set(lista)].join('\n');
  salvo();
});
