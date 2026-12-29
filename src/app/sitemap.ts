import { MetadataRoute } from 'next'
 
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: 'https://boramei.cloud', // Sua página inicial
      lastModified: new Date(),
      changeFrequency: 'weekly', // Avisa o Google que você atualiza o site semanalmente
      priority: 1.0, // Prioridade máxima (1.0) para a home
    },
    { url: 'https://boramei.cloud/termos', changeFrequency: 'yearly', priority: 0.3 },
    { url: 'https://boramei.cloud/privacidade', changeFrequency: 'yearly', priority: 0.3 },
  ]
}