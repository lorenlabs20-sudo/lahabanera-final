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

    return await response.json();
  } catch (error) {
    console.error('Error fetching CMS data:', error);
    return {
      productos: [],
      categorias: [],
      galeria: [],
      heroSlides: [],
      configuracion: {
        telefono: '+53 5 3972047',
        email: 'lahaban3ra@gmail.com',
        whatsapp: '+53 5 3972047',
        direccion: 'Km 38-1/2, Carretera Central, San Pedro, San Jose de Las Lajas, Mayabeque, Cuba',
        instagram: null,
        facebook: null,
      }
    };
  }
}