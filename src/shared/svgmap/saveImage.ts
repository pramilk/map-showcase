// Saves a drawing that this site made as a file: the SVG itself, or a PNG picture of it.

function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Saves text this site made as a file. */
export const saveText = (text: string, name: string, type: string): void => save(new Blob([text], { type }), name);

export const saveSvg = (svg: string, name: string): void =>
  save(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${name}.svg`);

/** Draws the SVG at twice its size, so the picture stays sharp. Rejects if the browser cannot. */
export async function savePng(svg: string, name: string, width: number, height: number): Promise<void> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext('2d');
    context?.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    if (!context || !blob) throw new Error('This browser could not make the picture. Save the SVG instead.');
    save(blob, `${name}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}
