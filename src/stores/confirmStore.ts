import { create } from 'zustand'

export interface ConfirmOptions {
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'danger' | 'default'
}

interface ConfirmState {
  request: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null
  open: (opts: ConfirmOptions) => Promise<boolean>
  close: (ok: boolean) => void
}

/** Cola de un único diálogo de confirmación. Se muestra con <ConfirmHost/>. */
export const useConfirmStore = create<ConfirmState>()((set, get) => ({
  request: null,
  open: (opts) =>
    new Promise<boolean>((resolve) => {
      get().request?.resolve(false) // una petición nueva cancela la anterior
      set({ request: { ...opts, resolve } })
    }),
  close: (ok) => {
    get().request?.resolve(ok)
    set({ request: null })
  },
}))

/** Pide confirmación al usuario. Resuelve `true` solo si la acepta explícitamente. */
export const confirmAction = (opts: ConfirmOptions) => useConfirmStore.getState().open(opts)
