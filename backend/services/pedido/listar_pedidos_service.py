from sqlalchemy.orm import selectinload

from backend.models.item_pedido import ItemPedido
from backend.models.pedido_model import Pedido


# Em preparo e prontos: mais antigo primeiro; histórico: os 50 mais novos
# O selectinload carrega itens, produtos, aluno e avaliação de uma vez (poucas consultas)
class ListarPedidosService:
    @staticmethod
    def executar():
        carregar = [selectinload(Pedido.itens).selectinload(ItemPedido.produto),
                    selectinload(Pedido.aluno), selectinload(Pedido.avaliacao)]

        em_andamento = (Pedido.query.options(*carregar)
                        .filter(Pedido.status.in_(["Pendente", "Pronto"]))
                        .order_by(Pedido.id_pedido).all())
        historico = (Pedido.query.options(*carregar)
                     .filter(Pedido.status.in_(["Concluído", "Cancelado"]))
                     .order_by(Pedido.id_pedido.desc()).limit(50).all())

        return {
            "preparo": [p.to_dict() for p in em_andamento if p.status == "Pendente"],
            "prontos": [p.to_dict() for p in em_andamento if p.status == "Pronto"],
            "historico": [p.to_dict() for p in historico],
        }, 200
