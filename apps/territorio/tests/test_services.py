"""Testes dos services territoriais (cálculo de distância Haversine e zona mais próxima)."""

from django.test import TestCase

from apps.territorio.models import Municipio, ZonaColeta
from apps.territorio.services import distancia_haversine_km, encontrar_zona_mais_proxima


class LocalizacaoTerritorioServiceTestCase(TestCase):
    def setUp(self):
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.montante = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Montante",
            ordem=1,
            latitude=-5.6210,
            longitude=-35.4820,
        )
        self.centro = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Centro",
            ordem=2,
            latitude=-5.6345,
            longitude=-35.4255,
        )
        self.jusante = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Jusante",
            ordem=3,
            latitude=-5.6520,
            longitude=-35.3610,
        )
        self.sem_centroide = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Sem Centroide",
            ordem=4,
            latitude=None,
            longitude=None,
        )

    def test_distancia_haversine_mesmo_ponto_e_zero(self):
        self.assertEqual(distancia_haversine_km(-5.6345, -35.4255, -5.6345, -35.4255), 0.0)

    def test_distancia_haversine_entre_montante_e_jusante_coerente(self):
        distancia = distancia_haversine_km(
            self.montante.latitude,
            self.montante.longitude,
            self.jusante.latitude,
            self.jusante.longitude,
        )
        # ~13.8 km entre os dois pontos demonstrativos
        self.assertGreater(distancia, 10.0)
        self.assertLess(distancia, 20.0)

    def test_encontrar_zona_mais_proxima_escolhe_centroide_correto(self):
        self.assertEqual(encontrar_zona_mais_proxima(-5.6200, -35.4800), self.montante)
        self.assertEqual(encontrar_zona_mais_proxima(-5.6350, -35.4260), self.centro)
        self.assertEqual(encontrar_zona_mais_proxima(-5.6510, -35.3600), self.jusante)

    def test_encontrar_zona_mais_proxima_retorna_none_sem_coordenadas(self):
        self.assertIsNone(encontrar_zona_mais_proxima(None, -35.42))
        self.assertIsNone(encontrar_zona_mais_proxima(-5.63, None))
        self.assertIsNone(encontrar_zona_mais_proxima(None, None))

    def test_encontrar_zona_mais_proxima_retorna_none_quando_nenhuma_zona_tem_centroide(self):
        ZonaColeta.objects.exclude(pk=self.sem_centroide.pk).delete()
        self.assertIsNone(encontrar_zona_mais_proxima(-5.6345, -35.4255))
