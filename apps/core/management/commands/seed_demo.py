"""Management command idempotente para popular dados demonstrativos do ÁguaClara CM.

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


class Command(BaseCommand):
    help = (
        f"Popula dados demonstrativos idempotentes para {NOME_PROJETO} "
        "(grupos, operadores, território, ~30 coletas e denúncias)."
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
        municipio, _ = Municipio.objects.get_or_create(
            nome="Ceará-Mirim",
            uf="RN",
            defaults={
                "codigo_ibge": "2402600",
                "is_demonstrativo": True,
            },
        )
        if municipio.codigo_ibge != "2402600":
            municipio.codigo_ibge = "2402600"
            municipio.save(update_fields=["codigo_ibge"])

        definicoes_zonas = [
            (
                1,
                "Montante (Demonstrativo)",
                "Trecho superior demonstrativo do Rio Ceará-Mirim.",
                -5.6210,
                -35.4820,
            ),
            (
                2,
                "Centro (Demonstrativo)",
                "Trecho urbano central demonstrativo do Rio Ceará-Mirim.",
                -5.6345,
                -35.4255,
            ),
            (
                3,
                "Jusante (Demonstrativo)",
                "Trecho inferior demonstrativo do Rio Ceará-Mirim.",
                -5.6520,
                -35.3610,
            ),
        ]

        zonas = []
        for ordem, nome, descricao, lat, lng in definicoes_zonas:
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
        agora = timezone.now().replace(hour=9, minute=30, second=0, microsecond=0)

        # Perfis demonstrativos por zona: montante (melhor), centro (intermediário), jusante (pior)
        perfis = [
            # Zona 0 — Montante
            {
                "status": StatusQualidade.BOM,
                "ph": 7.1,
                "od": 7.4,
                "turbidez": 14.0,
                "solidos_totais": 180.0,
                "fosforo_total": 0.02,
                "coliformes_termotolerantes": 120,
                "chumbo_total": 0.01,
                "abaixo_lq": {"chumbo_total": "<0,01"},
                "oleos": False,
            },
            # Zona 1 — Centro
            {
                "status": StatusQualidade.ATENCAO,
                "ph": 6.4,
                "od": 5.4,
                "turbidez": 78.0,
                "solidos_totais": 410.0,
                "fosforo_total": 0.09,
                "coliformes_termotolerantes": 850,
                "chumbo_total": 0.01,
                "abaixo_lq": {"chumbo_total": "<0,01"},
                "oleos": False,
            },
            # Zona 2 — Jusante
            {
                "status": StatusQualidade.CRITICO,
                "ph": 5.6,
                "od": 3.1,
                "turbidez": 145.0,
                "solidos_totais": 690.0,
                "fosforo_total": 0.24,
                "coliformes_termotolerantes": 4200,
                "chumbo_total": 0.05,
                "abaixo_lq": {},
                "oleos": True,
            },
        ]

        coletas = []
        contador = 1
        for indice_zona, zona in enumerate(zonas):
            perfil = perfis[indice_zona]
            for passo in range(10):
                protocolo = f"COL-{contador:04d}"
                dias_atras = passo * 14 + indice_zona * 2
                data_coleta = agora - timedelta(days=dias_atras)

                # Inclui exemplos com parâmetros parciais e um registro SEM_DADOS
                sem_parametros = contador == 30

                fator = round((passo % 4) * 0.05, 2)
                defaults = {
                    "zona_coleta": zona,
                    "responsavel": tecnico,
                    "data_hora": data_coleta,
                    "latitude": round((zona.latitude or -5.63) + (passo * 0.0005), 6),
                    "longitude": round((zona.longitude or -35.42) + (passo * 0.0005), 6),
                    "status_qualidade": StatusQualidade.SEM_DADOS,
                    "is_demonstrativo": True,
                }

                if not sem_parametros:
                    defaults.update(
                        {
                            "temperatura_amostra": round(26.5 + (passo % 5) * 0.4, 2),
                            "ph": round(perfil["ph"] + (0.1 if passo % 2 == 0 else -0.1), 2),
                            "od": round(perfil["od"] + fator, 2),
                            "turbidez": round(perfil["turbidez"] * (1 + fator), 2),
                            "solidos_totais": round(perfil["solidos_totais"] * (1 + fator), 2),
                            "fosforo_total": round(perfil["fosforo_total"] * (1 + fator), 4),
                            "nitrogenio_total": round(0.8 + indice_zona * 0.6 + fator, 2)
                            if passo % 2 == 0
                            else None,
                            "coliformes_termotolerantes": int(
                                perfil["coliformes_termotolerantes"] * (1 + fator)
                            ),
                            "cianobacterias": (
                                2500 * (indice_zona + 1) if passo % 3 == 0 else None
                            ),
                            "chumbo_total": perfil["chumbo_total"] if passo % 2 == 0 else None,
                            "teor_oleos_graxas": perfil["oleos"] if passo % 2 == 0 else None,
                            "parametros_abaixo_lq": (
                                dict(perfil["abaixo_lq"]) if passo % 2 == 0 else {}
                            ),
                        }
                    )

                coleta, _ = Coleta.todos_objetos.get_or_create(
                    protocolo=protocolo,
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

        coleta_antes = coletas[21]  # Jusante mais antiga
        coleta_depois = coletas[20]  # Jusante mais recente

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
                "latitude": -5.6348,
                "longitude": -35.4250,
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
                "latitude": -5.6355,
                "longitude": -35.4238,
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
                "latitude": -5.6221,
                "longitude": -35.4805,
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
                "categoria": CategoriaDenuncia.MAU_CHEIRO_ESPUMA,
                "descricao": (
                    "[Dado demonstrativo] Espuma densa e odor forte observados na manhã."
                ),
                "local_descritivo": "Trecho Jusante — ponto de captação (Demonstrativo)",
                "endereco": "Acesso ao Rio — Jusante (Demonstrativo)",
                "referencia": "Curva após a ponte baixa",
                "zona_coleta": zonas[2],
                "latitude": -5.6515,
                "longitude": -35.3622,
                "canal": CanalDenuncia.SITE,
                "status": StatusDenuncia.RESOLVIDA,
                "dias_atras": 30,
                "coleta_referencia": coleta_antes,
                "coleta_verificacao": coleta_depois,
                "transicoes": [
                    (
                        StatusDenuncia.RECEBIDA,
                        StatusDenuncia.EM_ANALISE,
                        "Coleta de referência associada ao caso.",
                        2,
                    ),
                    (
                        StatusDenuncia.EM_ANALISE,
                        StatusDenuncia.ENCAMINHADA,
                        "Intervenção solicitada à equipe de saneamento.",
                        4,
                    ),
                    (
                        StatusDenuncia.ENCAMINHADA,
                        StatusDenuncia.RESOLVIDA,
                        "Lançamento interrompido e verificado em nova coleta.",
                        12,
                    ),
                ],
            },
            {
                "protocolo": f"DEN-{ano}-0005",
                "categoria": CategoriaDenuncia.MORTANDADE_PEIXES,
                "descricao": (
                    "[Dado demonstrativo] Presença de peixes mortos em trecho com baixa oxigenação."
                ),
                "local_descritivo": "Trecho Jusante — margem sul (Demonstrativo)",
                "endereco": "Estrada da Várzea Demonstrativa, s/n",
                "referencia": "Próximo ao açude lateral",
                "zona_coleta": zonas[2],
                "latitude": -5.6531,
                "longitude": -35.3595,
                "canal": CanalDenuncia.TELEGRAM,
                "status": StatusDenuncia.SEM_MELHORA,
                "dias_atras": 25,
                "coleta_referencia": coleta_antes,
                "coleta_verificacao": coleta_depois,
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
                        "Coleta de verificação manteve oxigênio dissolvido crítico.",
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
                "latitude": -5.6202,
                "longitude": -35.4831,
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
