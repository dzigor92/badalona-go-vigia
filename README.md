# Vigía de anuncios de Pokémon GO

Mira la lista de noticias de [pokemongo.com en español](https://pokemongo.com/es/news) y, en cuanto sale una nueva, lanza el flujo que monta y publica su infografía en el canal de Telegram de la comunidad [Badalona GO](https://t.me/badalona_go_info).

- Las noticias de eventos salen casi siempre a las 10:00 o a las 13:00 de California (19:00 o 22:00 en España). En esas franjas el vigía mira cada minuto; el resto del día, cada 5 minutos.
- Lo ya visto se guarda en `vistas.json`.
- No lee ni publica nada más: el trabajo lo hace el flujo `anuncio.yml` del repositorio del generador, que es privado.

## Configuración

Secretos del repositorio (Settings → Secrets and variables → Actions):

- `DISPATCH_TOKEN`: token de GitHub de grano fino, solo para el repositorio del generador, con permiso **Actions: Read and write**.
- `DESTINO`: `usuario/repositorio` del generador.

## A mano

```bash
node vigia.mjs --prueba   # qué noticias lanzaría, sin lanzar ni guardar nada
node vigia.mjs            # una pasada
```

Diseño: InfernalJelly. Pokémon GO ©Scopely Explore ©Pokémon/Nintendo/Creatures/GAME FREAK. Proyecto de fans, sin afiliación oficial.
