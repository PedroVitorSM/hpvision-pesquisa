import { useEffect } from 'react'

import { useRouteMeta } from '@/app/routeMeta'

const APP_NAME = 'HPVISION'

/**
 * Título da aba, no formato `HPVISION | Dashboard`.
 *
 * Quem decide o rótulo é a rota, em `handle.documentTitle` — com queda para o
 * breadcrumb e depois para o título da página. Em telas de recurso (o detalhe
 * de um município, por exemplo) o nome carregado assume o lugar, virando
 * `HPVISION | Orlândia`, para que várias abas abertas sejam distinguíveis.
 */
export function useDocumentTitle(): void {
  const { meta, breadcrumbExtra } = useRouteMeta()

  useEffect(() => {
    const label = breadcrumbExtra ?? meta?.documentTitle ?? meta?.breadcrumb ?? meta?.title
    document.title = label ? `${APP_NAME} | ${label}` : APP_NAME
  }, [breadcrumbExtra, meta])
}
