"""Paginação padrão configurável via query param `page_size` com teto máximo."""

from rest_framework.pagination import PageNumberPagination


class PaginacaoPadrao(PageNumberPagination):
    """Paginação por número de página com `page_size` configurável até 100 itens."""

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100
