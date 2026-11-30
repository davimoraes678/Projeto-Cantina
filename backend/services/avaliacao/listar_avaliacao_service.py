from sqlalchemy.orm import selectinload

from backend.models.avaliacao_model import Avaliacao
from backend.models.item_pedido import ItemPedido
from backend.models.pedido_model import Pedido


# As 100 avaliações mais recentes, com o pedido e os itens carregados de uma vez
class ListarAvaliacaoService:
    @staticmethod
    def executar():
        avaliacoes = (Avaliacao.query
                      .options(selectinload(Avaliacao.pedido).selectinload(Pedido.itens).selectinload(ItemPedido.produto))
                      .order_by(Avaliacao.data_avaliacao.desc(), Avaliacao.id_avaliacao.desc())
                      .limit(100)
                      .all())
        return [avaliacao.to_dict() for avaliacao in avaliacoes], 200
