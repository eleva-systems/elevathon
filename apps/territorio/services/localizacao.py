"""Services territoriais com cálculo de distância Haversine usando apenas `math`."""

import math

from apps.territorio.models import ZonaColeta

RAIO_TERRA_KM = 6371.0088


def distancia_haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calcula a distância aproximada em quilômetros entre dois pontos (fórmula de Haversine)."""
    rad_lat1 = math.radians(lat1)
    rad_lat2 = math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lng = math.radians(lng2 - lng1)

    a = (
        math.sin(delta_lat / 2.0) ** 2
        + math.cos(rad_lat1) * math.cos(rad_lat2) * math.sin(delta_lng / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return RAIO_TERRA_KM * c


def encontrar_zona_mais_proxima(
    latitude: float | None,
    longitude: float | None,
) -> ZonaColeta | None:
    """Retorna a ZonaColeta cujo centroide é mais próximo das coordenadas informadas.

    Retorna None quando qualquer coordenada está ausente ou não há zonas com centroide.
    """
    if latitude is None or longitude is None:
        return None

    zonas = ZonaColeta.objects.select_related("municipio").filter(
        latitude__isnull=False,
        longitude__isnull=False,
    )

    zona_mais_proxima: ZonaColeta | None = None
    menor_distancia: float | None = None

    for zona in zonas:
        distancia = distancia_haversine_km(latitude, longitude, zona.latitude, zona.longitude)
        if menor_distancia is None or distancia < menor_distancia:
            menor_distancia = distancia
            zona_mais_proxima = zona

    return zona_mais_proxima
