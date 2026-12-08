"""Ponte entre a conversa do Telegram e os services de denúncia (CDU-014).

Não recebe nem armazena nenhum identificador do usuário do Telegram.
"""

from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from apps.denuncias.models import CanalDenuncia, CategoriaDenuncia, StatusDenuncia
from apps.denuncias.services import consultar_denuncia_por_protocolo, registrar_denuncia

LOCAL_PADRAO_COM_GPS = "Localização enviada pelo Telegram"


def registrar_denuncia_bot(
    *,
    categoria: str,
    descricao: str,
    local_descritivo: str,
    latitude: float | None,
    longitude: float | None,
    foto_bytes: bytes | None,
) -> str:
    """Registra a denúncia pelo canal Telegram e devolve o protocolo.

    Quando há localização e nenhum local em texto, usa `LOCAL_PADRAO_COM_GPS`.
    Erros de validação (`ValidationError`) sobem para o handler avisar o usuário.
    """
    local = (local_descritivo or "").strip()
    if not local and latitude is not None and longitude is not None:
        local = LOCAL_PADRAO_COM_GPS

    foto = None
    if foto_bytes:
        foto = SimpleUploadedFile("telegram.jpg", bytes(foto_bytes))

    denuncia = registrar_denuncia(
        {
            "categoria": categoria,
            "descricao": descricao,
            "local_descritivo": local,
            "latitude": latitude,
            "longitude": longitude,
        },
        foto=foto,
        canal=CanalDenuncia.TELEGRAM,
    )
    return denuncia.protocolo


# Rótulos no masculino, concordando com "relato" (os choices do model ficam como estão).
ROTULOS_STATUS_RELATO = {
    StatusDenuncia.RECEBIDA: "Recebido",
    StatusDenuncia.EM_ANALISE: "Em análise",
    StatusDenuncia.ENCAMINHADA: "Encaminhado",
    StatusDenuncia.RESOLVIDA: "Resolvido",
    StatusDenuncia.ARQUIVADA: "Arquivado",
    StatusDenuncia.SEM_MELHORA: "Sem melhora detectada",
}


def formatar_status(protocolo: str) -> str:
    """Monta a resposta do `/status` usando apenas os campos públicos da consulta."""
    dados = consultar_denuncia_por_protocolo(protocolo)
    if dados is None:
        return "Protocolo não encontrado."

    categoria = CategoriaDenuncia(dados["categoria"]).label
    status = ROTULOS_STATUS_RELATO.get(dados["status"], StatusDenuncia(dados["status"]).label)
    atualizado = timezone.localtime(dados["atualizado_em"]).strftime("%d/%m/%Y %H:%M")
    linhas = [
        f"Protocolo: {dados['protocolo']}",
        f"Categoria: {categoria}",
        f"Situação: {status}",
        f"Última atualização: {atualizado}",
    ]
    if dados.get("zona"):
        linhas.append(f"Trecho: {dados['zona']}")
    return "\n".join(linhas)
