import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const validRows = [
  {
    nombreCompleto: 'Estudiante Sintético Prueba',
    grado: '6',
    observacion: 'Admitido para el año lectivo.',
  },
];

const response = (data = validRows, ok = true) => ({
  ok,
  json: vi.fn().mockResolvedValue(data),
});

async function importLoader() {
  return (await import('./loadAdmitidos')).loadAdmitidos;
}

describe('loadAdmitidos', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('deduplica cargas concurrentes y conserva solo el contrato público', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response());
    vi.stubGlobal('fetch', fetchMock);
    const loadAdmitidos = await importLoader();

    const [first, concurrent] = await Promise.all([loadAdmitidos(), loadAdmitidos()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/data/admitidos.json', {
      method: 'GET',
      cache: 'no-cache',
    });
    expect(concurrent).toBe(first);
    expect(first).toEqual(validRows);
  });

  it('solicita el listado de nuevo después de una carga exitosa', async () => {
    const updatedRows = [{ ...validRows[0], observacion: 'Observación actualizada.' }];
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response())
      .mockResolvedValueOnce(response(updatedRows));
    vi.stubGlobal('fetch', fetchMock);
    const loadAdmitidos = await importLoader();

    await expect(loadAdmitidos()).resolves.toEqual(validRows);
    await expect(loadAdmitidos()).resolves.toEqual(updatedRows);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('limpia la caché después de un error HTTP y permite reintentar', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response([], false))
      .mockResolvedValueOnce(response());
    vi.stubGlobal('fetch', fetchMock);
    const loadAdmitidos = await importLoader();

    await expect(loadAdmitidos()).rejects.toThrow('No se pudo cargar');
    await expect(loadAdmitidos()).resolves.toEqual(validRows);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('propaga el error de un JSON malformado y permite reintentar', async () => {
    const parseError = new SyntaxError('JSON malformado');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: vi.fn().mockRejectedValue(parseError) })
      .mockResolvedValueOnce(response());
    vi.stubGlobal('fetch', fetchMock);
    const loadAdmitidos = await importLoader();

    await expect(loadAdmitidos()).rejects.toBe(parseError);
    await expect(loadAdmitidos()).resolves.toEqual(validRows);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['objeto en vez de arreglo', {}],
    ['arreglo vacío', []],
  ])('rechaza un listado con formato inválido (%s)', async (_case, data) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)));
    const loadAdmitidos = await importLoader();

    await expect(loadAdmitidos()).rejects.toThrow('no tiene el formato esperado');
  });

  it('rechaza registros con campos no autorizados', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response([
      { ...validRows[0], documento: 'no permitido' },
    ])));
    const loadAdmitidos = await importLoader();

    await expect(loadAdmitidos()).rejects.toThrow('registros inválidos');
  });
});
