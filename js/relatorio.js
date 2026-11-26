// Página de Relatórios: a pessoa escolhe um CSV (ou planilha do Excel) exportado do banco,
// o site lê o arquivo, mostra um gráfico + uma tabela e dá pra baixar tudo em PDF.
// Nada vai pra servidor: o arquivo é lido aqui mesmo, no navegador (FileReader).
//
// Bibliotecas (carregadas no relatorio.html):
//   Chart.js = gráfico | SheetJS (XLSX) = ler Excel | jsPDF + autoTable = PDF
//
// Reconhece sozinho os dois relatórios feitos com as consultas SQL:
//   consulta 3 -> colunas noticia, grupo, total_comentarios, total_curtidas  (engajamento do Fórum)
//   consulta 4 -> colunas estudante, turma, total_sessoes, minutos_estudados (ranking de estudos)
// Qualquer outro arquivo cai no modo "genérico" (1ª coluna de texto vira o nome, colunas numéricas viram barras).
(function () {
  'use strict';

  // ---------- Elementos da página ----------
  var inputArquivo = document.getElementById('arquivo');
  var btnProcessar = document.getElementById('btn-processar');
  var btnPdf = document.getElementById('btn-pdf');
  var aviso = document.getElementById('aviso');
  var resultado = document.getElementById('resultado');
  var tituloRel = document.getElementById('rel-titulo');
  var metaRel = document.getElementById('rel-meta');
  var notaRel = document.getElementById('rel-nota');
  var caixa = document.getElementById('grafico-caixa');
  var canvas = document.getElementById('grafico');
  var tabela = document.getElementById('tabela');

  // ---------- Configurações ----------
  var NOMES = { // nome da coluna no banco -> nome que aparece pra pessoa
    noticia: 'Notícia', grupo: 'Grupo', total_comentarios: 'Comentários', total_curtidas: 'Curtidas',
    estudante: 'Estudante', turma: 'Turma', total_sessoes: 'Sessões de Pomodoro', minutos_estudados: 'Minutos estudados'
  };
  var CORES = ['#111111', '#9a9a9a', '#555555']; // mesmas cores do resto do site (preto e cinza)
  var LIMITE_GRAFICO = 10;                       // o gráfico mostra no máximo 10 barras (a tabela mostra tudo)
  var NUMERO = /^-?\d+([.,]\d+)?$/;              // "12", "12,5" ou "12.5"

  var grafico = null;         // guarda o gráfico atual pra apagar antes de desenhar outro
  var relatorioAtual = null;  // dados do relatório na tela (o PDF usa isso)

  // Pinta o fundo do gráfico de branco (sem isso, o PNG que vai pro PDF sai com fundo transparente/preto)
  var fundoBranco = {
    id: 'fundoBranco',
    beforeDraw: function (ch) {
      var c = ch.ctx;
      c.save();
      c.globalCompositeOperation = 'destination-over';
      c.fillStyle = '#fff';
      c.fillRect(0, 0, ch.width, ch.height);
      c.restore();
    }
  };

  // ---------- Funções pequenas de apoio ----------
  function mostrarAviso(texto) { aviso.textContent = texto; }

  // "Total Curtidas" / "total_curtidas" / "TOTAL_CURTIDAS" -> "total_curtidas" (pra comparar nomes de coluna)
  function semAcento(txt) {
    return String(txt).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().trim().replace(/\s+/g, '_');
  }

  function nomeBonito(cabecalho) {
    var chave = semAcento(cabecalho);
    if (NOMES[chave]) return NOMES[chave];
    var t = String(cabecalho).replace(/_/g, ' ').trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function paraNumero(v) {
    return typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'));
  }

  function formatar(v) { // números no padrão brasileiro (1.234)
    return typeof v === 'number' ? v.toLocaleString('pt-BR') : v;
  }

  function truncar(txt, max) {
    txt = String(txt);
    return txt.length > max ? txt.slice(0, max - 1) + '…' : txt;
  }

  // ---------- 1) Ler o arquivo ----------
  function lerComoTexto(arquivo, codificacao) {
    return new Promise(function (ok, erro) {
      var leitor = new FileReader();
      leitor.onload = function () { ok(leitor.result); };
      leitor.onerror = function () { erro(leitor.error); };
      leitor.readAsText(arquivo, codificacao);
    });
  }

  function lerComoBuffer(arquivo) {
    return new Promise(function (ok, erro) {
      var leitor = new FileReader();
      leitor.onload = function () { ok(leitor.result); };
      leitor.onerror = function () { erro(leitor.error); };
      leitor.readAsArrayBuffer(arquivo);
    });
  }

  // CSV salvo pelo Excel antigo vem em Windows-1252: se o UTF-8 deu caractere quebrado (�), lê de novo assim.
  function lerArquivoCsv(arquivo) {
    return lerComoTexto(arquivo, 'UTF-8').then(function (texto) {
      if (texto.indexOf('\uFFFD') !== -1) return lerComoTexto(arquivo, 'windows-1252');
      return texto;
    }).then(lerCSV);
  }

  // Transforma o texto do CSV numa matriz (lista de linhas, cada linha = lista de células).
  // Entende separador vírgula, ponto e vírgula ou tab, e campos entre aspas ("Olá, mundo").
  function lerCSV(texto) {
    if (texto.charCodeAt(0) === 0xFEFF) texto = texto.slice(1); // tira o BOM do início
    var primeira = texto.split(/\r?\n/)[0];
    var sep = ',', melhor = -1;
    [',', ';', '\t'].forEach(function (s) { // o separador é o que mais aparece na 1ª linha (cabeçalho)
      var n = primeira.split(s).length - 1;
      if (n > melhor) { melhor = n; sep = s; }
    });

    var linhas = [], linha = [], campo = '', aspas = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto[i];
      if (aspas) {
        if (c === '"') {
          if (texto[i + 1] === '"') { campo += '"'; i++; } // "" dentro de aspas = uma aspa de verdade
          else aspas = false;
        } else {
          campo += c;
        }
      } else if (c === '"') {
        aspas = true;
      } else if (c === sep) {
        linha.push(campo); campo = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && texto[i + 1] === '\n') i++;
        linha.push(campo); campo = '';
        linhas.push(linha); linha = [];
      } else {
        campo += c;
      }
    }
    if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
    return linhas;
  }

  // Excel (.xlsx / .xls): a SheetJS lê a primeira aba e devolve a mesma matriz do CSV.
  function lerPlanilha(buffer) {
    var pasta = XLSX.read(buffer, { type: 'array' });
    var aba = pasta.Sheets[pasta.SheetNames[0]];
    return XLSX.utils.sheet_to_json(aba, { header: 1, raw: true, defval: '' });
  }

  // ---------- 2) Arrumar os dados ----------
  // Tira linhas vazias, separa cabeçalho e dados, e converte colunas que são só números.
  function tratarMatriz(matriz) {
    var util = matriz.filter(function (l) {
      return l.some(function (c) { return String(c).trim() !== ''; });
    });
    if (util.length === 0) return null;

    var cabecalho = util[0].map(function (c, i) {
      var t = String(c).trim();
      return t === '' ? 'Coluna ' + (i + 1) : t;
    });
    var linhas = util.slice(1).map(function (l) {
      return cabecalho.map(function (_, i) { return l[i] === undefined ? '' : l[i]; });
    });

    var ehNum = cabecalho.map(function (_, i) { // coluna numérica = todo valor preenchido parece número
      var preenchidos = linhas.filter(function (l) { return String(l[i]).trim() !== ''; });
      return preenchidos.length > 0 && preenchidos.every(function (l) {
        return typeof l[i] === 'number' || NUMERO.test(String(l[i]).trim());
      });
    });
    linhas = linhas.map(function (l) {
      return l.map(function (v, i) {
        if (ehNum[i]) return String(v).trim() === '' ? 0 : paraNumero(v);
        return String(v).trim();
      });
    });
    return { cabecalho: cabecalho, linhas: linhas, ehNum: ehNum };
  }

  // ---------- 3) Descobrir que relatório é e preparar o gráfico ----------
  function montarRelatorio(dados, nomeArquivo) {
    var chaves = dados.cabecalho.map(semAcento);
    function col(nome) { return chaves.indexOf(nome); }
    function primeiraDeTexto() {
      for (var i = 0; i < dados.ehNum.length; i++) if (!dados.ehNum[i]) return i;
      return 0;
    }

    var rel = {
      nomeArquivo: nomeArquivo,
      cabecalho: dados.cabecalho.map(nomeBonito),
      linhas: dados.linhas,
      ehNum: dados.ehNum,
      tipo: 'generico',
      semGrafico: false
    };
    var iRotulo, iSeries, iOrdem;

    if (col('total_comentarios') !== -1 && col('total_curtidas') !== -1) {           // consulta 3
      rel.tipo = 'forum';
      rel.titulo = 'Engajamento do Fórum';
      iRotulo = col('noticia') !== -1 ? col('noticia') : (col('titulo') !== -1 ? col('titulo') : primeiraDeTexto());
      iSeries = [col('total_comentarios'), col('total_curtidas')];
      iOrdem = col('total_curtidas');
      rel.alturaPorLinha = 56; rel.eixoValor = 'Quantidade';
    } else if (col('minutos_estudados') !== -1 && col('total_sessoes') !== -1) {      // consulta 4
      rel.tipo = 'estudo';
      rel.titulo = 'Ranking de dedicação nos estudos';
      iRotulo = col('estudante') !== -1 ? col('estudante') : primeiraDeTexto();
      iSeries = [col('minutos_estudados')];
      iOrdem = iSeries[0];
      rel.alturaPorLinha = 36; rel.eixoValor = 'Minutos estudados';
    } else {                                                                          // qualquer outro arquivo
      rel.titulo = 'Relatório do arquivo enviado';
      iRotulo = primeiraDeTexto();
      iSeries = [];
      dados.ehNum.forEach(function (n, i) { if (n && i !== iRotulo && iSeries.length < 3) iSeries.push(i); });
      iOrdem = iSeries[0];
      rel.alturaPorLinha = 36; rel.eixoValor = 'Valor';
    }

    if (iSeries.length === 0 || dados.linhas.length === 0) {
      rel.semGrafico = true;
      rel.nota = 'Esse arquivo não tem colunas numéricas para o gráfico, então só a tabela foi gerada.';
      return rel;
    }

    // Ordena do maior pro menor e pega só os primeiros (o gráfico fica legível)
    var ordenadas = dados.linhas.slice().sort(function (a, b) {
      var d = b[iOrdem] - a[iOrdem];
      return d !== 0 ? d : b[iSeries[iSeries.length - 1]] - a[iSeries[iSeries.length - 1]];
    });
    var topo = ordenadas.slice(0, LIMITE_GRAFICO);

    rel.grafico = {
      completos: topo.map(function (l) { return String(l[iRotulo]); }),
      rotulos: topo.map(function (l) { return truncar(l[iRotulo], 32); }),
      series: iSeries.map(function (i) {
        return { nome: rel.cabecalho[i], valores: topo.map(function (l) { return l[i]; }) };
      })
    };
    rel.nota = dados.linhas.length > LIMITE_GRAFICO
      ? 'O gráfico mostra os ' + LIMITE_GRAFICO + ' primeiros de ' + dados.linhas.length + '. A tabela abaixo mostra todos.'
      : '';
    return rel;
  }

  // ---------- 4) Mostrar na tela ----------
  function desenharGrafico(rel) {
    if (grafico) { grafico.destroy(); grafico = null; }
    if (rel.semGrafico) { caixa.hidden = true; return; }
    caixa.hidden = false;

    var g = rel.grafico;
    caixa.style.height = Math.max(220, 90 + g.rotulos.length * rel.alturaPorLinha) + 'px';

    Chart.defaults.font.family = "'Poppins', 'Segoe UI', system-ui, sans-serif";
    grafico = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: g.rotulos,
        datasets: g.series.map(function (s, i) {
          return { label: s.nome, data: s.valores, backgroundColor: CORES[i % CORES.length] };
        })
      },
      options: {
        indexAxis: 'y',                 // barras deitadas: nomes compridos cabem melhor
        responsive: true,
        maintainAspectRatio: false,
        animation: false,               // sem animação, pra o PDF pegar o gráfico já pronto
        plugins: {
          legend: { display: g.series.length > 1, position: 'top' },
          tooltip: { callbacks: { title: function (it) { return g.completos[it[0].dataIndex]; } } }
        },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: rel.eixoValor } },
          y: { ticks: { autoSkip: false } }
        }
      },
      plugins: [fundoBranco]
    });
    canvas.setAttribute('aria-label', 'Gráfico de barras: ' + rel.titulo);
  }

  function desenharTabela(rel) {
    tabela.textContent = '';
    var cabeca = document.createElement('thead');
    var trCab = document.createElement('tr');
    rel.cabecalho.forEach(function (nome, i) {
      var th = document.createElement('th');
      th.scope = 'col';
      th.textContent = nome;                       // textContent (e não innerHTML) = conteúdo do arquivo não vira HTML
      if (rel.ehNum[i]) th.className = 'num';
      trCab.appendChild(th);
    });
    cabeca.appendChild(trCab);
    tabela.appendChild(cabeca);

    var corpo = document.createElement('tbody');
    rel.linhas.forEach(function (linha) {
      var tr = document.createElement('tr');
      linha.forEach(function (v, i) {
        var td = document.createElement('td');
        td.textContent = formatar(v);
        if (rel.ehNum[i]) td.className = 'num';
        tr.appendChild(td);
      });
      corpo.appendChild(tr);
    });
    tabela.appendChild(corpo);
  }

  function mostrarRelatorio(rel) {
    relatorioAtual = rel;
    tituloRel.textContent = rel.titulo;
    metaRel.textContent = 'Arquivo: ' + rel.nomeArquivo + '. Linhas de dados: ' + rel.linhas.length + '.';
    notaRel.textContent = rel.nota || '';
    desenharGrafico(rel);
    desenharTabela(rel);
    resultado.hidden = false;
    tituloRel.tabIndex = -1;
    tituloRel.focus();                             // leva o foco (e a tela) até o resultado
  }

  // ---------- 5) Botão "Processar e gerar relatório" ----------
  function processar() {
    var arquivo = inputArquivo.files[0];
    mostrarAviso('');
    if (!arquivo) { mostrarAviso('Escolha um arquivo CSV ou planilha do Excel antes de processar.'); return; }
    if (typeof Chart === 'undefined') {
      mostrarAviso('O gráfico não carregou (as bibliotecas vêm da internet). Verifique a conexão e recarregue a página.');
      return;
    }

    var ext = (arquivo.name.split('.').pop() || '').toLowerCase();
    var leitura;
    if (ext === 'csv' || ext === 'txt') {
      leitura = lerArquivoCsv(arquivo);
    } else if (ext === 'xlsx' || ext === 'xls') {
      if (typeof XLSX === 'undefined') {
        mostrarAviso('A leitura de Excel não carregou (precisa de internet). Salve como CSV ou recarregue a página.');
        return;
      }
      leitura = lerComoBuffer(arquivo).then(lerPlanilha);
    } else {
      mostrarAviso('Formato não aceito. Use um arquivo .csv, .xlsx ou .xls.');
      return;
    }

    leitura.then(function (matriz) {
      var dados = tratarMatriz(matriz);
      if (!dados || dados.linhas.length === 0) {
        resultado.hidden = true;
        mostrarAviso('O arquivo não tem dados (está vazio ou só tem o cabeçalho).');
        return;
      }
      mostrarRelatorio(montarRelatorio(dados, arquivo.name));
    }).catch(function () {
      resultado.hidden = true;
      mostrarAviso('Não consegui ler esse arquivo. Confira se ele não está corrompido e tente de novo.');
    });
  }

  // ---------- 6) Botão "Gerar PDF" ----------
  function gerarPdf() {
    if (!relatorioAtual) return;
    if (!window.jspdf || !window.jspdf.jsPDF) {
      mostrarAviso('O gerador de PDF não carregou (precisa de internet). Recarregue a página e tente de novo.');
      return;
    }
    var rel = relatorioAtual;
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    if (typeof doc.autoTable !== 'function') {
      mostrarAviso('A tabela do PDF não carregou (precisa de internet). Recarregue a página e tente de novo.');
      return;
    }

    var largura = doc.internal.pageSize.getWidth();   // 210 mm
    var margem = 15;
    var y = 20;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('P.E.A. - Programa de Auxílio Estudantil', margem, y);
    y += 8;
    doc.setFontSize(18);
    doc.text(rel.titulo, margem, y);
    y += 7;

    var agora = new Date();
    var geradoEm = agora.toLocaleDateString('pt-BR') + ' às ' +
      agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(doc.splitTextToSize('Arquivo: ' + rel.nomeArquivo + '  |  Gerado em ' + geradoEm, largura - 2 * margem), margem, y);
    y += 8;

    if (!rel.semGrafico) {                              // gráfico: o canvas vira imagem PNG
      var proporcao = canvas.height / canvas.width;
      var w = Math.min(largura - 2 * margem, 120 / proporcao); // no máximo 120 mm de altura
      var h = w * proporcao;
      doc.addImage(canvas.toDataURL('image/png'), 'PNG', margem, y, w, h);
      y += h + 4;
      if (rel.nota) {
        doc.setFontSize(8);
        doc.text(rel.nota, margem, y);
        y += 4;
      }
      y += 4;
    }

    var estiloColunas = {};                             // números alinhados à direita
    rel.ehNum.forEach(function (n, i) { if (n) estiloColunas[i] = { halign: 'right' }; });

    doc.autoTable({
      head: [rel.cabecalho],
      body: rel.linhas.map(function (l) { return l.map(formatar); }),
      startY: y,
      margin: { left: margem, right: margem },
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 2, lineColor: [17, 17, 17], lineWidth: 0.2, textColor: [17, 17, 17] },
      headStyles: { fillColor: [17, 17, 17], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [242, 242, 242] },
      columnStyles: estiloColunas
    });

    var total = doc.getNumberOfPages();                 // numeração das páginas no rodapé
    for (var p = 1; p <= total; p++) {
      doc.setPage(p);
      doc.setFontSize(8);
      doc.text('Página ' + p + ' de ' + total, largura / 2, 290, { align: 'center' });
    }

    doc.save('relatorio-' + (rel.tipo === 'generico' ? 'dados' : rel.tipo) + '.pdf');
  }

  // ---------- Ligando os botões ----------
  inputArquivo.addEventListener('change', function () {
    mostrarAviso('');
    btnProcessar.disabled = inputArquivo.files.length === 0;
  });
  btnProcessar.addEventListener('click', processar);
  btnPdf.addEventListener('click', gerarPdf);
  btnProcessar.disabled = inputArquivo.files.length === 0;
})();
