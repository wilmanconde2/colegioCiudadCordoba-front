export const enabledAnnouncement = Object.freeze({
  enabled: true,
  id: 'aviso-de-prueba',
  imageSrc: '/__test__/anuncio.svg',
  imageAlt: 'Aviso institucional de prueba',
  imageWidth: 600,
  imageHeight: 900,
});

export const disabledAnnouncement = Object.freeze({
  ...enabledAnnouncement,
  enabled: false,
});
