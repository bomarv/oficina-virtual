# Oficina virtual

Oficina virtual tipo Gather para 5–10 personas: avatares animados, voz por proximidad, cámara, compartir pantalla, chat y emojis.

**Sin servidor:** el audio y el vídeo van directo entre navegadores (WebRTC). Para que los navegadores se encuentren se usan relays públicos y gratuitos de Nostr (vía [Trystero](https://github.com/dmotz/trystero)).

## Uso
Abre la página, elige tu avatar y escribe el nombre de la oficina. Todos los que escriban el mismo nombre (o abran el mismo enlace de invitación) entran juntos.

- Flechas/WASD o clic: moverse · Rueda: zoom
- M: micro · C: cámara · 1–6: emojis · Enter: chat
- Las salas de reuniones son privadas: solo se oyen quienes están dentro.

`index.html` es la aplicación completa en un solo archivo. El código fuente está en `codigo/`.
