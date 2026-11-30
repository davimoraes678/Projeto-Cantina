from flask_login import current_user
from sqlalchemy.orm import selectinload

from backend.models.item_pedido import ItemPedido
from backend.models.pedido_model import Pedido


# Os 50 pedidos mais recentes do aluno, com itens, produtos e avaliação carregados de uma vez
class ListarMeusPedidosService:
    @staticmethod
    def executar():
        pedidos = (Pedido.query
                   .options(selectinload(Pedido.itens).selectinload(ItemPedido.produto),
                            selectinload(Pedido.aluno), selectinload(Pedido.avaliacao))
                   .filter(Pedido.id_aluno == current_user.id_aluno)
                   .order_by(Pedido.id_pedido.desc())
                   .limit(50)
                   .all())
        return {
            "andamento": [p.to_dict() for p in pedidos if p.status in ("Pendente", "Pronto")],
            "historico": [p.to_dict() for p in pedidos if p.status in ("Concluído", "Cancelado")],
        }, 200
