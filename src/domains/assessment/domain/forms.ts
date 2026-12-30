// The exam forms an editor can pick, from GET /trainer/assessments/forms (editors only):
// every form of the deployed content, drafts included, so a map can be set up before the
// form is published (saving it only warns). Nothing here chooses one for the author.

export const FORM_PUBLICATION_STATES = ['draft', 'reviewed', 'published'] as const
export type FormPublicationState = (typeof FORM_PUBLICATION_STATES)[number]

export const FORM_PURPOSES = ['check_in', 'final'] as const
export type FormPurpose = (typeof FORM_PURPOSES)[number]

// `language`, `level` and `purpose` are required by the contract; they stay optional here
// so a backend that predates them still fills the picker (the option then has no level).
export interface AssessmentForm {
  id: string
  title: string
  language?: string
  level?: string
  purpose?: FormPurpose
  publication_state: FormPublicationState
}

// What the picker knows about the list: it never invents a form when the list is missing.
export interface FormsState {
  forms: readonly AssessmentForm[]
  loading: boolean
  failed: boolean
}
