import { Component, type ErrorInfo, type ReactNode } from 'react'

interface State {
  error: Error | null
}

/** Captura errores de render para que un fallo en una pantalla no tumbe la app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[TERAPH] Error de interfaz:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-dvh items-center justify-center bg-bg p-8 text-center">
        <div className="max-w-md">
          <p className="text-lg font-semibold">Algo no ha ido bien</p>
          <p className="mt-2 text-sm text-muted">{this.state.error.message}</p>
          <button
            className="mt-6 cursor-pointer rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-white"
            onClick={() => {
              this.setState({ error: null })
              window.location.assign('/inicio')
            }}
          >
            Volver al inicio
          </button>
        </div>
      </div>
    )
  }
}
