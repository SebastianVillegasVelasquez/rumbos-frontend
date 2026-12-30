import { Component, lazy, Suspense, type ReactNode } from 'react'
import { es } from '../../../../i18n/es.ts'
import type { PdfPagesProps } from './PdfPages.tsx'

const PdfPages = lazy(() => import('./PdfPages.tsx'))

const Note = ({ children }: { children: string }) => (
  <p role="status" className="p-3 text-sm text-ink-soft">
    {children}
  </p>
)

// The viewer's code may not arrive (offline, or the site was updated): the way out is said then too.
class OrElse extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export const LazyPdfPages = (props: PdfPagesProps) => (
  <OrElse fallback={<Note>{props.fallback}</Note>}>
    <Suspense fallback={<Note>{es.flow.pdfViewer.loading}</Note>}>
      <PdfPages {...props} />
    </Suspense>
  </OrElse>
)
