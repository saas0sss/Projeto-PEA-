
(function () {
  'use strict';
  var BASE = 3; // curtidas "de exemplo" já na mensagem
  var botao = document.getElementById('curtir');
  var conta = document.getElementById('curtidas');
  var curtiu = false;
  try { curtiu = localStorage.getItem('pea_curtiu') === '1'; } catch (e) {}

  function mostrar() {
    botao.setAttribute('aria-pressed', curtiu ? 'true' : 'false');
    conta.textContent = BASE + (curtiu ? 1 : 0);
  }
  botao.addEventListener('click', function () {
    curtiu = !curtiu;
    try { localStorage.setItem('pea_curtiu', curtiu ? '1' : '0'); } catch (e) {}
    mostrar();
  });
  mostrar();
})();
