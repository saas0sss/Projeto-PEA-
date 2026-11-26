
(function () {
  'use strict';

  var ANO = 2026;
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
               'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  var hoje = new Date();
  var mes = hoje.getFullYear() === ANO ? hoje.getMonth() : 10; // se hoje não é 2026, abre em Novembro

  var grade = document.getElementById('dias');
  var nome = document.getElementById('mes-nome');
  var ant = document.getElementById('mes-ant');
  var prox = document.getElementById('mes-prox');

  function desenhar() {
    nome.textContent = MESES[mes];
    ant.disabled = mes === 0;
    prox.disabled = mes === 11;
    grade.textContent = '';

    var primeiro = new Date(ANO, mes, 1).getDay();     // 0 = domingo
    var total = new Date(ANO, mes + 1, 0).getDate();   // dias no mês
    var celulas = Math.ceil((primeiro + total) / 7) * 7;

    for (var i = 0; i < celulas; i++) {
      var c = document.createElement('div');
      var dia = i - primeiro + 1;
      if (dia < 1 || dia > total) {
        c.className = 'dia vazio';
      } else {
        c.className = 'dia';
        c.textContent = dia;
        if (hoje.getFullYear() === ANO && hoje.getMonth() === mes && hoje.getDate() === dia) {
          c.className += ' hoje';
          c.setAttribute('aria-label', 'Hoje, dia ' + dia);
        }
      }
      grade.appendChild(c);
    }
  }

  ant.addEventListener('click', function () { if (mes > 0) { mes--; desenhar(); } });
  prox.addEventListener('click', function () { if (mes < 11) { mes++; desenhar(); } });
  desenhar();
})();
