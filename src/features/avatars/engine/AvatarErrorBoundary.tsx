import { Component, type ReactNode } from 'react'

/**
 * Captura cualquier error del motor 3D (modelo inválido, fallo de carga, error de render)
 * y avisa al AvatarEngine para que vuelva al avatar SVG. La app nunca se rompe por el 3D.
 */
export class AvatarErrorBoundary extends Component<{ onError: (msg: string) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error) {
    console.warn('[TERAPH] Avatar 3D no disponible, se usa SVG:', error.message)
    this.props.onError(error.message || 'Error al cargar el avatar 3D')
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
