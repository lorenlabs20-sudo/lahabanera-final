// Configuración centralizada del Portal
// En desarrollo usamos el proxy de Vite para no cruzar origen.
// En producción se usa la URL pública real del CMS.

const getCmsBaseUrl = () => {
  const publicUrl = import.meta.env.PUBLIC_CMS_API_URL?.trim();

  if (publicUrl) {
    return publicUrl.replace(/\/$/, '');
  }

  if (import.meta.env.DEV) {
    return '';
  }

  return import.meta.env.CMS_URL || 'http://localhost:3000';
};

export const CMS_URL = getCmsBaseUrl();

export interface HeroSlide {
  id: string
  tipo: 'imagen' | 'video'
  url: string
  titulo: string | null
  subtitulo: string | null
  duracion: number
  orden: number
  activo: boolean
}

// Función para obtener datos del CMS
export async function fetchCmsData() {
  try {
    const baseUrl = getCmsBaseUrl();
    const endpoint = baseUrl ? `${baseUrl}/api/public/data` : '/api/public/data';
    const response = await fetch(endpoint);

    if (!response.ok) {
      throw new Error(`Error fetching CMS data: ${response.status}`);
    }

    const data: unknown = await response.json();
    if (
      typeof data !== 'object' ||
      data === null ||
      !Array.isArray((data as Record<string, unknown>).productos) ||
      !Array.isArray((data as Record<string, unknown>).categorias) ||
      !Array.isArray((data as Record<string, unknown>).galeria) ||
      !Array.isArray((data as Record<string, unknown>).heroSlides) ||
      typeof (data as Record<string, unknown>).configuracion !== 'object' ||
      (data as Record<string, unknown>).configuracion === null
    ) {
      throw new Error('Invalid CMS public data response');
    }

    return data;
  } catch (error) {
    console.error('CMS data required for build is unavailable:', error);
    throw error instanceof Error
      ? error
      : new Error('CMS data required for build is unavailable');
  }
}