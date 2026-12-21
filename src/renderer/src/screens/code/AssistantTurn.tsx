import { useState } from 'react'
import { parseAgentReply, type AgentQuestion, type CodeTurn } from '../../../../shared/codeAgent'

/** Câu hỏi có lựa chọn sẵn: một câu thì bấm là gửi; nhiều câu thì chọn hết rồi bấm Gửi trả lời. */
function Questions({ questions, onAnswer }: { questions: AgentQuestion[]; onAnswer: (text: string) => void }): React.JSX.Element {
  const [picked, setPicked] = useState<Record<number, string>>({})
  const single = questions.length === 1
  const ready = questions.every((_q, i) => picked[i])
  return (
    <div className="flex flex-col gap-2.5">
      {questions.map((q, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <p className="text-[13px] font-semibold">{q.q}</p>
          <div className="flex flex-wrap gap-1.5">
            {q.options.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => (single ? onAnswer(o) : setPicked((p) => ({ ...p, [i]: o })))}
                className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${picked[i] === o ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface hover:border-accent'}`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      ))}
      {!single ? (
        <button
          type="button"
          disabled={!ready}
          onClick={() => onAnswer(questions.map((q, i) => `${q.q} ${picked[i]}`).join('\n'))}
          className="self-start rounded-lg bg-accent px-3 py-1.5 text-[12px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
        >
          Gửi trả lời
        </button>
      ) : null}
      <p className="text-[11px] text-muted">Không có lựa chọn hợp thì anh gõ câu trả lời của mình ở ô bên dưới.</p>
    </div>
  )
}

export function AssistantTurn({
  turn,
  last,
  onSend,
  onFocusInput
}: {
  turn: CodeTurn
  last: boolean
  onSend: (text: string) => void
  onFocusInput: (prefill: string) => void
}): React.JSX.Element {
  const r = parseAgentReply(turn.text)
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-surface p-3 text-[13px] leading-relaxed">
      {r.say ? <p className="whitespace-pre-wrap">{r.say}</p> : null}
      {r.plan.length ? (
        <div className="rounded-lg bg-canvas p-2.5">
          <p className="mb-1 text-[12px] font-semibold text-muted">Kế hoạch</p>
          <ol className="list-decimal pl-5">
            {r.plan.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
          {last && r.files.length === 0 ? (
            <div className="mt-2.5 flex gap-2">
              <button type="button" onClick={() => onSend('Làm đi')} className="rounded-lg bg-accent px-3 py-1.5 text-[12px] font-semibold text-on-accent hover:opacity-90">
                Làm đi
              </button>
              <button type="button" onClick={() => onFocusInput('Sửa kế hoạch: ')} className="rounded-lg border border-line px-3 py-1.5 text-[12px] font-semibold hover:border-accent">
                Sửa kế hoạch
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      {last && r.questions.length ? <Questions questions={r.questions} onAnswer={onSend} /> : null}
      {!last && r.questions.length ? (
        <ul className="list-disc pl-5 text-muted">
          {r.questions.map((q, i) => (
            <li key={i}>{q.q}</li>
          ))}
        </ul>
      ) : null}
      {r.files.length || r.deletes.length ? (
        <div className="flex flex-wrap gap-1.5">
          {r.files.map((f) => (
            <span key={f.path} className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent-ink">
              {f.path}
            </span>
          ))}
          {r.deletes.map((p) => (
            <span key={p} className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-danger line-through">
              {p}
            </span>
          ))}
        </div>
      ) : null}
      {turn.note ? <p className="whitespace-pre-wrap text-[12px] text-muted">{turn.note}</p> : null}
    </div>
  )
}
