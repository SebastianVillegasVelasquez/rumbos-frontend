import { useHtmlTheme } from '../../theme/useHtmlTheme.ts'
import { uploadErrorMessage } from '../../assets/assetMessages.ts'
import { useEffect, useId, useRef, useState } from 'react'
import { Loader2, Upload } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { Input } from '../../../components/ui/Input.tsx'
import { Select } from '../../../components/ui/Select.tsx'
import { es } from '../../../i18n/es.ts'
import { parseVideoInput } from '../../content/video.ts'
import { useAssets, useCreateAsset } from '../../assets/assetQueries.ts'
import { checkDocumentBasics, DOCUMENT_MIME } from '../../assets/assetLimits.ts'
import type { AssetListParams } from '../../../shared/model/assets.ts'
import type { Activity } from '../../../shared/model/moodle.ts'
import {
  FLOW_LIMITS,
  type RouteStop,
  type VideoQuestion,
  type VideoWord,
  type WelcomeHtmlStep,
  type WelcomeMessageStep,
  type WelcomeMoodleActivityStep,
  type WelcomePdfStep,
  type WelcomeQuizStep,
  type WelcomeRouteStep,
  type WelcomeSharedModuleStep,
  type WelcomeStampStep,
  type WelcomeStep,
  type WelcomeVideoStep,
} from '../../../shared/model/welcome.ts'
import { API_BASE_URL } from '../../../shared/api/client.ts'
import { resolveImageUrl } from '../../assets/assetUrls.ts'
import { CERTIFICATE_MODNAME, isCertificateStep } from '../../flow/certificate.ts'
import { useCertificateCmids } from '../flow/useCertificates.ts'
import { useEmbed } from '../../embed/EmbedContext.ts'
import { useActivityList } from '../../embed/hostActivities.ts'
import { useHostActivitiesListable } from '../../embed/hostCapabilities.ts'
import { useHostState } from '../../embed/hostState.ts'
import { assetsOrigin, htmlStepFrameAttributes } from '../flow/htmlStepDocument.ts'
import { documentErrorKey, documentTitle, type DocumentErrorKey } from './documentErrors.ts'
import { applyTemplate, newRouteStop, type TemplateId } from './flowEdit.ts'

const text = es.studio.flow
const labelClass = 'text-xs font-bold uppercase tracking-wide text-ink-soft'
const checkboxClass = 'h-5 w-5 shrink-0 accent-primary'
const areaClass =
  'border-soft min-h-[88px] w-full rounded-md bg-surface px-3 py-2 text-sm font-semibold text-ink'
const hintClass = 'text-xs font-semibold text-ink-soft'

export interface EditorProps<T extends WelcomeStep> {
  step: T
  onChange: (patch: Partial<T>) => void
  // Problems the validation found in this step, by field.
  problems: ReadonlySet<string>
}

const Field = ({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  children: React.ReactNode
}) => (
  <div className="space-y-1">
    <label htmlFor={htmlFor} className={labelClass}>
      {label}
    </label>
    {children}
    {hint && <p className={hintClass}>{hint}</p>}
  </div>
)

// ---- welcome ---------------------------------------------------------------------

export const WelcomeEditor = ({ step, onChange }: EditorProps<WelcomeMessageStep>) => {
  const ids = { message: useId(), button: useId() }
  return (
    <>
      <Field label={text.welcome.message} htmlFor={ids.message}>
        <textarea
          id={ids.message}
          rows={3}
          value={step.message ?? ''}
          onChange={(event) => onChange({ message: event.target.value || null })}
          className={areaClass}
        />
      </Field>
      <Field label={text.welcome.buttonLabel} htmlFor={ids.button} hint={text.welcome.buttonHint}>
        <Input
          id={ids.button}
          density="compact"
          value={step.buttonLabel ?? ''}
          onChange={(event) => onChange({ buttonLabel: event.target.value || null })}
        />
      </Field>
    </>
  )
}

// ---- video -----------------------------------------------------------------------

const linkOf = (video: WelcomeVideoStep['video']) =>
  video.videoId === ''
    ? ''
    : video.provider === 'youtube'
      ? `https://youtu.be/${video.videoId}`
      : `https://vimeo.com/${video.videoId}`

export const VideoEditor = ({ step, onChange, problems }: EditorProps<WelcomeVideoStep>) => {
  const id = useId()
  const [typed, setTyped] = useState(() => linkOf(step.video))
  const parsed = typed.trim() === '' ? null : parseVideoInput(typed)
  const invalid = problems.has('video') || (typed.trim() !== '' && parsed === null)
  return (
    <>
      <Field label={text.video.link} htmlFor={id}>
        <Input
          id={id}
          density="compact"
          inputMode="url"
          value={typed}
          aria-invalid={invalid}
          aria-describedby={`${id}-help`}
          onChange={(event) => {
            setTyped(event.target.value)
            const next = parseVideoInput(event.target.value)
            if (next) onChange({ video: next })
            else if (event.target.value.trim() === '')
              onChange({ video: { provider: 'youtube', videoId: '' } })
          }}
        />
        <p
          id={`${id}-help`}
          role={invalid ? 'alert' : undefined}
          className={`text-xs font-semibold ${invalid ? 'text-danger' : 'text-ink-soft'}`}
        >
          {invalid
            ? text.video.invalid
            : parsed
              ? text.video.found(es.welcome.providers[parsed.provider])
              : text.video.hint}
        </p>
      </Field>
      <WordsFields words={step.words ?? []} onChange={(words) => onChange({ words })} />
      <QuestionFields
        question={step.question ?? null}
        onChange={(question) => onChange({ question })}
      />
    </>
  )
}

const WordsFields = ({
  words,
  onChange,
}: {
  words: VideoWord[]
  onChange: (words: VideoWord[]) => void
}) => {
  const patch = (index: number, change: Partial<VideoWord>) =>
    onChange(words.map((word, i) => (i === index ? { ...word, ...change } : word)))
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-bold text-ink-soft uppercase">{text.words.label}</legend>
      {words.map((word, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            density="compact"
            aria-label={text.words.word}
            placeholder={text.words.word}
            maxLength={40}
            value={word.text}
            onChange={(event) => patch(i, { text: event.target.value })}
          />
          <Input
            density="compact"
            type="number"
            min={0}
            aria-label={text.words.second}
            value={String(word.atSeconds)}
            onChange={(event) => patch(i, { atSeconds: Math.floor(Number(event.target.value)) })}
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onChange(words.filter((_, j) => j !== i))}
          >
            {text.words.remove}
          </Button>
        </div>
      ))}
      {words.length < 8 && (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onChange([...words, { text: '', atSeconds: 0 }])}
        >
          {text.words.add}
        </Button>
      )}
    </fieldset>
  )
}

const QuestionFields = ({
  question,
  onChange,
}: {
  question: VideoQuestion | null
  onChange: (question: VideoQuestion | null) => void
}) => {
  const fields = text.question
  if (!question)
    return (
      <Button
        size="sm"
        variant="secondary"
        onClick={() => onChange({ prompt: '', choices: ['', ''] })}
      >
        {fields.add}
      </Button>
    )
  return (
    <fieldset className="border-soft space-y-2 rounded-md p-2">
      <legend className="text-xs font-bold text-ink">{fields.label}</legend>
      <Input
        density="compact"
        aria-label={fields.prompt}
        placeholder={fields.prompt}
        maxLength={300}
        value={question.prompt}
        onChange={(event) => onChange({ ...question, prompt: event.target.value })}
      />
      {question.choices.map((choice, i) => (
        <Input
          key={i}
          density="compact"
          aria-label={fields.choice(i + 1)}
          placeholder={fields.choice(i + 1)}
          maxLength={160}
          value={choice}
          onChange={(event) =>
            onChange({
              ...question,
              choices: question.choices.map((c, j) => (j === i ? event.target.value : c)),
            })
          }
        />
      ))}
      {question.choices.length < 4 && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onChange({ ...question, choices: [...question.choices, ''] })}
        >
          {fields.addChoice}
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
        {fields.remove}
      </Button>
    </fieldset>
  )
}

// A short optional text of a step: the boarding pass and the stamp.
export const ShortTextField = ({
  label,
  value,
  onChange,
  maxLength = 20,
}: {
  label: string
  value: string | null | undefined
  onChange: (value: string | null) => void
  maxLength?: number
}) => {
  const id = useId()
  return (
    <Field label={label} htmlFor={id}>
      <Input
        id={id}
        density="compact"
        maxLength={maxLength}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
      />
    </Field>
  )
}

// ---- stamp -------------------------------------------------------------------------

type StampField = 'passedAssetId' | 'visitedAssetId'
// One outcome's own picture: a PNG, so its transparency is kept. Uploaded as an image asset.
const StampPicture = ({
  field,
  assetId,
  onChange,
}: {
  field: StampField
  assetId: string | null | undefined
  onChange: (assetId: string | null) => void
}) => {
  const copy = text.stampPicture
  const create = useCreateAsset()
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const name = copy[field]

  const upload = (file: File) => {
    setError(null)
    if (file.type !== 'image/png') {
      setError(copy.errors.not_png)
      return
    }
    create.mutate(
      { file, kind: 'image', title: documentTitle(file.name) },
      {
        onSuccess: ({ asset }) => onChange(asset.id),
        onError: (failure) => setError(uploadErrorMessage(failure)),
      }
    )
  }

  return (
    <div className="border-soft space-y-2 rounded-md p-3" data-stamp-field={field}>
      <p className="text-sm font-bold text-ink">{name}</p>
      {assetId ? (
        <img
          src={resolveImageUrl(`/assets/${assetId}`)}
          alt={copy.preview(name)}
          className="h-24 w-24 rounded-md bg-surface object-contain"
        />
      ) : (
        <p className={hintClass}>{copy.drawn}</p>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/png"
        className="sr-only"
        aria-label={copy.upload(name)}
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) upload(file)
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={create.isPending}
          onClick={() => fileRef.current?.click()}
        >
          {create.isPending ? (
            <Loader2 size={16} className="animate-spin" aria-hidden />
          ) : (
            <Upload size={16} strokeWidth={2.5} aria-hidden />
          )}
          {create.isPending ? copy.uploading : assetId ? copy.replace : copy.choose}
        </Button>
        {assetId && (
          <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
            {copy.remove}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs font-bold text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

export const StampEditor = ({ step, onChange }: EditorProps<WelcomeStampStep>) => (
  <div className="space-y-3">
    <p className="text-sm font-semibold text-ink">{text.stampHint}</p>
    <ShortTextField
      label={text.stampLabel}
      value={step.label}
      onChange={(label) => onChange({ label })}
    />
    <p className={hintClass}>{text.stampPicture.hint}</p>
    {(['passedAssetId', 'visitedAssetId'] as const).map((field) => (
      <StampPicture
        key={field}
        field={field}
        assetId={step[field]}
        onChange={(assetId) => onChange({ [field]: assetId })}
      />
    ))}
  </div>
)

export const RouteEditor = ({ step, onChange, problems }: EditorProps<WelcomeRouteStep>) => {
  const fields = text.routeFields
  const patch = (index: number, change: Partial<RouteStop>) =>
    onChange({ stops: step.stops.map((stop, i) => (i === index ? { ...stop, ...change } : stop)) })
  return (
    <div className="space-y-3">
      <p className={hintClass}>{fields.hint}</p>
      <textarea
        className={areaClass}
        aria-label={fields.intro}
        placeholder={fields.intro}
        rows={3}
        maxLength={600}
        value={step.intro ?? ''}
        onChange={(event) => onChange({ intro: event.target.value || null })}
      />
      {step.stops.map((stop, i) => (
        <fieldset key={i} className="border-soft space-y-2 rounded-md p-2">
          <legend className="text-xs font-bold text-ink">{fields.stop(i + 1)}</legend>
          <Input
            density="compact"
            aria-label={fields.title}
            placeholder={fields.title}
            maxLength={120}
            value={stop.title}
            onChange={(event) => patch(i, { title: event.target.value })}
          />
          <textarea
            className={areaClass}
            aria-label={fields.text}
            placeholder={fields.text}
            rows={3}
            maxLength={600}
            value={stop.text ?? ''}
            onChange={(event) => patch(i, { text: event.target.value })}
          />
          {step.stops.length > 1 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onChange({ stops: step.stops.filter((_, k) => k !== i) })}
            >
              {fields.remove}
            </Button>
          )}
        </fieldset>
      ))}
      {step.stops.length < 6 && (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onChange({ stops: [...step.stops, newRouteStop()] })}
        >
          {fields.addStop}
        </Button>
      )}
      {problems.has('stops') && (
        <p role="alert" className="text-xs font-bold text-danger">
          {fields.invalid}
        </p>
      )}
    </div>
  )
}

// ---- html ------------------------------------------------------------------------

const byteLength = (value: string) => new TextEncoder().encode(value).length
const kb = (value: string) => Math.ceil(byteLength(value) / 1024)

const AckFields = ({
  step,
  onChange,
  labels,
}: {
  step: WelcomeHtmlStep | WelcomePdfStep
  onChange: (patch: { ack?: { label: string } | null; minSeconds?: number }) => void
  labels: { ack: string; ackLabel: string; minSeconds: string }
}) => {
  const ids = { label: useId(), seconds: useId() }
  return (
    <>
      <label className="flex min-h-[44px] items-center gap-2 text-sm font-bold text-ink">
        <input
          className={checkboxClass}
          type="checkbox"
          checked={step.ack !== null}
          onChange={(event) => onChange({ ack: event.target.checked ? { label: '' } : null })}
        />
        {labels.ack}
      </label>
      {step.ack && (
        <Field label={labels.ackLabel} htmlFor={ids.label}>
          <Input
            id={ids.label}
            density="compact"
            value={step.ack.label}
            maxLength={160}
            onChange={(event) => onChange({ ack: { label: event.target.value } })}
          />
        </Field>
      )}
      <Field label={labels.minSeconds} htmlFor={ids.seconds}>
        <Input
          id={ids.seconds}
          density="compact"
          type="number"
          inputMode="numeric"
          min={0}
          max={FLOW_LIMITS.minSecondsMax}
          value={step.minSeconds}
          onChange={(event) =>
            onChange({
              minSeconds: Math.max(
                0,
                Math.min(FLOW_LIMITS.minSecondsMax, Math.floor(Number(event.target.value) || 0))
              ),
            })
          }
        />
      </Field>
    </>
  )
}

export const HtmlEditor = ({ step, onChange, problems }: EditorProps<WelcomeHtmlStep>) => {
  const ids = { template: useId(), html: useId(), css: useId() }
  const theme = useHtmlTheme()
  const attributes = htmlStepFrameAttributes({
    theme,
    html: step.html,
    css: step.css,
    origin: assetsOrigin(API_BASE_URL, window.location.origin),
  })
  const [template, setTemplate] = useState<TemplateId | ''>('')
  return (
    <>
      <Field label={text.html.template} htmlFor={ids.template} hint={text.html.templateReplace}>
        <Select
          id={ids.template}
          value={template}
          onChange={(event) => {
            const id = event.target.value as TemplateId | ''
            setTemplate('')
            if (id) onChange(applyTemplate(step, id))
          }}
        >
          <option value="">{text.html.templateNone}</option>
          {(Object.keys(text.html.templates) as TemplateId[]).map((id) => (
            <option key={id} value={id}>
              {text.html.templates[id]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={text.html.html} htmlFor={ids.html} hint={text.html.htmlHint}>
        <textarea
          id={ids.html}
          rows={6}
          spellCheck={false}
          value={step.html}
          aria-invalid={problems.has('html')}
          onChange={(event) => onChange({ html: event.target.value })}
          className={`${areaClass} font-mono`}
        />
        <p className={hintClass}>
          {text.html.sizeUsed(kb(step.html), FLOW_LIMITS.htmlMaxBytes / 1024)}
        </p>
      </Field>
      <Field label={text.html.css} htmlFor={ids.css}>
        <textarea
          id={ids.css}
          rows={3}
          spellCheck={false}
          value={step.css ?? ''}
          aria-invalid={problems.has('css')}
          onChange={(event) =>
            onChange({ css: event.target.value === '' ? null : event.target.value })
          }
          className={`${areaClass} font-mono`}
        />
      </Field>
      <AckFields
        step={step}
        onChange={onChange}
        labels={{
          ack: text.html.ack,
          ackLabel: text.html.ackLabel,
          minSeconds: text.html.minSeconds,
        }}
      />
      <div className="space-y-1">
        <span className={labelClass}>{text.html.preview}</span>
        <iframe
          title={text.html.preview}
          sandbox={attributes.sandbox}
          srcDoc={attributes.srcDoc}
          referrerPolicy={attributes.referrerPolicy}
          {...({ csp: attributes.csp } as object)}
          className="border-soft h-48 w-full rounded-md bg-white"
        />
        <p className={hintClass}>{text.html.sandboxNote}</p>
      </div>
    </>
  )
}

// ---- pdf -------------------------------------------------------------------------

const DOCUMENT_PARAMS: AssetListParams = { kind: 'document', scope: 'tenant', limit: 100 }

export const PdfEditor = ({ step, onChange, problems }: EditorProps<WelcomePdfStep>) => {
  const ids = { choose: useId(), rights: useId() }
  const library = useAssets(DOCUMENT_PARAMS)
  const create = useCreateAsset()
  const [rights, setRights] = useState(false)
  const [error, setError] = useState<DocumentErrorKey | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const items = library.data?.items ?? []
  const current = items.find((item) => item.id === step.assetId)
  const missing = problems.has('assetId') || (current !== undefined && current.available === false)

  const upload = (file: File) => {
    setError(null)
    const basics = checkDocumentBasics(file)
    if (basics) {
      setError(basics === 'tooLarge' ? 'asset_too_large' : 'not_pdf')
      return
    }
    if (!rights) {
      setError('rights')
      return
    }
    create.mutate(
      { file, kind: 'document', title: documentTitle(file.name), rightsDeclared: true },
      {
        onSuccess: ({ asset }) => onChange({ assetId: asset.id }),
        onError: (failure) => setError(documentErrorKey(failure)),
      }
    )
  }

  return (
    <>
      <Field label={text.pdf.choose} htmlFor={ids.choose}>
        <Select
          id={ids.choose}
          value={step.assetId}
          aria-invalid={missing}
          onChange={(event) => onChange({ assetId: event.target.value })}
        >
          <option value="">{text.pdf.none}</option>
          {step.assetId !== '' && !current && <option value={step.assetId}>{step.assetId}</option>}
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </Select>
      </Field>
      {missing && (
        <p role="alert" className="text-xs font-bold text-danger">
          {text.pdf.missing}
        </p>
      )}
      <div className="border-soft space-y-2 rounded-md p-3">
        <label
          htmlFor={ids.rights}
          className="flex min-h-[44px] items-start gap-2 text-sm font-bold text-ink"
        >
          <input
            id={ids.rights}
            className={`${checkboxClass} mt-0.5`}
            type="checkbox"
            checked={rights}
            onChange={(event) => setRights(event.target.checked)}
          />
          {text.pdf.rights}
        </label>
        <p className={hintClass}>{text.pdf.confidentiality}</p>
        <input
          ref={fileRef}
          type="file"
          accept={DOCUMENT_MIME}
          className="sr-only"
          aria-label={text.pdf.upload}
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) upload(file)
          }}
        />
        <Button
          size="sm"
          variant="secondary"
          disabled={create.isPending}
          onClick={() => fileRef.current?.click()}
        >
          {create.isPending ? (
            <Loader2 size={16} className="animate-spin" aria-hidden />
          ) : (
            <Upload size={16} strokeWidth={2.5} aria-hidden />
          )}
          {create.isPending ? text.pdf.uploading : text.pdf.upload}
        </Button>
        {error && (
          <p role="alert" className="text-xs font-bold text-danger">
            {text.pdf.errors[error]}
          </p>
        )}
      </div>
      <AckFields
        step={step}
        onChange={onChange}
        labels={{
          ack: text.pdf.ack,
          ackLabel: text.pdf.ackLabel,
          minSeconds: text.pdf.minSeconds,
        }}
      />
    </>
  )
}

// ---- native check-in --------------------------------------------------------------

// Nothing to configure here: the policy (attempts, time, pass rule) is the map's, set
// in "Entrenamiento y evaluación". The purpose is fixed to the check-in. What the step
// does depend on is said out loud: the assessments switch and a form, both there.
export const AssessmentEditor = ({
  enabled,
  autoEnabled,
  formId,
  onEnable,
  copy,
}: {
  enabled: boolean
  autoEnabled: boolean
  formId: string
  onEnable: () => void
  copy?: { body: string; gateNote: string }
}) => (
  <>
    <p className="text-sm font-semibold text-ink">{copy?.body ?? text.assessment.body}</p>
    {copy && (
      <p
        role="note"
        className="rounded-md bg-sun-tint px-3 py-2 text-sm font-semibold text-sun-dark"
      >
        {copy.gateNote}
      </p>
    )}
    <p className={hintClass}>{text.assessment.where}</p>
    <p className={hintClass}>{text.assessment.requires}</p>
    {enabled ? (
      <p role="status" className="border-soft rounded-md bg-surface p-2 text-xs font-bold text-ink">
        {autoEnabled && <span className="block">{text.assessment.autoEnabled}</span>}
        <span className="block">{text.assessment.form(formId)}</span>
        {formId === '' && <span className="block">{text.assessment.pickForm}</span>}
      </p>
    ) : (
      <div
        role="alert"
        className="space-y-2 rounded-md bg-danger-tint p-2 text-xs font-bold text-danger"
      >
        <p>{text.assessment.disabledNow}</p>
        <Button size="sm" variant="secondary" onClick={onEnable}>
          {text.assessment.enableNow}
        </Button>
      </div>
    )}
    <p className={hintClass}>{text.assessment.fallback}</p>
  </>
)

// ---- quiz ------------------------------------------------------------------------

export const QuizEditor = ({
  step,
  onChange,
  activities,
}: EditorProps<WelcomeQuizStep> & { activities: readonly Activity[] }) => {
  const ids = { quiz: useId(), intro: useId(), above: useId(), below: useId() }
  const quizzes = activities.filter((activity) => activity.modname === 'quiz')
  return (
    <>
      <Field
        label={text.quiz.activity}
        htmlFor={ids.quiz}
        hint={step.cmid === null ? text.quiz.unlinkedHint : undefined}
      >
        <Select
          id={ids.quiz}
          value={step.cmid === null ? '' : String(step.cmid)}
          onChange={(event) =>
            onChange({ cmid: event.target.value === '' ? null : Number(event.target.value) })
          }
        >
          <option value="">{text.quiz.unlinked}</option>
          {quizzes.map((quiz) => (
            <option key={quiz.activityId} value={quiz.activityId}>
              {quiz.name}
            </option>
          ))}
        </Select>
      </Field>
      {quizzes.length === 0 && <p className={hintClass}>{text.quiz.none}</p>}
      <p role="note" className="border-soft rounded-md bg-surface p-2 text-xs font-bold text-ink">
        {text.quiz.secureWindow}
      </p>
      <Field label={text.quiz.intro} htmlFor={ids.intro}>
        <textarea
          id={ids.intro}
          rows={2}
          value={step.intro ?? ''}
          onChange={(event) => onChange({ intro: event.target.value || null })}
          className={areaClass}
        />
      </Field>
      <Field label={text.quiz.outcomeAbove} htmlFor={ids.above}>
        <Input
          id={ids.above}
          density="compact"
          value={step.outcomeAbove ?? ''}
          onChange={(event) => onChange({ outcomeAbove: event.target.value || null })}
        />
      </Field>
      <Field label={text.quiz.outcomeBelow} htmlFor={ids.below} hint={text.quiz.outcomeHint}>
        <Input
          id={ids.below}
          density="compact"
          value={step.outcomeBelow ?? ''}
          onChange={(event) => onChange({ outcomeBelow: event.target.value || null })}
        />
      </Field>
    </>
  )
}

// ---- shared module --------------------------------------------------------------------

// The SCORM packages of the course, from the state the host already sent.
export const SharedModuleEditor = ({
  step,
  onChange,
  problems,
}: EditorProps<WelcomeSharedModuleStep>) => {
  const id = useId()
  const packages = (useHostState()?.activities ?? []).filter((item) => item.modname === 'scorm')
  const chosen = packages.find((item) => item.cmid === step.cmid)
  const warning =
    step.cmid <= 0
      ? null
      : !chosen
        ? text.sharedModule.missing
        : chosen.availability === 'hidden'
          ? text.sharedModule.hidden
          : chosen.completion === 'none'
            ? text.sharedModule.untracked
            : null
  return (
    <>
      <Field label={text.sharedModule.pick} htmlFor={id} hint={text.sharedModule.hint}>
        <Select
          id={id}
          value={step.cmid > 0 ? String(step.cmid) : ''}
          aria-invalid={problems.has('cmid')}
          onChange={(event) => onChange({ cmid: Number(event.target.value) })}
        >
          <option value="" disabled>
            {text.sharedModule.placeholder}
          </option>
          {step.cmid > 0 && !chosen && (
            <option value={step.cmid}>{text.activity.missingOption(step.cmid)}</option>
          )}
          {packages.map((item) => (
            <option key={item.cmid} value={item.cmid}>
              {item.name}
            </option>
          ))}
        </Select>
      </Field>
      {packages.length === 0 && <p className={hintClass}>{text.sharedModule.empty}</p>}
      {warning && (
        <p role="note" className="border-soft rounded-md bg-surface p-2 text-xs font-bold text-ink">
          {warning}
        </p>
      )}
      {problems.has('cmid') && (
        <p role="alert" className="text-xs font-bold text-danger">
          {text.sharedModule.placeholder}
        </p>
      )}
    </>
  )
}

// ---- Moodle activity ----------------------------------------------------------------

// A step that opens an activity of the course. The list comes from the host when it announced
// `activities` (the plugin lists resources, pages and links); without it the editor types the
// cmid, with a warning that nothing checks it. The backend cannot check either: only Moodle can,
// and the student's card says "Actividad no disponible" for an id that does not open.
export const ActivityEditor = ({
  step,
  onChange,
  problems,
}: EditorProps<WelcomeMoodleActivityStep>) => {
  const embed = useEmbed()
  const listable = useHostActivitiesListable() && embed !== null
  const list = useActivityList()
  const ids = { pick: useId(), manual: useId() }
  const certificates = useCertificateCmids()
  const certificate = isCertificateStep(step, certificates)
  const certificateHint = certificate && (
    <>
      <p className={hintClass}>{text.activity.certificateHint}</p>
      {!step.mandatory && (
        <p
          role="note"
          className="rounded-md bg-sun-tint px-3 py-2 text-sm font-semibold text-sun-dark"
        >
          {text.activity.certificateOptional}
        </p>
      )}
    </>
  )
  const requestActivities = embed?.requestActivities

  // Ask once the editor opens the step; "Actualizar la lista" asks again.
  useEffect(() => {
    if (listable && list.status === 'idle') requestActivities?.()
  }, [listable, list.status, requestActivities])

  const items = list.status === 'ready' ? list.items : []
  const chosen = items.find((item) => item.cmid === step.cmid)
  const noCmid = step.cmid <= 0

  // Picking an activity names the step after it, unless the author already wrote a title of
  // their own (the default title, an empty one or the previous activity's name).
  const pick = (cmid: number) => {
    const next = items.find((item) => item.cmid === cmid)
    const replaceable =
      step.title.trim() === '' ||
      step.title === text.newTitles.moodle_activity ||
      step.title === chosen?.name.slice(0, FLOW_LIMITS.stepTitleMax)
    onChange({
      cmid,
      // A certificate starts as mandatory; the author may untick it and is warned.
      ...(certificates.has(cmid) && { mandatory: true }),
      ...(next && replaceable ? { title: next.name.slice(0, FLOW_LIMITS.stepTitleMax) } : {}),
    })
  }

  if (!listable || list.status === 'error') {
    return (
      <>
        {list.status === 'error' && (
          <p role="alert" className="text-xs font-bold text-danger">
            {text.activity.listError}
          </p>
        )}
        <Field label={text.activity.manual} htmlFor={ids.manual}>
          <Input
            id={ids.manual}
            density="compact"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={noCmid ? '' : String(step.cmid)}
            aria-invalid={problems.has('cmid')}
            onChange={(event) => {
              const value = Number(event.target.value)
              onChange({
                cmid: Number.isSafeInteger(value) && value > 0 ? value : 0,
                ...(certificates.has(value) && { mandatory: true }),
              })
            }}
          />
        </Field>
        {listable && (
          <Button size="sm" variant="secondary" onClick={() => requestActivities?.()}>
            {text.activity.refresh}
          </Button>
        )}
        {!listable && (
          <p
            role="note"
            className="border-soft rounded-md bg-surface p-2 text-xs font-bold text-ink"
          >
            {text.activity.manualWarning}
          </p>
        )}
        {certificateHint}
        {problems.has('cmid') && (
          <p role="alert" className="text-xs font-bold text-danger">
            {text.activity.noCmid}
          </p>
        )}
      </>
    )
  }

  const loading = list.status === 'loading' || list.status === 'idle'
  return (
    <div aria-busy={loading} className="space-y-2">
      <Field
        label={text.activity.pick}
        htmlFor={ids.pick}
        hint={noCmid && !loading ? text.activity.chooseHint : undefined}
      >
        <Select
          id={ids.pick}
          value={noCmid ? '' : String(step.cmid)}
          disabled={loading}
          aria-invalid={problems.has('cmid')}
          onChange={(event) => pick(Number(event.target.value))}
        >
          <option value="" disabled>
            {loading ? text.activity.loading : text.activity.pickPlaceholder}
          </option>
          {!noCmid && !chosen && !loading && (
            <option value={step.cmid}>{text.activity.missingOption(step.cmid)}</option>
          )}
          {items.map((item) => {
            const name =
              item.modname === CERTIFICATE_MODNAME
                ? text.activity.certificateOption(item.name)
                : item.name
            return (
              <option key={item.cmid} value={item.cmid}>
                {item.visible ? name : text.activity.hiddenOption(name)}
              </option>
            )
          })}
        </Select>
      </Field>
      {!loading && items.length === 0 && <p className={hintClass}>{text.activity.empty}</p>}
      {chosen && <p className={hintClass}>{text.activity.chosen(chosen.name)}</p>}
      {certificateHint}
      {chosen && !chosen.visible && (
        <p role="note" className="border-soft rounded-md bg-surface p-2 text-xs font-bold text-ink">
          {text.activity.hidden}
        </p>
      )}
      {!noCmid && !chosen && !loading && (
        <p role="note" className="border-soft rounded-md bg-surface p-2 text-xs font-bold text-ink">
          {text.activity.missing}
        </p>
      )}
      {problems.has('cmid') && (
        <p role="alert" className="text-xs font-bold text-danger">
          {text.activity.noCmid}
        </p>
      )}
      <Button size="sm" variant="secondary" onClick={() => requestActivities?.()}>
        {text.activity.refresh}
      </Button>
    </div>
  )
}
