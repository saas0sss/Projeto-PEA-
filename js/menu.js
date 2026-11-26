// Barra lateral do grupo, usada nas telas Calendário, Fórum e Materiais.
// Para ativar um ícone novo no futuro (ex.: Relatórios), basta trocar href: null pelo nome da página.
// Cada página diz qual ícone está ativo em <nav id="barra" data-ativo="forum">. (Parte pelo claude)
(function () {
  'use strict';

  var P = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var ITENS = [
    { id: 'calendario', rotulo: 'Calendário', href: 'calendario.html',
      svg: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' },
    { id: 'forum', rotulo: 'Fórum', href: 'forum.html',
      svg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' },
    { id: 'materiais', rotulo: 'Materiais', href: 'materiais.html',
      svg: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>' },
    { id: 'relatorios', rotulo: 'Relatórios', href: 'relatorio.html',
      svg: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 18v-3M12 18v-6M16 18v-4"/>' }
  ];

  var barra = document.getElementById('barra');
  var ativo = barra.getAttribute('data-ativo');
  var html = '<div class="barra-grupo">';

  ITENS.forEach(function (i) {
    var icone = '<svg viewBox="0 0 24 24" ' + P + '>' + i.svg + '</svg>';
    if (!i.href) {
      html += '<span class="icone" aria-disabled="true" role="img" title="' + i.rotulo + ' (em breve)" aria-label="' + i.rotulo + ' (em breve)">' + icone + '</span>';
    } else {
      html += '<a class="icone" href="' + i.href + '" title="' + i.rotulo + '" aria-label="' + i.rotulo + '"' +
              (i.id === ativo ? ' aria-current="page"' : '') + '>' + icone + '</a>';
    }
  });

  html += '</div><div class="barra-grupo">' +
          '<a class="icone solto" href="home.html" title="Voltar para Meus Grupos" aria-label="Voltar para Meus Grupos">' +
          '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2 12h3v9h5v-6h4v6h5v-9h3z"/></svg></a></div>';

  barra.innerHTML = html;
})();
