def com_relacoes_alocacao(queryset, *prefixos):
    """Carrega as relações exibidas nas telas sem consultas por linha."""
    prefixos = prefixos or ("",)
    simples = (
        "horario",
        "professor",
        "sala",
        "turma__curso",
        "disciplina__curso",
        "semestre",
        "coordenador",
    )
    colecoes = ("sala__cursos", "sala__recursos", "disciplina__recursos")

    def caminho(prefixo, relacao):
        return f"{prefixo}__{relacao}" if prefixo else relacao

    simples = [
        caminho(prefixo, relacao) for prefixo in prefixos for relacao in simples
    ]
    colecoes = [
        caminho(prefixo, relacao) for prefixo in prefixos for relacao in colecoes
    ]
    return queryset.select_related(*simples).prefetch_related(*colecoes)
