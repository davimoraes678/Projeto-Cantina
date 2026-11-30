let categoriaAtual = "";
let produtos = [];
let produtoAberto = null; // id do produto aberto na janela de detalhes
let pedidoAvaliando = null;
let todasAvaliacoes = [];          // todas as avaliações (botão "Todos")
let avaliacoesPorProduto = {};     // { "Coxinha": [...], "Suco": [...] }
let produtoAvaliacoes = "";        // botão escolhido ("" = Todos)
let notaAvaliacoes = 0;            // nota escolhida (0 = todas)

iniciar();

function iniciar() {
  alunoInf();
  carregarProdutos();
  carregarCombinacoes();
  carregarCarrinho();
  verificarPedidoAndamento();
  verificarAvaliacao();
  carregarAvaliacoesCardapio();

  // Atualiza o aviso do pedido a cada 15 segundos
  setInterval(verificarPedidoAndamento, 15000);

  // Veio do "Pedir de novo" (/#carrinho)
  if (window.location.hash === "#carrinho") {
    bootstrap.Offcanvas.getOrCreateInstance(document.getElementById("carrinho")).show();
  }
}

// Produtos

// Cada filtro é uma stored procedure no back-end
async function carregarProdutos() {
  const precoMin = document.getElementById("busca-preco-min").value;
  const precoMax = document.getElementById("busca-preco-max").value;
  const ordenar = document.getElementById("busca-ordenar").value;

  // Cada filtro tem a sua rota; só o primeiro preenchido vale
  let url = `${API_BASE_URL}/produtos`;
  if (categoriaAtual) url += `/categoria/${encodeURIComponent(categoriaAtual)}`;
  else if (precoMin || precoMax) url += `/preco/${precoMin || 0}/${precoMax || 999999}`;
  else if (ordenar) url += `/ordenar/${ordenar}`;

  try {
    const res = await fetch(url);
    const dados = await res.json();
    if (!res.ok) {
      alert(dados.erro || "Não foi possível carregar o cardápio.");
      return;
    }
    produtos = dados;

    const lista = document.getElementById("lista-produtos");
    let html = "";
    produtos.forEach((produto) => {
      html += cardProduto(produto);
    });
    if (produtos.length === 0) {
      html = `<p class="text-center text-body-secondary py-5">Nenhum produto encontrado.</p>`;
    }
    lista.innerHTML = html;
  } catch (erro) {
    console.error("Erro ao carregar produtos:", erro);
  }
}

// O stopPropagation impede que o clique nos botões abra a janela de detalhes
function cardProduto(produto) {
  const id = produto.id_produto;

  let comprar = `<span class="badge text-bg-secondary mt-auto">Esgotado</span>`;
  if (produto.quantidade_estoque > 0) {
    comprar = `
      <div class="mt-auto d-grid gap-1" onclick="event.stopPropagation()">
        <div class="input-group input-group-sm">
          <button class="btn btn-outline-secondary" type="button" onclick="mudarQuantidade(${id}, -1)">−</button>
          <input class="form-control text-center" id="qtd-${id}" value="1" readonly>
          <button class="btn btn-outline-secondary" type="button" onclick="mudarQuantidade(${id}, 1)">+</button>
        </div>
        <button class="btn btn-primary btn-sm rounded-pill" type="button" onclick="adicionarItemAoCarrinho(${id})">Adicionar</button>
      </div>`;
  }

  let foto = "";
  if (produto.imagem) {
    foto = `<img src="${API_BASE_URL}/produtos/${id}/imagem?v=${produto.imagem}" alt="" class="object-fit-contain p-2" loading="lazy">`;
  }

  return `
    <div class="col">
      <div class="card card-produto h-100 border-0 shadow-sm rounded-4" onclick="abrirProduto(${id})">
        <div class="ratio ratio-4x3 rounded-top-4">${foto}</div>
        <div class="card-body p-2 p-md-3 d-flex flex-column">
          <small class="text-body-secondary">${escaparTexto(produto.categoria || "")}</small>
          <h3 class="h6 fw-semibold mb-1">${escaparTexto(produto.nome)}</h3>
          <p class="fw-bold text-primary mb-2">${formatarPreco(produto.preco_atual)}</p>
          ${comprar}
        </div>
      </div>
    </div>`;
}

// Serve para os cards (id do produto) e para a janela de detalhes (id "modal")
function mudarQuantidade(id, mudanca) {
  const campo = document.getElementById(`qtd-${id}`);
  const nova = Number(campo.value) + mudanca;

  let produto = produtos.find((p) => p.id_produto === id);
  if (id === "modal") produto = produtos.find((p) => p.id_produto === produtoAberto);

  if (nova >= 1 && nova <= produto.quantidade_estoque) {
    campo.value = nova;
  }
}

function abrirProduto(id_produto) {
  const produto = produtos.find((p) => p.id_produto === id_produto);
  produtoAberto = id_produto;

  // Sem foto: esconde a área
  const foto = document.getElementById("detalhe-foto");
  if (produto.imagem) {
    foto.innerHTML = `<img src="${API_BASE_URL}/produtos/${id_produto}/imagem?v=${produto.imagem}" alt="" class="object-fit-contain p-3">`;
    foto.classList.remove("d-none");
  } else {
    foto.classList.add("d-none");
  }

  document.getElementById("detalhe-categoria").textContent = produto.categoria || "";
  document.getElementById("detalhe-nome").textContent = produto.nome;
  document.getElementById("detalhe-preco").textContent = formatarPreco(produto.preco_atual);
  document.getElementById("detalhe-descricao").textContent = produto.ingredientes || "Sem descrição.";

  if (produto.quantidade_estoque > 0) {
    document.getElementById("detalhe-estoque").textContent = `${produto.quantidade_estoque} disponíveis`;
    document.getElementById("detalhe-comprar").classList.remove("d-none");
  } else {
    document.getElementById("detalhe-estoque").textContent = "Esgotado";
    document.getElementById("detalhe-comprar").classList.add("d-none");
  }
  document.getElementById("qtd-modal").value = 1;

  mostrarAvaliacoesProduto(produto.nome);

  bootstrap.Modal.getOrCreateInstance(document.getElementById("modal-detalhe")).show();
}

function filtrar(categoria) {
  categoriaAtual = categoria;
  document.querySelectorAll("[data-categoria]").forEach((botao) => {
    if (botao.dataset.categoria === categoria) {
      botao.classList.add("btn-primary");
      botao.classList.remove("btn-light");
    } else {
      botao.classList.add("btn-light");
      botao.classList.remove("btn-primary");
    }
  });
  carregarProdutos();
}

document.getElementById("form-filtros").addEventListener("submit", (e) => {
  e.preventDefault();
  carregarProdutos();
});
document.getElementById("btn-limpar-filtros").addEventListener("click", () => {
  document.getElementById("form-filtros").reset();
  filtrar("");
});

// Combos mais pedidos

async function carregarCombinacoes() {
  try {
    const res = await fetch(`${API_BASE_URL}/pedidos/combinacoes`);
    if (!res.ok) return;
    const combos = await res.json();
    if (combos.length === 0) return;

    let html = "";
    combos.forEach((combo) => {
      html += `
        <button class="btn btn-outline-primary rounded-pill text-nowrap" type="button"
                onclick="adicionarCombinacao(${combo.id_produto_1}, ${combo.id_produto_2})">
          1x ${escaparTexto(combo.nome_1)} + 1x ${escaparTexto(combo.nome_2)}
        </button>`;
    });
    document.getElementById("lista-combos").innerHTML = html;
    document.getElementById("secao-combos").classList.remove("d-none");
  } catch (erro) {
    console.error("Erro ao carregar combinações:", erro);
  }
}

async function adicionarCombinacao(id_produto1, id_produto2) {
  const deuCerto = await enviarParaCarrinho(id_produto1, 1);
  if (!deuCerto) return;
  await enviarParaCarrinho(id_produto2, 1);
  avisar("Combo adicionado ao carrinho");
}

// Carrinho (toda rota do carrinho devolve o carrinho inteiro)

async function carregarCarrinho() {
  try {
    const res = await fetch(`${API_BASE_URL}/carrinho`);
    if (!res.ok) return;
    const carrinho = await res.json();
    renderizarCarrinho(carrinho);
  } catch (erro) {
    console.error("Erro ao carregar carrinho:", erro);
  }
}

// Se o produto já está no carrinho, o back-end soma a quantidade
async function enviarParaCarrinho(id_produto, quantidade) {
  try {
    const res = await fetch(`${API_BASE_URL}/carrinho/itens`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_produto, quantidade }),
    });
    const dados = await res.json();
    if (!res.ok) {
      alert(dados.erro || "Não foi possível adicionar o produto.");
      return false;
    }
    renderizarCarrinho(dados);
    return true;
  } catch (erro) {
    console.error("Erro ao adicionar item:", erro);
    return false;
  }
}

async function adicionarItemAoCarrinho(id_produto) {
  const campo = document.getElementById(`qtd-${id_produto}`);
  const deuCerto = await enviarParaCarrinho(id_produto, Number(campo.value));
  if (deuCerto) {
    campo.value = 1;
    avisar("Adicionado ao carrinho");
  }
}

async function adicionarDoModal() {
  const quantidade = Number(document.getElementById("qtd-modal").value);
  const deuCerto = await enviarParaCarrinho(produtoAberto, quantidade);
  if (deuCerto) {
    bootstrap.Modal.getInstance(document.getElementById("modal-detalhe")).hide();
    avisar("Adicionado ao carrinho");
  }
}

async function removerItemDoCarrinho(id_item_pedido) {
  try {
    const res = await fetch(`${API_BASE_URL}/carrinho/itens/${id_item_pedido}`, { method: "DELETE" });
    const dados = await res.json();
    if (!res.ok) {
      alert(dados.erro || "Não foi possível remover o item.");
      return;
    }
    renderizarCarrinho(dados);
  } catch (erro) {
    console.error("Erro ao remover item:", erro);
  }
}

function renderizarCarrinho(carrinho) {
  const quantidade = carrinho.quantidade_itens;
  let html = "";
  carrinho.itens.forEach((item) => {
    html += `
      <li class="list-group-item px-0 d-flex align-items-center gap-2">
        <span class="badge rounded-pill text-bg-light border">${item.quantidade}x</span>
        <span class="flex-grow-1">${escaparTexto(item.produto_nome)}</span>
        <span class="fw-semibold">${formatarPreco(item.subtotal)}</span>
        <button class="btn-close" type="button" onclick="removerItemDoCarrinho(${item.id_item_pedido})"></button>
      </li>`;
  });
  document.getElementById("lista-carrinho").innerHTML = html;
  document.getElementById("carrinho-total").textContent = formatarPreco(carrinho.valor_total);

  const contador = document.getElementById("contador-carrinho");
  const barra = document.getElementById("barra-carrinho");
  if (quantidade === 0) {
    document.getElementById("carrinho-vazio").classList.remove("d-none");
    document.getElementById("carrinho-rodape").classList.add("d-none");
    contador.classList.add("d-none");
    barra.classList.add("d-none");
  } else {
    document.getElementById("carrinho-vazio").classList.add("d-none");
    document.getElementById("carrinho-rodape").classList.remove("d-none");
    contador.classList.remove("d-none");
    barra.classList.remove("d-none");
  }
  contador.textContent = quantidade;
  document.getElementById("barra-carrinho-texto").textContent =
    `Ver carrinho (${quantidade}) · ${formatarPreco(carrinho.valor_total)}`;
}

async function repetirUltimoPedido() {
  try {
    const res = await fetch(`${API_BASE_URL}/carrinho/repetir`, { method: "POST" });
    const dados = await res.json();
    if (!res.ok) {
      alert(dados.erro || "Você ainda não tem um pedido anterior.");
      return;
    }
    renderizarCarrinho(dados);
    avisar("Itens do último pedido adicionados");
  } catch (erro) {
    console.error("Erro ao repetir pedido:", erro);
  }
}

// O back-end confere estoque e saldo e gera o código de retirada
async function finalizarPedido() {
  try {
    const res = await fetch(`${API_BASE_URL}/carrinho/finalizar`, { method: "POST" });
    const pedido = await res.json();
    if (!res.ok) {
      alert(pedido.erro || "Não foi possível finalizar o pedido.");
      return;
    }

    localStorage.setItem("pedidoParaAvaliar", pedido.id_pedido); // pede a avaliação quando for concluído

    bootstrap.Offcanvas.getOrCreateInstance(document.getElementById("carrinho")).hide();
    document.getElementById("pedido-feito-codigo").textContent = pedido.codigo;
    bootstrap.Modal.getOrCreateInstance(document.getElementById("modal-pedido-feito")).show();

    alunoInf();
    carregarProdutos();
    carregarCarrinho();
    verificarPedidoAndamento();
  } catch (erro) {
    console.error("Erro ao finalizar pedido:", erro);
  }
}

// Aviso de pedido em andamento

async function verificarPedidoAndamento() {
  try {
    const res = await fetch(`${API_BASE_URL}/pedidos/meus`);
    if (!res.ok) return;
    const pedidos = await res.json();
    const aviso = document.getElementById("aviso-pedido");
    if (pedidos.andamento.length === 0) {
      aviso.classList.add("d-none");
      return;
    }
    const pedido = pedidos.andamento[0];
    document.getElementById("aviso-pedido-texto").textContent = `Pedido ${pedido.codigo}: ${pedido.status_texto}`;
    const ball = document.getElementById("ball")
    if (pedido.status === "Pronto") {
      aviso.classList.remove("alert-warning");
      aviso.classList.add("alert-success");
      ball.classList.remove("text-warning");
      ball.classList.add("text-success");
    } else {
      aviso.classList.remove("alert-success");
      aviso.classList.add("alert-warning");
      ball.classList.remove("text-success");
      ball.classList.add("text-warning");
    }
    aviso.classList.remove("d-none");
  } catch (erro) {
    console.error("Erro ao verificar pedidos:", erro);
  }
}

// Avaliação

// Se o último pedido já foi concluído, abre a janela de avaliação

const button = document.getElementById("avaliacao-close");
button.addEventListener("click", () => {
  localStorage.removeItem("pedidoParaAvaliar");
});

async function verificarAvaliacao() {
  const id = localStorage.getItem("pedidoParaAvaliar");
  if (!id) return;
  try {
    const res = await fetch(`${API_BASE_URL}/pedidos/${id}`);
    if (!res.ok) return;
    const pedido = await res.json();
    if (pedido.avaliado) {
      localStorage.removeItem("pedidoParaAvaliar");
      return;
    }
    if (pedido.status === "Concluído") {
      pedidoAvaliando = pedido.id_pedido;
      document.getElementById("form-avaliacao").reset();
      bootstrap.Modal.getOrCreateInstance(document.getElementById("modal-avaliacao")).show();
    }
  } catch (erro) {
    console.error("Erro ao verificar avaliação:", erro);
  }
}

document.getElementById("form-avaliacao").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nota = Number(document.getElementById("avaliacao-nota").value);
  const comentario = document.getElementById("avaliacao-comentario").value;

  try {
    const res = await fetch(`${API_BASE_URL}/pedidos/${pedidoAvaliando}/avaliacao`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nota, comentario }),
    });
    localStorage.removeItem("pedidoParaAvaliar");
    bootstrap.Modal.getInstance(document.getElementById("modal-avaliacao")).hide();
    if (!res.ok) {
      const erro = await res.json();
      alert(erro.erro || "Não foi possível enviar a avaliação.");
      return;
    }
    avisar("Obrigado pela avaliação!");
  } catch (erro) {
    console.error("Erro ao avaliar:", erro);
  }
});

// Avaliações no fim do cardápio

async function carregarAvaliacoesCardapio() {
  try {
    const res = await fetch(`${API_BASE_URL}/pedidos/avaliacao/todos`);
    if (!res.ok) return;
    todasAvaliacoes = await res.json();

    // Monta os grupos aqui mesmo: { "Coxinha": [...], "Suco de laranja": [...] }
    avaliacoesPorProduto = {};
    todasAvaliacoes.forEach((avaliacao) => {
      avaliacao.itens.forEach((item) => {
        if (!avaliacoesPorProduto[item.produto_nome]) avaliacoesPorProduto[item.produto_nome] = [];
        avaliacoesPorProduto[item.produto_nome].push(avaliacao);
      });
    });

    mostrarAvaliacoesCardapio();
  } catch (erro) {
    console.error("Erro ao carregar avaliações:", erro);
  }
}

function mostrarAvaliacoesCardapio() {
  // Botões: "Todos" e um para cada produto
  let botoes = botaoAvaliacao("", "Todos");
  Object.keys(avaliacoesPorProduto).forEach((nome) => {
    botoes += botaoAvaliacao(nome, nome);
  });
  document.getElementById("botoes-avaliacoes").innerHTML = botoes;

  // Avaliações do botão escolhido
  let lista = todasAvaliacoes;
  if (produtoAvaliacoes !== "") lista = avaliacoesPorProduto[produtoAvaliacoes];

  // Botões das notas: Todas as notas, 5 ★, 4 ★, 3 ★, 2 ★, 1 ★
  let botoesNota = botaoNota(0, "Todas as notas");
  for (let nota = 5; nota >= 1; nota--) {
    botoesNota += botaoNota(nota, `${nota} ★`);
  }
  document.getElementById("botoes-notas").innerHTML = botoesNota;

  // Só a nota escolhida
  if (notaAvaliacoes !== 0) lista = lista.filter((avaliacao) => avaliacao.nota === notaAvaliacoes);

  let html = "";
  lista.forEach((avaliacao) => {
    html += cardAvaliacao(avaliacao, produtoAvaliacoes);
  });
  if (html === "") html = `<p class="text-center text-body-secondary py-4 mb-0">Nenhuma avaliação encontrada.</p>`;
  document.getElementById("lista-avaliacoes-cardapio").innerHTML = html;
}

// Um card de avaliação. Etiqueta: sem produto ("" = Todos), todos os produtos do pedido;
// com um produto, só os outros ("Pedido também com: ...")
function cardAvaliacao(avaliacao, nomeProduto) {
  let produtos = avaliacao.itens.map((item) => item.produto_nome);
  let etiqueta = produtos.join(", ");
  if (nomeProduto !== "") {
    const outros = produtos.filter((nome) => nome !== nomeProduto);
    etiqueta = "";
    if (outros.length > 0) etiqueta = "Pedido também com: " + outros.join(", ");
  }

  let selo = "";
  if (etiqueta) selo = `<span class="badge rounded-pill text-bg-light border mt-2">${escaparTexto(etiqueta)}</span>`;

  return `
    <div class="list-group-item py-3">
      <span class="badge rounded-pill text-bg-warning mb-1">${avaliacao.nota} ★</span>
      <p class="mb-0">${escaparTexto(avaliacao.comentario || "Sem comentário")}</p>
      ${selo}
    </div>`;
}

// Janela do produto: até 3 avaliações e um botão que leva para todas, no fim do cardápio
function mostrarAvaliacoesProduto(nome) {
  const lista = avaliacoesPorProduto[nome] || [];
  const area = document.getElementById("detalhe-avaliacoes");

  if (lista.length === 0) {
    area.innerHTML = `<p class="small text-body-secondary mb-0">Este produto ainda não foi avaliado.</p>`;
    return;
  }

  let html = "";
  lista.slice(0, 3).forEach((avaliacao) => {
    html += cardAvaliacao(avaliacao, nome);
  });

  let botao = "";
  if (lista.length > 3) {
    botao = `<button class="btn btn-outline-primary btn-sm rounded-pill mt-2" type="button" data-produto="${escaparTexto(nome)}"
                     onclick="verTodasDoProduto(this.dataset.produto)">Ver todas as ${lista.length} avaliações</button>`;
  }
  area.innerHTML = `<div class="list-group">${html}</div>${botao}`;
}

// Fecha a janela e mostra as avaliações do produto no fim do cardápio
function verTodasDoProduto(nome) {
  bootstrap.Modal.getInstance(document.getElementById("modal-detalhe")).hide();
  escolherAvaliacoes(nome);
  document.getElementById("botoes-avaliacoes").scrollIntoView();
}

// O nome vai no data-produto para não quebrar com apóstrofo ("Pão d'água")
function botaoAvaliacao(nome, texto) {
  let cor = "btn-light border";
  if (nome === produtoAvaliacoes) cor = "btn-primary";
  return `<button class="btn ${cor} rounded-pill text-nowrap" type="button" data-produto="${escaparTexto(nome)}"
                  onclick="escolherAvaliacoes(this.dataset.produto)">${escaparTexto(texto)}</button>`;
}

function escolherAvaliacoes(nome) {
  produtoAvaliacoes = nome;
  notaAvaliacoes = 0;
  mostrarAvaliacoesCardapio();
}

function botaoNota(nota, texto) {
  let cor = "btn-light border";
  if (nota === notaAvaliacoes) cor = "btn-warning";
  return `<button class="btn btn-sm ${cor} rounded-pill text-nowrap" type="button" onclick="escolherNota(${nota})">${texto}</button>`;
}

function escolherNota(nota) {
  notaAvaliacoes = nota;
  mostrarAvaliacoesCardapio();
}
