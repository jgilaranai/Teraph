import { ASSISTANTS } from '@/config/assistants'
import { AI_DISCLAIMER } from '@/core/constants'
import { PageHeader } from '@/components/ui'
import { AssistantCard } from './AssistantCard'

export default function SpecialistsPage() {
  return (
    <div className="mx-auto w-full max-w-[1480px] px-6 py-8 lg:px-10 lg:py-10">
      <PageHeader
        eyebrow="Especialistas"
        title="Un asistente para cada necesidad"
        description={`Cada especialista tiene su propia personalidad, conocimientos y forma de acompañarte. ${AI_DISCLAIMER}`}
      />
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-3">
        {ASSISTANTS.map((a, i) => (
          <AssistantCard key={a.id} assistant={a} index={i} />
        ))}
      </div>
    </div>
  )
}
