// Velocidade do processador, medida como o Lighthouse ("BenchmarkIndex"). Roda dentro de uma página.
// Serve para ajustar a lentidão simulada: um computador rápido precisa de mais lentidão para parecer o mesmo celular.
export function indiceDeVelocidade() {
  const comLixo = () => {
    const inicio = performance.now();
    let n = 0;
    while (performance.now() - inicio < 500) {
      let s = '';
      for (let j = 0; j < 10000; j++) s += 'a';
      if (s.length === 1) throw new Error('nunca');
      n++;
    }
    return Math.round(n / 10 / ((performance.now() - inicio) / 1000));
  };
  const semLixo = () => {
    const a = [];
    const b = [];
    for (let i = 0; i < 100000; i++) a[i] = b[i] = i;
    const inicio = performance.now();
    let n = 0;
    while (n % 10 !== 0 || performance.now() - inicio < 500) {
      const [de, para] = n % 2 === 0 ? [a, b] : [b, a];
      for (let j = 0; j < de.length; j++) para[j] = de[j];
      n++;
    }
    return Math.round(n / 10 / ((performance.now() - inicio) / 1000));
  };
  return (comLixo() + semLixo()) / 2;
}

// Lentidão do processador para simular o celular. O Lighthouse usa 4x pensando num computador comum
// (índice a partir de ~1300); num computador mais fraco, 4x deixaria a página lenta demais,
// então a lentidão diminui na mesma proporção (nunca abaixo de 1x).
export function lentidaoDoCelular(indice) {
  if (!indice || indice >= 1300) return 4;
  return Math.max(1, Math.round((4 * indice / 1300) * 10) / 10);
}
