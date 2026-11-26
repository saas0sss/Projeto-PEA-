// Viu, aqui: Mostra quando os Termos de Uso foram aceitos (registro feito no login) pra ficar completinho.
(function () {
  'use strict';
  var alvo = document.getElementById('aceite-data');
  try {
    var r = JSON.parse(localStorage.getItem('pea_termo'));
    var d = new Date(r.data);
    if (!isNaN(d)) {
      alvo.textContent = 'Termos de Uso (v' + r.versao + ') aceitos em ' +
        d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '. ';
    }
  } catch (e) { /* sem registro: não mostra nada */ }
})();
