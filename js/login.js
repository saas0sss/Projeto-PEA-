// Login do protótipo: qualquer e-mail e senha entram, mas o Termo de Uso tem q estar aceito.
// Qnd entrar, guarda a data e a hora de aceite no navegador (localStorage).
(function () {
  'use strict';

  var VERSAO_TERMO = '1.0';
  var form = document.getElementById('form-login');
  var caixa = document.getElementById('aceite-termo');
  var erro = document.getElementById('erro-termo');

  function entrar() {
    if (!caixa.checked) {
      erro.textContent = 'Para entrar, marque que você leu e aceita os Termos de Uso.';
      caixa.focus();
      return;
    }
    try {
      localStorage.setItem('pea_termo', JSON.stringify({ versao: VERSAO_TERMO, data: new Date().toISOString() }));
    } catch (e) { /* sem localStorage: segue sem guardar o registro */ }
    location.href = 'home.html';
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); entrar(); });
  document.getElementById('btn-google').addEventListener('click', entrar);
  caixa.addEventListener('change', function () { if (caixa.checked) erro.textContent = ''; });
})();
