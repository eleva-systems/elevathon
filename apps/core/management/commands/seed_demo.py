"""Management command idempotente para popular dados demonstrativos do Águas Claras.

Todos os registros demonstrativos são marcados com `is_demonstrativo=True`.
Carrega as fixtures oficiais CONAMA 357/2005 (Classes 1, 2 e 3 + RegraUsoAgua) e
recalcula o `status_qualidade` das coletas via service.
"""

import os
import secrets
from datetime import timedelta

from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.coletas.models import Coleta, StatusQualidade
from apps.coletas.services import recalcular_status_coletas
from apps.core.constants import GRUPO_ADMINISTRADOR, GRUPO_TECNICO, NOME_PROJETO
from apps.denuncias.models import (
    CanalDenuncia,
    CategoriaDenuncia,
    Denuncia,
    HistoricoStatus,
    StatusDenuncia,
)
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.models import Operador

SEMANAS_SEED = 13  # semanas 0..12 -> até 86 dias atrás, dentro da validade de 90 dias
SEMANAS_EPISODIO_CENTRO = (6, 7, 8)
SEMANA_SEM_PARAMETROS = 12
SEMANA_ANTES_CENTRO = 7
SEMANA_DEPOIS_CENTRO = 2


class Command(BaseCommand):
    help = (
        f"Popula dados demonstrativos idempotentes para {NOME_PROJETO} "
        "(grupos, operadores, território, 39 coletas semanais dos últimos 90 dias e denúncias)."
    )

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        call_command("loaddata", "conama_357_2005_classe2", verbosity=0)
        call_command("loaddata", "conama_357_2005_classes_1_3", verbosity=0)

        grupo_admin, _ = Group.objects.get_or_create(name=GRUPO_ADMINISTRADOR)
        grupo_tecnico, _ = Group.objects.get_or_create(name=GRUPO_TECNICO)

        admin_user, tecnico_user = self._criar_operadores(grupo_admin, grupo_tecnico)
        zonas = self._criar_territorio()
        coletas = self._criar_coletas(zonas, tecnico_user)
        recalcular_status_coletas()
        denuncias = self._criar_denuncias(zonas, coletas, tecnico_user)

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed demonstrativo concluído para {NOME_PROJETO}: "
                f"2 operadores, {len(zonas)} zonas, {len(coletas)} coletas (status recalculado "
                f"via CONAMA Classe 2) e {len(denuncias)} denúncias "
                "(todos marcados como dado demonstrativo)."
            )
        )
        self.stdout.write(
            "O seed é idempotente e não altera registros existentes. Para recalibrar as datas "
            "dos dados demonstrativos, apague o banco SQLite e rode `migrate` e `seed_demo`."
        )

    def _obter_ou_gerar_senha(self, nome_env: str, email: str) -> str:
        senha_env = os.environ.get(nome_env)
        if senha_env:
            return senha_env
        senha_gerada = secrets.token_urlsafe(16)
        self.stdout.write(
            self.style.WARNING(
                f"[{nome_env} ausente] Senha temporária gerada para {email}: {senha_gerada}"
            )
        )
        return senha_gerada

    def _criar_operadores(self, grupo_admin: Group, grupo_tecnico: Group):
        admin_user, criado_admin = Operador.todos_objetos.get_or_create(
            email="admin.demo@aguaclara.local",
            defaults={
                "nome": "Administrador Demonstrativo",
                "cpf": "11144477735",
                "is_staff": True,
                "is_root": True,
                "is_active": True,
                "is_excluido": False,
                "is_demonstrativo": True,
            },
        )
        if criado_admin:
            senha_admin = self._obter_ou_gerar_senha(
                "SEED_DEMO_ADMIN_PASSWORD",
                admin_user.email,
            )
            admin_user.set_password(senha_admin)
            admin_user.save(update_fields=["password"])
        admin_user.groups.add(grupo_admin)

        tecnico_user, criado_tec = Operador.todos_objetos.get_or_create(
            email="tecnico.demo@aguaclara.local",
            defaults={
                "nome": "Técnico Demonstrativo",
                "cpf": "52998224725",
                "is_staff": False,
                "is_root": False,
                "is_active": True,
                "is_excluido": False,
                "is_demonstrativo": True,
                "criado_por": admin_user,
            },
        )
        if criado_tec:
            senha_tecnico = self._obter_ou_gerar_senha(
                "SEED_DEMO_TECNICO_PASSWORD",
                tecnico_user.email,
            )
            tecnico_user.set_password(senha_tecnico)
            tecnico_user.save(update_fields=["password"])
        tecnico_user.groups.add(grupo_tecnico)

        return admin_user, tecnico_user

    def _criar_territorio(self) -> list[ZonaColeta]:
        """Cria os três trechos sobre o traçado do rio, nos pontos de coleta do IGARN.

        As coordenadas são o vértice do traçado (frontend/public/geo/rio-ceara-mirim.geojson)
        mais próximo de cada ponto publicado no GeoSIG do IGARN; os valores das coletas
        continuam demonstrativos.
        """
        definicoes_zonas = [
            (
                1,
                "Montante (Demonstrativo)",
                "Trecho superior demonstrativo, junto à Barragem de Poço Branco "
                "(ponto de coleta do IGARN).",
                ("Poço Branco", "2410108"),
                -5.6355,
                -35.6600,
            ),
            (
                2,
                "Centro (Demonstrativo)",
                "Trecho médio demonstrativo, na ponte da BR-406 em Taipu "
                "(ponto de coleta do IGARN).",
                ("Taipu", "2413904"),
                -5.6200,
                -35.6052,
            ),
            (
                3,
                "Jusante (Demonstrativo)",
                "Trecho inferior demonstrativo, a jusante da cidade de Ceará-Mirim, "
                "na Usina São Francisco (ponto de coleta do IGARN).",
                ("Ceará-Mirim", "2402600"),
                -5.6324,
                -35.4128,
            ),
        ]

        zonas = []
        for ordem, nome, descricao, (nome_municipio, codigo_ibge), lat, lng in definicoes_zonas:
            municipio, _ = Municipio.objects.get_or_create(
                nome=nome_municipio,
                uf="RN",
                defaults={"codigo_ibge": codigo_ibge, "is_demonstrativo": True},
            )
            if municipio.codigo_ibge != codigo_ibge:
                municipio.codigo_ibge = codigo_ibge
                municipio.save(update_fields=["codigo_ibge"])
            zona, _ = ZonaColeta.objects.get_or_create(
                municipio=municipio,
                nome=nome,
                defaults={
                    "ordem": ordem,
                    "descricao": descricao,
                    "latitude": lat,
                    "longitude": lng,
                    "is_demonstrativo": True,
                },
            )
            zonas.append(zona)
        return zonas

    def _criar_coletas(
        self,
        zonas: list[ZonaColeta],
        tecnico: Operador,
    ) -> list[Coleta]:
        """Cria 13 coletas semanais por zona, todas dentro dos últimos 90 dias.

        Narrativa (última coleta de cada zona):
        - Montante: BOM; próprio para pesca, banho e irrigação de hortaliças.
        - Centro: ATENÇÃO (turbidez alta); atenção para pesca. Teve um episódio de esgoto
          (semanas 6 a 8, CRÍTICO) resolvido — base do caso Antes/Depois.
        - Jusante: CRÍTICO para banho (coliformes >= 1000), mas próprio para dessedentação
          animal e pesca (Classe 3).
        """
        agora = timezone.now().replace(hour=9, minute=30, second=0, microsecond=0)
        perfis = {
            "montante": {
                "ph": 7.2,
                "od": 7.4,
                "turbidez": 14.0,
                "fosforo_total": 0.02,
                "coliformes_termotolerantes": 120,
                "cianobacterias": 5000,
            },
            "centro": {
                "ph": 7.0,
                "od": 5.6,
                "turbidez": 85.0,
                "fosforo_total": 0.06,
                "coliformes_termotolerantes": 600,
                "cianobacterias": 10000,
            },
            "centro_episodio_esgoto": {
                "ph": 6.9,
                "od": 4.2,
                "turbidez": 92.0,
                "fosforo_total": 0.08,
                "coliformes_termotolerantes": 3800,
                "cianobacterias": 12000,
            },
            "jusante": {
                "ph": 7.2,
                "od": 5.2,
                "turbidez": 60.0,
                "fosforo_total": 0.09,
                "coliformes_termotolerantes": 1600,
                "cianobacterias": 30000,
            },
        }

        def perfil_da_semana(indice_zona: int, semana: int) -> str | None:
            if indice_zona == 0:
                return None if semana == SEMANA_SEM_PARAMETROS else "montante"
            if indice_zona == 1:
                return "centro_episodio_esgoto" if semana in SEMANAS_EPISODIO_CENTRO else "centro"
            return "jusante"

        coletas = []
        contador = 1
        for indice_zona, zona in enumerate(zonas):
            for semana in range(SEMANAS_SEED):
                data_coleta = agora - timedelta(days=semana * 7 + indice_zona)
                defaults = {
                    "zona_coleta": zona,
                    "responsavel": tecnico,
                    "data_hora": data_coleta,
                    "latitude": round((zona.latitude or -5.63) + (semana * 0.0003), 6),
                    "longitude": round((zona.longitude or -35.42) + (semana * 0.0003), 6),
                    "status_qualidade": StatusQualidade.SEM_DADOS,
                    "is_demonstrativo": True,
                }
                nome_perfil = perfil_da_semana(indice_zona, semana)
                if nome_perfil is not None:
                    perfil = perfis[nome_perfil]
                    # Variação de até +6% que não cruza as margens de atenção de 20%.
                    fator = (semana % 3) * 0.03
                    defaults.update(
                        {
                            "temperatura_amostra": round(26.5 + (semana % 5) * 0.4, 2),
                            "ph": round(perfil["ph"] + (0.1 if semana % 2 == 0 else -0.1), 2),
                            "od": perfil["od"],
                            "turbidez": round(perfil["turbidez"] * (1 + fator), 2),
                            "fosforo_total": round(perfil["fosforo_total"] * (1 + fator), 4),
                            "nitrogenio_total": round(0.8 + indice_zona * 0.6, 2),
                            "coliformes_termotolerantes": int(
                                perfil["coliformes_termotolerantes"] * (1 + fator)
                            ),
                            "cianobacterias": perfil["cianobacterias"],
                            "teor_oleos_graxas": False,
                        }
                    )
                    if indice_zona == 0 and semana % 2 == 0:
                        # Exemplo de valor reportado abaixo do limite de quantificação.
                        defaults["chumbo_total"] = 0.01
                        defaults["parametros_abaixo_lq"] = {"chumbo_total": "<0,01"}
                coleta, _ = Coleta.todos_objetos.get_or_create(
                    protocolo=f"COL-{contador:04d}",
                    defaults=defaults,
                )
                coletas.append(coleta)
                contador += 1
        return coletas

    def _criar_denuncias(
        self,
        zonas: list[ZonaColeta],
        coletas: list[Coleta],
        tecnico: Operador,
    ) -> list[Denuncia]:
        agora = timezone.now()
        ano = agora.year

        # Caso Antes/Depois no Centro: episódio de esgoto (CRÍTICO) e verificação após a correção.
        coleta_antes = coletas[SEMANAS_SEED + SEMANA_ANTES_CENTRO]
        coleta_depois = coletas[SEMANAS_SEED + SEMANA_DEPOIS_CENTRO]

        especificacoes = [
            {
                "protocolo": f"DEN-{ano}-0001",
                "categoria": CategoriaDenuncia.DESCARTE_IRREGULAR_LIXO,
                "descricao": (
                    "[Dado demonstrativo] Acúmulo de resíduos sólidos às margens do trecho."
                ),
                "local_descritivo": "Margem próxima à ponte do Trecho Centro (Demonstrativo)",
                "endereco": "Rua Demonstrativa, s/n — Centro",
                "referencia": "Próximo à ponte principal",
                "zona_coleta": zonas[1],
                "latitude": -5.6203,
                "longitude": -35.6047,
                "canal": CanalDenuncia.SITE,
                "status": StatusDenuncia.RECEBIDA,
                "dias_atras": 2,
                "transicoes": [],
            },
            {
                "protocolo": f"DEN-{ano}-0002",
                "categoria": CategoriaDenuncia.ESGOTO_CLANDESTINO,
                "descricao": (
                    "[Dado demonstrativo] Lançamento suspeito de efluente escuro no leito do rio."
                ),
                "local_descritivo": "Trecho Centro — área urbana (Demonstrativo)",
                "endereco": "Travessa Demonstrativa, 120",
                "referencia": "Atrás da antiga estação",
                "zona_coleta": zonas[1],
                "latitude": -5.6210,
                "longitude": -35.6035,
                "canal": CanalDenuncia.SITE,
                "status": StatusDenuncia.EM_ANALISE,
                "dias_atras": 8,
                "transicoes": [
                    (
                        StatusDenuncia.RECEBIDA,
                        StatusDenuncia.EM_ANALISE,
                        "Denúncia triada para vistoria de campo.",
                        1,
                    ),
                ],
            },
            {
                "protocolo": f"DEN-{ano}-0003",
                "categoria": CategoriaDenuncia.DEJETOS_INDUSTRIAIS_RURAIS,
                "descricao": (
                    "[Dado demonstrativo] Escoamento de resíduos rurais após chuva intensa."
                ),
                "local_descritivo": "Trecho Montante — estrada vicinal (Demonstrativo)",
                "endereco": "Estrada Vicinal Demonstrativa, km 4",
                "referencia": "Próximo à passagem molhada",
                "zona_coleta": zonas[0],
                "latitude": -5.6366,
                "longitude": -35.6585,
                "canal": CanalDenuncia.WHATSAPP,
                "status": StatusDenuncia.ENCAMINHADA,
                "dias_atras": 15,
                "transicoes": [
                    (
                        StatusDenuncia.RECEBIDA,
                        StatusDenuncia.EM_ANALISE,
                        "Equipe iniciou análise técnica.",
                        1,
                    ),
                    (
                        StatusDenuncia.EM_ANALISE,
                        StatusDenuncia.ENCAMINHADA,
                        "Encaminhada ao órgão fiscalizador competente.",
                        3,
                    ),
                ],
            },
            {
                "protocolo": f"DEN-{ano}-0004",
                "categoria": CategoriaDenuncia.ESGOTO_CLANDESTINO,
                "descricao": (
                    "[Dado demonstrativo] Esgoto escorrendo pela galeria pluvial direto no rio."
                ),
                "local_descritivo": "Trecho Centro — galeria da rua do mercado (Demonstrativo)",
                "endereco": "Rua do Mercado Demonstrativa, s/n — Centro",
                "referencia": "Saída da galeria pluvial",
                "zona_coleta": zonas[1],
                "latitude": -5.6195,
                "longitude": -35.6059,
                "canal": CanalDenuncia.SITE,
                "status": StatusDenuncia.RESOLVIDA,
                "dias_atras": 52,
                "coleta_referencia": coleta_antes,
                "coleta_verificacao": coleta_depois,
                "transicoes": [
                    (
                        StatusDenuncia.RECEBIDA,
                        StatusDenuncia.EM_ANALISE,
                        "Coleta de referência confirmou coliformes muito acima do limite.",
                        2,
                    ),
                    (
                        StatusDenuncia.EM_ANALISE,
                        StatusDenuncia.ENCAMINHADA,
                        "Ligação clandestina encaminhada à companhia de saneamento.",
                        4,
                    ),
                    (
                        StatusDenuncia.ENCAMINHADA,
                        StatusDenuncia.RESOLVIDA,
                        "Ligação desfeita; nova coleta mostrou coliformes de volta ao normal.",
                        38,
                    ),
                ],
            },
            {
                "protocolo": f"DEN-{ano}-0005",
                "categoria": CategoriaDenuncia.MORTANDADE_PEIXES,
                "descricao": (
                    "[Dado demonstrativo] Peixes mortos e água turva perto do açude lateral."
                ),
                "local_descritivo": "Trecho Jusante — margem sul (Demonstrativo)",
                "endereco": "Estrada da Várzea Demonstrativa, s/n",
                "referencia": "Próximo ao açude lateral",
                "zona_coleta": zonas[2],
                "latitude": -5.6335,
                "longitude": -35.4113,
                "canal": CanalDenuncia.TELEGRAM,
                "status": StatusDenuncia.SEM_MELHORA,
                "dias_atras": 25,
                "transicoes": [
                    (
                        StatusDenuncia.RECEBIDA,
                        StatusDenuncia.EM_ANALISE,
                        "Vistoria realizada com coleta emergencial.",
                        1,
                    ),
                    (
                        StatusDenuncia.EM_ANALISE,
                        StatusDenuncia.SEM_MELHORA,
                        "Nova vistoria ainda indica coliformes acima do limite para banho.",
                        10,
                    ),
                ],
            },
            {
                "protocolo": f"DEN-{ano}-0006",
                "categoria": CategoriaDenuncia.OUTRO,
                "descricao": "[Dado demonstrativo] Relato duplicado de ocorrência já registrada.",
                "local_descritivo": "Trecho Montante (Demonstrativo)",
                "endereco": "Sítio Demonstrativo",
                "referencia": "Entrada da comunidade",
                "zona_coleta": zonas[0],
                "latitude": -5.6347,
                "longitude": -35.6611,
                "canal": CanalDenuncia.SITE,
                "status": StatusDenuncia.ARQUIVADA,
                "dias_atras": 12,
                "transicoes": [
                    (
                        StatusDenuncia.RECEBIDA,
                        StatusDenuncia.ARQUIVADA,
                        "Arquivada por duplicidade com protocolo anterior.",
                        2,
                    ),
                ],
            },
        ]

        denuncias = []
        for item in especificacoes:
            data_base = agora - timedelta(days=item["dias_atras"])
            denuncia, criada = Denuncia.todos_objetos.get_or_create(
                protocolo=item["protocolo"],
                defaults={
                    "categoria": item["categoria"],
                    "descricao": item["descricao"],
                    "local_descritivo": item["local_descritivo"],
                    "endereco": item["endereco"],
                    "referencia": item["referencia"],
                    "zona_coleta": item["zona_coleta"],
                    "latitude": item["latitude"],
                    "longitude": item["longitude"],
                    "canal": item["canal"],
                    "status": item["status"],
                    "data_ocorrencia": data_base - timedelta(hours=3),
                    "coleta_referencia": item.get("coleta_referencia"),
                    "coleta_verificacao": item.get("coleta_verificacao"),
                    "is_demonstrativo": True,
                },
            )
            if criada:
                Denuncia.todos_objetos.filter(pk=denuncia.pk).update(criado_em=data_base)
                h0 = HistoricoStatus.objects.create(
                    denuncia=denuncia,
                    status_anterior="",
                    status_novo=StatusDenuncia.RECEBIDA,
                    parecer="",
                    autor=None,
                )
                HistoricoStatus.objects.filter(pk=h0.pk).update(criado_em=data_base)

                for status_ant, status_novo, parecer, dias_depois in item["transicoes"]:
                    h = HistoricoStatus.objects.create(
                        denuncia=denuncia,
                        status_anterior=status_ant,
                        status_novo=status_novo,
                        parecer=parecer,
                        autor=tecnico,
                    )
                    HistoricoStatus.objects.filter(pk=h.pk).update(
                        criado_em=data_base + timedelta(days=dias_depois)
                    )
            denuncias.append(denuncia)

        return denuncias
